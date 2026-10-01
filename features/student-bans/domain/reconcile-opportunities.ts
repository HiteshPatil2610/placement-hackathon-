import { attachPackageDecisions } from '@/features/package-policy/queries/package-decisions';
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/security/safe-errors";
import {
  evaluateStanding,
  SEMESTER_MARKS_SELECT,
  toEligibilitySubject,
} from "@/features/drives/domain/eligibility-evaluator";
import { isStudentEligibleForDrive } from "@/features/drives/queries/drive-eligibility";
import { loadStudentDriveCandidates } from "@/features/drives/domain/student-drive-candidates";
import { ACTIVE_PLACEMENTS_SELECT } from "@/features/students/utils/placement-status";
import {
  EVIDENCE_VERSION,
  planAllocation,
  restrictionForDrive,
  type BanState,
  type DriveRestriction,
  type QualifyingDrive,
} from "./ban-policy";
import { BAN_TRANSACTION_OPTIONS, lockStudent } from "./locks";

/**
 * Reconciling a student's offer-rejection bans with the drives they qualify
 * for right now.
 *
 * An opportunity counts when the drive is one the student could apply to this
 * moment under every ordinary rule — standing (approved, not placed, opted
 * in), department, batch, final year, marks, the department's rule set, a
 * published instance, a live master, an open application window — and they
 * have not applied to it. Whether a notification was sent, muted, read,
 * expired or deleted plays no part: ignoring notifications cannot run out a
 * ban, and a muted student is restricted exactly like one who reads them.
 *
 * Reconciliation runs over the student's *full* qualifying set, before any
 * search, filter or page is applied, so what a student looks at never decides
 * which drives consume the ban. It runs after issuance, on the student's
 * drive views, on the scheduled job, and — the one that enforces — inside the
 * final application transaction.
 */

const BAN_STATE_SELECT = {
  id: true,
  createdAt: true,
  effectiveTargetCount: true,
  nextSequence: true,
  allocationCompletedAt: true,
  waivedAt: true,
  opportunities: { select: { masterDriveId: true, sequence: true } },
} satisfies Prisma.StudentDriveBanSelect;

type Db = Prisma.TransactionClient;

export interface ReconcileResult {
  bans: BanState[];
  /** Rows appended by this run. */
  appended: number;
}

async function loadBanStates(db: Db | typeof prisma, studentId: string): Promise<BanState[]> {
  return db.studentDriveBan.findMany({
    where: { studentId },
    select: BAN_STATE_SELECT,
    orderBy: { createdAt: "asc" },
  });
}

/**
 * The drives this student qualifies for now, as ledger candidates. Empty when
 * their standing fails (opted out, unapproved). A placed student qualifies only
 * for drives the higher-package rule allows, so only those consume a slot;
 * below-threshold drives never do.
 */
async function loadQualifyingDrives(tx: Db, studentId: string, now: Date): Promise<QualifyingDrive[]> {
  const student = await tx.student.findUnique({
    where: { id: studentId },
    include: {
      academic: true,
      skills: { select: { skillName: true } },
      placements: ACTIVE_PLACEMENTS_SELECT,
      semesterMarks: SEMESTER_MARKS_SELECT,
      applications: { select: { driveId: true } },
    },
  });
  if (!student || !student.academic) return [];
  if (evaluateStanding(toEligibilitySubject(student), true, true)) return [];

  const applied = new Set(student.applications.map((application) => application.driveId));
  const candidates = await loadStudentDriveCandidates(student.departmentId, tx);

  const [packageStudent] = await attachPackageDecisions([student], candidates.map(d => d.id), tx);
  return candidates
    .filter((drive) => !applied.has(drive.id))
    .filter((drive) => isStudentEligibleForDrive(packageStudent, drive, now))
    .map((drive) => ({
      masterDriveId: drive.id,
      departmentDriveConfigId: drive.departmentDriveConfigId,
      departmentPublishedAt: drive.departmentPublishedAt,
      createdAt: drive.createdAt,
      departmentId: student.departmentId,
      ruleCount: drive.eligibilityRules.length,
    }));
}

/**
 * Reconcile inside the caller's transaction. The caller must already hold the
 * student lock ({@link lockStudent}); this never takes it, so it composes
 * with the issuance and application transactions.
 */
export async function reconcileStudentBansInTx(
  tx: Db,
  studentId: string,
  now: Date = new Date()
): Promise<ReconcileResult> {
  const bans = await loadBanStates(tx, studentId);
  if (!bans.some((ban) => !ban.waivedAt)) return { bans, appended: 0 };

  const qualifying = await loadQualifyingDrives(tx, studentId, now);
  const plan = planAllocation(bans, qualifying);
  if (plan.rows.length === 0 && plan.banUpdates.length === 0) return { bans, appended: 0 };

  const byDrive = new Map(
    (qualifying as (QualifyingDrive & { departmentId: string; ruleCount: number })[]).map(
      (drive) => [drive.masterDriveId, drive]
    )
  );

  if (plan.rows.length > 0) {
    await tx.studentDriveBanOpportunity.createMany({
      data: plan.rows.map((row) => {
        const source = byDrive.get(row.masterDriveId);
        return {
          banId: row.banId,
          masterDriveId: row.masterDriveId,
          departmentDriveConfigId: row.departmentDriveConfigId,
          sequence: row.sequence,
          discoveredAt: now,
          // Why it counted — small, versioned, and never the application
          // snapshot's content.
          eligibilityEvidence: {
            v: EVIDENCE_VERSION,
            departmentId: source?.departmentId ?? null,
            qualifiedAt: now.toISOString(),
            departmentPublishedAt: source?.departmentPublishedAt?.toISOString() ?? null,
            ruleCount: source?.ruleCount ?? 0,
            basis: "ELIGIBLE_AND_OPEN_NOT_APPLIED",
          },
        };
      }),
    });
  }

  for (const update of plan.banUpdates) {
    const current = bans.find((ban) => ban.id === update.banId)!;
    await tx.studentDriveBan.update({
      where: { id: update.banId },
      data: {
        nextSequence: update.nextSequence,
        ...(update.completed && !current.allocationCompletedAt
          ? { allocationCompletedAt: now }
          : {}),
      },
    });
  }

  return { bans: await loadBanStates(tx, studentId), appended: plan.rows.length };
}

/**
 * Reconcile in a transaction of its own, under the student lock. Cheap for the
 * common case: a student with no unwaived ban costs one indexed count and no
 * lock at all.
 */
export async function reconcileStudentBans(
  studentId: string,
  now: Date = new Date()
): Promise<BanState[]> {
  const unwaived = await prisma.studentDriveBan.count({
    where: { studentId, waivedAt: null },
  });
  if (unwaived === 0) return [];

  return prisma.$transaction(async (tx) => {
    await lockStudent(tx, studentId);
    const { bans } = await reconcileStudentBansInTx(tx, studentId, now);
    return bans;
  }, BAN_TRANSACTION_OPTIONS);
}

/**
 * For read paths (drive list, detail, dashboard): reconcile, then return a
 * function answering "is this drive restricted?". A failed reconciliation is
 * logged and falls back to the ledger as it stands — the application gate
 * reconciles again inside its own transaction, so this can never open a gap.
 */
export async function getApplicationRestrictions(studentId: string): Promise<{
  bans: BanState[];
  restrictionFor: (masterDriveId: string) => DriveRestriction | null;
}> {
  let bans: BanState[] = [];
  try {
    bans = await reconcileStudentBans(studentId);
  } catch (error) {
    logSafeError("Ban reconciliation on read failed:", error);
    bans = await loadBanStates(prisma, studentId).catch(() => []);
  }
  return { bans, restrictionFor: (driveId) => restrictionForDrive(bans, driveId) };
}
