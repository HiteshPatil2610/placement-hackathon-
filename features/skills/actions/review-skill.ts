"use server";

import { logSafeError, safeClientError } from "@/lib/security/safe-errors";

import { revalidatePath } from "next/cache";
import { requireDepartmentAdmin, AuthorizationError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AuditAction, AuditEntityType, createAuditLogInTransaction } from "@/lib/audit";
import { skillIdSchema, rejectSkillSchema } from "../schemas/skill";

/**
 * Approving or rejecting a skill a student typed (Item 3).
 *
 * APPROVE lists it for every student's autocomplete from this moment on;
 * nothing else changes — whoever already holds it keeps holding it, exactly
 * as before.
 *
 * REJECT removes only this department's student-skill associations. The
 * shared pending catalog row stays while another department still uses it.
 * A global skill id alone never authorizes a local review.
 *
 * Authorization: active department admin with a student in their department
 * currently holding the pending skill. Approval publishes globally because
 * the approved master catalog is shared by product design.
 */

export type ReviewSkillResult = { success: true; message: string } | { success: false; error: string };

function revalidateSkillViews() {
  revalidatePath("/admin-dashboard/skills");
}

export async function approveSkill(input: { skillId: string }): Promise<ReviewSkillResult> {
  try {
    const { user: reviewer, department } = await requireDepartmentAdmin();
    const validated = skillIdSchema.safeParse(input);
    if (!validated.success) return { success: false, error: "Invalid input" };

    const skill = await prisma.skill.findFirst({ where: {
      id: validated.data.skillId,
      studentSkills: { some: { student: { departmentId: department.id } } },
    } });
    if (!skill) return { success: false, error: "This skill request is not available." };
    if (skill.status !== "PENDING") {
      return { success: false, error: "This skill has already been reviewed." };
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      // Compare-and-set: a concurrent approve/reject only lets one through.
      const claim = await tx.skill.updateMany({
        where: { id: skill.id, status: "PENDING", studentSkills: { some: { student: { departmentId: department.id } } } },
        data: { status: "APPROVED", approvedById: reviewer.id, approvedAt: now },
      });
      if (claim.count === 0) throw new Error("changed");

      await createAuditLogInTransaction(
        tx,
        {
          action: AuditAction.APPROVE,
          entityType: AuditEntityType.SKILL,
          entityId: skill.id,
          metadata: { name: skill.name, skillType: skill.skillType },
        },
        reviewer.id
      );
    });

    revalidateSkillViews();
    return { success: true, message: `"${skill.name}" is now on the master list.` };
  } catch (error) {
    if (error instanceof AuthorizationError) return { success: false, error: safeClientError(error).message };
    if (error instanceof Error && error.message === "changed") {
      return { success: false, error: "This skill was just reviewed by someone else." };
    }
    logSafeError("approveSkill error:", error);
    return { success: false, error: "Could not approve this skill. Please try again." };
  }
}

export async function rejectSkill(input: { skillId: string; reason?: string }): Promise<ReviewSkillResult> {
  try {
    const { user: reviewer, department } = await requireDepartmentAdmin();
    const validated = rejectSkillSchema.safeParse(input);
    if (!validated.success) return { success: false, error: "Invalid input" };

    const skill = await prisma.skill.findFirst({ where: {
      id: validated.data.skillId,
      studentSkills: { some: { student: { departmentId: department.id } } },
    } });
    if (!skill) return { success: false, error: "This skill request is not available." };
    if (skill.status !== "PENDING") {
      return { success: false, error: "This skill has already been reviewed." };
    }

    const affected = await prisma.$transaction(async (tx) => {
      const claim = await tx.skill.updateMany({
        where: { id: skill.id, status: "PENDING", studentSkills: { some: { student: { departmentId: department.id } } } },
        data: { status: "PENDING" },
      });
      if (claim.count !== 1) throw new Error("changed");
      const removed = await tx.studentSkill.deleteMany({
        where: { skillId: skill.id, student: { departmentId: department.id } },
      });
      // Audited before the delete, since nothing would be left to point the
      // audit row at afterwards; the skill's own id and name still identify it.
      await createAuditLogInTransaction(
        tx,
        {
          action: AuditAction.REJECT,
          entityType: AuditEntityType.SKILL,
          entityId: skill.id,
          metadata: {
            name: skill.name,
            skillType: skill.skillType,
            reason: validated.data.reason || null,
            departmentId: department.id,
            profilesAffected: removed.count,
          },
        },
        reviewer.id
      );

      // Remove the catalog entry only when no department still uses it.
      // A requester in another department also retains their request.
      await tx.skill.deleteMany({ where: {
        id: skill.id,
        status: "PENDING",
        studentSkills: { none: {} },
        OR: [
          { requestedByStudentId: null },
          { requestedByStudent: { departmentId: department.id } },
        ],
      } });
      return removed.count;
    });

    revalidateSkillViews();
    return {
      success: true,
      message:
        affected > 0
          ? `"${skill.name}" was rejected and removed from ${affected} student profile${affected === 1 ? "" : "s"}.`
          : `"${skill.name}" was rejected.`,
    };
  } catch (error) {
    if (error instanceof AuthorizationError) return { success: false, error: safeClientError(error).message };
    if (error instanceof Error && error.message === "changed") {
      return { success: false, error: "This skill was just reviewed by someone else." };
    }
    logSafeError("rejectSkill error:", error);
    return { success: false, error: "Could not reject this skill. Please try again." };
  }
}
