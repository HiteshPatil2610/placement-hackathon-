"use server";

import { logSafeError, safeClientError } from "@/lib/security/safe-errors";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth";
import {
  createDepartmentSchema,
  type CreateDepartmentInput,
} from "../schemas/department";
import { Prisma } from "@prisma/client";
import { createAuditLog, AuditAction, AuditEntityType } from "@/lib/audit";

/**
 * Create a new department
 * 
 * Authorization: SUPER_ADMIN only
 * 
 * @param input - Department creation data
 * @returns Created department or error
 */
export async function createDepartment(input: CreateDepartmentInput) {
  try {
    // Verify Super Admin authorization
    const user = await requireSuperAdmin();

    // Validate input
    const validated = createDepartmentSchema.parse(input);

    // Create department
    const department = await prisma.department.create({
      data: {
        name: validated.name,
        code: validated.code,
        isActive: validated.isActive,
      },
    });

    // Create audit log
    await createAuditLog({
      action: AuditAction.CREATE,
      entityType: AuditEntityType.DEPARTMENT,
      entityId: department.id,
      metadata: {
        name: department.name,
        code: department.code,
        isActive: department.isActive,
      },
    });

    // Revalidate departments page
    revalidatePath("/super-admin-dashboard/departments");

    return {
      success: true as const,
      data: department,
    };
  } catch (error) {
    logSafeError("Error creating department:", error);

    // Handle duplicate code error
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { success: false as const, error: safeClientError(error).message, code: "CONFLICT" as const };
    }

    // Handle validation errors
    if (error instanceof Error && error.name === "ZodError") {
      return {
        success: false as const,
        error: safeClientError(error).message,
      };
    }

    // Handle authorization errors
    if (
      error instanceof Error &&
      (error.name === "AuthenticationError" ||
        error.name === "AuthorizationError")
    ) {
      return {
        success: false as const,
        error: safeClientError(error).message,
      };
    }

    return {
      success: false as const,
      error: "Failed to create department. Please try again.",
    };
  }
}
