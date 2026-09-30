import { describe, expect, it } from "vitest";
import {
  driveDashboardStatus,
  primaryDriveAction,
  relativeDayLabel,
  secondaryDriveActions,
  tabCountsFrom,
  isWithinDays,
  type DriveMenuItem,
} from "../domain/drive-dashboard-status";
import {
  activeMoreFilterCount,
  driveDashboardHref,
  hasListFilters,
  parseDriveDashboardQuery,
} from "../domain/drive-dashboard-query";

/**
 * The Drive Management dashboard's rules: what a drive is called, which tab
 * counts it, what the admin is offered next, and how the list state is read
 * from the URL.
 */

describe("tab counts", () => {
  it("derives every tab from status counts and the published-open count", () => {
    const counts = tabCountsFrom(
      { ASSIGNED: 2, CONFIGURED: 3, PUBLISHED: 5, CLOSED: 1, CANCELLED: 1, ARCHIVED: 4 },
      3
    );
    expect(counts).toEqual({
      all: 16,
      "needs-action": 5,
      drafts: 3,
      active: 3,
      // CLOSED + CANCELLED + the published drives whose deadline passed.
      closed: 4,
      archived: 4,
    });
  });

  it("counts nothing for an empty department", () => {
    expect(tabCountsFrom({}, 0)).toEqual({
      all: 0,
      "needs-action": 0,
      drafts: 0,
      active: 0,
      closed: 0,
      archived: 0,
    });
  });
});

describe("primary action", () => {
  it("is the most useful next step, never a generic Edit", () => {
    expect(primaryDriveAction("NEEDS_SETUP", 0)).toEqual({ target: "configure", label: "Continue Setup" });
    expect(primaryDriveAction("DRAFT", 0)).toEqual({ target: "configure", label: "Continue Setup" });
    expect(primaryDriveAction("READY", 0)).toEqual({ target: "publish", label: "Review & Publish" });
    expect(primaryDriveAction("PUBLISHED", 0)).toEqual({ target: "view", label: "View Drive" });
    expect(primaryDriveAction("PUBLISHED", 3)).toEqual({ target: "applications", label: "Applications" });
    expect(primaryDriveAction("APPLICATIONS_CLOSED", 0).target).toBe("applications");
    expect(primaryDriveAction("ARCHIVED", 5)).toEqual({ target: "view", label: "View" });
  });
});

describe("secondary actions", () => {
  const labels = (items: DriveMenuItem[]) => items.map((item) => item.label);

  it("never offers Applications before a drive is published", () => {
    for (const status of ["NEEDS_SETUP", "DRAFT", "READY"] as const) {
      const items = secondaryDriveActions({
        status,
        lifecycle: status === "DRAFT" ? "CONFIGURED" : "ASSIGNED",
        kind: "CENTRAL",
        applicantCount: 0,
      });
      expect(labels(items)).not.toContain("Applications");
      expect(labels(items)).not.toContain("Close Drive (mark completed)");
    }
  });

  it("offers close and archive on a published drive, as the lifecycle allows", () => {
    const items = secondaryDriveActions({
      status: "PUBLISHED",
      lifecycle: "PUBLISHED",
      kind: "CENTRAL",
      applicantCount: 2,
    });
    expect(labels(items)).toEqual([
      "View Drive",
      "Applications",
      "Edit Logistics / Config",
      "Export Applications",
      "Close Drive (mark completed)",
      "Archive",
    ]);
  });

  it("does not offer Close again on an administratively closed drive", () => {
    const items = secondaryDriveActions({
      status: "APPLICATIONS_CLOSED",
      lifecycle: "CLOSED",
      kind: "DEPARTMENT",
      applicantCount: 1,
    });
    expect(labels(items)).not.toContain("Close Drive (mark completed)");
    expect(labels(items)).toContain("Archive");
    expect(labels(items)).toContain("Edit Drive");
  });

  it("offers no lifecycle change on an archived drive, and only Archive on a cancelled one", () => {
    const transitions = (lifecycle: "ARCHIVED" | "CANCELLED") =>
      labels(
        secondaryDriveActions({ status: lifecycle, lifecycle, kind: "CENTRAL", applicantCount: 4 }).filter(
          (item) => item.kind === "transition"
        )
      );
    expect(transitions("ARCHIVED")).toEqual([]);
    // CANCELLED → ARCHIVED is a legal transition (drive-lifecycle.ts).
    expect(transitions("CANCELLED")).toEqual(["Archive"]);
  });
});

describe("recruitment status on a published drive", () => {
  const progress = (overrides: Partial<{
    applicants: number;
    inProgress: number;
    selected: number;
    frontier: { name: string; sortOrder: number; stageType: string } | null;
  }> = {}) => ({ applicants: 20, inProgress: 20, selected: 0, frontier: null, ...overrides });
  const published = (p: ReturnType<typeof progress> | null, deadlineOpen = true) =>
    driveDashboardStatus({ status: "PUBLISHED", ready: false, deadlineOpen, progress: p });

  it("is Published while applications are open and nobody has moved on", () => {
    expect(published(progress({ frontier: { name: "Application", sortOrder: 0, stageType: "APPLICATION" } }))).toBe(
      "PUBLISHED"
    );
    expect(published(null)).toBe("PUBLISHED");
  });

  it("is Applications Closed once the deadline passed, before any round", () => {
    expect(
      published(progress({ frontier: { name: "Application", sortOrder: 0, stageType: "APPLICATION" } }), false)
    ).toBe("APPLICATIONS_CLOSED");
  });

  it("is named by the round once anyone moved past the first stage", () => {
    const aptitude = { name: "Aptitude", sortOrder: 1, stageType: "APTITUDE" };
    expect(published(progress({ inProgress: 10, frontier: aptitude }), false)).toBe("IN_RECRUITMENT");
    expect(published(progress({ inProgress: 10, frontier: aptitude }), true)).toBe("IN_RECRUITMENT");
  });

  it("is Completed once anyone is selected or reaches the final stage", () => {
    expect(published(progress({ selected: 2, inProgress: 0 }))).toBe("COMPLETED");
    expect(published(progress({ frontier: { name: "Offer", sortOrder: 4, stageType: "OFFER" } }))).toBe("COMPLETED");
  });

  it("is Completed when applications are over and nobody is left in progress", () => {
    expect(published(progress({ inProgress: 0 }), false)).toBe("COMPLETED");
    // …but not while applications are still open.
    expect(published(progress({ inProgress: 0 }), true)).toBe("PUBLISHED");
    // …and not for a drive nobody applied to.
    expect(published(progress({ applicants: 0, inProgress: 0 }), false)).toBe("APPLICATIONS_CLOSED");
  });

  it("offers results, not setup, on a completed drive", () => {
    expect(primaryDriveAction("COMPLETED", 3)).toEqual({ target: "applications", label: "View Results" });
    expect(primaryDriveAction("IN_RECRUITMENT", 3).target).toBe("applications");
  });
});

describe("dates", () => {
  const now = new Date("2026-09-28T06:00:00.000Z"); // 11:30 in India

  it("labels days relative to India's calendar", () => {
    expect(relativeDayLabel(new Date("2026-09-28T17:00:00.000Z"), now)).toBe("Today"); // 22:30 IST
    expect(relativeDayLabel(new Date("2026-09-28T19:00:00.000Z"), now)).toBe("Tomorrow"); // 00:30 IST
    expect(relativeDayLabel(new Date("2026-10-01T06:00:00.000Z"), now)).toBe("3 days away");
    expect(relativeDayLabel(new Date("2026-09-26T06:00:00.000Z"), now)).toBe("2 days ago");
  });

  it("knows what is within the next few days", () => {
    expect(isWithinDays(new Date("2026-09-30T06:00:00.000Z"), 3, now)).toBe(true);
    expect(isWithinDays(new Date("2026-10-05T06:00:00.000Z"), 3, now)).toBe(false);
    expect(isWithinDays(new Date("2026-09-27T06:00:00.000Z"), 3, now)).toBe(false);
  });
});

describe("list state from the URL", () => {
  it("defaults to the first page of every drive", () => {
    expect(parseDriveDashboardQuery({})).toEqual({
      tab: "all",
      type: "all",
      q: "",
      page: 1,
      sort: "updated",
      driveFrom: null,
      driveTo: null,
      deadlineFrom: null,
      deadlineTo: null,
      applicants: "any",
      minPackage: null,
    });
  });

  it("drops a value that does not parse instead of passing it on", () => {
    const query = parseDriveDashboardQuery({
      tab: "everything",
      type: "mine",
      page: "-4",
      sort: "DROP TABLE",
      driveFrom: "yesterday",
      applicants: "maybe",
      minPackage: "abc",
      departmentId: "someone-else",
    });
    expect(query).toEqual(parseDriveDashboardQuery({}));
    expect(query).not.toHaveProperty("departmentId");
  });

  it("reads valid values", () => {
    const query = parseDriveDashboardQuery({
      tab: "drafts",
      type: "central",
      q: "  tcs ",
      page: "3",
      sort: "deadline",
      deadlineFrom: "2026-10-01",
      applicants: "with",
      minPackage: "6.5",
    });
    expect(query).toMatchObject({
      tab: "drafts",
      type: "central",
      q: "tcs",
      page: 3,
      sort: "deadline",
      deadlineFrom: "2026-10-01",
      applicants: "with",
      minPackage: 6.5,
    });
    expect(activeMoreFilterCount(query)).toBe(3);
    expect(hasListFilters(query)).toBe(true);
  });

  it("round-trips through the URL, keeping only what differs from the default", () => {
    const query = parseDriveDashboardQuery({ tab: "active", q: "infosys", page: "2" });
    const href = driveDashboardHref(query);
    expect(href).toBe("/admin-dashboard/drives?tab=active&q=infosys&page=2");
    const params = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(parseDriveDashboardQuery(params)).toEqual(query);
    expect(driveDashboardHref(parseDriveDashboardQuery({}))).toBe("/admin-dashboard/drives");
  });

  it("the status tab alone is not a filter", () => {
    expect(hasListFilters(parseDriveDashboardQuery({ tab: "archived" }))).toBe(false);
  });

  it("keeps the published drive's status name when readiness is unknown", () => {
    expect(driveDashboardStatus({ status: "PUBLISHED", ready: false, deadlineOpen: true })).toBe("PUBLISHED");
  });
});
