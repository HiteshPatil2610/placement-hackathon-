/**
 * POST /api/security/csp-report — where browsers send Content-Security-Policy
 * violation reports (SEC-006).
 *
 * The content policy ships report-only first; these reports are how it is
 * audited before being enforced. Public by necessity (browsers post without
 * credentials), so it is built to be cheap and harmless:
 *  - only the two report content types, and at most 16 KB;
 *  - at most 10 reports per request;
 *  - URLs are reduced to origin + path (no query string, no fragment — they
 *    can carry tokens or reflected input), code samples are dropped;
 *  - nothing is stored and nothing is echoed: every request gets 204.
 * Each report becomes one `[csp-report]` log line (see the Vercel logs).
 */

import { parseCspReports } from "@/lib/security/csp-report";
import { limitPublic, rateLimitResponse } from "@/lib/security/rate-limit";

const MAX_BODY_BYTES = 16 * 1024;
const REPORT_TYPES = ["application/csp-report", "application/reports+json", "application/json"];

const noContent = () => new Response(null, { status: 204 });

export async function POST(request: Request): Promise<Response> {
  try {
    await limitPublic("publicReport", request.headers);
  } catch (error) {
    const limited = rateLimitResponse(error);
    if (limited) return limited;
    throw error;
  }
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!REPORT_TYPES.includes(type)) return noContent();

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return noContent();

  let text: string;
  try {
    text = await request.text();
  } catch {
    return noContent();
  }
  if (text.length > MAX_BODY_BYTES) return noContent();

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return noContent();
  }

  for (const violation of parseCspReports(payload)) {
    console.warn(`[csp-report] ${JSON.stringify(violation)}`);
  }
  return noContent();
}
