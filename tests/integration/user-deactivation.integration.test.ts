import { describe, it, expect, beforeAll, afterAll } from "vitest";

/**
 * SEC-002 / SEC-010 against a real database (the Neon test branch).
 *
 * Clerk deleting a student's identity used to run `prisma.user.delete`, which
 * cascaded through the student record into their applications, snapshots and
 * placements. Now the account is deactivated and every one of those rows
 * stays; a direct User delete is refused by the database (Student.user is
 * RESTRICT); and a replayed deletion changes nothing.
 */

import { prisma } from "@/lib/prisma";
import { createWorld, deleteUnauditedUsers, type World } from "./fixtures";
import { deactivateForDeletedClerkIdentity } from "@/features/admin-accounts/domain/account-deactivation";

let world: World;
let userId = "";
/** A second account used only to prove the Student -> User link on its own. */
let linkedOnlyUserId = "";
const clerkId = `it_deleted_${Date.now()}`;

beforeAll(async () => {
  world = await createWorld();
});

afterAll(async () => {
  // Detach the students so the fixture cleanup can remove them, then the accounts.
  const ids = [userId, linkedOnlyUserId].filter(Boolean);
  if (ids.length) {
    await prisma.student.updateMany({ where: { userId: { in: ids } }, data: { userId: null } });
  }
  await world?.cleanup();
  await deleteUnauditedUsers(ids);
});

describe("Clerk user.deleted keeps the student's history (SEC-010)", () => {
  it("8–11. deactivates the account; the student, application, snapshot and placement all remain", async () => {
    const student = await world.student({ name: "Deleted Identity" });
    const account = await prisma.user.create({
      data: { clerkId, email: `deleted.${world.tag.toLowerCase()}@integration.test`, role: "STUDENT" },
    });
    userId = account.id;
    await prisma.student.update({ where: { id: student.id }, data: { userId: account.id } });

    const drive = await world.openDrive();
    const application = await world.apply(student.id, drive.id);
    const snapshot = await prisma.driveApplicationSnapshot.create({
      // BACKFILL: a SUBMISSION snapshot must carry its hashes (a DB check).
      data: { applicationId: application.id, origin: "BACKFILL", schemaVersion: 1, payload: "{}" },
    });
    const placement = await world.placeManually(student.id);

    const result = await deactivateForDeletedClerkIdentity(clerkId);
    expect(result).toEqual({ outcome: "deactivated", userId: account.id, role: "STUDENT" });

    // 7. inactive, with the reason
    const after = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });
    expect(after.disabledAt).not.toBeNull();
    expect(after.disabledReason).toBe("CLERK_ACCOUNT_DELETED");
    expect(after.role).toBe("STUDENT");
    expect(after.email).toBe(account.email);

    // 8. the student record, still linked
    expect(await prisma.student.findUnique({ where: { id: student.id }, select: { userId: true } })).toEqual({
      userId: account.id,
    });
    // 9. the application
    expect(await prisma.driveApplication.count({ where: { id: application.id } })).toBe(1);
    // 10. the snapshot
    expect(await prisma.driveApplicationSnapshot.count({ where: { id: snapshot.id } })).toBe(1);
    // 11. the placement
    expect(await prisma.studentPlacement.count({ where: { id: placement.id } })).toBe(1);

    // Audited once.
    expect(
      await prisma.auditLog.count({ where: { entityType: "User", entityId: account.id, action: "DEACTIVATE" } })
    ).toBe(1);
  });

  it("12. a replayed user.deleted changes nothing", async () => {
    const before = await prisma.user.findUniqueOrThrow({ where: { clerkId } });

    expect(await deactivateForDeletedClerkIdentity(clerkId)).toEqual({
      outcome: "already-deactivated",
      userId: before.id,
    });

    const after = await prisma.user.findUniqueOrThrow({ where: { clerkId } });
    expect(after.disabledAt).toEqual(before.disabledAt);
    expect(
      await prisma.auditLog.count({ where: { entityType: "User", entityId: before.id, action: "DEACTIVATE" } })
    ).toBe(1);
  });

  it("the database refuses to delete the deactivated account (RESTRICT)", async () => {
    // Postgres 23001 restrict_violation. This account is protected by more than
    // one RESTRICT link — its student record and, since deactivation is
    // audited, its append-only audit rows — and Postgres reports whichever
    // constraint it checks first, so only the refusal itself is asserted here.
    const refusal = await prisma.user.delete({ where: { clerkId } }).then(
      () => null,
      (error: unknown) => String(error)
    );
    expect(refusal).toMatch(/23001/);
    expect(refusal).toMatch(/RESTRICT/);
    expect(await prisma.user.count({ where: { clerkId } })).toBe(1);
  });

  it("the student record alone stops a User being deleted (Student_userId_fkey)", async () => {
    // A fresh account whose only reference is its student record — no audit
    // rows — so the refusal can only come from the Student -> User link.
    const student = await world.student({ name: "Linked Only" });
    const account = await prisma.user.create({
      data: { clerkId: `${clerkId}_linked`, email: `linked.${world.tag.toLowerCase()}@integration.test`, role: "STUDENT" },
    });
    linkedOnlyUserId = account.id;
    await prisma.student.update({ where: { id: student.id }, data: { userId: account.id } });
    expect(await prisma.auditLog.count({ where: { userId: account.id } })).toBe(0);

    // Prisma escapes the quotes in the message, so match the parts.
    const refusal = await prisma.user.delete({ where: { id: account.id } }).then(
      () => null,
      (error: unknown) => String(error)
    );
    expect(refusal).toMatch(/23001/);
    expect(refusal).toMatch(/RESTRICT/);
    expect(refusal).toMatch(/Student_userId_fkey/);
    expect(await prisma.user.count({ where: { id: account.id } })).toBe(1);
  });
});
