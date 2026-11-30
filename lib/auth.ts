import { logSafeError } from "@/lib/security/safe-errors";
import { recordDeniedSecurityEvent } from "@/lib/security/security-events";
import { cache } from "react";
import { clerkClient } from "@clerk/nextjs/server";
import { getSessionIdentityId } from "./session";
import { isDemoMode } from "./demo-mode";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import type { User, Role, Department, DepartmentAdmin } from "@prisma/client";

/**
 * Authentication & Authorization Helpers
 * 
 * These helpers provide server-side authentication and authorization
 * using the database as the source of truth for all authorization decisions.
 * 
 * Key principles:
 * 1. Always use database for authorization (never trust client metadata alone)
 * 2. Throw descriptive errors for unauthorized access
 * 3. Return strongly-typed results
 * 4. Handle missing records gracefully
 *
 * Every helper that reads the database is wrapped in React's `cache()`, which
 * memoises the call for the lifetime of a single server request. A page, its
 * layout and every query function it calls all invoke these helpers, and
 * without memoisation each call was its own round trip to Postgres — a single
 * dashboard render issued the same `user` and `student` lookups five times
 * over. The helpers stay free to call anywhere; only the first one per request
 * costs a query.
 */

// ============================================================================
// ERROR CLASSES
// ============================================================================

export class AuthenticationError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export class AuthorizationError extends Error {
  constructor(message = "Insufficient permissions") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/**
 * The account exists but is deactivated (`User.disabledAt`): its Clerk
 * identity was deleted, or a Super Admin deactivated it. A subclass of
 * AuthorizationError, so every caller that already refuses unauthorized
 * users refuses this one the same way.
 */
export class AccountDisabledError extends AuthorizationError {
  constructor(message = "This account has been deactivated. Please contact the placement office.") {
    super(message);
    this.name = "AccountDisabledError";
  }
}

/**
 * A signed-in Clerk identity whose email already belongs to a different
 * CampusHire account (SEC-002). The existing account is never handed to the
 * new identity; an administrator must link it explicitly
 * (`scripts/relink-clerk-identity.ts`).
 */
export class IdentityConflictError extends AuthorizationError {
  constructor(
    message = "This email is already linked to another CampusHire account. Please contact the placement office."
  ) {
    super(message);
    this.name = "IdentityConflictError";
  }
}

/**
 * A signed-in Clerk identity whose primary email Clerk has not verified. No
 * account is opened for it: the email is what binds a sign-up to a roster
 * record or an admin invitation, so an address nobody proved they own must
 * never reach that logic. Checked before any lookup, so an unverified sign-in
 * learns nothing about which addresses already have accounts.
 */
export class EmailUnverifiedError extends AuthorizationError {
  constructor(message = "Please verify your email address before using CampusHire.") {
    super(message);
    this.name = "EmailUnverifiedError";
  }
}

// ============================================================================
// CORE AUTHENTICATION
// ============================================================================

/**
 * Get the authenticated Clerk user ID
 * Fast check using Clerk session, does not hit database
 * 
 * @returns Clerk user ID or null if not authenticated
 */
export async function getAuthUserId(): Promise<string | null> {
  return getSessionIdentityId();
}

/** True when this account has been deactivated (SEC-002). */
export function isAccountDisabled(user: Pick<User, "disabledAt"> | null | undefined): boolean {
  return Boolean(user?.disabledAt);
}

/**
 * What the signed-in Clerk identity is to CampusHire.
 *
 *  - `signed-out`         no Clerk session
 *  - `active`             bound to an active account — the only state that authorizes
 *  - `disabled`           bound to a deactivated account (Clerk identity deleted,
 *                         or deactivated by a Super Admin)
 *  - `identity-conflict`  a new identity whose email already belongs to another
 *                         account — refused, never re-linked (see below)
 *  - `email-unverified`   a new identity whose primary email Clerk has not
 *                         verified — no account is opened for it
 *  - `unavailable`        the account could not be resolved (Clerk lookup
 *                         failed, no primary email) — treated as signed out
 */
export type AccountResolution =
  | { state: "signed-out" }
  | { state: "active"; user: User }
  | { state: "disabled"; user: User }
  | { state: "identity-conflict" }
  | { state: "email-unverified" }
  | { state: "unavailable" };

/**
 * Whether Clerk has verified this address. Clerk reports it per address as
 * `verification.status`; anything but "verified" (unverified, expired, a
 * missing verification object) is treated as not proven.
 */
export function isVerifiedEmail(
  address: { verification?: { status?: string | null } | null } | null | undefined
): boolean {
  return address?.verification?.status === "verified";
}

/**
 * The account a Clerk identity is bound to, with an explicit rule for each
 * case (SEC-002). A Clerk identity is bound to a User row by `clerkId` and by
 * nothing else — never by email:
 *
 *  A. new email, no row for this identity → a new STUDENT account (an open
 *     admin invitation for the address then promotes it, from Clerk's
 *     invitation metadata — the email alone never does);
 *  B–E. the email already belongs to another row — a student, a department
 *     admin, a Super Admin, or a deactivated account of any role → REFUSED.
 *     Nothing is written: the new identity inherits no role, department,
 *     student record, admin status or permission, and the existing row keeps
 *     its own `clerkId`. The old identity may simply be gone (Clerk account
 *     deleted, instance swapped); re-binding such a row is an explicit,
 *     audited administrator step (`scripts/relink-clerk-identity.ts`).
 *
 * Previously a unique-email conflict re-pointed the existing row to the new
 * `clerkId` — role included — so anyone able to sign up with a deleted Super
 * Admin's email became Super Admin.
 *
 * The comparison is case-insensitive, so "Admin@College.edu" cannot slip past
 * an existing "admin@college.edu" and open a second account.
 */
export const resolveCurrentAccount = cache(async (): Promise<AccountResolution> => {
  const clerkId = await getSessionIdentityId();
  if (!clerkId) return { state: "signed-out" };

  const existing = await prisma.user.findUnique({
    where: { clerkId },
  });
  if (existing) {
    if (isAccountDisabled(existing)) return { state: "disabled", user: existing };
    // An invited admin who ended up a student (signed up with Google, so the
    // invitation's metadata never reached Clerk): promote them now.
    if (existing.role === "STUDENT") {
      let promoted: User | null = null;
      try {
        const { applyPendingInvitationToStudent } = await import(
          "@/features/admin-accounts/domain/accept-invitation"
        );
        if ((await applyPendingInvitationToStudent(existing)).applied) {
          promoted = await prisma.user.findUniqueOrThrow({ where: { id: existing.id } });
        }
      } catch (error) {
        logSafeError("Applying a pending admin invitation failed:", error);
      }
      if (promoted) {
        // The middleware's fast gate reads this claim.
        try {
          const clerk = await clerkClient();
          await clerk.users.updateUserMetadata(clerkId, { publicMetadata: { role: promoted.role } });
        } catch (error) {
          logSafeError("Syncing the promoted role to Clerk failed:", error);
        }
        return { state: "active", user: promoted };
      }
    }
    return { state: "active", user: existing };
  }

  // Demo mode signs in only as a seeded demo account; there is no Clerk
  // identity to create one from.
  if (isDemoMode()) return { state: "signed-out" };

  // No account for this identity yet (the webhook may not have arrived).
  try {
    const clerk = await clerkClient();
    const clerkUser = await clerk.users.getUser(clerkId);

    const primaryEmail = clerkUser.emailAddresses.find(
      (email) => email.id === clerkUser.primaryEmailAddressId
    );

    if (!primaryEmail?.emailAddress) {
      logSafeError(`No primary email found for Clerk user: ${clerkId}`);
      return { state: "unavailable" };
    }
    const email = primaryEmail.emailAddress;

    // An address Clerk has not verified proves nothing about who this is, and
    // the email is what roster matching and admin invitations key on. Refused
    // before any lookup, so the answer says nothing about existing accounts.
    if (!isVerifiedEmail(primaryEmail)) {
      console.warn("SEC-002: no account opened because the primary email is not verified.");
      return { state: "email-unverified" };
    }

    // Cases B–E: the address belongs to another account. Refuse; write nothing.
    if (await emailBelongsToAnotherAccount(email)) {
      console.warn(
        "SEC-002: refused to bind identity because its email is already on another account. " +
          "An administrator can link it explicitly with scripts/relink-clerk-identity.ts."
      );
      return { state: "identity-conflict" };
    }

    // Case A: a new account, as a STUDENT (the default for self-registration),
    // or SUPER_ADMIN for an address in SUPER_ADMIN_EMAILS.
    let user: User;
    try {
      const { createAccountForVerifiedIdentity } = await import(
        "@/features/admin-accounts/domain/super-admin-allowlist"
      );
      user = await createAccountForVerifiedIdentity({ clerkId, email });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const target = (error.meta?.target as string[] | undefined) ?? [];
        if (target.includes("clerkId")) {
          // A concurrent request (or the webhook) created this identity's account first.
          const raced = await prisma.user.findUnique({ where: { clerkId } });
          if (!raced) throw error;
          return isAccountDisabled(raced)
            ? { state: "disabled", user: raced }
            : { state: "active", user: raced };
        }
        if (target.includes("email")) {
          // Another account took the address between the check and the
          // create. Same rule as above: refused, never re-linked.
          return { state: "identity-conflict" };
        }
      }
      throw error;
    }

    // The webhook usually does this first; when it has not arrived yet,
    // an invited admin must still land as an admin rather than a student.
    if (user.role === "STUDENT") {
      try {
        const { applyAdminInvitation } = await import(
          "@/features/admin-accounts/domain/accept-invitation"
        );
        const accepted = await applyAdminInvitation({
          userId: user.id,
          email,
          metadata: clerkUser.publicMetadata as Record<string, unknown> | undefined,
          // Checked above: unverified addresses never get this far.
          emailVerified: true,
        });
        if (accepted.applied) {
          user = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        }
      } catch (error) {
        logSafeError("Applying the admin invitation failed:", error);
      }
    }

    // Sync role to Clerk metadata
    await clerk.users.updateUserMetadata(clerkId, {
      publicMetadata: {
        role: user.role,
      },
    });

    console.log("Created missing user record for verified Clerk identity.");
    return { state: "active", user };
  } catch (error) {
    logSafeError(`Failed to create user record:`, error);
    return { state: "unavailable" };
  }
});

/**
 * True when some account already holds this address (any role, active or
 * deactivated), compared case-insensitively. `exceptUserId` leaves one
 * account out — for a user changing their own email.
 */
export async function emailBelongsToAnotherAccount(
  email: string,
  exceptUserId?: string
): Promise<boolean> {
  const holder = await prisma.user.findFirst({
    where: {
      email: { equals: email.trim(), mode: "insensitive" },
      ...(exceptUserId ? { id: { not: exceptUserId } } : {}),
    },
    select: { id: true },
  });
  return holder !== null;
}

/**
 * The signed-in, **active** CampusHire account, created on first sign-in if
 * needed. Null when signed out, deactivated, refused (identity conflict or
 * unverified email) or unresolvable — so every non-throwing check built on it (`hasRole`,
 * `canAccessDepartment`, `isSuperAdmin`, …) refuses a deactivated account too.
 * Use `resolveCurrentAccount` to learn *why* there is none.
 */
export const getOrCreateUser = cache(async (): Promise<User | null> => {
  const account = await resolveCurrentAccount();
  return account.state === "active" ? account.user : null;
});

/**
 * Get the current authenticated, active user (database lookup).
 *
 * Every `require*` helper comes through here, so this is where a deactivated
 * account is refused for all of them — server-side, whatever the middleware
 * or the Clerk session says.
 *
 * @returns User record
 * @throws AuthenticationError if not signed in (or the account can't be resolved)
 * @throws AccountDisabledError if the account is deactivated
 * @throws IdentityConflictError if the identity was refused (email on another account)
 * @throws EmailUnverifiedError if a new identity's email is not verified at Clerk
 */
export async function getCurrentUser(): Promise<User> {
  const account = await resolveCurrentAccount();

  switch (account.state) {
    case "active":
      return account.user;
    case "disabled":
      throw new AccountDisabledError();
    case "identity-conflict":
      throw new IdentityConflictError();
    case "email-unverified":
      throw new EmailUnverifiedError();
    default:
      throw new AuthenticationError("You must be signed in to access this resource");
  }
}

/**
 * Require authentication - throws if user is not authenticated
 * Alias for getCurrentUser for semantic clarity
 * 
 * @returns User record
 * @throws AuthenticationError if not authenticated
 */
export async function requireAuth(): Promise<User> {
  return getCurrentUser();
}

// ============================================================================
// ROLE-BASED AUTHORIZATION
// ============================================================================

/**
 * Require a specific role
 * Fetches user from database and verifies role
 * 
 * @param requiredRole - The role required to proceed
 * @returns User record
 * @throws AuthenticationError if not authenticated
 * @throws AuthorizationError if wrong role
 */
export async function requireRole(requiredRole: Role): Promise<User> {
  const user = await getCurrentUser();

  if (user.role !== requiredRole) {
    if (requiredRole !== "STUDENT") {
      await recordDeniedSecurityEvent({ actorId: user.id, category: "PRIVILEGED_ROLE", entityType: "User", entityId: user.id });
    }
    throw new AuthorizationError(
      `This action requires ${requiredRole} role. You have ${user.role} role.`
    );
  }

  return user;
}

/**
 * Require any of multiple roles
 * Fetches user from database and verifies role is in allowed list
 * 
 * @param allowedRoles - Array of roles that are allowed
 * @returns User record
 * @throws AuthenticationError if not authenticated
 * @throws AuthorizationError if no matching role
 */
export async function requireAnyRole(allowedRoles: Role[]): Promise<User> {
  const user = await getCurrentUser();

  if (!allowedRoles.includes(user.role)) {
    if (allowedRoles.some((role) => role !== "STUDENT")) {
      await recordDeniedSecurityEvent({ actorId: user.id, category: "PRIVILEGED_ROLE", entityType: "User", entityId: user.id });
    }
    throw new AuthorizationError(
      `This action requires one of the following roles: ${allowedRoles.join(", ")}. You have ${user.role} role.`
    );
  }

  return user;
}

/**
 * Check if current user has a specific role
 * Non-throwing version of requireRole
 * 
 * @param role - Role to check
 * @returns true if user has the role, false otherwise
 */
export async function hasRole(role: Role): Promise<boolean> {
  const user = await getOrCreateUser();
  return user?.role === role;
}

/**
 * Check if current user has any of the specified roles
 * Non-throwing version of requireAnyRole
 * 
 * @param roles - Array of roles to check
 * @returns true if user has any of the roles, false otherwise
 */
export async function hasAnyRole(roles: Role[]): Promise<boolean> {
  const user = await getOrCreateUser();
  return user ? roles.includes(user.role) : false;
}

// ============================================================================
// DEPARTMENT SCOPE AUTHORIZATION
// ============================================================================

/**
 * Department admin context with full details
 */
export interface DepartmentAdminContext {
  user: User;
  admin: DepartmentAdmin & { department: Department };
  department: Department;
}

/**
 * Require department admin role with valid department association
 * Returns admin context including department details
 * 
 * @returns Department admin context
 * @throws AuthenticationError if not authenticated
 * @throws AuthorizationError if not DEPT_ADMIN or no department association
 */
export async function getActiveDepartmentAdmin(
  userId: string
): Promise<(DepartmentAdmin & { department: Department }) | null> {
  const admin = await prisma.departmentAdmin.findUnique({
    where: { userId },
    include: { department: true },
  });

  if (!admin || admin.status !== "ACTIVE" || !admin.department.isActive) {
    return null;
  }
  return admin;
}

/**
 * Require department admin role with a live department authorization.
 *
 * Department access needs all of it: a CampusHire user, the DEPT_ADMIN role,
 * a `DepartmentAdmin` row, that row still ACTIVE, and an active department.
 * A Super Admin can disable an admin without deleting anything — their
 * history, their audit trail and the drives they published stay — and from
 * that moment every department-scoped path refuses them, because they all
 * come through here.
 */
export const requireDepartmentAdmin = cache(async (): Promise<DepartmentAdminContext> => {
  const user = await requireRole("DEPT_ADMIN");

  // Verify user has valid DepartmentAdmin record
  const admin = await prisma.departmentAdmin.findUnique({
    where: { userId: user.id },
    include: { department: true },
  });

  if (!admin) {
    throw new AuthorizationError(
      "Your account is not associated with a department. Please contact the administrator."
    );
  }

  // Disabled by a Super Admin: the record stays, the authorization does not.
  if (admin.status !== "ACTIVE") {
    throw new AuthorizationError(
      "Your department admin access has been disabled. Please contact the administrator."
    );
  }

  if (!admin.department.isActive) {
    throw new AuthorizationError(
      "Your department is currently inactive. Please contact the administrator."
    );
  }

  return {
    user,
    admin,
    department: admin.department,
  };
});

/**
 * Check if current user can access a specific department
 * Used for department-scoped queries and operations
 * 
 * @param departmentId - Department ID to check access for
 * @returns true if user can access department, false otherwise
 */
export async function canAccessDepartment(departmentId: string): Promise<boolean> {
  const user = await getOrCreateUser();

  if (!user) {
    return false;
  }

  // Super admin can access all departments
  if (user.role === "SUPER_ADMIN") {
    return true;
  }

  // Department admin can only access their own department
  // Only while their authorization is live.
  if (user.role === "DEPT_ADMIN") {
    const admin = await getActiveDepartmentAdmin(user.id);

    return admin?.departmentId === departmentId;
  }

  // Students can only access their own department
  if (user.role === "STUDENT") {
    const student = await prisma.student.findUnique({
      where: { userId: user.id },
    });

    return student?.departmentId === departmentId;
  }

  return false;
}

/**
 * Require access to a specific department
 * Throws if user cannot access the department
 * 
 * @param departmentId - Department ID to check access for
 * @throws AuthenticationError if not authenticated
 * @throws AuthorizationError if cannot access department
 */
export async function requireDepartmentAccess(departmentId: string): Promise<void> {
  const canAccess = await canAccessDepartment(departmentId);

  if (!canAccess) {
    throw new AuthorizationError(
      "You do not have permission to access this department's data"
    );
  }
}

// ============================================================================
// STUDENT AUTHORIZATION
// ============================================================================

/**
 * Require student role and return student record
 * Useful for student-specific operations
 * 
 * @returns User and Student records
 * @throws AuthenticationError if not authenticated
 * @throws AuthorizationError if not a student or no student record
 */
export const requireStudent = cache(async (): Promise<{
  user: User;
  student: import("@prisma/client").Student;
}> => {
  const user = await requireRole("STUDENT");

  const student = await prisma.student.findUnique({
    where: { userId: user.id },
  });

  if (!student) {
    throw new AuthorizationError(
      "Student profile not found. Please complete your profile setup."
    );
  }

  return { user, student };
});

/**
 * Check if current user is a student with profile
 * Non-throwing version
 * 
 * @returns true if user is student with profile, false otherwise
 */
export async function isStudent(): Promise<boolean> {
  try {
    const user = await getOrCreateUser();
    if (!user || user.role !== "STUDENT") {
      return false;
    }

    const student = await prisma.student.findUnique({
      where: { userId: user.id },
    });

    return !!student;
  } catch {
    return false;
  }
}

// ============================================================================
// SUPER ADMIN AUTHORIZATION
// ============================================================================

/**
 * Require super admin role
 * Convenience wrapper for requireRole("SUPER_ADMIN")
 * 
 * @returns User record
 * @throws AuthenticationError if not authenticated
 * @throws AuthorizationError if not super admin
 */
export async function requireSuperAdmin(): Promise<User> {
  return requireRole("SUPER_ADMIN");
}

/**
 * Check if current user is super admin
 * Non-throwing version
 * 
 * @returns true if user is super admin, false otherwise
 */
export async function isSuperAdmin(): Promise<boolean> {
  const user = await getOrCreateUser();
  return user?.role === "SUPER_ADMIN";
}
