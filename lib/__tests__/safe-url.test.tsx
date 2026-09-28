import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { z } from "zod";
import {
  httpUrl,
  isSafeHttpUrl,
  optionalHttpUrl,
  safeHttpUrl,
} from "@/lib/security/safe-url";
import { findUnsafeUrls, storedUrlProblem } from "@/lib/security/stored-url-scan";
import SafeLink from "@/components/shared/safe-link";
import {
  certificationSchema,
  personalInfoSchema,
  profilePhotoSchema,
  projectSchema,
  experienceSchema,
} from "@/features/students/schemas/profile";
import { companyLogoUrlField } from "@/features/drives/schemas/drive-core";
import { saveAnnouncementSchema } from "@/features/announcements/schemas/announcement";
import { renderAnnouncementContent } from "@/features/announcements/domain/render-rich-text";

/**
 * SEC-001 — only http(s) URLs may be stored or rendered as links.
 *
 * Covers the rule itself, every schema that stores a user-supplied URL, the
 * shared SafeLink renderer, the legacy-data scan, and a scan of the source
 * that fails if any component puts a user URL field straight into an href.
 */

const DANGEROUS = [
  "javascript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "vbscript:msgbox(1)",
  "JaVaScRiPt:alert(1)",
  "JAVASCRIPT:alert(1)",
  "   javascript:alert(1)",
  "\tjavascript:alert(1)",
  "\njavascript:alert(1)",
  "java\tscript:alert(1)",
  "file:///etc/passwd",
  "blob:https://example.com/uuid",
  "about:blank",
  "ftp://example.com/file",
  "chrome://settings",
];
const MALFORMED = ["not a url", "//example.com/no-scheme", "/relative/path", "http://", "https:"];
const SAFE = ["http://example.com", "https://example.com", "https://linkedin.com/in/asha-rao", "https://github.com/asha"];

describe("the http(s) rule", () => {
  it.each(DANGEROUS)("rejects %j", (value) => {
    expect(isSafeHttpUrl(value)).toBe(false);
    expect(safeHttpUrl(value)).toBeNull();
  });

  it.each(MALFORMED)("rejects malformed %j", (value) => {
    expect(isSafeHttpUrl(value)).toBe(false);
  });

  it.each(SAFE)("accepts %j", (value) => {
    expect(isSafeHttpUrl(value)).toBe(true);
  });

  it("returns the parsed URL, never the raw input, and never rewrites a scheme", () => {
    expect(safeHttpUrl("  https://example.com/a b")).toBe("https://example.com/a%20b");
    expect(safeHttpUrl("HTTPS://Example.com")).toBe("https://example.com/");
    // A dangerous value is refused, not converted into http.
    expect(safeHttpUrl("javascript://example.com/%0Aalert(1)")).toBeNull();
  });

  it("treats empty and non-string values as no URL", () => {
    expect(safeHttpUrl("")).toBeNull();
    expect(safeHttpUrl("   ")).toBeNull();
    expect(safeHttpUrl(null)).toBeNull();
    expect(safeHttpUrl(undefined)).toBeNull();
    expect(safeHttpUrl(42)).toBeNull();
  });

  it("httpUrl requires one; optionalHttpUrl allows blank but nothing unsafe", () => {
    expect(httpUrl().safeParse("https://example.com").success).toBe(true);
    expect(httpUrl().safeParse("").success).toBe(false);
    expect(httpUrl().safeParse("javascript:alert(1)").success).toBe(false);
    const optional = z.object({ link: optionalHttpUrl() });
    expect(optional.safeParse({}).success).toBe(true);
    expect(optional.safeParse({ link: "" }).success).toBe(true);
    expect(optional.safeParse({ link: "   javascript:alert(1)" }).success).toBe(false);
  });
});

describe("A. schemas refuse to store an unsafe URL", () => {
  const student = { name: "Asha" };
  const project = { title: "Portal", description: "d", technologiesUsed: "TS" };
  const certification = { certificationName: "AWS", issuingOrganization: "Amazon", issueDate: "2025-01-10" };
  const experience = { companyName: "Acme", role: "Intern", description: "d", startDate: "2025-06-01" };

  it.each(DANGEROUS)("student profile links refuse %j", (value) => {
    expect(personalInfoSchema.safeParse({ ...student, linkedinUrl: value }).success).toBe(false);
    expect(personalInfoSchema.safeParse({ ...student, githubUrl: value }).success).toBe(false);
    expect(personalInfoSchema.safeParse({ ...student, portfolioUrl: value }).success).toBe(false);
    expect(projectSchema.safeParse({ ...project, projectUrl: value }).success).toBe(false);
    expect(certificationSchema.safeParse({ ...certification, credentialUrl: value }).success).toBe(false);
    expect(experienceSchema.safeParse({ ...experience, certificateUrl: value }).success).toBe(false);
    expect(profilePhotoSchema.safeParse({ photoUrl: value }).success).toBe(false);
    expect(companyLogoUrlField.safeParse(value).success).toBe(false);
    expect(
      saveAnnouncementSchema.safeParse({ title: "Hello", content: "World", attachmentUrl: value }).success
    ).toBe(false);
  });

  it("still accepts real links and empty optional fields (regression)", () => {
    expect(
      personalInfoSchema.safeParse({
        ...student,
        linkedinUrl: "https://linkedin.com/in/asha",
        githubUrl: "https://github.com/asha",
        portfolioUrl: "http://asha.dev",
      }).success
    ).toBe(true);
    expect(personalInfoSchema.safeParse({ ...student, linkedinUrl: "", githubUrl: "" }).success).toBe(true);
    expect(projectSchema.safeParse({ ...project, projectUrl: "https://github.com/asha/portal" }).success).toBe(true);
    expect(projectSchema.safeParse({ ...project, projectUrl: "" }).success).toBe(true);
    expect(certificationSchema.safeParse({ ...certification, credentialUrl: "https://aws.amazon.com/v/1" }).success).toBe(true);
    expect(experienceSchema.safeParse({ ...experience, certificateUrl: "https://x.public.blob.vercel-storage.com/c.pdf" }).success).toBe(true);
    expect(experienceSchema.safeParse({ ...experience, certificateUrl: null }).success).toBe(true);
    expect(profilePhotoSchema.safeParse({ photoUrl: "https://x.public.blob.vercel-storage.com/p.png" }).success).toBe(true);
    expect(companyLogoUrlField.safeParse(null).success).toBe(true);
  });

  it.each(MALFORMED)("refuses malformed %j", (value) => {
    expect(personalInfoSchema.safeParse({ ...student, linkedinUrl: value }).success).toBe(false);
  });
});

describe("B. rendering never links an unsafe URL", () => {
  const render = (href: string | null) => renderToStaticMarkup(<SafeLink href={href}>View ↗</SafeLink>);

  it.each(DANGEROUS)("SafeLink renders no anchor for %j", (value) => {
    const html = render(value);
    expect(html).not.toContain("<a");
    expect(html.toLowerCase()).not.toContain("javascript");
    expect(html.toLowerCase()).not.toContain("vbscript");
    expect(html).not.toContain("data:");
    expect(html).toBe("<span>—</span>");
  });

  it("does not show the unsafe value itself, only the fallback", () => {
    const html = renderToStaticMarkup(
      <SafeLink href="javascript:alert(document.cookie)" fallback="Invalid link (not shown)">
        View Profile ↗
      </SafeLink>
    );
    expect(html).toBe("<span>Invalid link (not shown)</span>");
  });

  it.each(SAFE)("SafeLink links %j normally, in a new tab without an opener", (value) => {
    const html = render(value);
    expect(html).toContain(`href="${new URL(value).href}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("renders the fallback for an empty or missing value", () => {
    expect(render(null)).toBe("<span>—</span>");
    expect(render("")).toBe("<span>—</span>");
  });

  it("announcement rich text links only http(s)", () => {
    const html = renderToStaticMarkup(
      <>{renderAnnouncementContent("[safe](https://example.com) [bad](javascript:alert(1)) [bad2](JaVaScRiPt:alert(1))")}</>
    );
    expect(html).toContain('href="https://example.com/"');
    expect(html).not.toMatch(/href="[^"]*script/i);
  });
});

describe("legacy data scan", () => {
  it("names the kind of problem, never the value", () => {
    expect(storedUrlProblem("javascript:alert(1)")).toBe("javascript");
    expect(storedUrlProblem("  JaVaScRiPt:alert(1)")).toBe("javascript");
    expect(storedUrlProblem("data:text/html,x")).toBe("data");
    expect(storedUrlProblem("vbscript:x")).toBe("vbscript");
    expect(storedUrlProblem("chrome://x")).toBe("other-scheme");
    expect(storedUrlProblem("not a url")).toBe("malformed");
    expect(storedUrlProblem("https://example.com")).toBeNull();
    expect(storedUrlProblem(null)).toBeNull();
    expect(storedUrlProblem("")).toBeNull();
  });

  it("reports ids and problems only", () => {
    const findings = findUnsafeUrls({ model: "student", column: "linkedinUrl" }, [
      { id: "s1", value: "https://linkedin.com/in/a" },
      { id: "s2", value: "javascript:alert(1)" },
      { id: "s3", value: null },
    ]);
    expect(findings).toEqual([{ model: "student", column: "linkedinUrl", id: "s2", problem: "javascript" }]);
    expect(JSON.stringify(findings)).not.toContain("alert");
  });
});

describe("no component puts a user URL straight into an href", () => {
  // Fields that hold user-supplied URLs (profile, documents, announcements).
  const USER_URL_FIELDS =
    /href=\{[^}]*\b(linkedinUrl|githubUrl|portfolioUrl|profilePhotoUrl|projectUrl|credentialUrl|certificateUrl|MarksheetUrl|tenthMarksheetUrl|twelfthMarksheetUrl|diplomaMarksheetUrl|gradeCardUrl|attachmentUrl|companyLogoUrl)\b[^}]*\}/;

  function tsxFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "__tests__" || entry.name === "node_modules" ? [] : tsxFiles(full);
      return full.endsWith(".tsx") ? [full] : [];
    });
  }

  const root = path.resolve(__dirname, "../..");
  const files = ["app", "components", "features"].flatMap((dir) => tsxFiles(path.join(root, dir)));

  it("scans the whole UI", () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it("every user URL href goes through SafeLink", () => {
    const offenders: string[] = [];
    for (const file of files) {
      const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, index) => {
        // <SafeLink href={…}> is the safe path; a raw <a href={…}> is not.
        if (USER_URL_FIELDS.test(line) && !/<SafeLink\b/.test(lines.slice(Math.max(0, index - 2), index + 1).join(" "))) {
          offenders.push(`${path.relative(root, file)}:${index + 1}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it("there is one SafeLink implementation", () => {
    const local = files.filter(
      (file) => !file.endsWith(path.join("shared", "safe-link.tsx")) && /function SafeLink\b/.test(fs.readFileSync(file, "utf8"))
    );
    expect(local.map((file) => path.relative(root, file))).toEqual([]);
  });

  it("the admin student dialog links LinkedIn and GitHub through SafeLink", () => {
    const source = fs.readFileSync(path.join(root, "components/admin/students/student-details-dialog.tsx"), "utf8");
    expect(source).toMatch(/<SafeLink href=\{student\.linkedinUrl\}/);
    expect(source).toMatch(/<SafeLink href=\{student\.githubUrl\}/);
    expect(source).not.toMatch(/<a\s+href=\{student\./);
  });
});
