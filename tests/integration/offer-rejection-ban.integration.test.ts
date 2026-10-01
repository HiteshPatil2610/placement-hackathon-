import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";

/**
 * Offer-rejection bans against real Postgres (the isolated test branch):
 * issuance atomicity and idempotency, policy-change detection, the first-N
 * ledger and its ordering, the application gate, concurrent reconciliation,
 * Super Admin exceptions, cross-department refusal, and the database history
 * protections. Mocks prove none of these; the locks and triggers need a real
 * database.
 */

const ctx = vi.hoisted(() => ({
  role: "DEPT_ADMIN" as "DEPT_ADMIN" | "SUPER_ADMIN" | "STUDENT",
  deptAdmin: { id: "", name: "Dept Admin" },
  otherAdmin: { id: "", name: "Other Admin" },
  actingDeptAdmin: "main" as "main" | "other",
  departmentId: "",
  otherDepartmentId: "",
  superAdmin: { id: "", name: "Super" },
  student: { userId: "", studentId: "", departmentId: "" },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/auth", () => {
  class AuthorizationError extends Error {}
  const deptUser = () =>
    ctx.actingDeptAdmin === "main"
      ? { id: ctx.deptAdmin.id, name: ctx.deptAdmin.name, role: "DEPT_ADMIN" }
      : { id: ctx.otherAdmin.id, name: ctx.otherAdmin.name, role: "DEPT_ADMIN" };
  return {
    AuthorizationError,
    requireDepartmentAdmin: vi.fn(async () => {
      if (ctx.role !== "DEPT_ADMIN") throw new AuthorizationError("Not a department admin");
      const user = deptUser();
      return {
        user,
        department: {
          id: ctx.actingDeptAdmin === "main" ? ctx.departmentId : ctx.otherDepartmentId,
          code: "X",
          isActive: true,
        },
      };
    }),
    requireSuperAdmin: vi.fn(async () => {
      if (ctx.role !== "SUPER_ADMIN") throw new AuthorizationError("Super Admin only");
      return { id: ctx.superAdmin.id, name: ctx.superAdmin.name, role: "SUPER_ADMIN" };
    }),
    requireStudent: vi.fn(async () => ({
      user: { id: ctx.student.userId, role: "STUDENT" },
      student: { id: ctx.student.studentId, departmentId: ctx.student.departmentId },
    })),
    requireAuth: vi.fn(async () =>
      ctx.role === "SUPER_ADMIN"
        ? { id: ctx.superAdmin.id, role: "SUPER_ADMIN" }
        : ctx.role === "STUDENT"
          ? { id: ctx.student.userId, role: "STUDENT" }
          : deptUser()
    ),
    getActiveDepartmentAdmin: vi.fn(async (userId: string) =>
      userId === ctx.deptAdmin.id
        ? { departmentId: ctx.departmentId }
        : userId === ctx.otherAdmin.id
          ? { departmentId: ctx.otherDepartmentId }
          : null
    ),
  };
});

import { prisma } from "@/lib/prisma";
import { createWorld, type World } from "./fixtures";
import { rejectOfferAndBan } from "@/features/student-bans/actions/reject-offer-and-ban";
import { adjustBan, saveBanPolicy, waiveBan } from "@/features/student-bans/actions/manage-ban";
import { reconcileStudentBans } from "@/features/student-bans/domain/reconcile-opportunities";
import { restrictionForDrive } from "@/features/student-bans/domain/ban-policy";
import { applyToDrive } from "@/features/applications/actions/apply-to-drive";
import { APPLICATION_DECLARATION } from "@/features/applications/utils/application-declaration";

let world: World;
let other: World;
let driveIds: string[] = [];
let placementId = "";
let originalPolicy: { defaultOfferRejectionBanCount: number } | null = null;
let banId = "";

const day = 86_400_000;

async function policyVersion(): Promise<number> {
  const row = await prisma.institutionSettings.findUniqueOrThrow({
    where: { id: "institution" },
    select: { banPolicyVersion: true },
  });
  return row.banPolicyVersion;
}

beforeAll(async () => {
  world = await createWorld();
  other = await createWorld();
  ctx.departmentId = world.department.id;
  ctx.otherDepartmentId = other.department.id;
  ctx.deptAdmin = { id: world.admin.id, name: world.admin.name ?? "Admin" };
  ctx.otherAdmin = { id: other.admin.id, name: other.admin.name ?? "Admin" };
  await prisma.departmentAdmin.create({ data: { userId: world.admin.id, departmentId: world.department.id } });
  await prisma.departmentAdmin.create({ data: { userId: other.admin.id, departmentId: other.department.id } });

  const superUser = await prisma.user.create({
    data: { clerkId: `it_super_${world.tag}`, email: `super.${world.tag.toLowerCase()}@integration.test`, role: "SUPER_ADMIN", name: "IT Super" },
  });
  ctx.superAdmin = { id: superUser.id, name: "IT Super" };

  const studentUser = await prisma.user.create({
    data: { clerkId: `it_student_${world.tag}`, email: `student.${world.tag.toLowerCase()}@integration.test`, role: "STUDENT", name: "IT Student" },
  });
  const student = await world.student({ name: "Rejecter" });
  await prisma.student.update({ where: { id: student.id }, data: { userId: studentUser.id, phoneNumber: "9876543210" } });
  // Final year needs marks for semesters 1–6 before any drive is eligible.
  await prisma.semesterMark.createMany({
    data: [1, 2, 3, 4, 5, 6].map((semester) => ({ studentId: student.id, semester, sgpa: 8 })),
  });
  ctx.student = { userId: studentUser.id, studentId: student.id, departmentId: world.department.id };

  // Six open drives, published by the department on consecutive days — the
  // ledger must follow this order, not creation or listing order.
  const now = Date.now();
  for (let i = 0; i < 6; i++) {
    const drive = await world.openDrive({ companyName: `Co${i + 1} ${world.tag}` });
    await prisma.driveEligibleDepartment.create({ data: { driveId: drive.id, departmentId: world.department.id } });
    await prisma.driveDepartmentConfig.create({
      data: {
        driveId: drive.id,
        departmentId: world.department.id,
        status: "PUBLISHED",
        publishedAt: new Date(now - (10 - i) * day),
      },
    });
    driveIds.push(drive.id);
  }

  const placement = await world.placeManually(student.id);
  placementId = placement.id;

  originalPolicy = await prisma.institutionSettings.findUnique({
    where: { id: "institution" },
    select: { defaultOfferRejectionBanCount: true },
  });
  await prisma.institutionSettings.upsert({
    where: { id: "institution" },
    create: { id: "institution", defaultOfferRejectionBanCount: 4 },
    update: { defaultOfferRejectionBanCount: 4 },
  });
});

afterAll(async () => {
  if (originalPolicy) {
    await prisma.institutionSettings.update({
      where: { id: "institution" },
      data: { defaultOfferRejectionBanCount: originalPolicy.defaultOfferRejectionBanCount },
    });
  }
  // Bans and their ledgers are permanent by design (the triggers refuse
  // deletion), so cleanup deactivates a department they pin rather than
  // deleting it; the rows stay on the isolated test branch, as audit rows do.
  await world?.cleanup();
  await other?.cleanup();
});

describe("issuance", () => {
  it("refuses a forged count field outright", async () => {
    ctx.role = "DEPT_ADMIN";
    const result = await rejectOfferAndBan({
      placementId,
      reason: "Declined the offer",
      policyVersion: await policyVersion(),
      operationKey: `forged-${world.tag}`,
      // @ts-expect-error — not part of the input; must be rejected, not ignored
      count: 0,
    });
    expect(result).toMatchObject({ success: false, code: "INVALID" });
  });

  it("refuses a Super Admin (no issue control in version 1)", async () => {
    ctx.role = "SUPER_ADMIN";
    const result = await rejectOfferAndBan({
      placementId,
      reason: "Declined the offer",
      policyVersion: await policyVersion(),
      operationKey: `super-${world.tag}`,
    });
    expect(result).toMatchObject({ success: false, code: "DENIED" });
    ctx.role = "DEPT_ADMIN";
  });

  it("refuses another department's admin without revealing anything", async () => {
    ctx.actingDeptAdmin = "other";
    const result = await rejectOfferAndBan({
      placementId,
      reason: "Declined the offer",
      policyVersion: await policyVersion(),
      operationKey: `other-${world.tag}`,
    });
    ctx.actingDeptAdmin = "main";
    expect(result).toMatchObject({ success: false, code: "NOT_FOUND" });
    const placement = await prisma.studentPlacement.findUniqueOrThrow({ where: { id: placementId } });
    expect(placement.revokedAt).toBeNull();
  });

  it("stops with POLICY_CHANGED on a stale preview, changing nothing", async () => {
    const result = await rejectOfferAndBan({
      placementId,
      reason: "Declined the offer",
      policyVersion: (await policyVersion()) + 100,
      operationKey: `stale-${world.tag}`,
    });
    expect(result).toMatchObject({ success: false, code: "POLICY_CHANGED", policy: { count: 4 } });
    const placement = await prisma.studentPlacement.findUniqueOrThrow({ where: { id: placementId } });
    expect(placement.revokedAt).toBeNull();
    expect(await prisma.studentDriveBan.count({ where: { studentId: ctx.student.studentId } })).toBe(0);
  });

  it("withdraws the placement, issues the ban with the policy count, and allocates in publication order", async () => {
    const result = await rejectOfferAndBan({
      placementId,
      reason: "Declined the offer",
      policyVersion: await policyVersion(),
      operationKey: `issue-${world.tag}`,
    });
    expect(result).toMatchObject({ success: true, targetCount: 4, duplicate: false });
    if (!result.success) return;
    banId = result.banId;

    const placement = await prisma.studentPlacement.findUniqueOrThrow({ where: { id: placementId } });
    expect(placement.revokedAt).not.toBeNull();
    expect(placement.revocationKind).toBe("STUDENT_OFFER_REJECTION");

    const bans = await reconcileStudentBans(ctx.student.studentId);
    driveIds.slice(0, 4).forEach((id, index) => {
      expect(restrictionForDrive(bans, id)).toMatchObject({ sequence: index + 1, target: 4 });
    });
    expect(restrictionForDrive(bans, driveIds[4])).toBeNull();
    expect(restrictionForDrive(bans, driveIds[5])).toBeNull();

    const notice = await prisma.notification.findFirst({
      where: { userId: ctx.student.userId, event: "APPLICATION_RESTRICTION" },
    });
    expect(notice?.message).toContain("next 4 eligible placement drives");
  });

  it("returns the original result for a retry, without a second ban", async () => {
    const result = await rejectOfferAndBan({
      placementId,
      reason: "Declined the offer",
      policyVersion: await policyVersion(),
      operationKey: `issue-${world.tag}`,
    });
    expect(result).toMatchObject({ success: true, duplicate: true, banId });
    expect(await prisma.studentDriveBan.count({ where: { studentId: ctx.student.studentId } })).toBe(1);
  });
});

describe("the application gate", () => {
  it("refuses a restricted drive through the real apply action", async () => {
    const result = await applyToDrive(driveIds[0], {
      consent: true,
      declarationVersion: APPLICATION_DECLARATION.version,
    });
    expect(result).toMatchObject({ success: false, error: "You cannot apply to this drive" });
    if (!result.success) expect(result.reasons?.[0]).toContain("opportunity 1 of 4");
    expect(await prisma.driveApplication.count({ where: { studentId: ctx.student.studentId } })).toBe(0);
  });

  it("admits the fifth opportunity under the ordinary rules", async () => {
    const result = await applyToDrive(driveIds[4], {
      consent: true,
      declarationVersion: APPLICATION_DECLARATION.version,
    });
    expect(result).toMatchObject({ success: true });
  });

  it("an applied drive never consumes a slot afterwards", async () => {
    const bans = await reconcileStudentBans(ctx.student.studentId);
    expect(restrictionForDrive(bans, driveIds[4])).toBeNull();
  });
});

describe("the ledger under concurrency", () => {
  it("concurrent reconciliations never double-count", async () => {
    await Promise.all(Array.from({ length: 6 }, () => reconcileStudentBans(ctx.student.studentId)));
    const rows = await prisma.studentDriveBanOpportunity.findMany({ where: { banId }, orderBy: { sequence: "asc" } });
    // 4 restricted + the single admission row.
    expect(rows.map((row) => row.sequence)).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(rows.map((row) => row.masterDriveId)).size).toBe(5);
  });
});

describe("Super Admin exceptions", () => {
  it("a department admin cannot adjust, waive or save the policy", async () => {
    ctx.role = "DEPT_ADMIN";
    expect(await adjustBan({ banId, newTarget: 1, reason: "Trying it", expectedVersion: 1 })).toMatchObject({ success: false, code: "DENIED" });
    expect(await waiveBan({ banId, reason: "Trying it", expectedVersion: 1 })).toMatchObject({ success: false, code: "DENIED" });
    expect(await saveBanPolicy({ count: 0, expectedVersion: await policyVersion() })).toMatchObject({ success: false, code: "DENIED" });
  });

  it("refuses an increase after admission has begun", async () => {
    ctx.role = "SUPER_ADMIN";
    const result = await adjustBan({ banId, newTarget: 6, reason: "More please", expectedVersion: 1 });
    expect(result).toMatchObject({ success: false, code: "REFUSED" });
  });

  it("a decrease releases the drives above the new count, with history", async () => {
    const result = await adjustBan({ banId, newTarget: 2, reason: "Reduced on appeal", expectedVersion: 1 });
    expect(result).toMatchObject({ success: true, version: 2 });
    const bans = await reconcileStudentBans(ctx.student.studentId);
    expect(restrictionForDrive(bans, driveIds[1])).not.toBeNull();
    expect(restrictionForDrive(bans, driveIds[2])).toBeNull();
    expect(await prisma.studentDriveBanAdjustment.count({ where: { banId } })).toBe(1);
  });

  it("refuses a stale version", async () => {
    const result = await waiveBan({ banId, reason: "Lift it now", expectedVersion: 1 });
    expect(result).toMatchObject({ success: false, code: "STALE" });
  });

  it("a waiver releases everything and keeps the history", async () => {
    const result = await waiveBan({ banId, reason: "Lifted by the placement office", expectedVersion: 2 });
    expect(result).toMatchObject({ success: true });
    const bans = await reconcileStudentBans(ctx.student.studentId);
    for (const id of driveIds) expect(restrictionForDrive(bans, id)).toBeNull();
    expect(await prisma.studentDriveBanOpportunity.count({ where: { banId } })).toBe(5);
    ctx.role = "DEPT_ADMIN";
  });

  it("a policy save is version-checked and affects only future bans", async () => {
    ctx.role = "SUPER_ADMIN";
    const version = await policyVersion();
    expect(await saveBanPolicy({ count: 3, expectedVersion: version + 5 })).toMatchObject({ success: false, code: "STALE" });
    expect(await saveBanPolicy({ count: 3, expectedVersion: version })).toMatchObject({ success: true, version: version + 1 });
    const ban = await prisma.studentDriveBan.findUniqueOrThrow({ where: { id: banId } });
    expect(ban.originalTargetCount).toBe(4);
    ctx.role = "DEPT_ADMIN";
  });
});

describe("database history protections", () => {
  it("refuses editing a ban's issuance", async () => {
    await expect(prisma.studentDriveBan.update({ where: { id: banId }, data: { reason: "Rewritten history" } })).rejects.toThrow();
  });

  it("refuses deleting a ban or a counted opportunity", async () => {
    await expect(prisma.studentDriveBanOpportunity.deleteMany({ where: { banId } })).rejects.toThrow();
    await expect(prisma.studentDriveBan.delete({ where: { id: banId } })).rejects.toThrow();
  });

  it("refuses reclassifying a revoked placement", async () => {
    await expect(
      prisma.studentPlacement.update({ where: { id: placementId }, data: { revocationKind: "RECORD_CORRECTION" } })
    ).rejects.toThrow();
  });

  it("refuses an out-of-range policy count", async () => {
    await expect(
      prisma.institutionSettings.update({ where: { id: "institution" }, data: { defaultOfferRejectionBanCount: 101 } })
    ).rejects.toThrow();
  });
});
