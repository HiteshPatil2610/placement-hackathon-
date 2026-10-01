import { z } from "zod";
import { DRIVE_DATE_MESSAGES, fromIndiaDateTimeInput, validateDriveDates } from "../domain/drive-window";
import { REPORTING_TIME_MESSAGE, REPORTING_TIME_PATTERN } from "../domain/reporting-time";
import { PRE_DRIVE_SESSION_MODES } from "../domain/pre-drive-session";
import { httpUrl, safeHttpUrl } from "@/lib/security/safe-url";

/**
 * Field constraints the drive forms are built from.
 *
 * The drive form's schema (`drive-form.ts`) composes these; the department
 * drive configuration (`drive-department-config.ts`) reuses the URL and text
 * helpers. One definition each, so a rule cannot drift between forms.
 */

/**
 * The URL inputs let admins type a bare host ("careers.acme.com/apply").
 * Add the scheme before validation so that isn't rejected as malformed.
 *
 * Previously duplicated verbatim in `central-drive.ts` and
 * `drive-department-config.ts`.
 */
export const optionalUrl = (message: string) =>
  z.preprocess(
    (value) => {
      if (typeof value !== "string") return value;

      const trimmed = value.trim();
      if (trimmed === "") return "";

      // Rejections happen before any rewrite. A dangerous or non-http scheme
      // must never be normalised into a valid-looking https:// URL.
      const schemeMatch = trimmed.match(/^([a-z][a-z0-9+.-]*):/i);
      if (schemeMatch) {
        const scheme = schemeMatch[1].toLowerCase();
        const isExplicitHttpScheme = scheme === "http" || scheme === "https";
        if (!isExplicitHttpScheme && !scheme.includes(".")) {
          return "invalid-url";
        }
      }

      return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    },
    z.union([
      z.literal(""),
      z.string().trim().refine((value) => safeHttpUrl(value) !== null, message),
    ]).optional()
  );

export const optionalText = (max: number, message: string) =>
  z.string().max(max, message).trim().optional().or(z.literal(""));

/** Identity of the recruiting company and the role being offered. */
export const companyNameField = z
  .string()
  .min(1, "Company name is required")
  .max(200, "Company name too long")
  .trim();

export const roleNameField = z
  .string()
  .min(1, "Role name is required")
  .max(200, "Role name too long")
  .trim();

/**
 * Blob URL returned by /api/admin/drives/logo. Optional — drive cards fall
 * back to a text tile built from the company name.
 */
export const companyLogoUrlField = httpUrl("Invalid logo URL").nullish();

/** Academic gates. These are the only eligibility rules the model has today. */
export const minCGPAField = z
  .number()
  .min(0, "CGPA cannot be negative")
  .max(10, "CGPA cannot exceed 10");

export const maxActiveBacklogsField = () =>
  z
    .number()
    .int("Backlogs must be a whole number")
    .min(0, "Backlogs cannot be negative")
    .max(10, "Backlogs limit seems unrealistic");

/**
 * The three dates, as calendar days ("2026-10-01"). Their rules — end after
 * start, next stage after end, start not before today — live in
 * `domain/drive-window.ts`; see `driveDatesRefinement` below.
 */
export const applicationStartDateField = z.string().min(1, DRIVE_DATE_MESSAGES.startRequired);
export const applicationDeadlineField = z.string().min(1, DRIVE_DATE_MESSAGES.endRequired);
export const nextStageDateField = z.string().min(1, DRIVE_DATE_MESSAGES.nextStageRequired);

/** Logistics shown to students. Optional. */
export const venueField = z.string().max(500).optional();
export const contactPersonField = z.string().max(200).optional();
export const contactPhoneField = z.string().max(50).optional();

/**
 * "HH:MM" from the time picker, or blank. Free text saved before the picker
 * existed is not accepted back — see `domain/reporting-time.ts`.
 */
export const reportingTimeField = z
  .string()
  .trim()
  .refine((value) => value === "" || REPORTING_TIME_PATTERN.test(value), REPORTING_TIME_MESSAGE)
  .optional();

/**
 * The pre-placement talk ("Before the drive"). The mode is null when the
 * admin has not answered; `preDriveSessionColumns` decides which of the other
 * fields are kept for the chosen mode.
 */
export const preDriveModeField = z.enum(PRE_DRIVE_SESSION_MODES).nullable().optional();
export const preDriveVenueField = optionalText(300, "Talk venue too long");
/** A date-and-time picker value, read as India time. */
export const preDriveAtField = z
  .string()
  .trim()
  .refine((value) => value === "" || fromIndiaDateTimeInput(value) !== null, "Enter a valid date and time for the talk")
  .optional();

/**
 * The order of a drive's dates — end after start, next stage after end —
 * as a refinement, reporting each problem on its own field. "Start not before
 * today" depends on whether the start is being set now (a new drive, or an
 * edit that moves it), which a schema cannot know, so the actions and the form
 * apply `validateDriveDates` with that decision; the schema never lets a
 * mis-ordered window through regardless.
 */
export function driveDatesRefinement(
  data: { applicationStartDate: string; applicationDeadline: string; nextStageDate: string },
  ctx: z.RefinementCtx
): void {
  const decision = validateDriveDates(data, { startNotBeforeToday: false });
  if (decision.ok) return;
  for (const issue of decision.issues) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [issue.field], message: issue.message });
  }
}
