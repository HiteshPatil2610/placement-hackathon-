import { Prisma, type Role, type UserDisabledReason } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuditAction, AuditEntityType, createAuditLogInTransaction } from "@/lib/audit";

/**
 * Account deactivation (SEC-002 / SEC-010).
 *
 * A User is deactivated by setting `disabledAt` — never deleted. Their student
 * record, applications, snapshots, stage events, placements and audit history
 * all stay; `lib/auth.ts` refuses the account on every request from then on.
 * The row also keeps its email, so a new Clerk identity with that address is
 * refused rather than handed this account (see `resolveCurrentAccount`).
 *
 * Two ways in:
 *  - Clerk reports `user.deleted` → `deactivateForDeletedClerkIdentity`.
 *    The identity is gone, so this always applies — even to the last Super
 *    Admin (nothing could sign in as it any more anyway).
 *  - A Super Admin deactivates an account → `deactivateAccount`, which will
 *    not remove the last active Super Admin or let one lock themselves out.
 *
 * This is the account-level switch. A department admin's *authorization*
 * (`DepartmentAdmin.status`) is separate and unchanged: a disabled admin can
 * still sign in to see why; a deactivated account cannot use CampusHire at all.
 */

export type DeactivationOutcome =
  | { outcome: "deactivated"; userId: string; role: Role }
  | { outcome: "identity-deletion-recorded"; userId: string }
  | { outcome: "already-deactivated"; userId: string }
  | { outcome: "not-found" };

/**
 * Clerk says this identity was deleted. Mark its account deactivated,
 * idempotently: a replayed webhook finds it already done and changes nothing.
 *
 * An account a Super Admin had already deactivated keeps its `disabledAt`
 * (when it actually stopped working) but its reason becomes
 * CLERK_ACCOUNT_DELETED: `reactivateAccount` refuses that reason, so the
 * account can never be switched back on while bound to an identity that no
 * longer exists — only the explicit relink can re-bind it.
 */
export async function deactivateForDeletedClerkIdentity(
  clerkId: string,
  now: Date = new Date()
): Promise<DeactivationOutcome> {
  const user = await prisma.user.findUnique({
    where: { clerkId },
    select: { id: true, role: true, disabledAt: true, disabledReason: true },
  });
  if (!user) return { outcome: "not-found" };
  if (user.disabledAt) {
    if (user.disabledReason === "CLERK_ACCOUNT_DELETED") {
      return { outcome: "already-deactivated", userId: user.id };
    }
    return recordIdentityDeletion(user.id, user.role);
  }

  const applied = await prisma.$transaction(async (tx) => {
    // Only one delivery wins, however many arrive.
    const claim = await tx.user.updateMany({
      where: { id: user.id, disabledAt: null },
      data: {
        disabledAt: now,
        disabledReason: "CLERK_ACCOUNT_DELETED" satisfies UserDisabledReason,
        disabledById: null,
      },
    });
    if (claim.count === 0) return false;

    // Recorded against the account itself: there is no human actor, and the
    // audit log requires one. The metadata says it came from Clerk.
    await createAuditLogInTransaction(
      tx,
      {
        action: AuditAction.DEACTIVATE,
        entityType: AuditEntityType.USER,
        entityId: user.id,
        metadata: {
          event: "clerk-user-deleted",
          source: "clerk-webhook",
          role: user.role,
        },
      },
      user.id
    );
    return true;
  });

  // Lost the claim: a concurrent delivery (or a Super Admin) got there first.
  // Re-read once and converge on the same final state.
  if (!applied) {
    const current = await prisma.user.findUnique({
      where: { id: user.id },
      select: { disabledAt: true, disabledReason: true },
    });
    if (!current) return { outcome: "not-found" };
    if (current.disabledAt && current.disabledReason === "CLERK_ACCOUNT_DELETED") {
      return { outcome: "already-deactivated", userId: user.id };
    }
    if (current.disabledAt) return recordIdentityDeletion(user.id, user.role);
    // Still active after losing the claim: the database is not behaving as
    // expected. Fail loudly — the webhook returns 500 and Svix retries — rather
    // than report a deactivation that did not happen.
    throw new Error(`Could not deactivate the account for Clerk identity ${clerkId}; will retry.`);
  }

  if (user.role === "SUPER_ADMIN") {
    const remaining = await countActiveSuperAdmins();
    if (remaining === 0) {
      console.warn(
        "SEC-002: the Clerk account of the last active Super Admin was deleted. No active Super Admin remains; " +
          "create one with scripts/make-super-admin.ts."
      );
    }
  }

  return { outcome: "deactivated", userId: user.id, role: user.role };
}

/**
 * The account was already deactivated by a Super Admin; its identity is now
 * gone too. Only the reason changes, compare-and-set so a replay or a racing
 * delivery writes it (and its audit row) once.
 */
async function recordIdentityDeletion(userId: string, role: Role): Promise<DeactivationOutcome> {
  const recorded = await prisma.$transaction(async (tx) => {
    const claim = await tx.user.updateMany({
      where: {
        id: userId,
        disabledAt: { not: null },
        disabledReason: { not: "CLERK_ACCOUNT_DELETED" },
      },
      data: { disabledReason: "CLERK_ACCOUNT_DELETED" satisfies UserDisabledReason },
    });
    if (claim.count === 0) return false;

    await createAuditLogInTransaction(
      tx,
      {
        action: AuditAction.DEACTIVATE,
        entityType: AuditEntityType.USER,
        entityId: userId,
        metadata: {
          event: "clerk-user-deleted",
          source: "clerk-webhook",
          role,
          alreadyDeactivated: true,
        },
      },
      userId
    );
    return true;
  });

  return recorded
    ? { outcome: "identity-deletion-recorded", userId }
    : { outcome: "already-deactivated", userId };
}

/** Active (not deactivated) Super Admin accounts. */
export async function countActiveSuperAdmins(
  client: Pick<Prisma.TransactionClient, "user"> = prisma
): Promise<number> {
  return client.user.count({ where: { role: "SUPER_ADMIN", disabledAt: null } });
}

export class AccountStatusError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccountStatusError";
  }
}

/**
 * A Super Admin deactivates an account (any role). Refuses to deactivate
 * yourself, and refuses to deactivate the last active Super Admin — both
 * would leave nobody able to administer CampusHire. The count and the write
 * run in one SERIALIZABLE transaction, so two Super Admins deactivating each
 * other at the same moment cannot both succeed.
 */
export async function deactivateAccount(params: {
  actorId: string;
  targetUserId: string;
  reason?: string | null;
  now?: Date;
}): Promise<{ userId: string; clerkId: string; role: Role; email: string }> {
  const now = params.now ?? new Date();
  if (params.actorId === params.targetUserId) {
    throw new AccountStatusError("You cannot deactivate your own account.");
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({
          where: { id: params.targetUserId },
          select: { id: true, clerkId: true, role: true, email: true, disabledAt: true },
        });
        if (!target) throw new AccountStatusError("Account not found.");
        if (target.disabledAt) throw new AccountStatusError("This account is already deactivated.");

        if (target.role === "SUPER_ADMIN") {
          const others = await tx.user.count({
            where: { role: "SUPER_ADMIN", disabledAt: null, id: { not: target.id } },
          });
          if (others === 0) {
            throw new AccountStatusError(
              "This is the last active Super Admin. Make another Super Admin before deactivating this one."
            );
          }
        }

        await tx.user.update({
          where: { id: target.id },
          data: {
            disabledAt: now,
            disabledReason: "DISABLED_BY_SUPER_ADMIN" satisfies UserDisabledReason,
            disabledById: params.actorId,
          },
        });

        await createAuditLogInTransaction(
          tx,
          {
            action: AuditAction.DEACTIVATE,
            entityType: AuditEntityType.USER,
            entityId: target.id,
            metadata: { role: target.role, email: target.email, reason: params.reason || null },
          },
          params.actorId
        );

        return { userId: target.id, clerkId: target.clerkId, role: target.role, email: target.email };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new AccountStatusError("Accounts changed while you were working. Please try again.");
    }
    throw error;
  }
}

/**
 * A Super Admin restores an account they (or another Super Admin)
 * deactivated. An account deactivated because its Clerk identity was deleted
 * is not restored here: that identity no longer exists, so the account must be
 * linked to a new one explicitly (`scripts/relink-clerk-identity.ts`).
 */
export async function reactivateAccount(params: {
  actorId: string;
  targetUserId: string;
}): Promise<{ userId: string; role: Role; email: string }> {
  return prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: params.targetUserId },
      select: { id: true, role: true, email: true, disabledAt: true, disabledReason: true },
    });
    if (!target) throw new AccountStatusError("Account not found.");
    if (!target.disabledAt) throw new AccountStatusError("This account is already active.");
    if (target.disabledReason === "CLERK_ACCOUNT_DELETED") {
      throw new AccountStatusError(
        "This account's sign-in was deleted in Clerk. It must be linked to a new sign-in by an administrator (scripts/relink-clerk-identity.ts)."
      );
    }

    const claim = await tx.user.updateMany({
      where: { id: target.id, disabledAt: { not: null } },
      data: { disabledAt: null, disabledReason: null, disabledById: null },
    });
    if (claim.count === 0) throw new AccountStatusError("This account changed while you were working. Reload the page.");

    await createAuditLogInTransaction(
      tx,
      {
        action: AuditAction.REACTIVATE,
        entityType: AuditEntityType.USER,
        entityId: target.id,
        metadata: { role: target.role, email: target.email },
      },
      params.actorId
    );

    return { userId: target.id, role: target.role, email: target.email };
  });
}
