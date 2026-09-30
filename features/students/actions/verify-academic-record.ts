"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireDepartmentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createAuditLogInTransaction, AuditAction, AuditEntityType } from "@/lib/audit";
import { logSafeError, safeClientError } from "@/lib/security/safe-errors";

const inputSchema = z.object({
  studentId: z.string().cuid(),
  expectedVersion: z.number().int().positive(),
  decision: z.enum(["VERIFY", "REJECT"]),
});

const storedScoresSchema = z.object({
  currentCGPA: z.number().finite().min(0).max(10).nullable(),
  activeBacklogs: z.number().int().min(0),
  pastBacklogCount: z.number().int().min(0),
  tenthPercentage: z.number().finite().min(0).max(100),
  twelfthPercentage: z.number().finite().min(0).max(100).nullable(),
  diplomaPercentage: z.number().finite().min(0).max(100).nullable(),
  currentSemester: z.number().int().min(1).max(8),
});

type Result =
  | { success: true; status: "VERIFIED" | "REJECTED" }
  | { success: false; error: string; code: "VALIDATION_ERROR" | "NOT_AUTHORIZED" | "CONFLICT" | "INTERNAL_ERROR" };

const scores = (academic: {
  currentCGPA: number | null; activeBacklogs: number; pastBacklogCount: number;
  tenthPercentage: number; twelfthPercentage: number | null;
  diplomaPercentage: number | null; currentSemester: number;
}) => ({
  currentCGPA: academic.currentCGPA,
  activeBacklogs: academic.activeBacklogs,
  pastBacklogCount: academic.pastBacklogCount,
  tenthPercentage: academic.tenthPercentage,
  twelfthPercentage: academic.twelfthPercentage,
  diplomaPercentage: academic.diplomaPercentage,
  currentSemester: academic.currentSemester,
});

/** Department-scoped attestation of the exact student-entered version. */
export async function reviewAcademicRecord(raw: unknown): Promise<Result> {
  const input = inputSchema.safeParse(raw);
  if (!input.success) return { success: false, error: "Invalid review request.", code: "VALIDATION_ERROR" };

  try {
    const { user, department } = await requireDepartmentAdmin();
    const result = await prisma.$transaction(async (tx): Promise<Result> => {
      const academic = await tx.studentAcademic.findFirst({
        where: { studentId: input.data.studentId, student: { departmentId: department.id } },
      });
      // Missing and another department are deliberately indistinguishable.
      if (!academic) return { success: false, error: "Academic record not available.", code: "NOT_AUTHORIZED" };
      if (academic.version !== input.data.expectedVersion) {
        return { success: false, error: "Academic details changed. Reload before reviewing.", code: "CONFLICT" };
      }
      if (!storedScoresSchema.safeParse(scores(academic)).success) {
        return { success: false, error: "Academic values need correction before review.", code: "VALIDATION_ERROR" };
      }
      if (input.data.decision === "VERIFY" && academic.verificationStatus === "VERIFIED" && academic.verifiedVersion === academic.version) {
        return { success: true, status: "VERIFIED" };
      }

      const status = input.data.decision === "VERIFY" ? "VERIFIED" : "REJECTED";
      const now = new Date();
      const updated = await tx.studentAcademic.updateMany({
        where: {
          id: academic.id,
          version: academic.version,
          verificationStatus: academic.verificationStatus,
        },
        data: status === "VERIFIED" ? {
          verificationStatus: "VERIFIED",
          dataSource: "ADMIN_ATTESTATION",
          verifiedVersion: academic.version,
          verifiedAcademicValues: scores(academic),
          verifiedAt: now,
          verifiedById: user.id,
        } : {
          verificationStatus: "REJECTED",
          dataSource: "STUDENT_SELF_REPORT",
          verifiedVersion: null,
          verifiedAt: null,
          verifiedById: null,
        },
      });
      if (updated.count !== 1) {
        return { success: false, error: "Academic details changed. Reload before reviewing.", code: "CONFLICT" };
      }
      await tx.semesterMark.updateMany({
        where: { studentId: academic.studentId },
        data: { isVerified: status === "VERIFIED" },
      });

      await createAuditLogInTransaction(tx, {
        action: status === "VERIFIED" ? AuditAction.VERIFY : AuditAction.REJECT,
        entityType: AuditEntityType.STUDENT_ACADEMIC,
        entityId: academic.studentId,
        metadata: {
          verificationAction: input.data.decision,
          oldStatus: academic.verificationStatus,
          newStatus: status,
          oldSource: academic.dataSource,
          newSource: status === "VERIFIED" ? "ADMIN_ATTESTATION" : "STUDENT_SELF_REPORT",
          version: academic.version,
          old: scores(academic),
          new: scores(academic),
        },
      }, user.id);
      return { success: true, status };
    });

    if (result.success) {
      revalidatePath("/admin-dashboard/students");
      revalidatePath("/student-dashboard/drives");
    }
    return result;
  } catch (error) {
    logSafeError("Academic review failed", error);
    const safe = safeClientError(error);
    return { success: false, error: safe.message, code: safe.code === "NOT_AUTHORIZED" ? "NOT_AUTHORIZED" : "INTERNAL_ERROR" };
  }
}
