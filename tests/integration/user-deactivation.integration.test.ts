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
import { createWorld, type World } from "./fixtures";
import { deactivateForDeletedClerkIdentity } from "@/features/admin-accounts/domain/account-deactivation";

let world: World;
let userId = "";
const clerkId = `it_deleted_${Date.now()}`;

beforeAll(async () => {
  world = await createWorld();
});

afterAll(async () => {
  // Detach the student so the fixture cleanup can remove it, then the account.
  if (userId) {
    await prisma.student.updateMany({ where: { userId }, data: { userId: null } });
  }
  await world?.cleanup();
  if (userId) {
    await prisma.auditLog.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
  }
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

  it("the database refuses to delete a User who still has a student record (RESTRICT)", async () => {
    // Postgres 23001 restrict_violation on the Student -> User foreign key
    // (Prisma escapes the quotes in the message, so match the parts).
    const refusal = await prisma.user.delete({ where: { clerkId } }).then(
      () => null,
      (error: unknown) => String(error)
    );
    expect(refusal).toMatch(/23001/);
    expect(refusal).toMatch(/RESTRICT/);
    expect(refusal).toMatch(/Student_userId_fkey/);
    expect(await prisma.user.count({ where: { clerkId } })).toBe(1);
  });
});
