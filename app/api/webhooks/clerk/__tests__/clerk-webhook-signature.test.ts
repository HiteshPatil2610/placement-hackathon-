import { describe, it, expect, vi, beforeEach } from "vitest";
import { randomBytes } from "node:crypto";
import { Webhook } from "svix";

/**
 * The Clerk webhook against REAL Svix signatures (SEC-010).
 *
 * `clerk-webhook.test.ts` mocks Svix to test what each event does. This suite
 * does not: every delivery is signed with the real library and a real secret,
 * so it proves what an attacker actually faces — a forged, altered, replayed
 * or stale delivery is refused before anything is read or written, and a
 * genuine one is accepted exactly as Clerk formatted it (the handler verifies
 * the raw bytes; re-serialising them used to reject valid deliveries whose
 * formatting did not survive a JSON round trip).
 */

const incomingHeaders = { current: new Headers() };
const delivery = vi.hoisted(() => ({ claim: vi.fn(), complete: vi.fn(), fail: vi.fn() }));
vi.mock("@/lib/security/webhook-delivery", () => ({
  claimWebhookDelivery: delivery.claim,
  completeWebhookDelivery: delivery.complete,
  failWebhookDelivery: delivery.fail,
}));
vi.mock("next/headers", () => ({
  headers: async () => incomingHeaders.current,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

const deactivateForDeletedClerkIdentity = vi.fn();
vi.mock("@/features/admin-accounts/domain/account-deactivation", () => ({
  deactivateForDeletedClerkIdentity: (...args: unknown[]) =>
    deactivateForDeletedClerkIdentity(...(args as [])),
}));

vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: vi.fn(async () => ({ users: { updateUserMetadata: vi.fn() } })),
}));

vi.mock("@/features/admin-accounts/domain/accept-invitation", () => ({
  applyAdminInvitation: vi.fn(async () => ({ applied: false })),
}));

import { prisma } from "@/lib/prisma";
import { POST } from "../route";

const SECRET = `whsec_${randomBytes(24).toString("base64")}`;
const signer = new Webhook(SECRET);

function deliver(body: string, headers: Record<string, string>) {
  incomingHeaders.current = new Headers({ "content-type": "application/json", ...headers });
  return POST(
    new Request("https://campushire.test/api/webhooks/clerk", {
      method: "POST",
      headers: incomingHeaders.current,
      body,
    }) as never
  );
}

function signed(body: string, options: { id?: string; at?: Date } = {}) {
  const id = options.id ?? `msg_${randomBytes(6).toString("hex")}`;
  const at = options.at ?? new Date();
  return {
    "svix-id": id,
    "svix-timestamp": Math.floor(at.getTime() / 1000).toString(),
    "svix-signature": signer.sign(id, at, body),
  };
}

// Formatted the way a sender might: spacing and key order JSON.stringify
// would not reproduce.
const USER_DELETED = '{\n  "type": "user.deleted",\n  "data": { "id": "clerk_gone", "deleted": true },\n  "object": "event"\n}';

function expectNothingTouched() {
  expect(deactivateForDeletedClerkIdentity).not.toHaveBeenCalled();
  for (const fn of Object.values(prisma.user)) expect(fn).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
  delivery.claim.mockResolvedValue("claimed");
  delivery.complete.mockResolvedValue(undefined);
  delivery.fail.mockResolvedValue(undefined);
  process.env.CLERK_WEBHOOK_SECRET = SECRET;
  deactivateForDeletedClerkIdentity.mockResolvedValue({
    outcome: "deactivated",
    userId: "user-1",
    role: "SUPER_ADMIN",
  });
});

describe("real Svix signatures", () => {
  it("accepts a genuine delivery exactly as formatted, and acts on it", async () => {
    const response = await deliver(USER_DELETED, signed(USER_DELETED));

    expect(response.status).toBe(200);
    expect(deactivateForDeletedClerkIdentity).toHaveBeenCalledWith("clerk_gone");
  });

  it("refuses a body altered after signing (a different identity to deactivate)", async () => {
    const headers = signed(USER_DELETED);
    const altered = USER_DELETED.replace("clerk_gone", "clerk_super_admin");

    const response = await deliver(altered, headers);

    expect(response.status).toBe(400);
    expectNothingTouched();
  });

  it("refuses a delivery signed with another secret (a forged webhook)", async () => {
    const forger = new Webhook(`whsec_${randomBytes(24).toString("base64")}`);
    const at = new Date();
    const response = await deliver(USER_DELETED, {
      "svix-id": "msg_forged",
      "svix-timestamp": Math.floor(at.getTime() / 1000).toString(),
      "svix-signature": forger.sign("msg_forged", at, USER_DELETED),
    });

    expect(response.status).toBe(400);
    expectNothingTouched();
  });

  it("refuses a captured delivery replayed outside Svix's timestamp tolerance", async () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const response = await deliver(USER_DELETED, signed(USER_DELETED, { at: tenMinutesAgo }));

    expect(response.status).toBe(400);
    expectNothingTouched();
  });

  it("refuses a valid signature moved onto another message id", async () => {
    const headers = signed(USER_DELETED, { id: "msg_original" });

    const response = await deliver(USER_DELETED, { ...headers, "svix-id": "msg_other" });

    expect(response.status).toBe(400);
    expectNothingTouched();
  });

  it("the same genuine delivery twice (Svix retry) converges on one state", async () => {
    const headers = signed(USER_DELETED, { id: "msg_retry" });
    delivery.claim.mockResolvedValueOnce("claimed").mockResolvedValueOnce("processed");

    const first = await deliver(USER_DELETED, headers);
    const second = await deliver(USER_DELETED, headers);

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(deactivateForDeletedClerkIdentity).toHaveBeenCalledTimes(1);
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it("returns a retryable failure when the shared ledger database is unavailable", async () => {
    delivery.claim.mockRejectedValue(new Error("database unavailable"));
    const response = await deliver(USER_DELETED, signed(USER_DELETED));
    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("5");
    expect(deactivateForDeletedClerkIdentity).not.toHaveBeenCalled();
    expect(await response.text()).not.toContain("database");
  });

  it("returns a retryable failure for a concurrent delivery", async () => {
    delivery.claim.mockResolvedValue("busy");
    const response = await deliver(USER_DELETED, signed(USER_DELETED));
    expect(response.status).toBe(503);
    expect(response.headers.get("Retry-After")).toBe("5");
    expect(deactivateForDeletedClerkIdentity).not.toHaveBeenCalled();
  });

  it("retries a failed delivery and completes the ledger only after processing", async () => {
    delivery.claim.mockResolvedValue("claimed");
    deactivateForDeletedClerkIdentity
      .mockRejectedValueOnce(new Error("database unavailable"))
      .mockResolvedValueOnce({ outcome: "deactivated", userId: "user-1", role: "STUDENT" });
    const headers = signed(USER_DELETED, { id: "msg_retry_after_failure" });
    expect((await deliver(USER_DELETED, headers)).status).toBe(500);
    expect(delivery.fail).toHaveBeenCalledWith("msg_retry_after_failure");
    expect(delivery.complete).not.toHaveBeenCalled();
    expect((await deliver(USER_DELETED, headers)).status).toBe(200);
    expect(delivery.complete).toHaveBeenCalledWith("msg_retry_after_failure");
  });

  it("refuses a correctly signed body that is not a Clerk event", async () => {
    for (const body of ["not json", "null", '{"data":{}}', '{"type":"user.deleted"}']) {
      const response = await deliver(body, signed(body));
      expect(response.status, body).toBe(400);
    }
    expectNothingTouched();
  });

  it("reports a failed deactivation as a failure (500), so Svix retries it", async () => {
    deactivateForDeletedClerkIdentity.mockRejectedValue(new Error("database unavailable"));

    const response = await deliver(USER_DELETED, signed(USER_DELETED));

    expect(response.status).toBe(500);
    // The response says nothing about why.
    expect(await response.text()).not.toContain("database");
  });
});
