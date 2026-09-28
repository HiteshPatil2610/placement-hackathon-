import { safeHttpUrl } from "./safe-url";

/**
 * Finding user-supplied URLs stored before http(s) was enforced (SEC-001).
 *
 * Pure: the script `scripts/scan-unsafe-urls.ts` loads the rows and applies
 * this. A report never contains a stored value — only the table, column,
 * row id and the *kind* of problem (e.g. "javascript") — so running a scan
 * cannot hand anyone a working payload to click or copy.
 *
 * `Notification.actionUrl` is not here: it holds internal paths the server
 * writes ("/student-dashboard/…"), never user input.
 */

/** Every column that stores a user-supplied URL. */
export const STORED_URL_COLUMNS = [
  { model: "student", column: "linkedinUrl" },
  { model: "student", column: "githubUrl" },
  { model: "student", column: "portfolioUrl" },
  { model: "student", column: "profilePhotoUrl" },
  { model: "studentProject", column: "projectUrl" },
  { model: "studentExperience", column: "certificateUrl" },
  { model: "studentCertification", column: "credentialUrl" },
  { model: "studentAcademic", column: "tenthMarksheetUrl" },
  { model: "studentAcademic", column: "twelfthMarksheetUrl" },
  { model: "studentAcademic", column: "diplomaMarksheetUrl" },
  { model: "semesterMark", column: "gradeCardUrl" },
  { model: "drive", column: "companyLogoUrl" },
  { model: "drive", column: "jobDescriptionUrl" },
  { model: "drive", column: "externalApplyUrl" },
  { model: "drive", column: "pptLink" },
  { model: "driveDepartmentConfig", column: "pptLink" },
  { model: "announcement", column: "attachmentUrl" },
] as const;

export type StoredUrlColumn = (typeof STORED_URL_COLUMNS)[number];

/**
 * What is wrong with a stored value, or null when it is a safe http(s) URL
 * or empty. The label names the scheme only for the dangerous ones people
 * look for; any other problem is "other-scheme" or "malformed".
 */
export function storedUrlProblem(value: string | null | undefined): string | null {
  if (value === null || value === undefined || value.trim() === "") return null;
  if (safeHttpUrl(value)) return null;

  let protocol: string | null = null;
  try {
    protocol = new URL(value).protocol.replace(/:$/, "");
  } catch {
    return "malformed";
  }
  return ["javascript", "data", "vbscript", "file", "blob", "about", "ftp"].includes(protocol)
    ? protocol
    : "other-scheme";
}

export interface UnsafeUrlFinding {
  model: StoredUrlColumn["model"];
  column: string;
  id: string;
  /** The kind of problem — never the stored value. */
  problem: string;
}

/** Findings for one column's rows. */
export function findUnsafeUrls(
  target: StoredUrlColumn,
  rows: { id: string; value: string | null }[]
): UnsafeUrlFinding[] {
  const findings: UnsafeUrlFinding[] = [];
  for (const row of rows) {
    const problem = storedUrlProblem(row.value);
    if (problem) findings.push({ model: target.model, column: target.column, id: row.id, problem });
  }
  return findings;
}
