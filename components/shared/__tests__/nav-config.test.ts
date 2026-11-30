import { describe, it, expect } from "vitest";
import { NAV_GROUPS, SETTINGS_HREF, isNavActive, navGroupsFor, searchNav, type ShellRole } from "../nav-config";

/**
 * The one role navigation shared by the sidebar and the phone navigation
 * panel. These pin what both surfaces rely on: which link reads as
 * the current page, how the nav search filters, and that every role keeps the
 * routes the compact top bar and panel footer link to.
 */

const ROLES: ShellRole[] = ["student", "admin", "superadmin"];

describe("isNavActive", () => {
  it("matches a dashboard root exactly, never its subpages", () => {
    expect(isNavActive("/student-dashboard", "/student-dashboard")).toBe(true);
    expect(isNavActive("/student-dashboard/drives", "/student-dashboard")).toBe(false);
  });

  it("keeps a section active on its detail pages", () => {
    expect(isNavActive("/student-dashboard/drives/abc", "/student-dashboard/drives")).toBe(true);
    expect(isNavActive("/admin-dashboard/students", "/admin-dashboard/students")).toBe(true);
  });

  it("keeps Labs current on every preview page it lists, and nowhere else", () => {
    expect(isNavActive("/student-dashboard/labs", "/student-dashboard/labs")).toBe(true);
    expect(isNavActive("/student-dashboard/skill-evidence", "/student-dashboard/labs")).toBe(true);
    expect(isNavActive("/super-admin-dashboard/fairness", "/super-admin-dashboard/labs")).toBe(true);
    expect(isNavActive("/student-dashboard/drives", "/student-dashboard/labs")).toBe(false);
    expect(isNavActive("/admin-dashboard/skill-verification", "/student-dashboard/labs")).toBe(false);
  });

  it("does not match a sibling that only shares a prefix", () => {
    expect(isNavActive("/super-admin-dashboard/notification-deliveries", "/super-admin-dashboard/notifications")).toBe(false);
    expect(isNavActive(null, "/student-dashboard/drives")).toBe(false);
  });
});

describe("searchNav", () => {
  it("filters case-insensitively in nav order", () => {
    const labels = searchNav(navGroupsFor("superadmin"), "  NOTIF ").map((item) => item.label);
    expect(labels).toEqual(["Notifications", "Notification Deliveries"]);
  });

  it("returns every route for an empty query, and nothing for a miss", () => {
    const groups = navGroupsFor("admin");
    expect(searchNav(groups, "")).toHaveLength(groups.flatMap((g) => g.items).length);
    expect(searchNav(groups, "zzz")).toEqual([]);
  });
});

describe("role navigation", () => {
  it.each(ROLES)("%s has one notifications route (the top bar's bell) and a settings route", (role) => {
    const items = NAV_GROUPS[role].flatMap((g) => g.items);
    expect(items.filter((item) => item.badge)).toHaveLength(1);
    expect(SETTINGS_HREF[role]).toMatch(/\/settings$/);
  });

  it.each(ROLES)("%s lists each route once", (role) => {
    const hrefs = NAV_GROUPS[role].flatMap((g) => g.items).map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("falls back to the student navigation for an unknown role", () => {
    expect(navGroupsFor("nope" as ShellRole)).toBe(NAV_GROUPS.student);
  });
});
