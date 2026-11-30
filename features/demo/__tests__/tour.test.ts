import { describe, it, expect } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROADMAP_ITEMS, TOUR_ACCOUNTS, TOUR_STEPS, roleForPath, safeNextPath } from "../tour";

/**
 * The demo tour is what judges click first, so a broken link there is the
 * worst kind of bug: every link must open a real page, as the right role,
 * and the post-sign-in destination must never leave the site.
 */

/** Does a static app path (e.g. /student-dashboard/drives) have a page.tsx, ignoring (route groups)? */
function pageExists(href: string): boolean {
  const segments = href.split("/").filter(Boolean);
  const search = (dir: string, rest: string[]): boolean => {
    if (rest.length === 0) {
      if (existsSync(join(dir, "page.tsx"))) return true;
    }
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith("(") && search(join(dir, entry.name), rest)) return true;
      if (rest.length > 0 && entry.name === rest[0] && search(join(dir, entry.name), rest.slice(1))) return true;
    }
    return false;
  };
  return search(join(process.cwd(), "app"), segments);
}

describe("demo tour", () => {
  it("links only to pages that exist", () => {
    const hrefs = [...TOUR_STEPS.map((step) => step.href), ...ROADMAP_ITEMS.map((item) => item.href)];
    for (const href of hrefs) expect(pageExists(href), href).toBe(true);
  });

  it("opens every link as the role that owns it", () => {
    for (const item of [...TOUR_STEPS, ...ROADMAP_ITEMS]) expect(roleForPath(item.href), item.href).toBe(item.role);
  });

  it("has one account per role and covers every roadmap item once", () => {
    expect(TOUR_ACCOUNTS.map((account) => account.role).sort()).toEqual(["DEPT_ADMIN", "STUDENT", "SUPER_ADMIN"]);
    const ids = ROADMAP_ITEMS.map((item) => item.id);
    expect(new Set(ids).size).toBe(22);
    expect(ids).toEqual([
      "1.1", "1.2", "1.3",
      "2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "2.7", "2.8",
      "3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "3.7", "3.8", "3.9", "3.10", "3.11",
    ]);
  });
});

describe("safeNextPath", () => {
  it("accepts a same-site path", () => {
    expect(safeNextPath("/student-dashboard/drives")).toBe("/student-dashboard/drives");
  });

  it("refuses anything that could leave the site", () => {
    for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "student-dashboard", "/a\nb", 42, null]) {
      expect(safeNextPath(bad), String(bad)).toBeNull();
    }
  });
});
