import { describe, it, expect, vi, afterEach } from "vitest";
import { parseCspReports, safeLocation } from "@/lib/security/csp-report";
import { POST } from "../route";

/**
 * The CSP report collector (SEC-006) is public — browsers post without
 * credentials — so it is tested as an attacker would use it: wrong content
 * types, oversized bodies, garbage, and reports carrying secrets in URLs.
 * It must never echo, never store, never log a query string or code sample,
 * and always answer 204.
 */

const post = (body: string, type = "application/csp-report", extra: Record<string, string> = {}) =>
  POST(
    new Request("https://campushire.test/api/security/csp-report", {
      method: "POST",
      headers: { "content-type": type, ...extra },
      body,
    })
  );

afterEach(() => vi.restoreAllMocks());

describe("safeLocation", () => {
  it("keeps origin and path; drops query strings and fragments", () => {
    expect(safeLocation("https://campushire.test/sign-in?__clerk_ticket=SECRET#x")).toBe(
      "https://campushire.test/sign-in"
    );
  });

  it("keeps CSP keywords and reduces data:/blob: to the scheme", () => {
    expect(safeLocation("inline")).toBe("inline");
    expect(safeLocation("eval")).toBe("eval");
    expect(safeLocation("data:text/html,<script>alert(1)</script>")).toBe("data:");
    expect(safeLocation("blob:https://campushire.test/uuid")).toBe("blob:");
  });

  it("handles junk", () => {
    expect(safeLocation(undefined)).toBe("");
    expect(safeLocation(42)).toBe("");
    expect(safeLocation("not a url with spaces")).toBe("(unparseable)");
  });
});

describe("parseCspReports", () => {
  it("reads the legacy report-uri format", () => {
    expect(
      parseCspReports({
        "csp-report": {
          "document-uri": "https://campushire.test/admin-dashboard?id=1",
          "effective-directive": "script-src-elem",
          "blocked-uri": "https://evil.example/x.js?k=v",
          disposition: "report",
          "script-sample": "alert(document.cookie)",
        },
      })
    ).toEqual([
      {
        directive: "script-src-elem",
        blocked: "https://evil.example/x.js",
        document: "https://campushire.test/admin-dashboard",
        disposition: "report",
      },
    ]);
  });

  it("reads the Reporting API format and ignores other report types", () => {
    expect(
      parseCspReports([
        { type: "deprecation", body: { id: "x" } },
        {
          type: "csp-violation",
          body: {
            documentURL: "https://campushire.test/",
            effectiveDirective: "img-src",
            blockedURL: "https://tracker.example/p.gif",
            disposition: "enforce",
            sample: "secret",
          },
        },
      ])
    ).toEqual([
      {
        directive: "img-src",
        blocked: "https://tracker.example/p.gif",
        document: "https://campushire.test/",
        disposition: "enforce",
      },
    ]);
  });

  it("caps the number of reports per request", () => {
    const many = Array.from({ length: 500 }, () => ({ type: "csp-violation", body: { effectiveDirective: "img-src" } }));
    expect(parseCspReports(many)).toHaveLength(10);
  });

  it("returns nothing for shapes that are not reports", () => {
    for (const junk of [null, 1, "x", {}, [], { "csp-report": "x" }, [{ type: "csp-violation" }]]) {
      expect(parseCspReports(junk)).toEqual([]);
    }
  });
});

describe("POST /api/security/csp-report", () => {
  it("logs one sanitised line per report and answers 204 with no body", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const response = await post(
      JSON.stringify({
        "csp-report": {
          "document-uri": "https://campushire.test/sign-in?__clerk_ticket=SECRET",
          "effective-directive": "script-src-elem",
          "blocked-uri": "inline",
          "script-sample": "fetch('/steal?c='+document.cookie)",
        },
      })
    );

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]![0]);
    expect(line).toMatch(/^\[csp-report\] /);
    expect(line).not.toContain("SECRET");
    expect(line).not.toContain("document.cookie");
  });

  it("accepts the Reporting API content type", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const response = await post(
      JSON.stringify([{ type: "csp-violation", body: { effectiveDirective: "img-src", blockedURL: "https://x.example/a" } }]),
      "application/reports+json"
    );
    expect(response.status).toBe(204);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("ignores the wrong content type, bad JSON and oversized bodies — still 204, nothing logged", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const report = JSON.stringify({ "csp-report": { "effective-directive": "img-src" } });

    expect((await post(report, "text/plain")).status).toBe(204);
    expect((await post("{not json", "application/csp-report")).status).toBe(204);
    expect((await post("x".repeat(20_000))).status).toBe(204);
    expect((await post(report, "application/csp-report", { "content-length": "999999" })).status).toBe(204);

    expect(warn).not.toHaveBeenCalled();
  });
});
