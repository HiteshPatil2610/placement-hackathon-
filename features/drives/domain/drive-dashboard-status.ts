import type { DepartmentDriveStatus } from "@prisma/client";
import { canTransitionDepartmentDrive } from "./drive-lifecycle";
import type { DriveKind } from "./drive-kind";

/**
 * The department admin's Drive Management dashboard: what a drive's status is
 * called there, which tab it falls under, and what the admin should do next.
 *
 * Nothing new is stored. The status is read off the lifecycle the database
 * already keeps (`DriveDepartmentConfig.status`), the server's publish
 * readiness and the resolved application deadline, and given the name the
 * admin reads:
 *
 *   ASSIGNED   → Needs Setup   (or Ready to Publish once every step is complete)
 *   CONFIGURED → Draft         (or Ready to Publish once every step is complete)
 *   PUBLISHED  → Published     (Applications Closed once the deadline passed)
 *              → <stage name>  once a promotion round moved anyone past the
 *                              first stage (e.g. "Aptitude")
 *              → Completed     once anyone is selected or reaches the final
 *                              (Offer) stage, or nobody is left in progress
 *   CLOSED     → Completed     (the admin closed the drive)
 *   ARCHIVED   → Archived
 *   CANCELLED  → Cancelled
 *
 * One function, so the row badge, the tab it is counted under and its primary
 * action can never disagree. Pure: no database, no session.
 */

export type DriveDashboardStatus =
  | "NEEDS_SETUP"
  | "DRAFT"
  | "READY"
  | "PUBLISHED"
  | "APPLICATIONS_CLOSED"
  | "IN_RECRUITMENT"
  | "COMPLETED"
  | "ARCHIVED"
  | "CANCELLED";

export const DRIVE_DASHBOARD_STATUS_LABELS: Record<DriveDashboardStatus, string> = {
  NEEDS_SETUP: "Needs Setup",
  DRAFT: "Draft",
  READY: "Ready to Publish",
  PUBLISHED: "Published",
  APPLICATIONS_CLOSED: "Applications Closed",
  // Shown as the stage's own name; this is the fallback.
  IN_RECRUITMENT: "In Recruitment",
  COMPLETED: "Completed",
  ARCHIVED: "Archived",
  CANCELLED: "Cancelled",
};

/**
 * Where recruitment on a published drive has got to, for this department:
 * counted from its applications, never stored.
 */
export interface RecruitmentProgress {
  applicants: number;
  inProgress: number;
  selected: number;
  /**
   * The furthest stage an in-progress applicant is at — the round the drive
   * is in. Null when nobody is in progress.
   */
  frontier: { name: string; sortOrder: number; stageType: string } | null;
}

export function driveDashboardStatus(input: {
  status: DepartmentDriveStatus;
  /** The server's publish readiness. Only read before publishing. */
  ready: boolean;
  /** Whether the resolved application deadline is still ahead. */
  deadlineOpen: boolean;
  /** Recruitment so far; without it a published drive is named by its deadline only. */
  progress?: RecruitmentProgress | null;
}): DriveDashboardStatus {
  switch (input.status) {
    case "ASSIGNED":
      return input.ready ? "READY" : "NEEDS_SETUP";
    case "CONFIGURED":
      return input.ready ? "READY" : "DRAFT";
    case "PUBLISHED": {
      const progress = input.progress;
      if (progress) {
        // Someone selected, or someone at the final stage: the drive is done.
        if (progress.selected > 0 || progress.frontier?.stageType === "OFFER") return "COMPLETED";
        // Past the first stage: the drive is in that round.
        if (progress.frontier && progress.frontier.stageType !== "APPLICATION") return "IN_RECRUITMENT";
        // Applications over and everyone decided, with nobody left in progress.
        if (!input.deadlineOpen && progress.applicants > 0 && progress.inProgress === 0) return "COMPLETED";
      }
      return input.deadlineOpen ? "PUBLISHED" : "APPLICATIONS_CLOSED";
    }
    case "CLOSED":
      // The admin closed the drive.
      return "COMPLETED";
    case "ARCHIVED":
      return "ARCHIVED";
    case "CANCELLED":
      return "CANCELLED";
  }
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

/**
 * The status tabs. Each is a filter over the same dataset, answered in SQL by
 * `dashboardTabWhere` (queries/get-department-drive-dashboard.ts):
 *
 *   needs-action  not yet published (ASSIGNED or CONFIGURED)
 *   drafts        saved configuration, not yet published (CONFIGURED)
 *   active        published, deadline still ahead
 *   closed        closed or cancelled, or published with the deadline passed
 *   archived      archived
 */
export const DRIVE_DASHBOARD_TABS = [
  { id: "all", label: "All" },
  { id: "needs-action", label: "Needs Action" },
  { id: "drafts", label: "Drafts" },
  { id: "active", label: "Active" },
  { id: "closed", label: "Closed" },
  { id: "archived", label: "Archived" },
] as const;

export type DriveDashboardTab = (typeof DRIVE_DASHBOARD_TABS)[number]["id"];

export type DriveDashboardTabCounts = Record<DriveDashboardTab, number>;

/**
 * Tab counts from two cheap aggregates: rows per lifecycle status, and how
 * many PUBLISHED rows still have their deadline ahead.
 */
export function tabCountsFrom(
  byStatus: Partial<Record<DepartmentDriveStatus, number>>,
  publishedOpen: number
): DriveDashboardTabCounts {
  const n = (status: DepartmentDriveStatus) => byStatus[status] ?? 0;
  const all = Object.values(byStatus).reduce((sum, count) => sum + (count ?? 0), 0);
  return {
    all,
    "needs-action": n("ASSIGNED") + n("CONFIGURED"),
    drafts: n("CONFIGURED"),
    active: publishedOpen,
    closed: n("CLOSED") + n("CANCELLED") + Math.max(0, n("PUBLISHED") - publishedOpen),
    archived: n("ARCHIVED"),
  };
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

/**
 * Where an action leads:
 *   configure     the configuration workspace (a Super Admin drive), or the
 *                 department's own drive form
 *   publish       the workspace's Publish step
 *   view          the drive workspace
 *   applications  the drive workspace's Applications tab
 */
export type DriveActionTarget = "configure" | "publish" | "view" | "applications";

export interface DrivePrimaryAction {
  target: DriveActionTarget;
  label: string;
}

/** The most useful next step for a drive — never a generic "Edit". */
export function primaryDriveAction(
  status: DriveDashboardStatus,
  applicantCount: number
): DrivePrimaryAction {
  switch (status) {
    case "NEEDS_SETUP":
    case "DRAFT":
      return { target: "configure", label: "Continue Setup" };
    case "READY":
      return { target: "publish", label: "Review & Publish" };
    case "PUBLISHED":
      return applicantCount > 0
        ? { target: "applications", label: "Applications" }
        : { target: "view", label: "View Drive" };
    case "APPLICATIONS_CLOSED":
    case "IN_RECRUITMENT":
      return { target: "applications", label: "Applications" };
    case "COMPLETED":
      return { target: "applications", label: "View Results" };
    case "ARCHIVED":
    case "CANCELLED":
      return { target: "view", label: "View" };
  }
}

export type DriveMenuItem =
  | { kind: "link"; target: DriveActionTarget | "edit-logistics" | "export"; label: string }
  | { kind: "transition"; to: "CLOSED" | "ARCHIVED"; label: string };

/**
 * The three-dot menu. Applications appear only once a drive has been
 * published to students, and a lifecycle change is offered only when
 * `canTransitionDepartmentDrive` — the rule the server action enforces —
 * allows it. Hiding an item is guidance, not security: the actions check
 * again.
 */
export function secondaryDriveActions(input: {
  status: DriveDashboardStatus;
  lifecycle: DepartmentDriveStatus;
  kind: DriveKind;
  applicantCount: number;
}): DriveMenuItem[] {
  const { status, lifecycle, kind, applicantCount } = input;
  const items: DriveMenuItem[] = [];
  const published =
    status === "PUBLISHED" ||
    status === "APPLICATIONS_CLOSED" ||
    status === "IN_RECRUITMENT" ||
    status === "COMPLETED";
  const hasBeenPublished = published || status === "ARCHIVED" || status === "CANCELLED";

  switch (status) {
    case "NEEDS_SETUP":
    case "DRAFT":
      items.push({ kind: "link", target: "configure", label: "Continue Setup" });
      break;
    case "READY":
      items.push({ kind: "link", target: "publish", label: "Review & Publish" });
      items.push({ kind: "link", target: "configure", label: "Continue Setup" });
      break;
  }

  items.push({
    kind: "link",
    target: "view",
    label: hasBeenPublished ? "View Drive" : "View Details",
  });

  if (hasBeenPublished && (published || applicantCount > 0)) {
    items.push({ kind: "link", target: "applications", label: "Applications" });
  }
  if (published) {
    items.push({
      kind: "link",
      target: "edit-logistics",
      label: kind === "CENTRAL" ? "Edit Logistics / Config" : "Edit Drive",
    });
  }
  if (hasBeenPublished && applicantCount > 0) {
    items.push({ kind: "link", target: "export", label: "Export Applications" });
  }

  if (canTransitionDepartmentDrive(lifecycle, "CLOSED").valid) {
    items.push({ kind: "transition", to: "CLOSED", label: "Close Drive (mark completed)" });
  }
  if (canTransitionDepartmentDrive(lifecycle, "ARCHIVED").valid) {
    items.push({ kind: "transition", to: "ARCHIVED", label: "Archive" });
  }

  return items;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;

/** The India calendar day an instant falls on, as a day number. */
function indiaDayNumber(instant: Date): number {
  return Math.floor((instant.getTime() + 5.5 * 60 * 60 * 1000) / DAY_MS);
}

/**
 * "Today", "Tomorrow", "3 days away", "2 days ago" — the supplementary label
 * shown next to a real date. Counted in India calendar days.
 */
export function relativeDayLabel(date: Date, now: Date = new Date()): string {
  const diff = indiaDayNumber(date) - indiaDayNumber(now);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return diff > 0 ? `${diff} days away` : `${-diff} days ago`;
}

/** Whether a date is within the next `days` India days (today included). */
export function isWithinDays(date: Date, days: number, now: Date = new Date()): boolean {
  const diff = indiaDayNumber(date) - indiaDayNumber(now);
  return diff >= 0 && diff <= days;
}
