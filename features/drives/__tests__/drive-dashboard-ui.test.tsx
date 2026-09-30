import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * The Drive Management dashboard end to end, below the session: the list
 * query's SQL shape (scope first, paging, counts without rows, readiness only
 * for unpublished Super Admin drives on the page) and what the table renders
 * from it. The database is mocked; nothing here reaches it.
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("../actions/set-department-drive-status", () => ({ setDepartmentDriveStatus: vi.fn() }));
vi.mock("../actions/publish-department-drive", () => ({ publishDepartmentDrive: vi.fn() }));
vi.mock("@/features/recruitment/actions/manage-pipeline", () => ({ proposePipelineChange: vi.fn() }));
vi.mock("../queries/get-department-drive-preview", () => ({ getDepartmentDrivePreview: vi.fn() }));

vi.mock("@/lib/auth", () => {
  class AuthorizationError extends Error {}
  return { requireDepartmentAdmin: vi.fn(), AuthorizationError };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    driveDepartmentConfig: { groupBy: vi.fn(), count: vi.fn(), findMany: vi.fn() },
    driveApplication: { count: vi.fn(), groupBy: vi.fn() },
    recruitmentStage: { findMany: vi.fn() },
  },
}));

vi.mock("../queries/get-department-central-drives", () => ({
  getDepartmentDriveReadiness: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { requireDepartmentAdmin } from "@/lib/auth";
import { getDepartmentDriveReadiness } from "../queries/get-department-central-drives";
import { getDepartmentDriveList, getDepartmentDriveKpis } from "../queries/get-department-drive-dashboard";
import { DriveList } from "../components/dashboard/drive-list";
import { DriveKpiCards } from "../components/dashboard/drive-kpi-cards";
import { parseDriveDashboardQuery } from "../domain/drive-dashboard-query";
import { DriveConfigStepper } from "../components/workspace/drive-config-stepper";
import { DriveConfigSaveBar } from "../components/workspace/drive-config-savebar";
import { PublishStep } from "../components/department-drive-steps";
import { DEPARTMENT_DRIVE_STEPS, type DepartmentDriveReadiness } from "../domain/department-drive-readiness";

const DEPT = { id: "dept-cse", code: "CSE", name: "Computer" };
const DAY = 24 * 60 * 60 * 1000;

function instance(overrides: {
  id: string;
  status: string;
  central: boolean;
  applicants?: number;
  deadlineInDays?: number;
}) {
  const now = Date.now();
  return {
    status: overrides.status,
    roleName: null,
    nextStageDate: null,
    applicationDeadline: null,
    updatedAt: new Date(now - 12 * 60 * 1000),
    drive: {
      id: overrides.id,
      isCentralDrive: overrides.central,
      departmentId: overrides.central ? null : DEPT.id,
      companyName: `Company ${overrides.id}`,
      roleName: "Software Engineer",
      packageOffered: "7.5",
      packageDisplay: null,
      nextStageDate: new Date(now + 10 * DAY),
      applicationDeadline: new Date(now + (overrides.deadlineInDays ?? 5) * DAY),
      updatedAt: new Date(now - 60 * DAY),
      _count: { applications: overrides.applicants ?? 0 },
    },
  };
}

function readiness(ready: boolean, completeSteps: number): DepartmentDriveReadiness {
  const steps = DEPARTMENT_DRIVE_STEPS.map((step, index) => ({
    id: step.id,
    label: step.label,
    complete: step.id !== "publish" && index < completeSteps,
    issues: step.id !== "publish" && index >= completeSteps ? [`Fix ${step.label}.`] : [],
  }));
  const firstOpen = steps.find((step) => !step.complete)!;
  return {
    steps,
    issues: ready ? [] : steps.flatMap((step) => step.issues),
    ready,
    resumeAt: firstOpen.id,
    published: false,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireDepartmentAdmin).mockResolvedValue({ department: DEPT, user: { id: "u1" } } as never);
  vi.mocked(prisma.driveDepartmentConfig.groupBy).mockResolvedValue([
    { status: "ASSIGNED", _count: { _all: 1 } },
    { status: "CONFIGURED", _count: { _all: 1 } },
    { status: "PUBLISHED", _count: { _all: 2 } },
  ] as never);
  vi.mocked(prisma.driveDepartmentConfig.count).mockResolvedValue(2 as never);
  vi.mocked(prisma.driveApplication.count).mockResolvedValue(9 as never);
  // Drive c: three applicants, all promoted to Aptitude and still in progress.
  vi.mocked(prisma.driveApplication.groupBy).mockImplementation((async (args: { by: string[] }) =>
    args.by.includes("status")
      ? [{ driveId: "c", status: "IN_PROGRESS", _count: { _all: 3 } }]
      : [{ driveId: "c", currentStageId: "st-apt", _count: { _all: 3 } }]) as never);
  vi.mocked(prisma.recruitmentStage.findMany).mockResolvedValue([
    { id: "st-apt", name: "Aptitude", sortOrder: 1, stageType: "APTITUDE" },
  ] as never);
  vi.mocked(prisma.driveDepartmentConfig.findMany).mockResolvedValue([
    instance({ id: "a", status: "ASSIGNED", central: true }),
    instance({ id: "b", status: "CONFIGURED", central: true }),
    instance({ id: "c", status: "PUBLISHED", central: true, applicants: 3 }),
    instance({ id: "d", status: "PUBLISHED", central: false, deadlineInDays: 1 }),
  ] as never);
  vi.mocked(getDepartmentDriveReadiness).mockResolvedValue({
    a: readiness(false, 3),
    b: readiness(true, 6),
  });
});

describe("the drive list query", () => {
  it("puts the department scope first, from the session, whatever the URL says", async () => {
    await getDepartmentDriveList({ q: "tcs", type: "central", departmentId: "someone-else" });
    const where = vi.mocked(prisma.driveDepartmentConfig.findMany).mock.calls[0][0]!.where as {
      AND: [{ AND: [Record<string, unknown>, ...unknown[]] }, unknown];
    };
    const scope = where.AND[0].AND[0];
    expect(scope).toMatchObject({ departmentId: DEPT.id });
    expect(JSON.stringify(where)).not.toContain("someone-else");
  });

  it("pages in SQL and loads summaries only", async () => {
    await getDepartmentDriveList({ page: "1" });
    const args = vi.mocked(prisma.driveDepartmentConfig.findMany).mock.calls[0][0]!;
    expect(args.take).toBe(20);
    expect(args.skip).toBe(0);
    const select = JSON.stringify(args.select);
    for (const heavy of ["jobDescriptionText", "formFields", "eligibilityRules", "pipelineVersions"]) {
      expect(select).not.toContain(heavy);
    }
    // Applicants are counted, not loaded.
    expect(select).toContain("_count");
  });

  it("asks for readiness only for unpublished Super Admin drives on the page, in one batch", async () => {
    await getDepartmentDriveList({});
    expect(getDepartmentDriveReadiness).toHaveBeenCalledTimes(1);
    expect(getDepartmentDriveReadiness).toHaveBeenCalledWith(["a", "b"]);
  });

  it("names each row from its lifecycle and readiness", async () => {
    const list = await getDepartmentDriveList({});
    expect(list.rows.map((row) => row.status)).toEqual(["NEEDS_SETUP", "READY", "IN_RECRUITMENT", "PUBLISHED"]);
    expect(list.rows[2]).toMatchObject({ stageName: "Aptitude", selectedCount: 0 });
    expect(list.rows[0].progress).toMatchObject({ completed: 3, total: 7, resumeLabel: "Eligible batches" });
    expect(list.rows[3].kind).toBe("DEPARTMENT");
    expect(list.rows[3].progress).toBeNull();
    expect(list.tabCounts).toMatchObject({ all: 4, "needs-action": 2, drafts: 1, active: 2 });
  });

  it("counts KPIs with aggregates only", async () => {
    const kpis = await getDepartmentDriveKpis();
    expect(kpis).toEqual({ total: 4, needsAction: 2, drafts: 1, active: 2, applications: 9 });
    expect(prisma.driveDepartmentConfig.findMany).not.toHaveBeenCalled();
  });
});

describe("the dashboard markup", () => {
  it("renders the table with contextual actions and accessible statuses", async () => {
    // First the published-and-open count for the tabs, then the list total.
    vi.mocked(prisma.driveDepartmentConfig.count).mockResolvedValueOnce(2 as never).mockResolvedValueOnce(4 as never);
    const query = parseDriveDashboardQuery({});
    const html = renderToStaticMarkup(await DriveList({ query, raw: {} }));

    expect(html).toContain("Company / Role");
    expect(html).toContain("Needs Setup");
    expect(html).toContain("Continue Setup");
    expect(html).toContain("Continue from: Eligible batches");
    expect(html).toContain("Review &amp; Publish");
    expect(html).toContain("/admin-dashboard/drives/b/configure?step=publish");
    // Published with applicants → Applications; the department drive without → View Drive.
    expect(html).toContain("/admin-dashboard/drives/c?tab=applications");
    expect(html).toContain("View Drive");
    // A drive in recruitment is named by its round.
    expect(html).toContain("Current round: </span>Aptitude");
    expect(html).toContain("Central");
    expect(html).toContain("Department");
    expect(html).toContain("Closing soon");
    expect(html).toContain("Showing 1–4 of 4");
    // Unpublished drives show no applicant count.
    expect(html).toContain('aria-label="Not published yet"');
  });

  it("shows the filtered empty state with Clear Filters", async () => {
    vi.mocked(prisma.driveDepartmentConfig.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.driveDepartmentConfig.count).mockResolvedValue(0 as never);
    const query = parseDriveDashboardQuery({ q: "nothing" });
    const html = renderToStaticMarkup(await DriveList({ query, raw: { q: "nothing" } }));
    expect(html).toContain("No drives match your filters.");
    expect(html).toContain("Clear Filters");
  });

  it("renders KPI cards as filter links, Needs Action highlighted", async () => {
    const html = renderToStaticMarkup(await DriveKpiCards({ query: parseDriveDashboardQuery({}) }));
    expect(html).toContain("Needs Action");
    expect(html).toContain("drv-kpi-attention");
    expect(html).toContain("/admin-dashboard/drives?tab=needs-action");
    expect(html).toContain("/admin-dashboard/drives?applicants=with");
  });
});

describe("the configuration workspace", () => {
  it("shows every step with its state, and what blocks publication", () => {
    const html = renderToStaticMarkup(
      <DriveConfigStepper current="batches" readiness={readiness(false, 3)} onSelect={() => {}} />
    );
    for (const step of DEPARTMENT_DRIVE_STEPS) expect(html).toContain(step.label);
    expect(html).toContain('aria-current="step"');
    expect(html).toContain("Complete");
    expect(html).toContain("Blocked");
    expect(html).toContain("blocking publication");
  });

  it("offers Save Draft & Exit, Back and Save & Continue", () => {
    const html = renderToStaticMarkup(
      <DriveConfigSaveBar
        state={{ kind: "error", message: "Refused." }}
        canSave
        onSave={() => {}}
        onSaveAndExit={() => {}}
        onBack={() => {}}
        onNext={() => {}}
        nextLabel="Save & Continue →"
      />
    );
    expect(html).toContain("Save Draft &amp; Exit");
    expect(html).toContain("Save Draft");
    expect(html).toContain("← Back");
    expect(html).toContain("Save &amp; Continue →");
    // A failed save never looks like a saved one.
    expect(html).toContain("Your changes were not saved.");
    expect(html).not.toContain("Saved ✓");
  });

  it("the publish step's checklist says NOT READY and offers to review", () => {
    const html = renderToStaticMarkup(
      <PublishStep driveId="a" readiness={readiness(false, 3)} dirty={false} onReview={() => {}} />
    );
    expect(html).toContain("NOT READY");
    expect(html).toContain("Review Missing Items");
    expect(html).not.toContain("Publish Drive");
  });

  it("the publish step says READY TO PUBLISH when every step is complete", () => {
    const html = renderToStaticMarkup(
      <PublishStep driveId="a" readiness={readiness(true, 6)} dirty={false} onReview={() => {}} />
    );
    expect(html).toContain("READY TO PUBLISH");
    expect(html).toContain("All required configuration completed.");
    expect(html).toContain("Publish Drive");
  });
});
