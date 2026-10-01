"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AuthorizationError, requireSuperAdmin } from "@/lib/auth";
import { createAuditLogInTransaction, AuditAction, AuditEntityType } from "@/lib/audit";
import { deliverNotification } from "@/lib/notifications";
import { logSafeError, safeClientError } from "@/lib/security/safe-errors";
import { limitAction, RateLimitError } from "@/lib/security/rate-limit";
import { INSTITUTION_SETTINGS_ID } from "@/features/settings/queries/get-settings";
import {
  adjustBanSchema,
  saveBanPolicySchema,
  waiveBanSchema,
  type AdjustBanInput,
  type SaveBanPolicyInput,
  type WaiveBanInput,
} from "../schemas/ban";
import { checkTargetChange, remainingToAllocate, type BanState } from "../domain/ban-policy";
import { BAN_TRANSACTION_OPTIONS, lockBan, lockBanPolicy, lockStudent } from "../domain/locks";
import { reconcileStudentBans } from "../domain/reconcile-opportunities";
import { restrictionNotice } from "../domain/notices";

/**
 * The Super Admin's controls over offer-rejection bans: the institution
 * default for future bans, and explicit, audited exceptions to one ban.
 *
 * Authorization: SUPER_ADMIN on every action, from the session — a department
 * admin cannot call any of these successfully, whatever the payload. Every
 * mutation takes a reason, is checked against the version the admin saw, and
 * writes history (StudentDriveBanAdjustment, the audit log) in the same
 * transaction as the change.
 */

export type ManageBanResult =
  | { success: true; version: number }
  | { success: false; error: string; code?: "STALE" | "INVALID" | "DENIED" | "NOT_FOUND" | "REFUSED" | "FAILED" };

function revalidateBanViews() {
  revalidatePath("/super-admin-dashboard/students");
  revalidatePath("/super-admin-dashboard/settings");
  revalidatePath("/admin-dashboard/students");
  revalidatePath("/admin-dashboard/settings");
  revalidatePath("/student-dashboard");
  revalidatePath("/student-dashboard/drives");
}

class Refusal extends Error {
  constructor(readonly result: Extract<ManageBanResult, { success: false }>) {
    super(result.error);
  }
}
const refuse = (code: NonNullable<Extract<ManageBanResult, { success: false }>["code"]>, error: string): never => {
  throw new Refusal({ success: false, code, error });
};

async function authorize(): Promise<{ id: string; name: string | null }> {
  const user = await requireSuperAdmin();
  await limitAction("banWrite", user.id);
  return { id: user.id, name: user.name };
}

function failure(error: unknown, label: string): ManageBanResult {
  if (error instanceof Refusal) return error.result;
  if (error instanceof RateLimitError) {
    return { success: false, code: "DENIED", error: safeClientError(error).message };
  }
  if (error instanceof AuthorizationError) {
    return { success: false, code: "DENIED", error: safeClientError(error).message };
  }
  logSafeError(label, error);
  return { success: false, code: "FAILED", error: "The change could not be saved. Nothing was changed." };
}

const BAN_FOR_EDIT = {
  id: true,
  studentId: true,
  createdAt: true,
  effectiveTargetCount: true,
  nextSequence: true,
  allocationCompletedAt: true,
  waivedAt: true,
  version: true,
  opportunities: { select: { masterDriveId: true, sequence: true } },
  student: { select: { userId: true, name: true } },
} as const;

/** Change one ban's N — an explicit exception, never a policy change. */
export async function adjustBan(input: AdjustBanInput): Promise<ManageBanResult> {
  try {
    const actor = await authorize();
    const validated = adjustBanSchema.safeParse(input);
    if (!validated.success) {
      return { success: false, code: "INVALID", error: validated.error.errors[0]?.message ?? "Invalid input" };
    }
    const { banId, newTarget, reason, expectedVersion } = validated.data;

    const owner = await prisma.studentDriveBan.findUnique({ where: { id: banId }, select: { studentId: true } });
    if (!owner) return { success: false, code: "NOT_FOUND", error: "Restriction not found." };

    const result = await prisma.$transaction(async (tx) => {
      await lockStudent(tx, owner.studentId);
      await lockBan(tx, banId);
      const ban = await tx.studentDriveBan.findUnique({ where: { id: banId }, select: BAN_FOR_EDIT });
      if (!ban) refuse("NOT_FOUND", "Restriction not found.");
      if (ban!.version !== expectedVersion) {
        refuse("STALE", "This restriction changed since you opened it. Reload and review.");
      }

      const state: BanState = ban!;
      const check = checkTargetChange(state, newTarget);
      if (!check.ok) {
        refuse(
          "REFUSED",
          {
            WAIVED: "A waived restriction cannot be changed.",
            OUT_OF_RANGE: "Enter a whole number from 0 to 100.",
            UNCHANGED: "That is already the count.",
            ADMISSION_BEGUN:
              "The count cannot be increased: the student has already been admitted to a later drive, and that is never taken back.",
          }[check.reason]
        );
      }

      // Raising N re-opens allocation — refused if another ban is already
      // allocating for this student (never two at once).
      const next: BanState = { ...state, effectiveTargetCount: newTarget };
      const reopens = remainingToAllocate(next) > 0;
      if (reopens && state.allocationCompletedAt) {
        const other = await tx.studentDriveBan.findFirst({
          where: { studentId: owner.studentId, waivedAt: null, allocationCompletedAt: null, id: { not: banId } },
          select: { id: true },
        });
        if (other) refuse("REFUSED", "Another restriction for this student is still allocating. Adjust that one first.");
      }

      const now = new Date();
      await tx.studentDriveBan.update({
        where: { id: banId },
        data: {
          effectiveTargetCount: newTarget,
          version: { increment: 1 },
          allocationCompletedAt: reopens ? null : state.allocationCompletedAt ?? now,
        },
      });
      await tx.studentDriveBanAdjustment.create({
        data: {
          banId,
          action: "ADJUST",
          previousTarget: state.effectiveTargetCount,
          newTarget,
          actorId: actor.id,
          reason,
          priorVersion: ban!.version,
        },
      });
      await createAuditLogInTransaction(
        tx,
        {
          action: AuditAction.ADJUST,
          entityType: AuditEntityType.STUDENT_DRIVE_BAN,
          entityId: banId,
          metadata: { studentId: owner.studentId, previousTarget: state.effectiveTargetCount, newTarget, reason },
        },
        actor.id
      );
      if (ban!.student.userId) {
        await deliverNotification(tx, {
          event: "APPLICATION_RESTRICTION",
          role: "STUDENT",
          recipients: [{ userId: ban!.student.userId }],
          content: {
            ...restrictionNotice({ kind: "ADJUSTED", previous: state.effectiveTargetCount, next: newTarget, reason }),
            actionUrl: "/student-dashboard/drives",
          },
          dedupeKey: `ban-adjusted:${banId}:${ban!.version}`,
          resourceType: "StudentDriveBan",
          resourceId: banId,
        });
      }
      return ban!.version + 1;
    }, BAN_TRANSACTION_OPTIONS);

    await reconcileStudentBans(owner.studentId).catch((error) =>
      logSafeError("Post-adjust ban reconciliation failed:", error)
    );
    revalidateBanViews();
    return { success: true, version: result };
  } catch (error) {
    return failure(error, "Adjust ban failed:");
  }
}

/** Lift one ban. History — the ledger, the rejection, the adjustments — stays. */
export async function waiveBan(input: WaiveBanInput): Promise<ManageBanResult> {
  try {
    const actor = await authorize();
    const validated = waiveBanSchema.safeParse(input);
    if (!validated.success) {
      return { success: false, code: "INVALID", error: validated.error.errors[0]?.message ?? "Invalid input" };
    }
    const { banId, reason, expectedVersion } = validated.data;

    const owner = await prisma.studentDriveBan.findUnique({ where: { id: banId }, select: { studentId: true } });
    if (!owner) return { success: false, code: "NOT_FOUND", error: "Restriction not found." };

    const version = await prisma.$transaction(async (tx) => {
      await lockStudent(tx, owner.studentId);
      await lockBan(tx, banId);
      const ban = await tx.studentDriveBan.findUnique({ where: { id: banId }, select: BAN_FOR_EDIT });
      if (!ban) refuse("NOT_FOUND", "Restriction not found.");
      if (ban!.version !== expectedVersion) {
        refuse("STALE", "This restriction changed since you opened it. Reload and review.");
      }
      if (ban!.waivedAt) refuse("REFUSED", "This restriction has already been waived.");

      const now = new Date();
      await tx.studentDriveBan.update({
        where: { id: banId },
        data: { waivedAt: now, waivedById: actor.id, waiverReason: reason, version: { increment: 1 } },
      });
      await tx.studentDriveBanAdjustment.create({
        data: {
          banId,
          action: "WAIVE",
          previousTarget: ban!.effectiveTargetCount,
          newTarget: ban!.effectiveTargetCount,
          actorId: actor.id,
          reason,
          priorVersion: ban!.version,
        },
      });
      await createAuditLogInTransaction(
        tx,
        {
          action: AuditAction.WAIVE,
          entityType: AuditEntityType.STUDENT_DRIVE_BAN,
          entityId: banId,
          metadata: { studentId: owner.studentId, target: ban!.effectiveTargetCount, reason },
        },
        actor.id
      );
      if (ban!.student.userId) {
        await deliverNotification(tx, {
          event: "APPLICATION_RESTRICTION",
          role: "STUDENT",
          recipients: [{ userId: ban!.student.userId }],
          content: { ...restrictionNotice({ kind: "WAIVED", reason }), actionUrl: "/student-dashboard/drives" },
          dedupeKey: `ban-waived:${banId}`,
          resourceType: "StudentDriveBan",
          resourceId: banId,
        });
      }
      return ban!.version + 1;
    }, BAN_TRANSACTION_OPTIONS);

    revalidateBanViews();
    return { success: true, version };
  } catch (error) {
    return failure(error, "Waive ban failed:");
  }
}

/**
 * The institution default N for bans issued after this save. Existing bans
 * keep the count they were issued with. Guarded by `banPolicyVersion`, so two
 * Super Admins cannot overwrite each other unknowingly, and serialized against
 * issuance by the settings-row lock.
 */
export async function saveBanPolicy(input: SaveBanPolicyInput): Promise<ManageBanResult> {
  try {
    const actor = await authorize();
    const validated = saveBanPolicySchema.safeParse(input);
    if (!validated.success) {
      return { success: false, code: "INVALID", error: validated.error.errors[0]?.message ?? "Invalid input" };
    }
    const { count, expectedVersion } = validated.data;

    const version = await prisma.$transaction(async (tx) => {
      // The singleton row exists after migration; create it if a fresh
      // database lacks it, then lock it for the save.
      await tx.institutionSettings.upsert({
        where: { id: INSTITUTION_SETTINGS_ID },
        create: { id: INSTITUTION_SETTINGS_ID },
        update: {},
      });
      await lockBanPolicy(tx, "update");
      const current = await tx.institutionSettings.findUniqueOrThrow({
        where: { id: INSTITUTION_SETTINGS_ID },
        select: { defaultOfferRejectionBanCount: true, banPolicyVersion: true },
      });
      if (current.banPolicyVersion !== expectedVersion) {
        refuse("STALE", "The policy was changed by someone else since you opened it. Reload and review.");
      }
      if (current.defaultOfferRejectionBanCount === count) {
        refuse("REFUSED", "That is already the current count.");
      }
      const updated = await tx.institutionSettings.update({
        where: { id: INSTITUTION_SETTINGS_ID },
        data: {
          defaultOfferRejectionBanCount: count,
          banPolicyVersion: { increment: 1 },
          banPolicyUpdatedAt: new Date(),
          banPolicyUpdatedById: actor.id,
        },
        select: { banPolicyVersion: true },
      });
      await createAuditLogInTransaction(
        tx,
        {
          action: AuditAction.UPDATE,
          entityType: AuditEntityType.BAN_POLICY,
          entityId: INSTITUTION_SETTINGS_ID,
          metadata: {
            previousCount: current.defaultOfferRejectionBanCount,
            newCount: count,
            version: updated.banPolicyVersion,
          },
        },
        actor.id
      );
      return updated.banPolicyVersion;
    }, BAN_TRANSACTION_OPTIONS);

    revalidateBanViews();
    return { success: true, version };
  } catch (error) {
    return failure(error, "Save ban policy failed:");
  }
}
