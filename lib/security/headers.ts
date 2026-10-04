/**
 * Security response headers (SEC-006) and the image host allowlist (SEC-022).
 *
 * Pure — no Next.js or Node imports — so it runs in the Edge middleware, in
 * `next.config.ts` and in tests alike.
 *
 * Two kinds of header:
 *
 *  - STATIC (`staticSecurityHeaders`, served by `next.config.ts` on every
 *    response): clickjacking protection (`frame-ancestors 'none'` + X-Frame-
 *    Options), `base-uri` / `object-src`, nosniff, referrer policy, a
 *    Permissions-Policy that turns off every capability CampusHire does not
 *    use, and HSTS in production. None of these can break the app.
 *
 *  - PER REQUEST (`contentSecurityPolicy`, set by `middleware.ts`): the content
 *    policy, built around a fresh random nonce for every page. Next.js stamps
 *    the nonce on its own scripts (it reads it from the request's CSP header)
 *    and Clerk on clerk-js (`<ClerkProvider dynamic>` reads `x-nonce`); with
 *    `'strict-dynamic'`, scripts those trusted scripts load are trusted too,
 *    and nothing else runs — no `'unsafe-inline'`, and `'unsafe-eval'` only in
 *    development (React's dev tooling needs it). It ships as REPORT-ONLY first:
 *    browsers report what it would block (to `/api/security/csp-report`)
 *    without blocking it, until the reports show it can be enforced.
 *
 * Allowlist — every origin, and why:
 *   Clerk Frontend API   decoded from the publishable key: clerk-js, sign-in API
 *   clerk-telemetry.com  Clerk SDK telemetry (connect)
 *   img.clerk.com        Clerk-hosted avatars (the sidebar's user image)
 *   challenges.cloudflare.com  Clerk bot protection (Turnstile) on sign-up
 *   <store>.public.blob.vercel-storage.com  THIS project's Blob store only —
 *                        company logos, profile photos (images)
 * Fonts are self-hosted by next/font; there is no analytics, CDN, socket or
 * other third party.
 */

export interface SecurityHeader {
  key: string;
  value: string;
}

/** Where browsers post CSP violation reports. */
export const CSP_REPORT_PATH = "/api/security/csp-report";
/** The Reporting API endpoint name used in `report-to`. */
export const CSP_REPORT_GROUP = "csp-endpoint";

/** The full policy remains report-only unless staging has been reviewed. */
export function fullCspHeaderName(enforce: boolean): "Content-Security-Policy" | "Content-Security-Policy-Report-Only" {
  return enforce ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only";
}

const CLERK_IMAGE_ORIGIN = "https://img.clerk.com";
const CLERK_TELEMETRY_ORIGIN = "https://clerk-telemetry.com";
const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

// Existing company logos were uploaded to this public store. A checkout can
// read those URLs from the database without having the Blob write token at
// build time, so the image optimizer must explicitly trust this exact host.
export const EXISTING_COMPANY_LOGO_HOST = "ixsspqr9lwsyaolw.public.blob.vercel-storage.com";

const HOST_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

/**
 * The Clerk Frontend API origin named by a publishable key
 * (`pk_test_<base64("host$")>`), or null when the key is missing or malformed.
 * Only a plain host name is accepted, so a tampered key cannot inject
 * directives or sources into the policy.
 */
export function clerkFrontendApiOrigin(publishableKey: string | undefined): string | null {
  if (!publishableKey) return null;
  const match = /^pk_(test|live)_([A-Za-z0-9+/=]+)$/.exec(publishableKey.trim());
  if (!match) return null;

  let decoded: string;
  try {
    decoded = atob(match[2]);
  } catch {
    return null;
  }
  const host = decoded.replace(/\$$/, "");
  return HOST_PATTERN.test(host) ? `https://${host}` : null;
}

/**
 * This project's public Blob host, derived from the read-write token exactly
 * as @vercel/blob derives the store (`vercel_blob_rw_<storeId>_<secret>`).
 * Only the store id is used — never the secret — and it must be a plain
 * lower-case identifier. Null when there is no usable token, which leaves
 * Blob images out of the allowlist rather than opening it to every store.
 */
export function blobPublicHost(readWriteToken: string | undefined): string | null {
  if (!readWriteToken) return null;
  const [, , , storeId = ""] = readWriteToken.split("_");
  const id = storeId.toLowerCase();
  return /^[a-z0-9]{8,64}$/.test(id) ? `${id}.public.blob.vercel-storage.com` : null;
}

/** The public store's host, from its read-write token or, failing that, its store id. */
export function blobPublicHostFromEnv(env: Record<string, string | undefined>): string | null {
  const fromToken = blobPublicHost(env.BLOB_READ_WRITE_TOKEN);
  if (fromToken) return fromToken;
  const id = (env.BLOB_PUBLIC_STORE_ID ?? "").replace(/^store_/, "").toLowerCase();
  return /^[a-z0-9]{8,64}$/.test(id) ? `${id}.public.blob.vercel-storage.com` : null;
}

export function trustedCompanyLogoHosts(blobHost: string | null | undefined): string[] {
  const currentHost = blobHost && /^[a-z0-9]{8,64}\.public\.blob\.vercel-storage\.com$/.test(blobHost)
    ? blobHost
    : null;
  return [...new Set([EXISTING_COMPANY_LOGO_HOST, currentHost].filter((host): host is string => Boolean(host)))];
}

/**
 * A fresh, unguessable nonce (128 bits, base64). Web Crypto, so it works in
 * the Edge middleware. Base64 never contains `<`, `>` or `&`, which Clerk
 * refuses in a nonce.
 */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

type Directives = Record<string, string[]>;

function serialize(directives: Directives): string {
  return Object.entries(directives)
    .map(([name, sources]) => (sources.length ? `${name} ${sources.join(" ")}` : name))
    .join("; ");
}

export interface ContentSecurityPolicyOptions {
  nonce: string;
  clerkPublishableKey?: string;
  blobHost?: string | null;
  isProduction: boolean;
  /** Absolute URL of the report collector; omitted → no reporting directives. */
  reportUri?: string;
}

/**
 * The per-request content policy. Smallest allowlist that runs CampusHire;
 * see the file comment for every origin.
 */
export function contentSecurityPolicy(options: ContentSecurityPolicyOptions): string {
  if (!/^[A-Za-z0-9+/=]{16,}$/.test(options.nonce)) {
    throw new Error("A CSP nonce must be base64 and at least 16 characters.");
  }
  const nonce = `'nonce-${options.nonce}'`;
  const clerk = clerkFrontendApiOrigin(options.clerkPublishableKey);
  const clerkSources = clerk ? [clerk] : [];
  const blob = trustedCompanyLogoHosts(options.blobHost).map((host) => `https://${host}`);

  const directives: Directives = {
    "default-src": ["'self'"],
    // Nonce + strict-dynamic: only scripts Next.js or Clerk stamped with this
    // request's nonce run, and the scripts they load. The host sources are a
    // fallback for browsers without strict-dynamic (CSP2), which ignore it;
    // CSP3 browsers ignore the hosts instead.
    "script-src": [
      "'self'",
      nonce,
      "'strict-dynamic'",
      ...(options.isProduction ? [] : ["'unsafe-eval'"]),
      ...clerkSources,
      TURNSTILE_ORIGIN,
    ],
    // <style> elements: this request's nonce only (Next.js, next/font, Clerk).
    "style-src-elem": ["'self'", nonce],
    // style="" attributes: 2,000+ in the app's components and Clerk's; an
    // attribute cannot carry a nonce, so these stay inline. Styles cannot run
    // script; this is the one deliberate 'unsafe-inline'.
    "style-src-attr": ["'unsafe-inline'"],
    // Fallback for browsers without the -elem / -attr split.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", CLERK_IMAGE_ORIGIN, ...blob],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...clerkSources, CLERK_TELEMETRY_ORIGIN],
    "frame-src": [TURNSTILE_ORIGIN],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    // The landing page's intro video, served from /public. Same origin only.
    "media-src": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
  };

  if (options.reportUri) {
    directives["report-uri"] = [options.reportUri];
    directives["report-to"] = [CSP_REPORT_GROUP];
  }

  return serialize(directives);
}

/**
 * The enforced CSP served on every response: only directives that restrict
 * nothing the app loads, so it is safe while the full policy is report-only.
 */
export function enforcedContentSecurityPolicy(): string {
  return serialize({
    "frame-ancestors": ["'none'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
  });
}

/**
 * Capabilities CampusHire never uses, turned off for the app and anything it
 * embeds. Not listed, deliberately: clipboard (the app's copy buttons) and
 * WebAuthn (Clerk passkeys). Autoplay is allowed for this origin only: the
 * landing page's muted intro video starts on its own; embeds still cannot.
 */
export const PERMISSIONS_POLICY = [
  "accelerometer=()",
  "autoplay=(self)",
  "bluetooth=()",
  "browsing-topics=()",
  "camera=()",
  "display-capture=()",
  "geolocation=()",
  "gyroscope=()",
  "hid=()",
  "magnetometer=()",
  "microphone=()",
  "midi=()",
  "payment=()",
  "serial=()",
  "usb=()",
  "xr-spatial-tracking=()",
].join(", ");

export function staticSecurityHeaders(options: { isProduction: boolean }): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: "Content-Security-Policy", value: enforcedContentSecurityPolicy() },
    // For browsers that predate frame-ancestors.
    { key: "X-Frame-Options", value: "DENY" },
    // A PNG-labelled HTML file is never rendered as HTML.
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Other sites see the origin, never a path (paths carry drive/student ids).
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
  ];

  // Production only (HTTPS). Two years, but neither includeSubDomains nor
  // preload: those commit every subdomain of whatever custom domain CampusHire
  // is given (a college's other sites) to HTTPS for two years, which is the
  // domain owner's decision. On *.vercel.app, Vercel already sends
  // `includeSubDomains; preload` itself.
  if (options.isProduction) {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000" });
  }

  return headers;
}

/**
 * next/image's remote allowlist: the existing logo store and the current
 * token-derived store, each restricted to company-logos. Profile photos render
 * unoptimized and are governed by the CSP's img-src instead.
 */
export function imageRemotePatterns(blobHost: string | null) {
  return trustedCompanyLogoHosts(blobHost).map(
    (hostname) => ({ protocol: "https" as const, hostname, port: "", pathname: "/company-logos/**" })
  );
}
