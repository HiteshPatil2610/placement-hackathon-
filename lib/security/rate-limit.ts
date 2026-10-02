import { safeClientError } from "@/lib/security/safe-errors";
import { createHash, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Each call is one atomic Postgres upsert. The shared Neon database is the
// authority across Vercel functions and deployments; process memory is never
// used for enforcement. Keep this list small and review changes with the UI's
// actual request patterns (see docs/security/sec-005-rate-limits.md).
export const RATE_POLICIES = {
  documentUpload: { limit: 12, windowSeconds: 3600 },
  photoUpload: { limit: 10, windowSeconds: 3600 },
  logoUpload: { limit: 30, windowSeconds: 3600 },
  announcementUpload: { limit: 12, windowSeconds: 3600 },
  rosterPreview: { limit: 6, windowSeconds: 3600 },
  rosterCommit: { limit: 6, windowSeconds: 3600 },
  registration: { limit: 6, windowSeconds: 3600 },
  application: { limit: 12, windowSeconds: 3600 },
  export: { limit: 20, windowSeconds: 3600 },
  importTemplate: { limit: 20, windowSeconds: 3600 },
  skillSearch: { limit: 120, windowSeconds: 600 },
  notificationPoll: { limit: 120, windowSeconds: 600 },
  announcementWrite: { limit: 30, windowSeconds: 3600 },
  announcementPublish: { limit: 10, windowSeconds: 3600 },
  reminder: { limit: 6, windowSeconds: 3600 },
  expensiveQuery: { limit: 60, windowSeconds: 600 },
  // Offer-rejection bans: issuing, adjusting, waiving, saving the policy.
  banWrite: { limit: 30, windowSeconds: 3600 },
  packagePolicyWrite: { limit: 30, windowSeconds: 3600 },
  fileRead: { limit: 300, windowSeconds: 600 },
  publicReport: { limit: 60, windowSeconds: 600 },
  publicDirectory: { limit: 60, windowSeconds: 600 },
  webhook: { limit: 600, windowSeconds: 600 },
} as const;

export type RatePolicy = keyof typeof RATE_POLICIES;

export class RateLimitError extends Error {
  constructor(readonly retryAfter: number) {
    super("Too many requests. Please try again later.");
    this.name = "RateLimitError";
  }
}

function digest(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

// Vercel supplies this header itself. Never take a client-supplied account,
// department, MIS number, drive id, or arbitrary x-forwarded-for as identity.
function requestIp(h: Headers): string {
  return h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export function authenticatedKey(userId: string, departmentId?: string | null): string {
  return digest(`user:${userId}:department:${departmentId ?? "none"}`);
}

export function publicKey(h: Headers): string {
  // UA is an additional fingerprint only. The IP bucket is always enforced,
  // so changing a header cannot create fresh allowance.
  return digest(`ip:${requestIp(h)}`);
}

type Counter = { hits: number; retry_after: number };

export async function consumeRateLimit(
  policy: RatePolicy,
  key: string,
  client: Pick<typeof prisma, "$queryRaw"> = prisma
): Promise<void> {
  const { limit, windowSeconds } = RATE_POLICIES[policy];
  const bucket = digest(`${policy}:${key}`);
  const rows = await client.$queryRaw<Counter[]>(Prisma.sql`
    INSERT INTO "RateLimitBucket" ("key", "hits", "expiresAt")
    VALUES (
      ${bucket} || ':' || floor(extract(epoch from statement_timestamp()) / ${windowSeconds})::text,
      1,
      to_timestamp((floor(extract(epoch from statement_timestamp()) / ${windowSeconds}) + 1) * ${windowSeconds})
    )
    ON CONFLICT ("key") DO UPDATE SET "hits" = "RateLimitBucket"."hits" + 1
    RETURNING "hits", greatest(1, ceil(extract(epoch from "expiresAt" - statement_timestamp())))::int AS retry_after
  `);
  if (!rows[0]) throw new Error("Rate counter unavailable");
  if (rows[0].hits > limit) throw new RateLimitError(rows[0].retry_after);
}

export async function limitAuthenticated(
  policy: RatePolicy,
  userId: string,
  departmentId?: string | null
): Promise<void> {
  await consumeRateLimit(policy, authenticatedKey(userId, departmentId));
}

export async function limitPublic(policy: RatePolicy, h: Headers): Promise<void> {
  await consumeRateLimit(policy, publicKey(h));
}

export async function limitAction(policy: RatePolicy, userId: string, departmentId?: string | null): Promise<void> {
  // The account bucket is primary. IP is deliberately not part of its key:
  // users behind a campus NAT retain independent allowances.
  await limitAuthenticated(policy, userId, departmentId);
}

export function rateLimitResponse(error: unknown): Response | null {
  if (!(error instanceof RateLimitError)) return null;
  return Response.json(
    { error: safeClientError(error).message, code: "RATE_LIMITED" },
    { status: 429, headers: { "Retry-After": String(error.retryAfter), "Cache-Control": "no-store" } }
  );
}

export async function limitCurrentPublic(policy: RatePolicy): Promise<void> {
  await limitPublic(policy, await headers());
}

export async function sweepRateLimitBuckets(): Promise<number> {
  const buckets = await prisma.$executeRaw`DELETE FROM "RateLimitBucket" WHERE "expiresAt" < now() - interval '1 day'`;
  await prisma.$executeRaw`DELETE FROM "RateLimitLease" WHERE "expiresAt" < now() - interval '1 day'`;
  return buckets;
}

/** Exclusive shared lease for the expensive roster parser. */
export async function acquireOperationLease(
  operation: string,
  scope: string,
  client: Pick<typeof prisma, "$queryRaw" | "$executeRaw"> = prisma
): Promise<() => Promise<void>> {
  const key = digest(`lease:${operation}:${scope}`);
  const token = randomUUID();
  const rows = await client.$queryRaw<Array<{ token: string }>>`
    INSERT INTO "RateLimitLease" ("key", "token", "expiresAt")
    VALUES (${key}, ${token}, now() + interval '5 minutes')
    ON CONFLICT ("key") DO UPDATE
      SET "token" = EXCLUDED."token", "expiresAt" = EXCLUDED."expiresAt"
      WHERE "RateLimitLease"."expiresAt" < now()
    RETURNING "token"
  `;
  if (rows.length === 0) throw new RateLimitError(30);
  return async () => {
    await client.$executeRaw`DELETE FROM "RateLimitLease" WHERE "key" = ${key} AND "token" = ${token}`;
  };
}
