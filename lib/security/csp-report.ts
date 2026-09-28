/**
 * Parsing browser CSP violation reports (SEC-006) — used by
 * app/api/security/csp-report/route.ts. Pure, so it is testable directly.
 */

const MAX_REPORTS = 10;

export interface CspViolation {
  directive: string;
  blocked: string;
  document: string;
  disposition: string;
}

/** A URL reduced to origin + path, or the CSP keyword it already was. */
export function safeLocation(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) return "";
  const text = value.slice(0, 2048);
  // CSP keywords ("inline", "eval", "self", "data", "blob", "wasm-eval"...).
  if (/^[a-z-]+$/i.test(text)) return text;
  try {
    const url = new URL(text);
    if (url.protocol === "data:" || url.protocol === "blob:") return `${url.protocol}`;
    return `${url.origin}${url.pathname}`.slice(0, 300);
  } catch {
    return "(unparseable)";
  }
}

const field = (value: unknown, max = 100) => (typeof value === "string" ? value.slice(0, max) : "");

/**
 * Both report formats, normalised: the legacy `report-uri` body
 * (`{"csp-report": {...}}`, kebab-case) and the Reporting API body
 * (`[{"type": "csp-violation", "body": {...}}]`, camelCase).
 */
export function parseCspReports(payload: unknown): CspViolation[] {
  const raw: Record<string, unknown>[] = [];

  if (Array.isArray(payload)) {
    for (const item of payload) {
      if (item && typeof item === "object" && (item as { type?: unknown }).type === "csp-violation") {
        const body = (item as { body?: unknown }).body;
        if (body && typeof body === "object") raw.push(body as Record<string, unknown>);
      }
    }
  } else if (payload && typeof payload === "object") {
    const report = (payload as Record<string, unknown>)["csp-report"];
    if (report && typeof report === "object") raw.push(report as Record<string, unknown>);
  }

  return raw.slice(0, MAX_REPORTS).map((r) => ({
    directive: field(r.effectiveDirective ?? r["effective-directive"] ?? r["violated-directive"]),
    blocked: safeLocation(r.blockedURL ?? r["blocked-uri"]),
    document: safeLocation(r.documentURL ?? r["document-uri"]),
    disposition: field(r.disposition, 20),
  }));
}

