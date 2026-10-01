import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";

/**
 * The higher-package rule end to end, against real Postgres: a placed student
 * applies through the real `applyToDrive`, which must agree with the SQL
 * decision at the strict boundary, record the decision in the snapshot, refuse
 * unconfirmed amounts and a disabled policy — and compose with an
 * offer-rejection ban still allocating, where below-threshold drives never
 * consume a slot.
 */

const ctx = vi.hoisted(() => ({
  deptAdmin: { id: "", name: "Dept Admin" },
  departmentId: "",
  student: { userId: "", studentId: "", departmentId: "" },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@/lib/auth", () => {
  class AuthorizationError extends Error {}
  return {
    AuthorizationError,
    requireDepartmentAdmin: vi.fn(async () => ({
      user: { id: ctx.deptAdmin.id, name: ctx.deptAdmin.name, role: "DEPT_ADMIN" },
      department: { id: ctx.departmentId, code: "X", isActive: true },
    })),
    requireSuperAdmin: vi.fn(async () => {
      throw new AuthorizationError("Super Admin only");
    }),
    requireStudent: vi.fn(async () => ({
      user: { id: ctx.student.userId, role: "STUDENT" },
      student: { id: ctx.student.studentId, departmentId: ctx.student.departmentId },
    })),
    requireAuth: vi.fn(async () => ({ id: ctx.deptAdmin.id, role: "DEPT_ADMIN" })),
    getActiveDepartmentAdmin: vi.fn(async (userId: string) =>
      userId === ctx.deptAdmin.id ? { departmentId: ctx.departmentId } : null
    ),
  };
});

import { prisma } from "@/lib/prisma";
import { createWorld, type World } from "./fixtures";
import { applyToDrive } from "@/features/applications/actions/apply-to-drive";
import { APPLICATION_DECLARATION } from "@/features/applications/utils/application-declaration";
import { rejectOfferAndBan } from "@/features/student-bans/actions/reject-offer-and-ban";
import { reconcileStudentBans } from "@/features/student-bans/domain/reconcile-opportunities";
import { restrictionForDrive } from "@/features/student-bans/domain/ban-policy";

const day = 86_400_000;
let world: World;
let original: {
  placedStudentUpgradeEnabled: boolean;
  placedStudentPackageMultiplier: unknown;
  defaultOfferRejectionBanCount: number;
} | null = null;
const drives: Record<"equal" | "upgradeA" | "upgradeB" | "unconfirmed" | "upgradeC", string> = {
  equal: "", upgradeA: "", upgradeB: "", unconfirmed: "", upgradeC: "",
};

const apply = (driveId: string) =>
  applyToDrive(driveId, { consent: true, declarationVersion: APPLICATION_DECLARATION.version });

async function setUpgradePolicy(enabled: boolean) {
  await prisma.institutionSettings.update({
    where: { id: "institution" },
    data: { placedStudentUpgradeEnabled: enabled, placedStudentPackageMultiplier: "1.50" },
  });
}

beforeAll(async () => {
  world = await createWorld();
  ctx.departmentId = world.department.id;
  ctx.deptAdmin = { id: world.admin.id, name: world.admin.name ?? "Admin" };
  await prisma.departmentAdmin.create({ data: { userId: world.admin.id, departmentId: world.department.id } });

  original = await prisma.institutionSettings.findUnique({
    where: { id: "institution" },
    select: { placedStudentUpgradeEnabled: true, placedStudentPackageMultiplier: true, defaultOfferRejectionBanCount: true },
  });
  await prisma.institutionSettings.upsert({
    where: { id: "institution" },
    create: { id: "institution", defaultOfferRejectionBanCount: 1 },
    update: { defaultOfferRejectionBanCount: 1 },
  });
  await setUpgradePolicy(true);

  const studentUser = await prisma.user.create({
    data: { clerkId: `it_pkg_${world.tag}`, email: `pkg.${world.tag.toLowerCase()}@integration.test`, role: "STUDENT", name: "Upgrade Student" },
  });
  const student = await world.student({ name: "Upgrader" });
  await prisma.student.update({ where: { id: student.id }, data: { userId: studentUser.id, phoneNumber: "9876543210" } });
  await prisma.semesterMark.createMany({
    data: [1, 2, 3, 4, 5, 6].map((semester) => ({ studentId: student.id, semester, sgpa: 8 })),
  });
  ctx.student = { userId: studentUser.id, studentId: student.id, departmentId: world.department.id };

  // 1. An earlier offer, declined: a ban of one opportunity, issued while no
  //    drive is open, so nothing is allocated yet.
  const declined = await world.placeManually(student.id);
  const { banPolicyVersion } = await prisma.institutionSettings.findUniqueOrThrow({
    where: { id: "institution" }, select: { banPolicyVersion: true },
  });
  const issued = await rejectOfferAndBan({
    placementId: declined.id,
    reason: "Declined the earlier offer",
    policyVersion: banPolicyVersion,
    operationKey: `pkg-${world.tag}`,
  });
  expect(issued).toMatchObject({ success: true });

  // 2. Placed again at a confirmed 5.00 LPA: the ban is still allocating.
  const placement = await prisma.studentPlacement.create({
    data: { studentId: student.id, source: "MANUAL", companyName: `Current ${world.tag}`, roleName: "Engineer",
      placedAt: new Date(), packageOffered: "5.00", recordedById: world.admin.id },
  });
  await prisma.packageConfirmation.create({
    data: { placementId: placement.id, amount: "5.00", sourceAmount: placement.packageOffered,
      sourceDisplay: placement.packageDisplay, basis: "Offer letter annual CTC", confirmedById: world.admin.id },
  });

  // 3. Drives published in this order: the equal one first, so it would take
  //    the ban's slot if below-threshold drives counted.
  const plan: [keyof typeof drives, string, boolean][] = [
    ["equal", "7.50", true],
    ["upgradeA", "7.51", true],
    ["upgradeB", "8.00", true],
    ["unconfirmed", "9.00", false],
    ["upgradeC", "9.50", true],
  ];
  const now = Date.now();
  for (const [index, [key, amount, confirmed]] of plan.entries()) {
    const drive = await world.openDrive({ companyName: `${key} ${world.tag}`, packageOffered: amount });
    await prisma.driveEligibleDepartment.create({ data: { driveId: drive.id, departmentId: world.department.id } });
    await prisma.driveDepartmentConfig.create({
      data: { driveId: drive.id, departmentId: world.department.id, status: "PUBLISHED", publishedAt: new Date(now - (10 - index) * day) },
    });
    if (confirmed) {
      await prisma.packageConfirmation.create({
        data: { driveId: drive.id, amount, sourceAmount: drive.packageOffered, sourceDisplay: drive.packageDisplay,
          basis: "Company annual CTC confirmed", confirmedById: world.admin.id },
      });
    }
    drives[key] = drive.id;
  }
});

afterAll(async () => {
  if (original) {
    await prisma.institutionSettings.update({
      where: { id: "institution" },
      data: {
        placedStudentUpgradeEnabled: original.placedStudentUpgradeEnabled,
        placedStudentPackageMultiplier: String(original.placedStudentPackageMultiplier),
        defaultOfferRejectionBanCount: original.defaultOfferRejectionBanCount,
      },
    });
  }
  // The ban, its ledger and the placements are permanent by design; cleanup
  // deactivates the department they pin instead of deleting it.
  await world?.cleanup();
});

describe("ban allocation for a placed student", () => {
  it("below-threshold drives never consume a slot; the first upgrade does", async () => {
    const bans = await reconcileStudentBans(ctx.student.studentId);
    expect(restrictionForDrive(bans, drives.equal)).toBeNull();
    expect(restrictionForDrive(bans, drives.unconfirmed)).toBeNull();
    expect(restrictionForDrive(bans, drives.upgradeA)).toMatchObject({ sequence: 1, target: 1 });
    expect(restrictionForDrive(bans, drives.upgradeB)).toBeNull();
  });
});

describe("applying through the real action", () => {
  it("refuses a package equal to the threshold", async () => {
    const result = await apply(drives.equal);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.reasons?.join(" ")).toContain("strictly above 7.5");
  });

  it("refuses an unconfirmed drive amount", async () => {
    const result = await apply(drives.unconfirmed);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.reasons?.join(" ")).toContain("not been confirmed");
  });

  it("refuses a qualifying upgrade that the ban restricts", async () => {
    const result = await apply(drives.upgradeA);
    expect(result).toMatchObject({ success: false, error: "You cannot apply to this drive" });
    if (!result.success) expect(result.reasons?.[0]).toContain("opportunity 1 of 1");
  });

  it("admits the next upgrade and records the exact decision in the snapshot", async () => {
    const result = await apply(drives.upgradeB);
    expect(result).toMatchObject({ success: true });
    const snapshot = await prisma.driveApplicationSnapshot.findFirstOrThrow({
      where: { application: { studentId: ctx.student.studentId, driveId: drives.upgradeB } },
    });
    const admission = JSON.parse(snapshot.payload).placement.packageAdmission;
    expect(admission).toMatchObject({
      code: "PACKAGE_UPGRADE_ALLOWED", baseline: "5.00", multiplier: "1.50", candidate: "8.00",
    });
    expect(Number(admission.threshold)).toBe(7.5);
  });

  it("refuses every placed-student application once the policy is disabled", async () => {
    await setUpgradePolicy(false);
    try {
      const result = await apply(drives.upgradeC);
      expect(result.success).toBe(false);
      expect(await prisma.driveApplication.count({
        where: { studentId: ctx.student.studentId, driveId: drives.upgradeC },
      })).toBe(0);
    } finally {
      await setUpgradePolicy(true);
    }
  });
});
