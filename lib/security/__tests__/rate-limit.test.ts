import { describe, expect, it, vi } from "vitest";
vi.unmock("@/lib/security/rate-limit");
import { Prisma } from "@prisma/client";
import {
  RATE_POLICIES,
  RateLimitError,
  acquireOperationLease,
  authenticatedKey,
  consumeRateLimit,
  publicKey,
  rateLimitResponse,
} from "../rate-limit";

// Simulates the database's single atomic row counter, shared by independent
// client instances. Production executes the ON CONFLICT statement in Neon.
function sharedStore() {
  const rows = new Map<string, number>();
  const count = async (sql: Prisma.Sql) => {
    expect(sql.sql).toContain('ON CONFLICT ("key") DO UPDATE');
    expect(sql.sql).toContain("statement_timestamp()");
    expect(sql.sql).toContain("ceil(extract(epoch");
    const bucket = String(sql.values[0]);
    const hits = (rows.get(bucket) ?? 0) + 1;
    rows.set(bucket, hits);
    return [{ hits, retry_after: 42 }];
  };
  const query = vi.fn(count);
  const secondQuery = vi.fn(count);
  return { client: { $queryRaw: query } as never, secondClient: { $queryRaw: secondQuery } as never, query };
}

describe("SEC-005 shared rate limits", () => {
  it("allows the configured number, then returns 429 with Retry-After", async () => {
    const { client } = sharedStore();
    for (let i = 0; i < RATE_POLICIES.rosterPreview.limit; i++) {
      await expect(consumeRateLimit("rosterPreview", "admin", client)).resolves.toBeUndefined();
    }
    const error = await consumeRateLimit("rosterPreview", "admin", client).catch((e) => e);
    expect(error).toBeInstanceOf(RateLimitError);
    const response = rateLimitResponse(error)!;
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(await response.json()).toEqual({ error: "Too many requests. Please try again later.", code: "RATE_LIMITED" });
  });

  it("separates users and departments while retaining the same shared store", async () => {
    const { client, secondClient, query } = sharedStore();
    const a = authenticatedKey("admin-a", "dept-a");
    const b = authenticatedKey("admin-b", "dept-a");
    const c = authenticatedKey("admin-a", "dept-b");
    for (let i = 0; i < RATE_POLICIES.rosterPreview.limit; i++) {
      await consumeRateLimit("rosterPreview", a, client);
    }
    await expect(consumeRateLimit("rosterPreview", a, secondClient)).rejects.toBeInstanceOf(RateLimitError);
    await expect(consumeRateLimit("rosterPreview", b, client)).resolves.toBeUndefined();
    await expect(consumeRateLimit("rosterPreview", c, client)).resolves.toBeUndefined();
    expect(query).toHaveBeenCalledTimes(RATE_POLICIES.rosterPreview.limit + 2);
  });

  it("does not use attacker supplied identifiers or forwarded-for as the public bucket", () => {
    const one = new Headers({ "x-vercel-forwarded-for": "203.0.113.9", "x-forwarded-for": "1.1.1.1", "x-mis-number": "A" });
    const two = new Headers({ "x-vercel-forwarded-for": "203.0.113.9", "x-forwarded-for": "2.2.2.2", "x-mis-number": "B" });
    expect(publicKey(one)).toBe(publicKey(two));
    expect(authenticatedKey("user-a", "dept-a")).not.toBe(authenticatedKey("user-b", "dept-a"));
  });

  it("allows a normal admin batch of previews, templates and exports", async () => {
    const { client } = sharedStore();
    const admin = authenticatedKey("admin", "dept-a");
    for (let i = 0; i < 5; i++) await expect(consumeRateLimit("rosterPreview", admin, client)).resolves.toBeUndefined();
    for (let i = 0; i < 10; i++) await expect(consumeRateLimit("importTemplate", admin, client)).resolves.toBeUndefined();
    for (let i = 0; i < 15; i++) await expect(consumeRateLimit("export", admin, client)).resolves.toBeUndefined();
  });

  it("serializes roster parsing per department across independent callers", async () => {
    const held = new Map<string, string>();
    const client = {
      $queryRaw: vi.fn(async (_parts: TemplateStringsArray, key: string, token: string) => {
        if (held.has(key)) return [];
        held.set(key, token);
        return [{ token }];
      }),
      $executeRaw: vi.fn(async (_parts: TemplateStringsArray, key: string, token: string) => {
        if (held.get(key) === token) held.delete(key);
        return 1;
      }),
    } as never;
    const release = await acquireOperationLease("roster", "dept-a", client);
    await expect(acquireOperationLease("roster", "dept-a", client)).rejects.toMatchObject({ retryAfter: 30 });
    const releaseOther = await acquireOperationLease("roster", "dept-b", client);
    await release();
    await expect(acquireOperationLease("roster", "dept-a", client)).resolves.toBeTypeOf("function");
    await releaseOther();
  });
});
