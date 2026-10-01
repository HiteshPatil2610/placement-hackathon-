import { z } from "zod";
import { DRIVE_DASHBOARD_TABS, type DriveDashboardTab } from "./drive-dashboard-status";

/**
 * The Drive Management dashboard's list state, read from the URL.
 *
 * Every value is validated on its own and a value that does not parse is
 * dropped — never passed on, and never allowed to widen the list. The
 * department scope is not part of this: it always comes from the session.
 */

export const DRIVE_DASHBOARD_PAGE_SIZE = 20;

export const DRIVE_DASHBOARD_SORTS = [
  { id: "updated", label: "Recently updated" },
  { id: "drive-date", label: "Next stage date" },
  { id: "deadline", label: "Application deadline" },
] as const;

export type DriveDashboardSort = (typeof DRIVE_DASHBOARD_SORTS)[number]["id"];
export type DriveDashboardType = "all" | "central" | "department";
export type DriveDashboardApplicants = "any" | "with" | "none";

export interface DriveDashboardQuery {
  tab: DriveDashboardTab;
  type: DriveDashboardType;
  q: string;
  page: number;
  sort: DriveDashboardSort;
  /** India days, YYYY-MM-DD, inclusive. */
  driveFrom: string | null;
  driveTo: string | null;
  deadlineFrom: string | null;
  deadlineTo: string | null;
  applicants: DriveDashboardApplicants;
  /** Minimum package in LPA, compared with the numeric package column. */
  minPackage: number | null;
}

export type RawDriveDashboardQuery = Record<string, string | string[] | undefined>;

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const fields = {
  tab: z.enum(DRIVE_DASHBOARD_TABS.map((tab) => tab.id) as [DriveDashboardTab, ...DriveDashboardTab[]]),
  type: z.enum(["all", "central", "department"]),
  q: z.string().trim().max(100),
  page: z.coerce.number().int().min(1).max(10_000),
  sort: z.enum(DRIVE_DASHBOARD_SORTS.map((sort) => sort.id) as [DriveDashboardSort, ...DriveDashboardSort[]]),
  applicants: z.enum(["any", "with", "none"]),
  minPackage: z.coerce.number().min(0).max(1_000),
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function pick<T>(schema: z.ZodType<T>, value: string | undefined, fallback: T): T {
  if (value === undefined || value === "") return fallback;
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : fallback;
}

function dayOrNull(value: string | undefined): string | null {
  return value && day.safeParse(value).success ? value : null;
}

export function parseDriveDashboardQuery(raw: RawDriveDashboardQuery): DriveDashboardQuery {
  const get = (key: string) => first(raw[key]);
  return {
    tab: pick(fields.tab, get("tab"), "all"),
    type: pick(fields.type, get("type"), "all"),
    q: pick(fields.q, get("q"), ""),
    page: pick(fields.page, get("page"), 1),
    sort: pick(fields.sort, get("sort"), "updated"),
    driveFrom: dayOrNull(get("driveFrom")),
    driveTo: dayOrNull(get("driveTo")),
    deadlineFrom: dayOrNull(get("deadlineFrom")),
    deadlineTo: dayOrNull(get("deadlineTo")),
    applicants: pick(fields.applicants, get("applicants"), "any"),
    minPackage: pick(fields.minPackage, get("minPackage"), null as number | null),
  };
}

/** How many of the "More Filters" are in use — shown on the toggle. */
export function activeMoreFilterCount(query: DriveDashboardQuery): number {
  return [
    query.driveFrom,
    query.driveTo,
    query.deadlineFrom,
    query.deadlineTo,
    query.applicants !== "any" ? query.applicants : null,
    query.minPackage,
  ].filter((value) => value !== null).length;
}

/** Whether anything narrows the list beyond the status tab. */
export function hasListFilters(query: DriveDashboardQuery): boolean {
  return query.type !== "all" || query.q !== "" || activeMoreFilterCount(query) > 0;
}

/**
 * The URL for a list state, keeping only non-default values so links stay
 * short. `overrides` replaces fields; changing a filter resets the page.
 */
export function driveDashboardHref(
  query: DriveDashboardQuery,
  overrides: Partial<DriveDashboardQuery> = {},
  basePath = "/admin-dashboard/drives"
): string {
  const next = { ...query, ...overrides };
  const params = new URLSearchParams();
  if (next.tab !== "all") params.set("tab", next.tab);
  if (next.type !== "all") params.set("type", next.type);
  if (next.q) params.set("q", next.q);
  if (next.sort !== "updated") params.set("sort", next.sort);
  if (next.driveFrom) params.set("driveFrom", next.driveFrom);
  if (next.driveTo) params.set("driveTo", next.driveTo);
  if (next.deadlineFrom) params.set("deadlineFrom", next.deadlineFrom);
  if (next.deadlineTo) params.set("deadlineTo", next.deadlineTo);
  if (next.applicants !== "any") params.set("applicants", next.applicants);
  if (next.minPackage !== null) params.set("minPackage", String(next.minPackage));
  if (next.page > 1) params.set("page", String(next.page));
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}
