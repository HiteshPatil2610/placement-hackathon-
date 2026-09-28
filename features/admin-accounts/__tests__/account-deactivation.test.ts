import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * SEC-002 / SEC-010 — account deactivation rules (mocked database).
 *
 *  - Clerk's user.deleted deactivates by clerkId, once; a replay changes nothing.
 *  - A Super Admin cannot deactivate themselves or the last active Super Admin.
 *  - An account whose Clerk identity was deleted is not "reactivated" — it must
 *    be relinked explicitly.
 *
 * The database integration test proves the history (student, applications,
 * snapshots, placements) survives.
 */

const tx = {
  user: { findUnique: vi.fn(), updateMany: vi.fn(), update: vi.fn(), count: vi.fn() },
};

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(), count: vi.fn() },
    $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  },
}));
vi.mock("@/lib/audit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/audit")>()),
  createAuditLogInTransaction: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { createAuditLogInTransaction } from "@/lib/audit";
import {
  AccountStatusError,
  deactivateAccount,
  deactivateForDeletedClerkIdentity,
  reactivateAccount,
} from "../domain/account-deactivation";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.$transaction).mockImplementation((async (fn: (t: typeof tx) => unknown) => fn(tx)) as never);
});

describe("7/12. Clerk user.deleted → deactivated, idempotently", () => {
  const stored = { id: "user-1", role: "STUDENT", email: "s@college.edu", disabledAt: null };

  it("deactivates the account found by clerkId and audits it — nothing is deleted", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(stored as never);
    tx.user.updateMany.mockResolvedValue({ count: 1 });

    const result = await deactivateForDeletedClerkIdentity("clerk_1", new Date("2026-09-26T00:00:00Z"));

    expect(result).toEqual({ outcome: "deactivated", userId: "user-1", role: "STUDENT" });
    expect(vi.mocked(prisma.user.findUnique).mock.calls[0]![0].where).toEqual({ clerkId: "clerk_1" });
    expect(tx.user.updateMany).toHaveBeenCalledWith({
      where: { id: "user-1", disabledAt: null },
      data: {
        disabledAt: new Date("2026-09-26T00:00:00Z"),
        disabledReason: "CLERK_ACCOUNT_DELETED",
        disabledById: null,
      },
    });
    expect(createAuditLogInTransaction).toHaveBeenCalledTimes(1);
  });

  it("12. a replay finds it already deactivated and writes nothing", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      ...stored,
      disabledAt: new Date(),
      disabledReason: "CLERK_ACCOUNT_DELETED",
    } as never);

    const result = await deactivateForDeletedClerkIdentity("clerk_1");

    expect(result).toEqual({ outcome: "already-deactivated", userId: "user-1" });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(createAuditLogInTransaction).not.toHaveBeenCalled();
  });

  it("a concurrent replay that loses the claim re-reads once, writes no second audit entry", async () => {
    vi.mocked(prisma.user.findUnique)
      .mockResolvedValueOnce(stored as never)
      // The winner has written it by the time this delivery re-reads.
      .mockResolvedValueOnce({ disabledAt: new Date(), disabledReason: "CLERK_ACCOUNT_DELETED" } as never);
    tx.user.updateMany.mockResolvedValue({ count: 0 });

    expect(await deactivateForDeletedClerkIdentity("clerk_1")).toEqual({
      outcome: "already-deactivated",
      userId: "user-1",
    });
    expect(createAuditLogInTransaction).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(2);
  });

  it("a lost claim on a row that is still active fails loudly, so the webhook is retried", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(stored as never);
    tx.user.updateMany.mockResolvedValue({ count: 0 });

    await expect(deactivateForDeletedClerkIdentity("clerk_1")).rejects.toThrow(/will retry/);
    // One re-read, never a loop.
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(2);
  });

  it("an account a Super Admin already deactivated records the identity deletion — once", async () => {
    const disabledAt = new Date("2026-09-01T00:00:00Z");
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      ...stored,
      disabledAt,
      disabledReason: "DISABLED_BY_SUPER_ADMIN",
    } as never);
    tx.user.updateMany.mockResolvedValue({ count: 1 });

    expect(await deactivateForDeletedClerkIdentity("clerk_1")).toEqual({
      outcome: "identity-deletion-recorded",
      userId: "user-1",
    });
    // Only the reason changes: when it stopped working stays what it was.
    expect(tx.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: "user-1",
        disabledAt: { not: null },
        disabledReason: { not: "CLERK_ACCOUNT_DELETED" },
      },
      data: { disabledReason: "CLERK_ACCOUNT_DELETED" },
    });
    expect(createAuditLogInTransaction).toHaveBeenCalledTimes(1);

    // A replay racing it loses the compare-and-set and audits nothing.
    vi.clearAllMocks();
    vi.mocked(prisma.$transaction).mockImplementation((async (fn: (t: typeof tx) => unknown) => fn(tx)) as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      ...stored,
      disabledAt,
      disabledReason: "DISABLED_BY_SUPER_ADMIN",
    } as never);
    tx.user.updateMany.mockResolvedValue({ count: 0 });
    expect(await deactivateForDeletedClerkIdentity("clerk_1")).toEqual({
      outcome: "already-deactivated",
      userId: "user-1",
    });
    expect(createAuditLogInTransaction).not.toHaveBeenCalled();
  });

  it("an identity with no account is acknowledged, not an error", async () => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
    expect(await deactivateForDeletedClerkIdentity("clerk_unknown")).toEqual({ outcome: "not-found" });
  });
});

describe("Super Admin deactivation guards", () => {
  it("a Super Admin cannot deactivate themselves", async () => {
    await expect(deactivateAccount({ actorId: "super-1", targetUserId: "super-1" })).rejects.toThrow(
      /your own account/
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("the last active Super Admin cannot be deactivated", async () => {
    tx.user.findUnique.mockResolvedValue({ id: "super-2", clerkId: "c2", role: "SUPER_ADMIN", email: "b@x", disabledAt: null });
    tx.user.count.mockResolvedValue(0);

    await expect(deactivateAccount({ actorId: "super-1", targetUserId: "super-2" })).rejects.toBeInstanceOf(
      AccountStatusError
    );
    expect(tx.user.update).not.toHaveBeenCalled();
    // Counted excluding the target, active only.
    expect(tx.user.count).toHaveBeenCalledWith({
      where: { role: "SUPER_ADMIN", disabledAt: null, id: { not: "super-2" } },
    });
  });

  it("a Super Admin can be deactivated while another active one remains, in a serializable transaction", async () => {
    tx.user.findUnique.mockResolvedValue({ id: "super-2", clerkId: "c2", role: "SUPER_ADMIN", email: "b@x", disabledAt: null });
    tx.user.count.mockResolvedValue(1);

    const result = await deactivateAccount({ actorId: "super-1", targetUserId: "super-2", reason: "left" });

    expect(result).toMatchObject({ userId: "super-2", role: "SUPER_ADMIN" });
    expect(tx.user.update.mock.calls[0]![0].data).toMatchObject({
      disabledReason: "DISABLED_BY_SUPER_ADMIN",
      disabledById: "super-1",
    });
    expect(vi.mocked(prisma.$transaction).mock.calls[0]![1]).toEqual({ isolationLevel: "Serializable" });
    expect(createAuditLogInTransaction).toHaveBeenCalledTimes(1);
  });

  it("any role can be deactivated by a Super Admin", async () => {
    tx.user.findUnique.mockResolvedValue({ id: "s-1", clerkId: "c", role: "STUDENT", email: "s@x", disabledAt: null });

    await deactivateAccount({ actorId: "super-1", targetUserId: "s-1" });

    expect(tx.user.count).not.toHaveBeenCalled();
    expect(tx.user.update).toHaveBeenCalled();
  });
});

describe("reactivation", () => {
  it("restores an account a Super Admin deactivated", async () => {
    tx.user.findUnique.mockResolvedValue({
      id: "u", role: "DEPT_ADMIN", email: "a@x", disabledAt: new Date(), disabledReason: "DISABLED_BY_SUPER_ADMIN",
    });
    tx.user.updateMany.mockResolvedValue({ count: 1 });

    await reactivateAccount({ actorId: "super-1", targetUserId: "u" });

    expect(tx.user.updateMany.mock.calls[0]![0].data).toEqual({
      disabledAt: null,
      disabledReason: null,
      disabledById: null,
    });
  });

  it("refuses an account whose Clerk identity was deleted — it needs an explicit relink", async () => {
    tx.user.findUnique.mockResolvedValue({
      id: "u", role: "SUPER_ADMIN", email: "a@x", disabledAt: new Date(), disabledReason: "CLERK_ACCOUNT_DELETED",
    });

    await expect(reactivateAccount({ actorId: "super-1", targetUserId: "u" })).rejects.toThrow(/relink/);
    expect(tx.user.updateMany).not.toHaveBeenCalled();
  });
});
