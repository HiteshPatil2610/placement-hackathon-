"use server";

import type { DepartmentDriveStatus, Prisma } from "@prisma/client";
import { requireDepartmentAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { endOfIndiaDay, startOfIndiaDay } from "../domain/drive-window";
import { driveKindOf, type DriveKind } from "../domain/drive-kind";
import {
  driveDashboardStatus,
  tabCountsFrom,
  type DriveDashboardStatus,
  type DriveDashboardTab,
  type DriveDashboardTabCounts,
} from "../domain/drive-dashboard-status";
import {
  DRIVE_DASHBOARD_PAGE_SIZE,
  parseDriveDashboardQuery,
  type DriveDashboardQuery,
  type RawDriveDashboardQuery,
} from "../domain/drive-dashboard-query";
import {
  DEPARTMENT_DRIVE_STEPS,
  type DepartmentDriveStepId,
} from "../domain/department-drive-readiness";
import { formatPackage } from "../utils/format-package";
import { getDepartmentDriveReadiness } from "./get-department-central-drives";
import { getRecruitmentProgress } from "./recruitment-progress";

/**
 * The department admin's Drive Management dashboard — lightweight by design.
 *
 * One list for both kinds of drive: every row is this department's instance
 * of a drive (`DriveDepartmentConfig`), which exists for a Super Admin drive
 * from the moment it is assigned and for a department's own drive from the
 * moment it is posted. Filtering, search, counting and paging all happen in
 * SQL; a row carries only what the table shows. Applicants are counted, never
 * loaded. The heavy configuration (form, rules, stages) is read only for the
 * unpublished Super Admin drives on the page being shown, in one batch, to
 * give their setup progress — and never for anything else.
 *
 * Authorization: DEPT_ADMIN only. The department comes from the session and is
 * the first clause of every query, so no filter can widen it.
 */

export interface DriveDashboardKpis {
  total: number;
  needsAction: number;
  drafts: number;
  active: number;
  applications: number;
}

export interface DriveDashboardRow {
  driveId: string;
  kind: DriveKind;
  companyName: string;
  roleName: string;
  packageText: string;
  nextStageDate: Date;
  applicationDeadline: Date;
  applicantCount: number;
  lifecycle: DepartmentDriveStatus;
  status: DriveDashboardStatus;
  /** Setup progress before publishing; null once published, or not tracked. */
  progress: {
    completed: number;
    total: number;
    resumeAt: DepartmentDriveStepId;
    resumeLabel: string;
  } | null;
  /** The last time this department's configuration or the drive changed. */
  updatedAt: Date;
  /** The round the drive is in (e.g. "Aptitude"), when its status is IN_RECRUITMENT. */
  stageName: string | null;
  /** Applicants from this department selected on this drive. */
  selectedCount: number;
}

export interface DriveDashboardList {
  rows: DriveDashboardRow[];
  page: number;
  pageSize: number;
  totalCount: number;
  tabCounts: DriveDashboardTabCounts;
}

// ---------------------------------------------------------------------------
// Where clauses
// ---------------------------------------------------------------------------

/** This department's instances of drives it runs. Always the first clause. */
function scopeWhere(departmentId: string): Prisma.DriveDepartmentConfigWhereInput {
  return {
    departmentId,
    drive: {
      OR: [
        { isCentralDrive: true, eligibleDepartmentLinks: { some: { departmentId } } },
        { isCentralDrive: false, departmentId },
      ],
    },
  };
}

/**
 * A date on the resolved drive — this department's override when it set one,
 * the drive's own otherwise — within a range.
 */
function resolvedDateWhere(
  field: "applicationDeadline" | "nextStageDate",
  range: Prisma.DateTimeFilter
): Prisma.DriveDepartmentConfigWhereInput {
  return {
    OR: [{ [field]: range }, { [field]: null, drive: { [field]: range } }],
  };
}

/** Published and the resolved deadline not yet passed (inclusive, as `getDriveStatus`). */
function publishedOpenWhere(now: Date): Prisma.DriveDepartmentConfigWhereInput {
  return { AND: [{ status: "PUBLISHED" }, resolvedDateWhere("applicationDeadline", { gte: now })] };
}

/** The status tab, in SQL. Mirrors `tabCountsFrom`. */
function tabWhere(tab: DriveDashboardTab, now: Date): Prisma.DriveDepartmentConfigWhereInput {
  switch (tab) {
    case "all":
      return {};
    case "needs-action":
      return { status: { in: ["ASSIGNED", "CONFIGURED"] } };
    case "drafts":
      return { status: "CONFIGURED" };
    case "active":
      return publishedOpenWhere(now);
    case "closed":
      return {
        OR: [
          { status: { in: ["CLOSED", "CANCELLED"] } },
          { AND: [{ status: "PUBLISHED" }, resolvedDateWhere("applicationDeadline", { lt: now })] },
        ],
      };
    case "archived":
      return { status: "ARCHIVED" };
  }
}

/** Search, type and the "More Filters" — everything but the tab. */
function filterWhere(
  query: DriveDashboardQuery,
  departmentId: string
): Prisma.DriveDepartmentConfigWhereInput[] {
  const clauses: Prisma.DriveDepartmentConfigWhereInput[] = [];

  if (query.type !== "all") {
    clauses.push({ drive: { isCentralDrive: query.type === "central" } });
  }
  if (query.q) {
    const contains = { contains: query.q, mode: "insensitive" as const };
    clauses.push({
      OR: [
        { drive: { companyName: contains } },
        { drive: { roleName: contains } },
        { roleName: contains },
      ],
    });
  }

  const range = (from: string | null, to: string | null): Prisma.DateTimeFilter | null => {
    if (!from && !to) return null;
    return {
      ...(from ? { gte: startOfIndiaDay(from) } : {}),
      ...(to ? { lte: endOfIndiaDay(to) } : {}),
    };
  };
  const driveRange = range(query.driveFrom, query.driveTo);
  if (driveRange) clauses.push(resolvedDateWhere("nextStageDate", driveRange));
  const deadlineRange = range(query.deadlineFrom, query.deadlineTo);
  if (deadlineRange) clauses.push(resolvedDateWhere("applicationDeadline", deadlineRange));

  if (query.applicants !== "any") {
    const fromThisDepartment = { student: { departmentId } };
    clauses.push({
      drive: {
        applications: query.applicants === "with" ? { some: fromThisDepartment } : { none: fromThisDepartment },
      },
    });
  }
  if (query.minPackage !== null) {
    clauses.push({ drive: { packageOffered: { gte: query.minPackage } } });
  }

  return clauses;
}

function orderBy(query: DriveDashboardQuery): Prisma.DriveDepartmentConfigOrderByWithRelationInput[] {
  switch (query.sort) {
    case "drive-date":
      return [{ drive: { nextStageDate: "asc" } }, { id: "asc" }];
    case "deadline":
      return [{ drive: { applicationDeadline: "asc" } }, { id: "asc" }];
    case "updated":
      return [{ updatedAt: "desc" }, { id: "asc" }];
  }
}

// ---------------------------------------------------------------------------
// Aggregates
// ---------------------------------------------------------------------------

/** Rows per lifecycle status and the published-and-open count, for one where. */
async function countByTab(
  where: Prisma.DriveDepartmentConfigWhereInput,
  now: Date
): Promise<DriveDashboardTabCounts> {
  const [groups, publishedOpen] = await Promise.all([
    prisma.driveDepartmentConfig.groupBy({ by: ["status"], where, _count: { _all: true } }),
    prisma.driveDepartmentConfig.count({ where: { AND: [where, publishedOpenWhere(now)] } }),
  ]);
  const byStatus: Partial<Record<DepartmentDriveStatus, number>> = {};
  for (const group of groups) byStatus[group.status] = group._count._all;
  return tabCountsFrom(byStatus, publishedOpen);
}

/**
 * The KPI cards: department-wide, unaffected by the list's filters. Two
 * aggregates for the drives, one count for the applications — no rows.
 */
export async function getDepartmentDriveKpis(): Promise<DriveDashboardKpis> {
  const { department } = await requireDepartmentAdmin();
  const now = new Date();
  const scope = scopeWhere(department.id);

  const [counts, applications] = await Promise.all([
    countByTab(scope, now),
    prisma.driveApplication.count({
      where: {
        student: { departmentId: department.id },
        drive: { departmentConfigs: { some: scope } },
      },
    }),
  ]);

  return {
    total: counts.all,
    needsAction: counts["needs-action"],
    drafts: counts.drafts,
    active: counts.active,
    applications,
  };
}

// ---------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------

export async function getDepartmentDriveList(raw: RawDriveDashboardQuery): Promise<DriveDashboardList> {
  const { department } = await requireDepartmentAdmin();
  const query = parseDriveDashboardQuery(raw ?? {});
  const now = new Date();

  // Scope first; filters only narrow it.
  const filtered: Prisma.DriveDepartmentConfigWhereInput = {
    AND: [scopeWhere(department.id), ...filterWhere(query, department.id)],
  };
  const where: Prisma.DriveDepartmentConfigWhereInput = {
    AND: [filtered, tabWhere(query.tab, now)],
  };

  const [tabCounts, totalCount] = await Promise.all([
    countByTab(filtered, now),
    prisma.driveDepartmentConfig.count({ where }),
  ]);

  // A page past the end shows the last one rather than nothing.
  const lastPage = Math.max(1, Math.ceil(totalCount / DRIVE_DASHBOARD_PAGE_SIZE));
  const page = Math.min(query.page, lastPage);

  const instances = await prisma.driveDepartmentConfig.findMany({
    where,
    orderBy: orderBy(query),
    skip: (page - 1) * DRIVE_DASHBOARD_PAGE_SIZE,
    take: DRIVE_DASHBOARD_PAGE_SIZE,
    select: {
      status: true,
      roleName: true,
      nextStageDate: true,
      applicationDeadline: true,
      updatedAt: true,
      drive: {
        select: {
          id: true,
          isCentralDrive: true,
          departmentId: true,
          companyName: true,
          roleName: true,
          packageOffered: true,
          packageDisplay: true,
          nextStageDate: true,
          applicationDeadline: true,
          updatedAt: true,
          _count: {
            select: { applications: { where: { student: { departmentId: department.id } } } },
          },
        },
      },
    },
  });

  // Setup progress, only where it means something: unpublished Super Admin
  // drives on this page. A department's own drive is live from the moment it
  // is posted, so it has no setup to track.
  const unpublishedCentral = instances
    .filter(
      (instance) =>
        instance.drive.isCentralDrive &&
        (instance.status === "ASSIGNED" || instance.status === "CONFIGURED")
    )
    .map((instance) => instance.drive.id);
  // Recruitment progress, only for drives students have seen. Counts only.
  const published = instances
    .filter((instance) => instance.status !== "ASSIGNED" && instance.status !== "CONFIGURED")
    .map((instance) => instance.drive.id);
  const [readiness, progressByDrive] = await Promise.all([
    unpublishedCentral.length > 0
      ? getDepartmentDriveReadiness(unpublishedCentral)
      : Promise.resolve({} as Awaited<ReturnType<typeof getDepartmentDriveReadiness>>),
    getRecruitmentProgress(department.id, published),
  ]);

  const rows: DriveDashboardRow[] = instances.map((instance) => {
    const drive = instance.drive;
    const deadline = instance.applicationDeadline ?? drive.applicationDeadline;
    const ready = readiness[drive.id]?.ready ?? false;
    const steps = readiness[drive.id]?.steps;
    const contentSteps = steps?.filter((step) => step.id !== "publish");
    const resumeAt = readiness[drive.id]?.resumeAt;

    return {
      driveId: drive.id,
      kind: driveKindOf(drive),
      companyName: drive.companyName,
      roleName: instance.roleName ?? drive.roleName,
      packageText: formatPackage(drive),
      nextStageDate: instance.nextStageDate ?? drive.nextStageDate,
      applicationDeadline: deadline,
      applicantCount: drive._count.applications,
      lifecycle: instance.status,
      status: driveDashboardStatus({
        status: instance.status,
        ready,
        deadlineOpen: deadline.getTime() >= now.getTime(),
        progress: progressByDrive[drive.id] ?? null,
      }),
      progress:
        contentSteps && resumeAt
          ? {
              completed: contentSteps.filter((step) => step.complete).length,
              total: DEPARTMENT_DRIVE_STEPS.length,
              resumeAt,
              resumeLabel:
                DEPARTMENT_DRIVE_STEPS.find((step) => step.id === resumeAt)?.label ?? "Publish",
            }
          : null,
      updatedAt:
        instance.updatedAt.getTime() > drive.updatedAt.getTime() ? instance.updatedAt : drive.updatedAt,
      stageName: progressByDrive[drive.id]?.frontier?.name ?? null,
      selectedCount: progressByDrive[drive.id]?.selected ?? 0,
    };
  });

  return { rows, page, pageSize: DRIVE_DASHBOARD_PAGE_SIZE, totalCount, tabCounts };
}
