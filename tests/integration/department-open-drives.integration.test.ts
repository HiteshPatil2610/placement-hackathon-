import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";

/**
 * "Open drives" for a department, counted by real SQL.
 *
 * The count must equal what the department's students can apply to now: a
 * campus drive the department published counts; a department's own
 * unpublished draft, another department's drive, a cancelled drive, one
 * that has not opened, and one past the department's own deadline do not.
 * The department dashboard, the Reports page and the Super Admin's
 * department matrix must all agree.
 */

const ctx = vi.hoisted(() => ({ departmentId: "", departmentCode: "" }));

vi.mock("@/lib/auth", () => ({
  requireSuperAdmin: vi.fn(async () => ({ id: "it-super", role: "SUPER_ADMIN" })),
  requireDepartmentAdmin: vi.fn(async () => ({
    department: { id: ctx.departmentId, code: ctx.departmentCode },
  })),
  AuthorizationError: class AuthorizationError extends Error {},
}));

import { createWorld, type World } from "./fixtures";
import { getAdminDashboardStats } from "@/features/students/queries/get-admin-dashboard-stats";
import { getDepartmentInsights } from "@/features/students/queries/get-department-insights";
import { getDepartmentMatrix } from "@/features/departments/queries/get-department-matrix";

const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY);

let world: World;
let other: World;

beforeAll(async () => {
  world = await createWorld();
  other = await createWorld();
  ctx.departmentId = world.department.id;
  ctx.departmentCode = world.department.code;

  const campus = { departmentId: null, isCentralDrive: true };

  // Counted (3)
  // 1. A campus drive this department published.
  await world.publishDrive((await world.openDrive({ ...campus, companyName: "Counted campus" })).id);
  // 2. The department's own drive, published.
  await world.publishDrive((await world.openDrive({ companyName: "Counted own" })).id);
  // 3. Master deadline passed, but the department extended its own.
  await world.publishDrive(
    (await world.openDrive({ ...campus, companyName: "Counted extended", applicationStartDate: at(-5), applicationDeadline: at(-1) })).id,
    { applicationDeadline: at(3) }
  );

  // Not counted
  // A department-owned draft that was never published (the old count included this).
  await world.openDrive({ companyName: "Own draft" });
  // Assigned but only configured, not published.
  await world.publishDrive((await world.openDrive({ ...campus, companyName: "Configured" })).id, { status: "CONFIGURED" });
  // The department closed it early with its own deadline.
  await world.publishDrive(
    (await world.openDrive({ ...campus, companyName: "Closed early" })).id,
    { applicationDeadline: at(-1) }
  );
  // Not open yet.
  await world.publishDrive((await world.openDrive({ ...campus, companyName: "Upcoming", applicationStartDate: at(2) })).id);
  // Cancelled master.
  await world.publishDrive(
    (
      await world.openDrive({
        ...campus, companyName: "Cancelled", lifecycleStatus: "CANCELLED",
        // A cancellation is recorded with who, when and why (DB check).
        cancelledAt: new Date(), cancelledById: world.admin.id, cancellationReason: "Company withdrew",
      })
    ).id
  );
  // Another department's published drive.
  await other.publishDrive((await other.openDrive({ ...campus, companyName: "Other department" })).id);
});

afterAll(async () => {
  await world?.cleanup();
  await other?.cleanup();
});

describe("department open drives", () => {
  it("the department dashboard counts what its students can apply to", async () => {
    expect((await getAdminDashboardStats()).openDrivesCount).toBe(3);
  });

  it("the Reports page agrees", async () => {
    expect((await getDepartmentInsights()).activeDrivesCount).toBe(3);
  });

  it("the Super Admin's department matrix agrees, per department", async () => {
    const matrix = await getDepartmentMatrix();
    expect(matrix.find((row) => row.id === world.department.id)?.openDrives).toBe(3);
    expect(matrix.find((row) => row.id === other.department.id)?.openDrives).toBe(1);
  });
});
