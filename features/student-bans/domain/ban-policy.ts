/**
 * Offer-rejection application restrictions ("bans") — the pure rules.
 *
 * No database and no server imports: these functions decide, given a
 * student's bans with their opportunity ledgers and the drives the student
 * currently qualifies for, which new ledger rows to append and which drives
 * are restricted. The reconciler (`reconcile-opportunities.ts`) loads the
 * inputs under the student lock and writes what these return; every read and
 * write path — the drive list, the detail page, the dashboard and the final
 * application gate — asks {@link restrictionForDrive} the same question.
 *
 * The invariant that shapes everything (execution plan §3.4): with N = 4 the
 * first four assigned opportunities stay restricted after the fifth appears.
 * Restriction is a property of a drive's ledger row (`sequence <= N`), never
 * of a "remaining" counter reaching zero.
 */

/** Upper bound on N, enforced here, in the action schemas and by a CHECK. */
export const MAX_BAN_COUNT = 100;

/** The shipped default policy, used by the migration's column default. */
export const DEFAULT_BAN_COUNT = 4;

/** The evidence format written with each counted opportunity. */
export const EVIDENCE_VERSION = 1;

export interface LedgerRow {
  masterDriveId: string;
  sequence: number;
}

export interface BanState {
  id: string;
  createdAt: Date;
  effectiveTargetCount: number;
  nextSequence: number;
  allocationCompletedAt: Date | null;
  waivedAt: Date | null;
  opportunities: LedgerRow[];
}

/** A drive the student qualifies for now: open, eligible, not applied to. */
export interface QualifyingDrive {
  masterDriveId: string;
  departmentDriveConfigId: string | null;
  /** When the student's department published its instance. */
  departmentPublishedAt: Date | null;
  /** The master drive's creation time — the ordering fallback. */
  createdAt: Date;
}

export interface PlannedRow {
  banId: string;
  masterDriveId: string;
  departmentDriveConfigId: string | null;
  sequence: number;
}

export interface AllocationPlan {
  rows: PlannedRow[];
  /** Per ban that changed: its new cursor and whether allocation completed. */
  banUpdates: { banId: string; nextSequence: number; completed: boolean }[];
}

/**
 * The one ordering for a batch of newly discovered opportunities: the
 * department's publication time, then the drive's creation time, then its id.
 * Never the listing order, a search, a page, or which notification was read.
 */
export function orderQualifyingDrives<T extends QualifyingDrive>(drives: readonly T[]): T[] {
  const time = (value: Date | null) => (value ? value.getTime() : Number.POSITIVE_INFINITY);
  return [...drives].sort((a, b) => {
    const byPublished = time(a.departmentPublishedAt) - time(b.departmentPublishedAt);
    if (byPublished !== 0) return byPublished;
    const byCreated = a.createdAt.getTime() - b.createdAt.getTime();
    if (byCreated !== 0) return byCreated;
    return a.masterDriveId < b.masterDriveId ? -1 : a.masterDriveId > b.masterDriveId ? 1 : 0;
  });
}

const restrictedRows = (ban: Pick<BanState, "effectiveTargetCount" | "opportunities">) =>
  ban.opportunities.filter((row) => row.sequence <= ban.effectiveTargetCount);

/** Opportunities assigned to the restricted slots: min(N, discovered). */
export function assignedCount(ban: Pick<BanState, "effectiveTargetCount" | "opportunities">): number {
  return restrictedRows(ban).length;
}

/** Slots still to fill: max(N − assigned, 0). */
export function remainingToAllocate(
  ban: Pick<BanState, "effectiveTargetCount" | "opportunities">
): number {
  return Math.max(ban.effectiveTargetCount - assignedCount(ban), 0);
}

/**
 * Whether an opportunity beyond the restricted slots has been recorded — the
 * point after which N may no longer be increased (a student must never be
 * retroactively blocked from something already admitted).
 */
export function admissionHasBegun(
  ban: Pick<BanState, "effectiveTargetCount" | "opportunities">
): boolean {
  return ban.opportunities.some((row) => row.sequence > ban.effectiveTargetCount);
}

export interface DriveRestriction {
  banId: string;
  sequence: number;
  target: number;
}

/**
 * Why a student may not apply to one drive, or null. A drive assigned a
 * restricted slot by any unwaived ban stays restricted — whatever a newer ban
 * would decide, and however many later opportunities have appeared.
 */
export function restrictionForDrive(
  bans: readonly BanState[],
  masterDriveId: string
): DriveRestriction | null {
  for (const ban of [...bans].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    if (ban.waivedAt) continue;
    const row = ban.opportunities.find((candidate) => candidate.masterDriveId === masterDriveId);
    if (row && row.sequence <= ban.effectiveTargetCount) {
      return { banId: ban.id, sequence: row.sequence, target: ban.effectiveTargetCount };
    }
  }
  return null;
}

/**
 * Plan the ledger rows a reconciliation appends.
 *
 * - Only unwaived bans count anything.
 * - A ban still allocating (fewer than N restricted rows) takes each newly
 *   qualifying drive, in {@link orderQualifyingDrives} order, into its next
 *   restricted slot — unless an older ban already restricts that drive (it is
 *   blocked either way; it does not also consume the newer ban's slot).
 * - A ban whose slots are full records, once, the first later opportunity no
 *   ban restricts: that row is what "admission has begun" reads.
 * - A drive already in a ban's ledger keeps its sequence there forever
 *   (losing and regaining eligibility never consumes a second slot).
 *
 * Idempotent: planning again after writing the result plans nothing.
 */
export function planAllocation(
  bans: readonly BanState[],
  qualifying: readonly QualifyingDrive[]
): AllocationPlan {
  const ordered = orderQualifyingDrives(qualifying);
  const active = [...bans]
    .filter((ban) => !ban.waivedAt)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  // Working copies, so the second pass sees the first pass's rows.
  const work = active.map((ban) => ({
    ban,
    rows: [...ban.opportunities],
    next: ban.nextSequence,
    changed: false,
  }));

  const restrictedBy = (index: number, driveId: string, upTo = work.length) => {
    for (let i = 0; i < upTo; i++) {
      if (i === index) continue;
      const entry = work[i];
      const row = entry.rows.find((candidate) => candidate.masterDriveId === driveId);
      if (row && row.sequence <= entry.ban.effectiveTargetCount) return true;
    }
    return false;
  };

  const planned: PlannedRow[] = [];
  const append = (entry: (typeof work)[number], drive: QualifyingDrive) => {
    // The cursor never goes backwards and never reuses a sequence.
    const sequence = Math.max(entry.next, ...entry.rows.map((row) => row.sequence + 1), 1);
    entry.rows.push({ masterDriveId: drive.masterDriveId, sequence });
    entry.next = sequence + 1;
    entry.changed = true;
    planned.push({
      banId: entry.ban.id,
      masterDriveId: drive.masterDriveId,
      departmentDriveConfigId: drive.departmentDriveConfigId,
      sequence,
    });
  };

  // Pass 1 — fill restricted slots of allocating bans, oldest ban first.
  work.forEach((entry, index) => {
    for (const drive of ordered) {
      if (restrictedRows({ ...entry.ban, opportunities: entry.rows }).length >= entry.ban.effectiveTargetCount) {
        break;
      }
      if (entry.rows.some((row) => row.masterDriveId === drive.masterDriveId)) continue;
      // Already blocked by an older ban: it stays blocked, and does not also
      // use up this ban's slot.
      if (restrictedBy(index, drive.masterDriveId, index)) continue;
      append(entry, drive);
    }
  });

  // Pass 2 — for each ban with full slots and no admission row yet, record the
  // first opportunity no ban restricts.
  work.forEach((entry, index) => {
    const view = { ...entry.ban, opportunities: entry.rows };
    if (restrictedRows(view).length < entry.ban.effectiveTargetCount) return;
    if (admissionHasBegun(view)) return;
    for (const drive of ordered) {
      if (entry.rows.some((row) => row.masterDriveId === drive.masterDriveId)) continue;
      if (restrictedBy(index, drive.masterDriveId)) continue;
      append(entry, drive);
      break;
    }
  });

  const banUpdates = work
    .map((entry) => {
      const complete =
        restrictedRows({ ...entry.ban, opportunities: entry.rows }).length >=
        entry.ban.effectiveTargetCount;
      const becameComplete = complete && entry.ban.allocationCompletedAt === null;
      if (!entry.changed && !becameComplete) return null;
      return { banId: entry.ban.id, nextSequence: entry.next, completed: complete };
    })
    .filter((update): update is NonNullable<typeof update> => update !== null);

  return { rows: planned, banUpdates };
}

export interface BanSummary {
  banId: string;
  target: number;
  assigned: number;
  remaining: number;
  admissionBegun: boolean;
  waived: boolean;
  allocationComplete: boolean;
}

export function summarizeBan(ban: BanState): BanSummary {
  return {
    banId: ban.id,
    target: ban.effectiveTargetCount,
    assigned: assignedCount(ban),
    remaining: ban.waivedAt ? 0 : remainingToAllocate(ban),
    admissionBegun: admissionHasBegun(ban),
    waived: ban.waivedAt !== null,
    allocationComplete: remainingToAllocate(ban) === 0,
  };
}

/** Whether a Super Admin may change N to `newTarget` (plan §3.5). */
export function checkTargetChange(
  ban: BanState,
  newTarget: number
): { ok: true } | { ok: false; reason: "WAIVED" | "OUT_OF_RANGE" | "UNCHANGED" | "ADMISSION_BEGUN" } {
  if (ban.waivedAt) return { ok: false, reason: "WAIVED" };
  if (!Number.isInteger(newTarget) || newTarget < 0 || newTarget > MAX_BAN_COUNT) {
    return { ok: false, reason: "OUT_OF_RANGE" };
  }
  if (newTarget === ban.effectiveTargetCount) return { ok: false, reason: "UNCHANGED" };
  if (newTarget > ban.effectiveTargetCount && admissionHasBegun(ban)) {
    return { ok: false, reason: "ADMISSION_BEGUN" };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Roster summaries
// ---------------------------------------------------------------------------

export type RestrictionState = "allocating" | "assigned" | "waived";

export interface RosterRestriction {
  state: RestrictionState;
  target: number;
  assigned: number;
  remaining: number;
}

/**
 * The one line a roster shows for a student's bans: the unwaived one still
 * allocating, else the newest unwaived one with a non-zero count, else the
 * newest waived one. Null when the student has no ban worth showing.
 */
export function rosterRestriction(
  bans: readonly (Pick<BanState, "effectiveTargetCount" | "allocationCompletedAt" | "waivedAt"> & {
    createdAt: Date;
    opportunities: { sequence: number }[];
  })[]
): RosterRestriction | null {
  const newestFirst = [...bans].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const summarize = (ban: (typeof newestFirst)[number], state: RestrictionState): RosterRestriction => {
    const assigned = ban.opportunities.filter((row) => row.sequence <= ban.effectiveTargetCount).length;
    return {
      state,
      target: ban.effectiveTargetCount,
      assigned,
      remaining: state === "waived" ? 0 : Math.max(ban.effectiveTargetCount - assigned, 0),
    };
  };
  const allocating = newestFirst.find((ban) => !ban.waivedAt && !ban.allocationCompletedAt);
  if (allocating) return summarize(allocating, "allocating");
  const assigned = newestFirst.find((ban) => !ban.waivedAt && ban.effectiveTargetCount > 0);
  if (assigned) return summarize(assigned, "assigned");
  const waived = newestFirst.find((ban) => ban.waivedAt);
  return waived ? summarize(waived, "waived") : null;
}

/** Prisma filters for the roster's restriction filter, by state. */
export const RESTRICTION_FILTERS = {
  allocating: { driveBans: { some: { waivedAt: null, allocationCompletedAt: null } } },
  assigned: {
    driveBans: { some: { waivedAt: null, allocationCompletedAt: { not: null }, effectiveTargetCount: { gt: 0 } } },
  },
  waived: { driveBans: { some: { waivedAt: { not: null } } } },
} as const;

/** The select a roster needs to call {@link rosterRestriction}. */
export const ROSTER_BAN_SELECT = {
  select: {
    createdAt: true,
    effectiveTargetCount: true,
    allocationCompletedAt: true,
    waivedAt: true,
    opportunities: { select: { sequence: true } },
  },
} as const;
