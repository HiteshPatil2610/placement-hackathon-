/**
 * A drive's reporting time: picked on a clock, stored as "HH:MM" (24-hour),
 * shown to students as "8:30 AM".
 *
 * `reportingTime` was free text until the Drive Day Logistics card got a time
 * picker, so stored values can still be anything an admin typed. Those are
 * read, never rewritten behind anyone's back:
 *
 * - a value that plainly names a time ("8:30 AM", "08.30 am", "14:00") is
 *   understood, prefilled into the picker and saved as "HH:MM" next time;
 * - anything else ("08:30 AM (gate closes 08:50)") is still shown to students
 *   exactly as written, and the card asks the admin to pick a time — the
 *   schema will not accept it back.
 *
 * Pure and dependency-free: the card, the schemas and every display share it.
 */

export const REPORTING_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const REPORTING_TIME_MESSAGE = "Pick the reporting time on the clock, or clear it";

const LEGACY_TIME = /^(\d{1,2})(?:\s*[:.]\s*(\d{2}))?\s*([ap])\.?\s*m?\.?$|^(\d{1,2})\s*[:.]\s*(\d{2})$/i;

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The picker value a stored reporting time means, or "" when it does not
 * plainly name one.
 */
export function toTimeInput(value: string | null | undefined): string {
  const text = (value ?? "").trim();
  if (text === "") return "";
  if (REPORTING_TIME_PATTERN.test(text)) return text;

  const match = text.match(LEGACY_TIME);
  if (!match) return "";

  if (match[4] !== undefined) {
    // 24-hour, "8:30" or "14.00".
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    return hour <= 23 && minute <= 59 ? `${pad(hour)}:${pad(minute)}` : "";
  }

  // 12-hour, "8 AM" or "8:30 pm".
  const hour12 = Number(match[1]);
  const minute = match[2] === undefined ? 0 : Number(match[2]);
  if (hour12 < 1 || hour12 > 12 || minute > 59) return "";
  const pm = match[3].toLowerCase() === "p";
  const hour = (hour12 % 12) + (pm ? 12 : 0);
  return `${pad(hour)}:${pad(minute)}`;
}

/**
 * What a form sends: an understood time as "HH:MM", a blank as "", and
 * anything else unchanged — so validation names the problem instead of the
 * value silently disappearing.
 */
export function normalizeReportingTime(value: string): string {
  const text = value.trim();
  return toTimeInput(text) || text;
}

/**
 * Saved as free text before the picker existed and not understood as a time.
 * The card shows it, so the admin knows what they are replacing.
 */
export function isLegacyReportingTime(value: string | null | undefined): boolean {
  const text = (value ?? "").trim();
  return text !== "" && toTimeInput(text) === "";
}

/** How students read it: "8:30 AM"; legacy text exactly as written. */
export function formatReportingTime(value: string | null | undefined): string {
  const text = (value ?? "").trim();
  if (!REPORTING_TIME_PATTERN.test(text)) return text;
  const [hour, minute] = text.split(":").map(Number);
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 === 0 ? 12 : hour % 12}:${pad(minute)} ${suffix}`;
}
