"use server";

import { prisma } from "@/lib/prisma";
import { AuthorizationError, getActiveDepartmentAdmin, requireAuth } from "@/lib/auth";
import { readBanPolicy, type BanPolicyView } from "./ban-policy";
import { reconcileStudentBans } from "../domain/reconcile-opportunities";
import { summarizeBan, type BanSummary } from "../domain/ban-policy";
import { logSafeError } from "@/lib/security/safe-errors";
import { limitAction } from "@/lib/security/rate-limit";

export interface StudentBanView extends BanSummary {
  version: number;
  createdAt: Date;
  reason: string;
  originalTargetCount: number;
  policyVersionAtIssue: number;
  companyName: string;
  roleName: string;
  departmentCode: string;
  issuedBy: string | null;
  waivedAt: Date | null;
  waivedBy: string | null;
  waiverReason: string | null;
  opportunities: {
    sequence: number;
    restricted: boolean;
    companyName: string;
    roleName: string;
    discoveredAt: Date;
  }[];
  adjustments: {
    action: "ADJUST" | "WAIVE";
    previousTarget: number;
    newTarget: number;
    reason: string;
    actor: string | null;
    createdAt: Date;
  }[];
}

export interface StudentBansResult {
  policy: BanPolicyView | null;
  bans: StudentBanView[];
  /** What the viewer may do — the server enforces the same rules again. */
  capabilities: { canIssueBan: boolean; canAdjustBan: boolean; canWaiveBan: boolean };
}

const who = (user: { name: string | null; email: string } | null) =>
  user ? user.name ?? user.email : null;

/**
 * One student's offer-rejection bans with their ledgers and history.
 *
 * Authorization, from the session (execution plan §7.4):
 *  - DEPT_ADMIN: a student of their own department — may issue, may not
 *    adjust or waive.
 *  - SUPER_ADMIN: any student — may adjust and waive, has no issue control.
 *  - STUDENT: their own record, read-only.
 * Anything else, or another department's student, reads as not found.
 */
export async function getStudentBans(studentId: string): Promise<StudentBansResult> {
  const user = await requireAuth();
  // Admins open this per student from a list; bound rapid scanning.
  if (user.role !== "STUDENT") await limitAction("expensiveQuery", user.id);
  if (typeof studentId !== "string" || studentId.length === 0 || studentId.length > 64) {
    throw new AuthorizationError("Student not found");
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { userId: true, departmentId: true },
  });
  const denied = new AuthorizationError("Student not found");
  if (!student) throw denied;

  let capabilities = { canIssueBan: false, canAdjustBan: false, canWaiveBan: false };
  if (user.role === "STUDENT") {
    if (student.userId !== user.id) throw denied;
  } else if (user.role === "DEPT_ADMIN") {
    const admin = await getActiveDepartmentAdmin(user.id);
    if (!admin || admin.departmentId !== student.departmentId) throw denied;
    capabilities = { canIssueBan: true, canAdjustBan: false, canWaiveBan: false };
  } else if (user.role === "SUPER_ADMIN") {
    capabilities = { canIssueBan: false, canAdjustBan: true, canWaiveBan: true };
  } else {
    throw denied;
  }

  // Bring the ledger up to date before showing it (cheap when no ban exists).
  await reconcileStudentBans(studentId).catch((error) =>
    logSafeError("Ban reconciliation before history read failed:", error)
  );

  const [policy, rows] = await Promise.all([
    user.role === "STUDENT" ? Promise.resolve(null) : readBanPolicy(),
    prisma.studentDriveBan.findMany({
      where: { studentId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        createdAt: true,
        reason: true,
        version: true,
        originalTargetCount: true,
        effectiveTargetCount: true,
        policyVersionAtIssue: true,
        nextSequence: true,
        allocationCompletedAt: true,
        waivedAt: true,
        waiverReason: true,
        sourcePlacement: { select: { companyName: true, roleName: true } },
        issuedDepartment: { select: { code: true } },
        createdBy: { select: { name: true, email: true } },
        waivedBy: { select: { name: true, email: true } },
        opportunities: {
          orderBy: { sequence: "asc" },
          select: {
            masterDriveId: true,
            sequence: true,
            discoveredAt: true,
            masterDrive: { select: { companyName: true, roleName: true } },
          },
        },
        adjustments: {
          orderBy: { createdAt: "asc" },
          select: {
            action: true,
            previousTarget: true,
            newTarget: true,
            reason: true,
            createdAt: true,
            actor: { select: { name: true, email: true } },
          },
        },
      },
    }),
  ]);

  // A student sees names, never an admin's email address.
  const shown = (person: { name: string | null; email: string } | null, fallback: string) =>
    user.role === "STUDENT" ? person?.name ?? fallback : who(person);

  return {
    policy,
    capabilities,
    bans: rows.map((row) => ({
      ...summarizeBan(row),
      version: row.version,
      createdAt: row.createdAt,
      reason: row.reason,
      originalTargetCount: row.originalTargetCount,
      policyVersionAtIssue: row.policyVersionAtIssue,
      companyName: row.sourcePlacement.companyName,
      roleName: row.sourcePlacement.roleName,
      departmentCode: row.issuedDepartment.code,
      issuedBy: shown(row.createdBy, "Your department admin"),
      waivedAt: row.waivedAt,
      waivedBy: shown(row.waivedBy, "The Super Admin"),
      waiverReason: row.waiverReason,
      opportunities: row.opportunities.map((opportunity) => ({
        sequence: opportunity.sequence,
        restricted: !row.waivedAt && opportunity.sequence <= row.effectiveTargetCount,
        companyName: opportunity.masterDrive.companyName,
        roleName: opportunity.masterDrive.roleName,
        discoveredAt: opportunity.discoveredAt,
      })),
      adjustments: row.adjustments.map((adjustment) => ({
        action: adjustment.action,
        previousTarget: adjustment.previousTarget,
        newTarget: adjustment.newTarget,
        reason: adjustment.reason,
        actor: shown(adjustment.actor, "The Super Admin"),
        createdAt: adjustment.createdAt,
      })),
    })),
  };
}
