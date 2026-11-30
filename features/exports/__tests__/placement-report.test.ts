import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * The department placement report (roadmap 1.3). Every rate names its
 * denominator; a missing denominator is "n/a", never 0%; the file reuses the
 * page's funnel; and the action can only ever report on the caller's own
 * department.
 */

vi.mock("@/lib/prisma", () => ({
  prisma: { driveApplication: { findMany: vi.fn() } },
}));
vi.mock("@/lib/auth", () => ({
  requireDepartmentAdmin: vi.fn(),
  AuthorizationError: class AuthorizationError extends Error {},
}));
vi.mock("@/lib/audit", () => ({
  createAuditLog: vi.fn(async () => undefined),
  AuditAction: { EXPORT: "EXPORT" },
  AuditEntityType: { DEPARTMENT: "Department" },
}));
vi.mock("@/lib/security/rate-limit", () => ({
  limitAction: vi.fn(async () => undefined),
  RateLimitError: class RateLimitError extends Error {},
}));
vi.mock("@/features/students/queries/get-department-insights", () => ({
  getDepartmentInsights: vi.fn(),
}));

import XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { requireDepartmentAdmin } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { getDepartmentInsights } from "@/features/students/queries/get-department-insights";
import { exportDepartmentReport } from "../actions/export-department-report";
import {
  buildDriveRows,
  buildSummaryRows,
  rate,
  reportFilename,
  type ReportApplication,
  type ReportScope,
} from "../domain/placement-report";

const scope: ReportScope = {
  departmentName: "Computer Engineering",
  departmentCode: "COMP",
  batchYear: 2027,
  semester: null,
  generatedAt: new Date("2026-11-30T10:00:00Z"),
};

const funnel = {
  totalStudents: 120,
  eligibleStudents: 100,
  appliedStudents: 80,
  placedStudents: 25,
  placementRate: 25,
  participationRate: 80,
  activeDrivesCount: 3,
};

const app = (over: Partial<ReportApplication> = {}): ReportApplication => ({
  driveId: "d1",
  companyName: "Acme",
  roleName: "SDE",
  packageText: "12 LPA",
  status: "IN_PROGRESS",
  pastScreening: false,
  appliedAt: new Date("2026-09-01T00:00:00Z"),
  ...over,
});

describe("placement report domain", () => {
  it("says n/a, not 0%, when there is no denominator", () => {
    expect(rate(0, 0)).toBe("n/a");
    expect(rate(1, 3)).toBe("33.3%");
  });

  it("labels each rate with its denominator and the filters and period", () => {
    const rows = buildSummaryRows(funnel, scope);
    const byMetric = Object.fromEntries(rows.map((row) => [row.Metric, row]));
    expect(byMetric["Placement rate"]).toMatchObject({ Value: "25%", Denominator: "Eligible pool (100)" });
    expect(byMetric["Participation rate"]).toMatchObject({ Value: "80%", Denominator: "Eligible pool (100)" });
    expect(byMetric["Batch filter"].Value).toBe("2023-27");
    expect(byMetric["Semester filter"].Value).toBe("All semesters");
    expect(String(byMetric["Period"].Value)).toContain("2026-11-30 10:00");
  });

  it("counts each drive's applications by outcome", () => {
    const rows = buildDriveRows([
      app({ status: "SELECTED", appliedAt: new Date("2026-09-03T00:00:00Z") }),
      app({ status: "REJECTED" }),
      app({ status: "IN_PROGRESS", pastScreening: true }),
      app({ status: "WITHDRAWN" }),
      app({ driveId: "d2", companyName: "Beta", status: "IN_PROGRESS" }),
    ]);
    expect(rows[0]).toMatchObject({
      Company: "Acme",
      Applications: 4,
      Selected: 1,
      Rejected: 1,
      Withdrawn: 1,
      "In progress": 1,
      Shortlisted: 1,
      "Selection rate": "25%",
      "First application": "2026-09-01",
      "Last application": "2026-09-03",
    });
    expect(rows[1]).toMatchObject({ Company: "Beta", Applications: 1, Selected: 0, "Selection rate": "0%" });
  });

  it("names the file after the department, filters and date", () => {
    expect(reportFilename(scope)).toBe("placement-report-comp-batch-2027-2026-11-30");
  });
});

describe("exportDepartmentReport", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(requireDepartmentAdmin).mockResolvedValue({
      user: { id: "admin-1" },
      department: { id: "dept-comp", name: "Computer Engineering", code: "COMP" },
    } as never);
    vi.mocked(getDepartmentInsights).mockResolvedValue({ ...funnel, availableBatches: [], availableSemesters: [] });
    vi.mocked(prisma.driveApplication.findMany).mockResolvedValue([
      {
        driveId: "d1",
        status: "SELECTED",
        appliedAt: new Date("2026-09-01T00:00:00Z"),
        currentStage: { stageType: "OFFER" },
        drive: { companyName: "=HYPERLINK(\"x\")", roleName: "SDE", packageDisplay: "12 LPA", packageOffered: null },
      },
    ] as never);
  });

  it("scopes to the admin's own department and audits the export", async () => {
    const result = await exportDepartmentReport({ batchYear: 2027, semester: null, format: "csv" });
    expect(result.success).toBe(true);
    const where = vi.mocked(prisma.driveApplication.findMany).mock.calls[0][0]!.where;
    expect(where).toEqual({ student: { departmentId: "dept-comp", expectedPassoutYear: 2027 } });
    expect(getDepartmentInsights).toHaveBeenCalledWith({ batchYear: 2027, semester: null });
    expect(createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "EXPORT", entityType: "Department", entityId: "dept-comp" })
    );
  });

  it("defuses a spreadsheet formula in the CSV", async () => {
    const result = await exportDepartmentReport({ batchYear: null, semester: null, format: "csv" });
    expect(result.success && result.format === "csv" && result.csv).toContain("\"'=HYPERLINK(\"\"x\"\")\"");
  });

  it("builds an Excel workbook with a Summary and a By drive sheet, formula as plain text", async () => {
    const result = await exportDepartmentReport({ batchYear: null, semester: 7, format: "xlsx" });
    if (!result.success || result.format !== "xlsx") throw new Error("expected an xlsx result");
    const book = XLSX.read(result.base64, { type: "base64" });
    expect(book.SheetNames).toEqual(["Summary", "By drive"]);
    const cell = book.Sheets["By drive"]["A2"];
    expect(cell.t).toBe("s");
    expect(cell.f).toBeUndefined();
  });

  it("refuses an unknown format or an out-of-range filter before reading anything", async () => {
    expect(await exportDepartmentReport({ batchYear: null, semester: null, format: "pdf" })).toMatchObject({ success: false });
    expect(await exportDepartmentReport({ batchYear: null, semester: 42, format: "csv" })).toMatchObject({ success: false });
    expect(requireDepartmentAdmin).not.toHaveBeenCalled();
    expect(prisma.driveApplication.findMany).not.toHaveBeenCalled();
  });
});
