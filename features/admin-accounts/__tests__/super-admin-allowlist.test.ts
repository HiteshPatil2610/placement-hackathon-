import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Super Admin pre-provisioning: SUPER_ADMIN_EMAILS decides the role of a NEW
 * account only. The parsing is forgiving about separators and case, but an
 * address must match exactly — no domains, no wildcards, no substrings.
 */

const tx = vi.hoisted(() => ({
  user: { create: vi.fn() },
  auditLog: { create: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { create: vi.fn() },
    $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  },
}));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));

import { prisma } from "@/lib/prisma";
import {
  createAccountForVerifiedIdentity,
  isPreprovisionedSuperAdmin,
  parseSuperAdminEmails,
} from "../domain/super-admin-allowlist";

const asMock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

describe("parseSuperAdminEmails", () => {
  it("accepts commas, semicolons and whitespace, trims and lower-cases", () => {
    expect(parseSuperAdminEmails(" A@College.edu, b@college.edu;c@college.edu\n d@college.edu ")).toEqual(
      new Set(["a@college.edu", "b@college.edu", "c@college.edu", "d@college.edu"])
    );
  });

  it("is empty when unset or blank, and drops entries that are not addresses", () => {
    expect(parseSuperAdminEmails(undefined).size).toBe(0);
    expect(parseSuperAdminEmails("  ,  ").size).toBe(0);
    expect(parseSuperAdminEmails("college.edu, *").size).toBe(0);
  });
});

describe("isPreprovisionedSuperAdmin", () => {
  const list = "tpo@college.edu";

  it("matches the exact address, case-insensitively", () => {
    expect(isPreprovisionedSuperAdmin("TPO@college.edu", list)).toBe(true);
    expect(isPreprovisionedSuperAdmin(" tpo@college.edu ", list)).toBe(true);
  });

  it("never matches a look-alike, a sub-string or another address at the same domain", () => {
    expect(isPreprovisionedSuperAdmin("tpo@college.edu.evil.com", list)).toBe(false);
    expect(isPreprovisionedSuperAdmin("xtpo@college.edu", list)).toBe(false);
    expect(isPreprovisionedSuperAdmin("student@college.edu", list)).toBe(false);
  });

  it("promotes nobody when the list is unset", () => {
    expect(isPreprovisionedSuperAdmin("tpo@college.edu", undefined)).toBe(false);
  });
});

describe("createAccountForVerifiedIdentity", () => {
  const saved = process.env.SUPER_ADMIN_EMAILS;
  beforeEach(() => {
    vi.clearAllMocks();
    asMock(prisma.user.create).mockResolvedValue({ id: "user-s", role: "STUDENT" });
    tx.user.create.mockResolvedValue({ id: "user-a", role: "SUPER_ADMIN" });
    tx.auditLog.create.mockResolvedValue({});
  });
  afterEach(() => {
    process.env.SUPER_ADMIN_EMAILS = saved;
  });

  it("opens an unlisted address as a STUDENT, with no audit entry", async () => {
    process.env.SUPER_ADMIN_EMAILS = "tpo@college.edu";

    await createAccountForVerifiedIdentity({ clerkId: "clerk_1", email: "student@college.edu", name: "Asha" });

    expect(asMock(prisma.user.create).mock.calls[0]![0].data).toEqual({
      clerkId: "clerk_1",
      email: "student@college.edu",
      name: "Asha",
      role: "STUDENT",
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("opens a listed address as SUPER_ADMIN and audits it in the same transaction", async () => {
    process.env.SUPER_ADMIN_EMAILS = "tpo@college.edu";

    const user = await createAccountForVerifiedIdentity({ clerkId: "clerk_2", email: "TPO@college.edu" });

    expect(user.role).toBe("SUPER_ADMIN");
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(tx.user.create.mock.calls[0]![0].data).toMatchObject({ clerkId: "clerk_2", role: "SUPER_ADMIN" });
    const audit = tx.auditLog.create.mock.calls[0]![0].data;
    expect(audit).toMatchObject({ userId: "user-a", action: "ROLE_CHANGE", entityType: "User", entityId: "user-a" });
    expect(JSON.parse(audit.metadata)).toEqual({ role: "SUPER_ADMIN", source: "SUPER_ADMIN_EMAILS" });
  });
});
