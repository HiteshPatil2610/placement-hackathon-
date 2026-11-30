import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  CSP_REPORT_PATH,
  PERMISSIONS_POLICY,
  EXISTING_COMPANY_LOGO_HOST,
  blobPublicHost,
  blobPublicHostFromEnv,
  clerkFrontendApiOrigin,
  contentSecurityPolicy,
  enforcedContentSecurityPolicy,
  fullCspHeaderName,
  generateNonce,
  imageRemotePatterns,
  staticSecurityHeaders,
  type SecurityHeader,
} from "@/lib/security/headers";
import nextConfig from "@/next.config";

/**
 * SEC-006 security headers and SEC-022 image allowlist.
 *
 * The policy itself (nonce + strict-dynamic, no unsafe-inline scripts, eval
 * only in development, the smallest origin list), the static headers, the
 * inputs a tampered environment could abuse (publishable key, Blob token),
 * and the wiring: next.config serves the static headers everywhere and pins
 * next/image to this project's Blob store; middleware and the root layout
 * carry the nonce to Next.js and Clerk.
 */

const clerkHost = "example-app-12.clerk.accounts.dev";
const clerkKey = `pk_test_${Buffer.from(`${clerkHost}$`).toString("base64")}`;
const blobToken = "vercel_blob_rw_AbCdEf1234567890_s3cr3tS3cr3tS3cr3t";
const blobHost = "abcdef1234567890.public.blob.vercel-storage.com";
const NONCE = "AAAAAAAAAAAAAAAAAAAAAA==";

function header(headers: SecurityHeader[], key: string) {
  return headers.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;
}

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const [name, ...sources] = part.split(/\s+/);
        return [name, sources] as const;
      })
  );
}

const policy = (isProduction: boolean, overrides: Partial<Parameters<typeof contentSecurityPolicy>[0]> = {}) =>
  directives(
    contentSecurityPolicy({
      nonce: NONCE,
      clerkPublishableKey: clerkKey,
      blobHost,
      isProduction,
      reportUri: `https://campushire.test${CSP_REPORT_PATH}`,
      ...overrides,
    })
  );

describe("input derivation (a tampered environment cannot widen the policy)", () => {
  it("decodes the Clerk Frontend API host from the publishable key", () => {
    expect(clerkFrontendApiOrigin(clerkKey)).toBe(`https://${clerkHost}`);
  });

  it("refuses malformed or hostile publishable keys", () => {
    expect(clerkFrontendApiOrigin(undefined)).toBeNull();
    expect(clerkFrontendApiOrigin("sk_test_abc")).toBeNull();
    for (const hostile of ["evil.com; script-src *", "* 'unsafe-eval'", "https://evil.com", "localhost"]) {
      const key = `pk_test_${Buffer.from(`${hostile}$`).toString("base64")}`;
      expect(clerkFrontendApiOrigin(key), hostile).toBeNull();
    }
  });

  it("derives this project's Blob host from the token's store id only (never the secret)", () => {
    expect(blobPublicHost(blobToken)).toBe(blobHost);
    expect(blobPublicHost(blobToken)).not.toContain("s3cr3t");
  });

  it("derives the public host from a store id when no token is set (OIDC on Vercel)", () => {
    expect(blobPublicHostFromEnv({ BLOB_PUBLIC_STORE_ID: "store_AbC123xyz9" })).toBe("abc123xyz9.public.blob.vercel-storage.com");
    expect(blobPublicHostFromEnv({ BLOB_READ_WRITE_TOKEN: blobToken, BLOB_PUBLIC_STORE_ID: "store_other12345" })).toBe(blobHost);
    expect(blobPublicHostFromEnv({})).toBeNull();
    expect(blobPublicHostFromEnv({ BLOB_PUBLIC_STORE_ID: "store_evil.com;x" })).toBeNull();
    expect(blobPublicHostFromEnv({ BLOB_PUBLIC_STORE_ID: "*" })).toBeNull();
  });

  it("refuses a missing or malformed Blob token rather than allowing every store", () => {
    expect(blobPublicHost(undefined)).toBeNull();
    expect(blobPublicHost("")).toBeNull();
    expect(blobPublicHost("vercel_blob_rw")).toBeNull();
    expect(blobPublicHost("vercel_blob_rw_evil.com;x_s")).toBeNull();
    expect(blobPublicHost("vercel_blob_rw_*_s")).toBeNull();
  });

  it("generates a fresh 128-bit nonce each time, safe to embed in HTML", () => {
    const nonces = new Set(Array.from({ length: 200 }, generateNonce));
    expect(nonces.size).toBe(200);
    for (const nonce of nonces) {
      expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
      expect(nonce).not.toMatch(/[<>&]/);
    }
  });
});

describe("content policy (per request, report-only first)", () => {
  it("selects the enforced header only after the explicit switch is enabled", () => {
    expect(fullCspHeaderName(false)).toBe("Content-Security-Policy-Report-Only");
    expect(fullCspHeaderName(true)).toBe("Content-Security-Policy");
  });
  it("runs only nonce-stamped scripts and what they load — no inline, no wildcard", () => {
    const scripts = policy(true).get("script-src")!;
    expect(scripts).toContain(`'nonce-${NONCE}'`);
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    expect(scripts.some((s) => s === "*" || s === "https:" || s === "http:" || s.startsWith("data:"))).toBe(false);
  });

  it("allows eval only in development (React dev tooling), never in production", () => {
    expect(policy(false).get("script-src")).toContain("'unsafe-eval'");
    expect(policy(true).get("script-src")).not.toContain("'unsafe-eval'");
  });

  it("nonce-gates <style> elements; the one 'unsafe-inline' is for style attributes", () => {
    const p = policy(true);
    expect(p.get("style-src-elem")).toEqual(["'self'", `'nonce-${NONCE}'`]);
    expect(p.get("style-src-attr")).toEqual(["'unsafe-inline'"]);
  });

  it("names exactly the origins the app uses", () => {
    const p = policy(true);
    expect(p.get("default-src")).toEqual(["'self'"]);
    expect(p.get("connect-src")).toEqual(["'self'", `https://${clerkHost}`, "https://clerk-telemetry.com"]);
    expect(p.get("img-src")).toEqual(["'self'", "data:", "blob:", "https://img.clerk.com", `https://${EXISTING_COMPANY_LOGO_HOST}`, `https://${blobHost}`]);
    expect(p.get("font-src")).toEqual(["'self'"]);
    // The landing intro video is a same-origin file in /public.
    expect(p.get("media-src")).toEqual(["'self'"]);
    expect(p.get("frame-src")).toEqual(["https://challenges.cloudflare.com"]);
    expect(p.get("form-action")).toEqual(["'self'"]);
    expect(p.get("frame-ancestors")).toEqual(["'none'"]);
    expect(p.get("object-src")).toEqual(["'none'"]);
    expect(p.get("base-uri")).toEqual(["'self'"]);
  });

  it("has no wildcard source in any directive", () => {
    for (const [name, sources] of policy(true)) {
      expect(sources.includes("*"), name).toBe(false);
      expect(sources.some((s) => /^\*\./.test(s)), name).toBe(false);
    }
  });

  it("reports violations to the collector", () => {
    const p = policy(true);
    expect(p.get("report-uri")).toEqual([`https://campushire.test${CSP_REPORT_PATH}`]);
    expect(p.get("report-to")).toEqual(["csp-endpoint"]);
  });

  it("leaves unknown origins out instead of guessing", () => {
    const p = policy(true, { clerkPublishableKey: "garbage", blobHost: null });
    expect(p.get("connect-src")).toEqual(["'self'", "https://clerk-telemetry.com"]);
    expect(p.get("img-src")).toEqual(["'self'", "data:", "blob:", "https://img.clerk.com", `https://${EXISTING_COMPANY_LOGO_HOST}`]);
  });

  it("refuses a nonce that could break out of the header", () => {
    expect(() =>
      contentSecurityPolicy({ nonce: "abc'; script-src *", isProduction: true })
    ).toThrow();
    expect(() => contentSecurityPolicy({ nonce: "short", isProduction: true })).toThrow();
  });
});

describe("static headers", () => {
  const production = staticSecurityHeaders({ isProduction: true });

  it("forbids framing (clickjacking) in both the CSP and X-Frame-Options", () => {
    expect(header(production, "X-Frame-Options")).toBe("DENY");
    expect(directives(header(production, "Content-Security-Policy")!).get("frame-ancestors")).toEqual(["'none'"]);
  });

  it("the enforced CSP restricts nothing the app loads", () => {
    const enforced = directives(enforcedContentSecurityPolicy());
    for (const name of ["default-src", "script-src", "style-src", "img-src", "connect-src", "font-src"]) {
      expect(enforced.has(name), name).toBe(false);
    }
  });

  it("sends nosniff, a referrer policy and a restrictive permissions policy", () => {
    expect(header(production, "X-Content-Type-Options")).toBe("nosniff");
    expect(header(production, "Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    for (const feature of ["camera", "microphone", "geolocation", "payment", "usb", "bluetooth"]) {
      expect(PERMISSIONS_POLICY, feature).toContain(`${feature}=()`);
    }
    // Used by the app / Clerk: left alone.
    expect(PERMISSIONS_POLICY).not.toMatch(/clipboard|publickey-credentials/);
    // The landing intro autoplays muted — this origin only, never an embed.
    expect(PERMISSIONS_POLICY).toContain("autoplay=(self)");
  });

  it("HSTS in production only, without includeSubDomains or preload", () => {
    expect(header(production, "Strict-Transport-Security")).toBe("max-age=63072000");
    expect(header(staticSecurityHeaders({ isProduction: false }), "Strict-Transport-Security")).toBeUndefined();
  });

  it("does not send a report-only CSP (the middleware owns that, with a nonce)", () => {
    expect(header(production, "Content-Security-Policy-Report-Only")).toBeUndefined();
  });

  it("has no duplicate header names", () => {
    const keys = production.map((h) => h.key.toLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("SEC-022: next/image remote allowlist", () => {
  it("allows the existing and current stores only within company-logos", () => {
    expect(imageRemotePatterns(blobHost)).toEqual([
      { protocol: "https", hostname: EXISTING_COMPANY_LOGO_HOST, port: "", pathname: "/company-logos/**" },
      { protocol: "https", hostname: blobHost, port: "", pathname: "/company-logos/**" },
    ]);
  });

  it("allows existing logos even when the write token is absent at build time", () => {
    expect(imageRemotePatterns(null)).toEqual([
      { protocol: "https", hostname: EXISTING_COMPANY_LOGO_HOST, port: "", pathname: "/company-logos/**" },
    ]);
    const failingUrl = new URL("https://ixsspqr9lwsyaolw.public.blob.vercel-storage.com/company-logos/cmu5pggdp0000uf501dqkw4k7-1789842401499.png");
    expect(nextConfig.images?.remotePatterns).toContainEqual({
      protocol: failingUrl.protocol.slice(0, -1),
      hostname: failingUrl.hostname,
      port: "",
      pathname: "/company-logos/**",
    });
  });

  it("does not allow a different Blob store or folder", () => {
    expect(imageRemotePatterns("other.public.blob.vercel-storage.com")).toEqual(imageRemotePatterns(null));
    expect(imageRemotePatterns(null)[0].pathname).toBe("/company-logos/**");
  });

  it("next.config never allows a wildcard store", () => {
    for (const pattern of nextConfig.images?.remotePatterns ?? []) {
      const hostname = typeof pattern === "object" && "hostname" in pattern ? pattern.hostname : "";
      expect(hostname).not.toContain("*");
    }
  });
});

describe("wiring", () => {
  it("next.config hides the framework and serves the static headers on every path", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const rules = await nextConfig.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    expect(header(rules[0].headers, "X-Frame-Options")).toBe("DENY");

    type MatcherModule = { pathToRegexp: (source: string) => RegExp };
    // @ts-expect-error -- Next ships this compiled matcher without type declarations.
    const matcherModule: MatcherModule = await import("next/dist/compiled/path-to-regexp");
    const matcher = matcherModule.pathToRegexp(rules[0].source);
    for (const p of ["/", "/sign-in", "/admin-dashboard/drives/abc", "/api/students/documents", CSP_REPORT_PATH]) {
      expect(matcher.test(p), p).toBe(true);
    }
  });

  it("middleware passes a fresh nonce to Next.js and Clerk and sends the policy on every response", () => {
    const source = fs.readFileSync(path.join(process.cwd(), "middleware.ts"), "utf8");
    expect(source).toContain('requestHeaders.set("x-nonce", nonce)');
    expect(source).toContain('requestHeaders.set(policyHeader, policy)');
    expect(source).toContain('response.headers.set(policyHeader, policy)');
    // Every response either handler returns (Clerk, and demo mode's) goes
    // through csp.apply(...); the default export only chooses between them.
    const start = source.indexOf("const clerkHandler = clerkMiddleware");
    const end = source.indexOf("export default function middleware");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const handler = source.slice(start, end);
    expect(handler).toContain("function demoHandler(");
    expect(source.slice(end)).toMatch(/return isDemoMode\(\) \? demoHandler\(req\) : clerkHandler\(req, event\);/);
    const returns = handler.match(/^\s*return .*$/gm) ?? [];
    expect(returns.length).toBeGreaterThan(0);
    for (const line of returns) expect(line, line).toMatch(/csp\.apply\(/);
    // The collector is reachable without a session.
    expect(source).toMatch(/isPublicRoute = createRouteMatcher\(\[[\s\S]*CSP_REPORT_PATH/);
  });

  it("the root layout lets Clerk read the nonce (<ClerkProvider dynamic>)", () => {
    const layout = fs.readFileSync(path.join(process.cwd(), "app/layout.tsx"), "utf8");
    expect(layout).toMatch(/<ClerkProvider[^>]*\bdynamic\b/);
  });
});
