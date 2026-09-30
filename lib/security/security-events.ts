import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/security/safe-errors";

/** Fixed categories prevent request data or exception text entering security logs. */
export type DenialCategory = "PRIVILEGED_ROLE" | "CROSS_DEPARTMENT" | "CROSS_STUDENT" | "FORBIDDEN_RESOURCE";

export async function recordDeniedSecurityEvent(input: {
  actorId: string;
  category: DenialCategory;
  entityType: "User" | "Student" | "DriveApplication" | "Skill" | "StoredFile";
  entityId?: string;
}): Promise<void> {
  try {
    const entityId = input.entityId && /^[A-Za-z0-9_-]{1,64}$/.test(input.entityId) ? input.entityId : null;
    await prisma.auditLog.create({ data: {
      userId: input.actorId,
      action: "SECURITY_DENIED",
      result: "DENIED",
      entityType: input.entityType,
      entityId,
      metadata: JSON.stringify({ category: input.category }),
    } });
  } catch (error) {
    // Authorization still fails even if the audit store is unavailable.
    logSafeError("Failed to record security denial:", error);
  }
}
