"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthorizationError, requireDepartmentAdmin } from "@/lib/auth";
import { createAuditLogInTransaction, AuditAction, AuditEntityType } from "@/lib/audit";
import { deliverNotification } from "@/lib/notifications";
import { logSafeError, safeClientError } from "@/lib/security/safe-errors";
import { limitAction, RateLimitError } from "@/lib/security/rate-limit";
import { INSTITUTION_SETTINGS_ID } from "@/features/settings/queries/get-settings";
import { issueBanSchema, type IssueBanInput } from "../schemas/ban";
import { BAN_TRANSACTION_OPTIONS, lockBanPolicy, lockStudent } from "../domain/locks";
import { reconcileStudentBans } from "../domain/reconcile-opportunities";
import { restrictionNotice } from "../domain/notices";

export type IssueBanErrorCode =
  | "INVALID"
  | "DENIED"
  | "NOT_FOUND"
  | "ALREADY_REVOKED"
  | "OTHER_ACTIVE_PLACEMENTS"
  | "ALLOCATING_EXISTS"
  | "POLICY_CHANGED"
  | "POLICY_UNAVAILABLE"
  | "FAILED";

export type IssueBanResult =
  | {
      success: true;
      banId: string;
      /** The count copied from the policy when the ban committed. */
      targetCount: number;
      /** A retry of a request that already succeeded. */
      duplicate: boolean;
      /** Allocation of current drives will complete on the next check. */
      reconciliationPending: boolean;
    }
  | {
      success: false;
      code: IssueBanErrorCode;
      error: string;
      /** POLICY_CHANGED: the policy now in force, to show and re-confirm. */
      policy?: { count: number; version: number };
      /** OTHER_ACTIVE_PLACEMENTS: what still keeps the student placed. */
      otherPlacements?: { companyName: string; roleName: string }[];
    };

class Refusal extends Error {
  constructor(readonly result: Extract<IssueBanResult, { success: false }>) {
    super(result.code);
  }
}

const refuse = (
  code: IssueBanErrorCode,
  error: string,
  extra: Partial<Extract<IssueBanResult, { success: false }>> = {}
): never => {
  throw new Refusal({ success: false, code, error, ...extra });
};

const NOT_FOUND = "Placement not found for a student in your department.";

/**
 * Record that a student rejected a specific offer, withdraw that placement,
 * and restrict their applications to the next N eligible opportunities.
 *
 * Authorization: an ACTIVE department admin of an active department, for a
 * student currently in *their* department — both decided from the session and
 * the database, never the request. The Super Admin has no issue control in
 * version 1 (plan §7.4). The request carries no count: N is copied from the
 * institution policy inside the transaction, and if the policy changed since
 * the admin's dialog showed it, nothing happens and POLICY_CHANGED returns
 * the new count to review.
 *
 * Atomic: the placement revocation (classified STUDENT_OFFER_REJECTION), the
 * ban, both audit rows and both notifications commit together or not at all.
 * Allocation of the drives open right now runs straight after; if it fails,
 * the ban still stands and the application gate allocates before admitting
 * anything, so there is no window in which a restricted drive can be applied
 * to.
 */
export async function rejectOfferAndBan(input: IssueBanInput): Promise<IssueBanResult> {
  try {
    let auth;
    try {
      auth = await requireDepartmentAdmin();
    } catch (error) {
      if (error instanceof AuthorizationError) {
        return { success: false, code: "DENIED", error: safeClientError(error).message };
      }
      throw error;
    }
    const { user } = auth;
    await limitAction("banWrite", user.id, auth.department.id);

    const validated = issueBanSchema.safeParse(input);
    if (!validated.success) {
      return {
        success: false,
        code: "INVALID",
        error: validated.error.errors[0]?.message ?? "Invalid request",
      };
    }
    const { placementId, reason, policyVersion, operationKey } = validated.data;

    // Which student the placement belongs to, so the right row can be locked.
    const target = await prisma.studentPlacement.findUnique({
      where: { id: placementId },
      select: { studentId: true },
    });
    if (!target) return { success: false, code: "NOT_FOUND", error: NOT_FOUND };

    const outcome = await prisma.$transaction(async (tx) => {
      // Lock order: policy (shared), then the student.
      await lockBanPolicy(tx, "share");
      await lockStudent(tx, target.studentId);

      // Authorization again, inside the lock: a department admin disabled or
      // moved a moment ago must not complete this.
      const admin = await tx.departmentAdmin.findUnique({
        where: { userId: user.id },
        select: {
          status: true,
          departmentId: true,
          department: { select: { isActive: true, code: true, name: true } },
        },
      });
      if (!admin || admin.status !== "ACTIVE" || !admin.department.isActive) {
        refuse("DENIED", "Your department admin access is not active.");
      }

      const placement = await tx.studentPlacement.findUnique({
        where: { id: placementId },
        select: {
          id: true,
          revokedAt: true,
          companyName: true,
          roleName: true,
          student: {
            select: { id: true, name: true, userId: true, departmentId: true },
          },
        },
      });
      // Not found and not yours read the same, so ids cannot be probed and a
      // retry never discloses another department's ban.
      if (!placement || placement.student.departmentId !== admin!.departmentId) {
        refuse("NOT_FOUND", NOT_FOUND);
      }
      const student = placement!.student;

      // A retry of a request that already succeeded returns that result.
      const existing = await tx.studentDriveBan.findFirst({
        where: { OR: [{ sourcePlacementId: placementId }, { operationKey }] },
        select: { id: true, originalTargetCount: true, studentId: true, issuedDepartmentId: true },
      });
      if (existing) {
        if (existing.studentId !== student.id || existing.issuedDepartmentId !== admin!.departmentId) {
          refuse("NOT_FOUND", NOT_FOUND);
        }
        return { duplicate: true as const, banId: existing.id, targetCount: existing.originalTargetCount };
      }

      if (placement!.revokedAt) {
        refuse(
          "ALREADY_REVOKED",
          "This placement has already been withdrawn. An offer rejection can only be recorded on an active placement."
        );
      }

      // Another active placement keeps the student placed: returning them to
      // unplaced would be wrong. Each genuine rejection is handled on its own.
      const others = await tx.studentPlacement.findMany({
        where: { studentId: student.id, revokedAt: null, id: { not: placementId } },
        select: { companyName: true, roleName: true },
      });
      if (others.length > 0) {
        refuse(
          "OTHER_ACTIVE_PLACEMENTS",
          "The student holds another active placement and would stay placed. Resolve each placement separately.",
          { otherPlacements: others }
        );
      }

      // A ban still allocating is never silently stacked on.
      const allocating = await tx.studentDriveBan.findFirst({
        where: { studentId: student.id, waivedAt: null, allocationCompletedAt: null },
        select: { id: true },
      });
      if (allocating) {
        refuse(
          "ALLOCATING_EXISTS",
          "This student already has a restriction that is still being allocated. Ask the Super Admin to adjust it instead of issuing another."
        );
      }

      // The authoritative count, under the policy lock. No fallback: a missing
      // policy fails issuance rather than inventing a count.
      const policy = await tx.institutionSettings.findUnique({
        where: { id: INSTITUTION_SETTINGS_ID },
        select: {
          defaultOfferRejectionBanCount: true,
          banPolicyVersion: true,
          banPolicyUpdatedAt: true,
        },
      });
      if (!policy) {
        refuse("POLICY_UNAVAILABLE", "The institution's ban policy could not be read. Nothing was changed.");
      }
      if (policy!.banPolicyVersion !== policyVersion) {
        refuse(
          "POLICY_CHANGED",
          "The Super Admin changed the ban policy while this dialog was open. Review the new count and confirm again.",
          {
            policy: {
              count: policy!.defaultOfferRejectionBanCount,
              version: policy!.banPolicyVersion,
            },
          }
        );
      }
      const count = policy!.defaultOfferRejectionBanCount;
      const now = new Date();

      // Withdraw the placement, classified, in the same statement guarded on
      // still being active (the trigger also refuses a second revocation).
      const revoked = await tx.studentPlacement.updateMany({
        where: { id: placementId, revokedAt: null },
        data: {
          revokedAt: now,
          revokedById: user.id,
          revokeReason: reason,
          revocationKind: "STUDENT_OFFER_REJECTION",
        },
      });
      if (revoked.count !== 1) {
        refuse("ALREADY_REVOKED", "This placement has already been withdrawn.");
      }
      // The student's standing changed: queue drive discovery for them, the
      // same durable job a correction revoke queues (package policy worker).
      await tx.packageReconciliationJob.create({ data: { key: `revocation:${placementId}` } });

      const ban = await tx.studentDriveBan.create({
        data: {
          studentId: student.id,
          sourcePlacementId: placementId,
          issuedDepartmentId: admin!.departmentId,
          createdById: user.id,
          reason,
          originalTargetCount: count,
          effectiveTargetCount: count,
          policyVersionAtIssue: policy!.banPolicyVersion,
          policyUpdatedAtAtIssue: policy!.banPolicyUpdatedAt,
          operationKey,
          // N = 0 withdraws the offer without restriction; the zero-count
          // record is kept as the explicit decision.
          allocationCompletedAt: count === 0 ? now : null,
        },
        select: { id: true },
      });

      await createAuditLogInTransaction(
        tx,
        {
          action: AuditAction.REVOKE,
          entityType: AuditEntityType.STUDENT_PLACEMENT,
          entityId: placementId,
          metadata: {
            studentId: student.id,
            companyName: placement!.companyName,
            kind: "STUDENT_OFFER_REJECTION",
            banId: ban.id,
          },
        },
        user.id
      );
      await createAuditLogInTransaction(
        tx,
        {
          action: AuditAction.ISSUE_BAN,
          entityType: AuditEntityType.STUDENT_DRIVE_BAN,
          entityId: ban.id,
          metadata: {
            studentId: student.id,
            sourcePlacementId: placementId,
            departmentCode: admin!.department.code,
            companyName: placement!.companyName,
            targetCount: count,
            policyVersion: policy!.banPolicyVersion,
          },
        },
        user.id
      );

      // The mandatory notice, and the Super Admin's oversight note — written
      // with the ban so neither can exist without the other.
      if (student.userId) {
        const notice = restrictionNotice({
          kind: "ISSUED",
          companyName: placement!.companyName,
          roleName: placement!.roleName,
          count,
          reason,
          issuerName: user.name ?? "Your department admin",
        });
        await deliverNotification(tx, {
          event: "APPLICATION_RESTRICTION",
          role: "STUDENT",
          recipients: [{ userId: student.userId }],
          content: { ...notice, actionUrl: "/student-dashboard/drives" },
          dedupeKey: `ban-issued:${ban.id}`,
          resourceType: "StudentDriveBan",
          resourceId: ban.id,
        });
      }
      const supers = await tx.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { id: true } });
      if (supers.length > 0) {
        await deliverNotification(tx, {
          event: "OFFER_REJECTION_BAN_ISSUED",
          role: "SUPER_ADMIN",
          recipients: supers.map((admin) => ({ userId: admin.id })),
          content: {
            title: `Offer rejection recorded — ${admin!.department.code}`,
            message: `${user.name ?? "A department admin"} (${admin!.department.name}) recorded that ${student.name} rejected the offer from ${placement!.companyName}. Restriction: the next ${count} eligible drive${count === 1 ? "" : "s"}, under the current policy.`,
            actionUrl: "/super-admin-dashboard/students",
          },
          dedupeKey: `ban-issued:${ban.id}`,
          resourceType: "StudentDriveBan",
          resourceId: ban.id,
        });
      }

      return { duplicate: false as const, banId: ban.id, targetCount: count, studentId: student.id };
    }, BAN_TRANSACTION_OPTIONS);

    // Allocate the drives open right now. Outside the issuance transaction on
    // purpose: a failure here leaves a pending allocation, never a gap — the
    // application gate reconciles under the same lock before admitting.
    let reconciliationPending = false;
    if (!outcome.duplicate) {
      try {
        await reconcileStudentBans(outcome.studentId);
      } catch (error) {
        reconciliationPending = true;
        logSafeError("Post-issue ban reconciliation failed:", error);
      }
    }

    revalidatePath("/admin-dashboard/students");
    revalidatePath("/admin-dashboard");
    revalidatePath("/super-admin-dashboard/students");
    revalidatePath("/student-dashboard");
    revalidatePath("/student-dashboard/drives");

    return {
      success: true,
      banId: outcome.banId,
      targetCount: outcome.targetCount,
      duplicate: outcome.duplicate,
      reconciliationPending,
    };
  } catch (error) {
    if (error instanceof Refusal) return error.result;
    if (error instanceof RateLimitError) {
      return { success: false, code: "DENIED", error: safeClientError(error).message };
    }
    if (error instanceof AuthorizationError) {
      return { success: false, code: "DENIED", error: safeClientError(error).message };
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return {
        success: false,
        code: "ALLOCATING_EXISTS",
        error: "Another restriction was recorded for this student at the same moment. Reload and review.",
      };
    }
    logSafeError("Issue offer-rejection ban failed:", error);
    return { success: false, code: "FAILED", error: "The ban could not be recorded. Nothing was changed." };
  }
}
