import { z } from "zod";

/**
 * The one rule for user-supplied links (SEC-001): a URL is safe to put in an
 * `href`, open, or store only if it parses and its scheme is http or https.
 *
 * Why a parse and not a prefix check: browsers ignore leading whitespace and
 * control characters and read schemes case-insensitively, so " JaVaScRiPt:…"
 * still runs. `new URL()` applies the same normalisation the browser does, so
 * checking the parsed `protocol` judges the URL exactly as it would be
 * followed. `javascript:`, `data:`, `vbscript:`, `file:`, `blob:`, `about:`,
 * `ftp:` and any unknown scheme are refused; relative and malformed values
 * throw and are refused too. Nothing is ever rewritten into http — a
 * dangerous value is rejected, not converted.
 *
 * Used on both sides: the schemas refuse to store an unsafe URL, and
 * `SafeLink` (components/shared/safe-link.tsx) refuses to render one, so a
 * value stored before this existed still can't become a clickable script.
 *
 * Pure and dependency-free apart from zod, so it runs on the server and in
 * the browser.
 */

export const SAFE_URL_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);

/**
 * The normalised http(s) URL to use as an href, or null when the value is not
 * a safe absolute http(s) URL. Always returns the parsed `href`, never the raw
 * input, so what is rendered is exactly what was checked.
 */
export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!SAFE_URL_PROTOCOLS.has(url.protocol)) return null;
  // "http:" with no host (e.g. "http:") is not a link to anywhere.
  if (!url.hostname) return null;
  return url.href;
}

/** True when `value` is a safe absolute http(s) URL. */
export function isSafeHttpUrl(value: unknown): boolean {
  return safeHttpUrl(value) !== null;
}

/**
 * A required http(s) URL. Surrounding whitespace is trimmed first; a value
 * that is dangerous once trimmed ("  javascript:…") is refused.
 */
export function httpUrl(message = "Enter a full link starting with http:// or https://") {
  return z.string().trim().refine(isSafeHttpUrl, message);
}

/**
 * An optional http(s) URL for a free-text field: absent or blank is allowed
 * (stored as empty, as before), anything else must be a safe http(s) URL.
 */
export function optionalHttpUrl(message = "Enter a full link starting with http:// or https://") {
  return z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || isSafeHttpUrl(value), message);
}
