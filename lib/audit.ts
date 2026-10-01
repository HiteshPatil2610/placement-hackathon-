import { logSafeError } from "@/lib/security/safe-errors";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";

/**
 * Input for creating an audit log entry
 */
export interface CreateAuditLogInput {
  action: string;           // Action type (CREATE, UPDATE, DELETE, etc.)
  entityType: string;       // Resource type (Department, Drive, etc.)
  entityId?: string;        // Resource identifier (optional for bulk operations)
  result?: "SUCCESS" | "FAILED" | "DENIED";
  metadata?: Record<string, any>; // Additional context (will be JSON stringified)
}

/**
 * Standard action types for consistency
 */
export const AuditAction = {
  CREATE: "CREATE",
  UPDATE: "UPDATE",
  DELETE: "DELETE",
  ACTIVATE: "ACTIVATE",
  DEACTIVATE: "DEACTIVATE",
  ASSIGN: "ASSIGN",
  UNASSIGN: "UNASSIGN",
  APPLY: "APPLY",
  WITHDRAW: "WITHDRAW",
  IMPORT: "IMPORT",
  ROLE_CHANGE: "ROLE_CHANGE",
  REVOKE: "REVOKE",
  REQUEST: "REQUEST",
  APPROVE: "APPROVE",
  REJECT: "REJECT",
  TRANSITION: "TRANSITION",
  CANCEL: "CANCEL",
  EXTEND_DEADLINE: "EXTEND_DEADLINE",
  PUBLISH: "PUBLISH",
  ARCHIVE: "ARCHIVE",
  NOTIFY: "NOTIFY",
  NOTIFY_FAILED: "NOTIFY_FAILED",
  RETRY: "RETRY",
  REMIND: "REMIND",
  INVITE: "INVITE",
  RESEND: "RESEND",
  DISABLE: "DISABLE",
  REACTIVATE: "REACTIVATE",
  EXPORT: "EXPORT",
  BULK_TRANSITION: "BULK_TRANSITION",
  DROP: "DROP",
  UNDO: "UNDO",
  CUTOVER: "CUTOVER",
  VERIFY: "VERIFY",
  // SEC-003: reading a private student document, and a refused attempt.
  FILE_ACCESS: "FILE_ACCESS",
  FILE_ACCESS_DENIED: "FILE_ACCESS_DENIED",
  SECURITY_DENIED: "SECURITY_DENIED",
  // Offer-rejection application restrictions.
  ISSUE_BAN: "ISSUE_BAN",
  ADJUST: "ADJUST",
  WAIVE: "WAIVE",
} as const;

/**
 * Standard entity types for consistency
 */
export const AuditEntityType = {
  DEPARTMENT: "Department",
  DEPARTMENT_ADMIN: "DepartmentAdmin",
  USER: "User",
  DRIVE: "Drive",
  DRIVE_APPLICATION: "DriveApplication",
  APPLICATION_SNAPSHOT: "DriveApplicationSnapshot",
  STUDENT_PLACEMENT: "StudentPlacement",
  RECRUITMENT_PIPELINE: "RecruitmentPipelineVersion",
  PIPELINE_CHANGE_REQUEST: "PipelineChangeRequest",
  STUDENT: "Student",
  STUDENT_ACADEMIC: "StudentAcademic",
  BULK_IMPORT: "BulkImport",
  ANNOUNCEMENT: "Announcement",
  NOTIFICATION_DISPATCH: "NotificationDispatch",
  ADMIN_INVITATION: "AdminInvitation",
  INSTITUTION_SETTINGS: "InstitutionSettings",
  DEPARTMENT_SETTINGS: "DepartmentSettings",
  STUDENT_DROP: "StudentDrop",
  ACADEMIC_CUTOVER: "AcademicCycleCutover",
  SKILL: "Skill",
  STORED_FILE: "StoredFile",
  STUDENT_DRIVE_BAN: "StudentDriveBan",
  BAN_POLICY: "BanPolicy",
} as const;

/**
 * Create an audit log entry
 * 
 * This is the centralized audit logging function used throughout CampusHire.
 * It resolves the actor server-side from the authenticated session and creates
 * an immutable audit record in the database.
 * 
 * @param input - Audit log data
 * @returns Promise that resolves when audit log is created
 * 
 * @example
 * ```typescript
 * await createAuditLog({
 *   action: AuditAction.CREATE,
 *   entityType: AuditEntityType.DEPARTMENT,
 *   entityId: department.id,
 *   metadata: { name: department.name, code: department.code },
 * });
 * ```
 */
export async function createAuditLog(input: CreateAuditLogInput): Promise<void> {
  try {
    // Resolve authenticated user server-side (never trust client)
    const user = await getCurrentUser();
    
    if (!user) {
      logSafeError("Cannot create audit log: No authenticated user");
      return;
    }

    // Serialize metadata to JSON if provided
    const metadataString = input.metadata
      ? JSON.stringify(sanitizeAuditMetadata(input.metadata))
      : null;

    // Create audit log record
    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: input.action,
        result: auditResult(input),
        entityType: input.entityType,
        entityId: input.entityId || null,
        metadata: metadataString,
      },
    });
  } catch (error) {
    // Log error but don't throw - audit failure shouldn't break business operations
    logSafeError("Failed to create audit log:", error);
    // In production, this should be logged to an error tracking service
  }
}

/**
 * Create an audit log within an existing Prisma transaction
 * 
 * Use this version when creating audit logs within a transaction to ensure
 * atomicity between the business operation and the audit record.
 * 
 * @param tx - Prisma transaction client
 * @param input - Audit log data
 * @param userId - User ID (must be provided since we can't call getCurrentUser in transaction)
 */
export async function createAuditLogInTransaction(
  // The transaction client, typed: an audit row written inside a transaction
  // goes through the same checked `auditLog.create` as one written outside it.
  tx: Prisma.TransactionClient,
  input: CreateAuditLogInput,
  userId: string
): Promise<void> {
  const metadataString = input.metadata
    ? JSON.stringify(sanitizeAuditMetadata(input.metadata))
    : null;

  await tx.auditLog.create({
    data: {
      userId,
      action: input.action,
      result: auditResult(input),
      entityType: input.entityType,
      entityId: input.entityId || null,
      metadata: metadataString,
    },
  });
}

/**
 * Sanitize metadata to remove sensitive information
 * 
 * This function removes or masks sensitive data before storing metadata
 * in audit logs. It ensures we never log passwords, tokens, or credentials.
 * 
 * @param metadata - Raw metadata object
 * @returns Sanitized metadata object
 */
function auditResult(input: CreateAuditLogInput): "SUCCESS" | "FAILED" | "DENIED" {
  return input.result ?? (input.action === AuditAction.FILE_ACCESS_DENIED || input.action === AuditAction.SECURITY_DENIED
    ? "DENIED" : input.action === AuditAction.NOTIFY_FAILED ? "FAILED" : "SUCCESS");
}

const SENSITIVE_KEY = /password|token|secret|credential|api.?key|otp|verification.?code|session|cookie|authorization|signed.?url|document|body|payload|email|clerk.?id/i;
const SENSITIVE_VALUE = /https?:\/\/|\b(?:data|blob):|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|Bearer\s+|(?:^|\s)eyJ[A-Za-z0-9_-]{20,}\.|(?:^|\s)(?:sk|svix)_[A-Za-z0-9_-]{12,}/i;

/** Metadata is diagnostic context, never an arbitrary request or document dump. */
export function sanitizeAuditMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  function scrub(value: unknown, depth: number): unknown {
    if (depth > 5) return "[REDACTED]";
    if (typeof value === "string") {
      if (SENSITIVE_VALUE.test(value)) return "[REDACTED]";
      return value.length > 300 ? `${value.slice(0, 300)}…` : value;
    }
    if (Array.isArray(value)) return value.slice(0, 30).map((item) => scrub(item, depth + 1));
    if (value instanceof Date) return value.toISOString();
    if (value && typeof value === "object") {
      const result: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value).slice(0, 40)) {
        result[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : scrub(item, depth + 1);
      }
      return result;
    }
    return typeof value === "number" || typeof value === "boolean" || value === null ? value : "[REDACTED]";
  }
  return scrub(metadata, 0) as Record<string, unknown>;
}

/** Redact legacy audit metadata on read as well as new metadata on write. */
export function parseSafeAuditMetadata(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? sanitizeAuditMetadata(parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Helper to get audit log metadata for field changes
 * 
 * @param changedFields - Array of field names that were changed
 * @returns Metadata object with changed fields
 */
export function getChangeMetadata(changedFields: string[]): Record<string, any> {
  return {
    changedFields,
    changeCount: changedFields.length,
  };
}
