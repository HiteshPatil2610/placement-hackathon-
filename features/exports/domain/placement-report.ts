import type { ApplicationStatus } from "@prisma/client";
import { batchLabel } from "@/features/students/utils/batch";

/**
 * The department placement report (roadmap Part 1.3): one export pack with
 * the same numbers the Reports page shows, plus a per-drive breakdown.
 *
 * Each metric is defined once below, with its formula and its denominator,
 * and that definition is written into the file next to the number, so a
 * reader never has to guess what "placement rate" was a fraction of. The
 * funnel counts come straight from `getDepartmentInsights` (the page's own
 * query), so the page and the file cannot disagree.
 *
 * Pure: the action loads the rows and this shapes them. CSV and Excel are
 * both written from these rows.
 */

export const REPORT_FORMATS = ["xlsx", "csv"] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

export function isReportFormat(value: unknown): value is ReportFormat {
  return typeof value === "string" && (REPORT_FORMATS as readonly string[]).includes(value);
}

export interface ReportFunnel {
  totalStudents: number;
  eligibleStudents: number;
  appliedStudents: number;
  placedStudents: number;
  placementRate: number;
  participationRate: number;
  activeDrivesCount: number;
}

/** One application of a student in scope, as the per-drive breakdown needs it. */
export interface ReportApplication {
  driveId: string;
  companyName: string;
  roleName: string;
  packageText: string;
  status: ApplicationStatus;
  /** True once past the application/screening stage (same rule as the "shortlisted" export). */
  pastScreening: boolean;
  appliedAt: Date;
}

export interface ReportScope {
  departmentName: string;
  departmentCode: string;
  batchYear: number | null;
  semester: number | null;
  generatedAt: Date;
}

export const SUMMARY_COLUMNS = ["Metric", "Value", "Denominator", "Definition"] as const;
export const DRIVE_COLUMNS = [
  "Company",
  "Role",
  "Package",
  "Applications",
  "Shortlisted",
  "Selected",
  "Rejected",
  "Withdrawn",
  "In progress",
  "Selection rate",
  "First application",
  "Last application",
] as const;

type Row = Record<string, string | number | null>;

/** "12.5%" — or "n/a" when there is no denominator, which is not the same as 0%. */
export function rate(numerator: number, denominator: number): string {
  if (denominator === 0) return "n/a";
  const value = Math.round((numerator / denominator) * 1000) / 10;
  return `${value}%`;
}

const day = (date: Date) => date.toISOString().slice(0, 10);

export function describeScope(scope: ReportScope): Row[] {
  return [
    { Metric: "Department", Value: `${scope.departmentName} (${scope.departmentCode})`, Denominator: null, Definition: null },
    {
      Metric: "Batch filter",
      Value: scope.batchYear === null ? "All batches" : batchLabel(scope.batchYear),
      Denominator: null,
      Definition: "Student.expectedPassoutYear",
    },
    {
      Metric: "Semester filter",
      Value: scope.semester === null ? "All semesters" : `Semester ${scope.semester}`,
      Denominator: null,
      Definition: "Current semester on the student's academic record",
    },
    {
      Metric: "Period",
      Value: `All records up to ${scope.generatedAt.toISOString().replace("T", " ").slice(0, 16)} UTC`,
      Denominator: null,
      Definition: "Counts are as of the moment the report was generated; there is no start date.",
    },
  ];
}

export function buildSummaryRows(funnel: ReportFunnel, scope: ReportScope): Row[] {
  const pool = `Eligible pool (${funnel.eligibleStudents})`;
  return [
    ...describeScope(scope),
    {
      Metric: "Students on roster",
      Value: funnel.totalStudents,
      Denominator: null,
      Definition: "Every student of the department matching the filters, registered or not.",
    },
    {
      Metric: "Eligible pool",
      Value: funnel.eligibleStudents,
      Denominator: `Roster (${funnel.totalStudents})`,
      Definition: "Registered students who are opted in to placement, or already placed.",
    },
    {
      Metric: "Applied students",
      Value: funnel.appliedStudents,
      Denominator: pool,
      Definition: "Eligible students with at least one application.",
    },
    {
      Metric: "Placed students",
      Value: funnel.placedStudents,
      Denominator: pool,
      Definition: "Eligible students holding an active (unrevoked) placement.",
    },
    {
      Metric: "Participation rate",
      Value: rate(funnel.appliedStudents, funnel.eligibleStudents),
      Denominator: pool,
      Definition: "Applied students ÷ eligible pool.",
    },
    {
      Metric: "Placement rate",
      Value: rate(funnel.placedStudents, funnel.eligibleStudents),
      Denominator: pool,
      Definition: "Placed students ÷ eligible pool.",
    },
    {
      Metric: "Drives taking applications",
      Value: funnel.activeDrivesCount,
      Denominator: null,
      Definition: "Drives of this department open now. Not affected by the batch/semester filter.",
    },
  ];
}

/**
 * Per drive, the applications of students in scope. Rates are of that drive's
 * applications; a drive with no applications shows "n/a", not 0%.
 */
export function buildDriveRows(applications: ReportApplication[]): Row[] {
  const byDrive = new Map<string, ReportApplication[]>();
  for (const application of applications) {
    const list = byDrive.get(application.driveId) ?? [];
    list.push(application);
    byDrive.set(application.driveId, list);
  }

  const rows = [...byDrive.values()].map((list) => {
    const first = list[0];
    const count = (status: ApplicationStatus) => list.filter((a) => a.status === status).length;
    const dates = list.map((a) => a.appliedAt.getTime());
    const selected = count("SELECTED");
    return {
      Company: first.companyName,
      Role: first.roleName,
      Package: first.packageText,
      Applications: list.length,
      Shortlisted: list.filter((a) => a.status === "IN_PROGRESS" && a.pastScreening).length,
      Selected: selected,
      Rejected: count("REJECTED"),
      Withdrawn: count("WITHDRAWN"),
      "In progress": count("IN_PROGRESS"),
      "Selection rate": rate(selected, list.length),
      "First application": day(new Date(Math.min(...dates))),
      "Last application": day(new Date(Math.max(...dates))),
    } satisfies Row;
  });

  return rows.sort(
    (a, b) => b.Applications - a.Applications || String(a.Company).localeCompare(String(b.Company))
  );
}

export function reportFilename(scope: ReportScope): string {
  const parts = [
    "placement-report",
    scope.departmentCode.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    scope.batchYear === null ? null : `batch-${scope.batchYear}`,
    scope.semester === null ? null : `sem-${scope.semester}`,
    day(scope.generatedAt),
  ];
  return parts.filter(Boolean).join("-");
}
