import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * SEC-002 — a Clerk identity is bound to a CampusHire account by clerkId only,
 * never by email, and a deactivated account is refused by every helper.
 *
 * The old code re-pointed an existing row (role included) to any new Clerk
 * identity whose email matched, so signing up with a deleted Super Admin's
 * address made you Super Admin. These tests hold the new rules:
 *
 *  A. new email → a new STUDENT account
 *  B. email of an existing student          → refused, nothing written
 *  C. email of an existing department admin → refused, nothing written
 *  D. email of an existing Super Admin      → refused, nothing written
 *  E. email of a deactivated account        → refused, nothing written
 *  and every require* helper refuses a deactivated account.
 */

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(),
  clerkClient: vi.fn(),
}));

vi.mock("../prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      upsert: vi.fn(),
    },
    departmentAdmin: { findUnique: vi.fn() },
    student: { findUnique: vi.fn() },
  },
}));

vi.mock("@/features/admin-accounts/domain/accept-invitation", () => ({
  applyAdminInvitation: vi.fn(async () => ({ applied: false })),
}));

import { auth, clerkClient } from "@clerk/nextjs/server";
import { Prisma, type User } from "@prisma/client";
import { prisma } from "../prisma";
import { applyAdminInvitation } from "@/features/admin-accounts/domain/accept-invitation";
import {
  AccountDisabledError,
  AuthenticationError,
  AuthorizationError,
  EmailUnverifiedError,
  IdentityConflictError,
  isVerifiedEmail,
  canAccessDepartment,
  getCurrentUser,
  getOrCreateUser,
  hasRole,
  requireAnyRole,
  requireAuth,
  requireDepartmentAdmin,
  requireRole,
  requireStudent,
  requireSuperAdmin,
  resolveCurrentAccount,
} from "../auth";

const NEW_CLERK_ID = "clerk_new_identity";

function user(overrides: Partial<User> = {}): User {
  return {
    id: "user-1",
    clerkId: "clerk_original",
    email: "tpo@college.edu",
    name: null,
    role: "STUDENT",
    createdAt: new Date(),
    updatedAt: new Date(),
    disabledAt: null,
    disabledReason: null,
    disabledById: null,
    ...overrides,
  };
}

const updateUserMetadata = vi.fn();

/**
 * A signed-in Clerk identity with no CampusHire row of its own yet. Its
 * primary email is verified unless the test says otherwise; `publicMetadata`
 * is whatever Clerk holds for it (the Super Admin's invitation, or nothing).
 */
function newIdentitySignsIn(
  email: string,
  options: {
    verification?: { status: string } | null;
    publicMetadata?: Record<string, unknown>;
    unsafeMetadata?: Record<string, unknown>;
  } = {}
) {
  vi.mocked(auth).mockResolvedValue({ userId: NEW_CLERK_ID } as never);
  vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
  vi.mocked(clerkClient).mockResolvedValue({
    users: {
      getUser: vi.fn(async () => ({
        id: NEW_CLERK_ID,
        primaryEmailAddressId: "em_1",
        emailAddresses: [
          {
            id: "em_1",
            emailAddress: email,
            verification:
              options.verification === undefined ? { status: "verified" } : options.verification,
          },
        ],
        publicMetadata: options.publicMetadata ?? {},
        unsafeMetadata: options.unsafeMetadata ?? {},
      })),
      updateUserMetadata,
    },
  } as never);
}

/** A signed-in identity already bound to this row. */
function boundIdentitySignsIn(row: User) {
  vi.mocked(auth).mockResolvedValue({ userId: row.clerkId } as never);
  vi.mocked(prisma.user.findUnique).mockResolvedValue(row);
}

function expectNothingWritten() {
  expect(prisma.user.create).not.toHaveBeenCalled();
  expect(prisma.user.update).not.toHaveBeenCalled();
  expect(prisma.user.upsert).not.toHaveBeenCalled();
  expect(updateUserMetadata).not.toHaveBeenCalled();
}

beforeEach(() => {
  // resetAllMocks, not clearAllMocks: a `mockResolvedValueOnce` a test queued
  // but never consumed must not leak into the next test.
  vi.resetAllMocks();
  vi.mocked(prisma.user.findFirst).mockResolvedValue(null);
  vi.mocked(applyAdminInvitation).mockResolvedValue({ applied: false });
});

describe("SEC-002: a new Clerk identity never takes over an existing account", () => {
  it("A. a new email becomes a new STUDENT account", async () => {
    newIdentitySignsIn("fresh@college.edu");
    vi.mocked(prisma.user.create).mockResolvedValue(user({ clerkId: NEW_CLERK_ID, email: "fresh@college.edu" }));

    const account = await resolveCurrentAccount();

    expect(account.state).toBe("active");
    expect(vi.mocked(prisma.user.create).mock.calls[0]![0].data).toEqual({
      clerkId: NEW_CLERK_ID,
      email: "fresh@college.edu",
      role: "STUDENT",
    });
  });

  it.each([
    ["1. an existing SUPER_ADMIN", "SUPER_ADMIN"],
    ["2. an existing DEPT_ADMIN", "DEPT_ADMIN"],
    ["3. an existing STUDENT", "STUDENT"],
  ] as const)("%s's email is refused — no role, record or access is inherited", async (_label, role) => {
    newIdentitySignsIn("tpo@college.edu");
    vi.mocked(prisma.user.findFirst).mockResolvedValue({ id: "existing", role } as never);

    const account = await resolveCurrentAccount();

    expect(account).toEqual({ state: "identity-conflict" });
    expectNothingWritten();
    await expect(getCurrentUser()).rejects.toBeInstanceOf(IdentityConflictError);
    await expect(requireSuperAdmin()).rejects.toBeInstanceOf(AuthorizationError);
    await expect(requireDepartmentAdmin()).rejects.toBeInstanceOf(AuthorizationError);
    await expect(requireStudent()).rejects.toBeInstanceOf(AuthorizationError);
    expect(await getOrCreateUser()).toBeNull();
    expect(await hasRole(role)).toBe(false);
  });

  it("E. a deactivated account's email is refused too", async () => {
    newIdentitySignsIn("tpo@college.edu");
    vi.mocked(prisma.user.findFirst).mockResolvedValue({ id: "deactivated" } as never);

    expect(await resolveCurrentAccount()).toEqual({ state: "identity-conflict" });
    expectNothingWritten();
  });

  it("the email match is case-insensitive", async () => {
    newIdentitySignsIn("TPO@College.EDU");
    vi.mocked(prisma.user.findFirst).mockResolvedValue({ id: "existing" } as never);

    expect(await resolveCurrentAccount()).toEqual({ state: "identity-conflict" });
    expect(vi.mocked(prisma.user.findFirst).mock.calls[0]![0]!.where!.email).toEqual({
      equals: "TPO@College.EDU",
      mode: "insensitive",
    });
  });

  it("a unique-email race at create time is refused, never turned into a re-link", async () => {
    newIdentitySignsIn("tpo@college.edu");
    vi.mocked(prisma.user.create).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["email"] },
      })
    );

    expect(await resolveCurrentAccount()).toEqual({ state: "identity-conflict" });
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("a clerkId race returns the account the other request created", async () => {
    newIdentitySignsIn("fresh@college.edu");
    const raced = user({ clerkId: NEW_CLERK_ID, email: "fresh@college.edu" });
    vi.mocked(prisma.user.create).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["clerkId"] },
      })
    );
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null).mockResolvedValueOnce(raced);

    expect(await resolveCurrentAccount()).toEqual({ state: "active", user: raced });
  });

  it("an identity already bound keeps its own account (no email lookup at all)", async () => {
    const row = user({ role: "SUPER_ADMIN" });
    boundIdentitySignsIn(row);

    expect(await resolveCurrentAccount()).toEqual({ state: "active", user: row });
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });
});

describe("SEC-002: an account is opened only for an email Clerk has verified", () => {
  it.each([
    ["unverified", { status: "unverified" }],
    ["expired", { status: "expired" }],
    ["missing verification", null],
  ] as const)("a %s primary email opens no account", async (_label, verification) => {
    newIdentitySignsIn("fresh@college.edu", { verification });

    expect(await resolveCurrentAccount()).toEqual({ state: "email-unverified" });
    expectNothingWritten();
    await expect(getCurrentUser()).rejects.toBeInstanceOf(EmailUnverifiedError);
    await expect(requireStudent()).rejects.toBeInstanceOf(AuthorizationError);
    expect(await getOrCreateUser()).toBeNull();
  });

  it("is refused before any email lookup, so it reveals nothing about existing accounts", async () => {
    // The address belongs to a Super Admin; an unverified sign-in must not be
    // able to tell that apart from a free address.
    newIdentitySignsIn("tpo@college.edu", { verification: { status: "unverified" } });
    vi.mocked(prisma.user.findFirst).mockResolvedValue({ id: "super", role: "SUPER_ADMIN" } as never);

    expect(await resolveCurrentAccount()).toEqual({ state: "email-unverified" });
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expectNothingWritten();
  });

  it("does not affect an identity already bound to its account", async () => {
    const row = user({ role: "DEPT_ADMIN" });
    boundIdentitySignsIn(row);

    expect(await resolveCurrentAccount()).toEqual({ state: "active", user: row });
    expect(clerkClient).not.toHaveBeenCalled();
  });

  it("isVerifiedEmail accepts only Clerk's 'verified' status", () => {
    expect(isVerifiedEmail({ verification: { status: "verified" } })).toBe(true);
    for (const status of ["unverified", "expired", "failed", "", "VERIFIED"]) {
      expect(isVerifiedEmail({ verification: { status } }), status).toBe(false);
    }
    expect(isVerifiedEmail({ verification: null })).toBe(false);
    expect(isVerifiedEmail({})).toBe(false);
    expect(isVerifiedEmail(null)).toBe(false);
  });
});

describe("SEC-002 #3: role is never taken from sign-up data", () => {
  it("a role claim in Clerk metadata (public or user-writable) opens a STUDENT account", async () => {
    newIdentitySignsIn("fresh@college.edu", {
      publicMetadata: { role: "SUPER_ADMIN" },
      unsafeMetadata: { role: "SUPER_ADMIN", departmentId: "dept-cse" },
    });
    vi.mocked(prisma.user.create).mockResolvedValue(
      user({ clerkId: NEW_CLERK_ID, email: "fresh@college.edu" })
    );

    const account = await resolveCurrentAccount();

    expect(account.state).toBe("active");
    expect(vi.mocked(prisma.user.create).mock.calls[0]![0].data).toEqual({
      clerkId: NEW_CLERK_ID,
      email: "fresh@college.edu",
      role: "STUDENT",
    });
    // The only path to another role is the invitation domain, which is handed
    // Clerk's public (server-set) metadata — never the user-writable kind —
    // and decides from the stored invitation (admin-invitations.test.ts).
    const [invitationArgs] = vi.mocked(applyAdminInvitation).mock.calls[0]!;
    expect(invitationArgs.metadata).toEqual({ role: "SUPER_ADMIN" });
    expect(invitationArgs.metadata).not.toHaveProperty("departmentId");
    // The role mirrored back into Clerk is the database's, not the claim.
    expect(updateUserMetadata).toHaveBeenCalledWith(NEW_CLERK_ID, {
      publicMetadata: { role: "STUDENT" },
    });
  });

  it("an existing account's role is never read from Clerk at all", async () => {
    const row = user({ role: "STUDENT" });
    boundIdentitySignsIn(row);

    const account = await resolveCurrentAccount();

    expect(account).toEqual({ state: "active", user: row });
    expect(clerkClient).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});

describe("SEC-002: a deactivated account is refused by every helper", () => {
  const disabled = (role: User["role"]) =>
    user({ role, disabledAt: new Date(), disabledReason: "CLERK_ACCOUNT_DELETED" });

  it("4. requireAuth rejects a deactivated user", async () => {
    boundIdentitySignsIn(disabled("STUDENT"));

    await expect(requireAuth()).rejects.toBeInstanceOf(AccountDisabledError);
    await expect(requireAuth()).rejects.toBeInstanceOf(AuthorizationError);
  });

  it("5. requireDepartmentAdmin rejects a deactivated department admin — even with an ACTIVE admin row", async () => {
    boundIdentitySignsIn(disabled("DEPT_ADMIN"));
    vi.mocked(prisma.departmentAdmin.findUnique).mockResolvedValue({
      status: "ACTIVE",
      department: { isActive: true },
    } as never);

    await expect(requireDepartmentAdmin()).rejects.toBeInstanceOf(AccountDisabledError);
    expect(prisma.departmentAdmin.findUnique).not.toHaveBeenCalled();
  });

  it("6. requireSuperAdmin rejects a deactivated Super Admin", async () => {
    boundIdentitySignsIn(disabled("SUPER_ADMIN"));

    await expect(requireSuperAdmin()).rejects.toBeInstanceOf(AccountDisabledError);
  });

  it("requireStudent, requireRole and requireAnyRole reject it too", async () => {
    boundIdentitySignsIn(disabled("STUDENT"));
    await expect(requireStudent()).rejects.toBeInstanceOf(AccountDisabledError);
    await expect(requireRole("STUDENT")).rejects.toBeInstanceOf(AccountDisabledError);
    await expect(requireAnyRole(["STUDENT", "DEPT_ADMIN", "SUPER_ADMIN"])).rejects.toBeInstanceOf(AccountDisabledError);
  });

  it("the non-throwing checks treat it as no user", async () => {
    boundIdentitySignsIn(disabled("SUPER_ADMIN"));
    expect(await getOrCreateUser()).toBeNull();
    expect(await hasRole("SUPER_ADMIN")).toBe(false);
    expect(await canAccessDepartment("dept-1")).toBe(false);
  });

  it("an active account is unaffected", async () => {
    const row = user({ role: "SUPER_ADMIN" });
    boundIdentitySignsIn(row);
    await expect(requireSuperAdmin()).resolves.toEqual(row);
  });

  it("signed out is still an authentication error", async () => {
    vi.mocked(auth).mockResolvedValue({ userId: null } as never);
    await expect(requireAuth()).rejects.toBeInstanceOf(AuthenticationError);
  });
});
