import type { User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuditAction, AuditEntityType, createAuditLogInTransaction } from "@/lib/audit";

/**
 * Super Admin pre-provisioning.
 *
 * Department admins are invited by a Super Admin; nobody can invite the first
 * Super Admin. `SUPER_ADMIN_EMAILS` (comma- or whitespace-separated) names the
 * addresses whose account is opened as SUPER_ADMIN instead of STUDENT.
 *
 * Deliberately narrow:
 *  - only when an account is CREATED — an existing account is never promoted
 *    by this list, so a typo cannot silently elevate a student;
 *  - only for an address Clerk has verified (callers check before creating);
 *  - recorded in the audit log in the same transaction as the account.
 *
 * Remove an address once its account exists.
 */

/** The configured addresses, trimmed and lower-cased. */
export function parseSuperAdminEmails(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(/[\s,;]+/)
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email.includes("@"))
  );
}

export function isPreprovisionedSuperAdmin(
  email: string,
  raw: string | undefined = process.env.SUPER_ADMIN_EMAILS
): boolean {
  return parseSuperAdminEmails(raw).has(email.trim().toLowerCase());
}

/**
 * Open the account for a new, verified identity: SUPER_ADMIN when the address
 * is pre-provisioned, otherwise STUDENT (the default for self-registration).
 * Unique-constraint errors propagate unchanged for the caller's race handling.
 */
export async function createAccountForVerifiedIdentity(data: {
  clerkId: string;
  email: string;
  name?: string | null;
}): Promise<User> {
  if (!isPreprovisionedSuperAdmin(data.email)) {
    return prisma.user.create({ data: { ...data, role: "STUDENT" } });
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { ...data, role: "SUPER_ADMIN" } });
    await createAuditLogInTransaction(
      tx,
      {
        action: AuditAction.ROLE_CHANGE,
        entityType: AuditEntityType.USER,
        entityId: user.id,
        metadata: { role: "SUPER_ADMIN", source: "SUPER_ADMIN_EMAILS" },
      },
      user.id
    );
    return user;
  });
}
