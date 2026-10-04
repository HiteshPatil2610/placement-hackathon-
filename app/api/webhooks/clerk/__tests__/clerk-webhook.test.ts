import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * The Clerk webhook.
 *
 * This is the one route an unauthenticated stranger can POST to, and what it
 * does — create a user, set a role, deactivate an account — is exactly what an
 * attacker would want. So the first thing tested here is that nothing happens
 * at all without a valid Svix signature: no signature, wrong signature, or no
 * configured secret must each stop before a single query.
 *
 * After that, the contract the rest of the app leans on: a signed-up account
 * is a STUDENT unless an open invitation says otherwise (the email alone never
 * promotes anyone), the write is idempotent because Clerk retries, and the
 * role is mirrored into Clerk's metadata for the middleware — best-effort,
 * because the database is the authority and a failed mirror must not lose the
 * user.
 */

/**
 * The route reads the Svix headers through `next/headers`, which only exists
 * inside a real request. The stub hands it whatever the test's Request carries,
 * so a test can still say "this delivery arrived unsigned".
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

const verify = vi.fn();
vi.mock("svix", () => ({
  Webhook: class {
    constructor(public secret: string) {}
    verify(...args: unknown[]) {
      return verify(...args);
    }
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      upsert: vi.fn(),
      delete: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    // A pre-provisioned Super Admin is created with its audit entry in one
    // transaction; the mock runs it against the same client.
    $transaction: vi.fn(async (fn: (client: unknown) => unknown) => fn((globalThis as { __prisma?: unknown }).__prisma)),
  },
}));

// user.deleted is routed to the account-deactivation domain; its own tests
// (and the database integration test) cover what it writes.
const deactivateForDeletedClerkIdentity = vi.fn(async () => ({ outcome: "deactivated", userId: "user-1", role: "STUDENT" }));
vi.mock("@/features/admin-accounts/domain/account-deactivation", () => ({
  deactivateForDeletedClerkIdentity: (...args: unknown[]) => deactivateForDeletedClerkIdentity(...(args as [])),
}));

const updateUserMetadata = vi.fn();
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: vi.fn(async () => ({ users: { updateUserMetadata } })),
}));

const applyAdminInvitation = vi.fn(async () => ({ applied: false }));
vi.mock("@/features/admin-accounts/domain/accept-invitation", () => ({
  applyAdminInvitation: (...args: unknown[]) => applyAdminInvitation(...(args as [])),
}));

import { prisma } from "@/lib/prisma";
import { POST } from "../route";
(globalThis as { __prisma?: unknown }).__prisma = prisma;

const asMock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

const SIGNED_HEADERS = {
  "svix-id": "msg_1",
  "svix-timestamp": "1700000000",
  "svix-signature": "v1,signature",
};

/**
 * What Clerk delivered in this test. It is the request body — the route acts
 * only on the bytes it verified — and its signature is accepted: `verify`
 * behaves like svix 2.x, returning nothing and throwing only on a bad
 * signature (the forgery tests make it throw). A stale throwing
 * implementation from an earlier test is reset here.
 */
let eventDelivery: unknown = {};
function clerkSends(event: unknown) {
  eventDelivery = event;
  verify.mockReset();
  verify.mockReturnValue(undefined);
}

const request = (body: unknown = eventDelivery, headers: Record<string, string> = SIGNED_HEADERS) => {
  incomingHeaders.current = new Headers({ "content-type": "application/json", ...headers });
  return new Request("https://campushire.test/api/webhooks/clerk", {
    method: "POST",
    headers: incomingHeaders.current,
    body: JSON.stringify(body),
  }) as never;
};

const userCreated = (overrides: Record<string, unknown> = {}) => ({
  type: "user.created",
  data: {
    id: "clerk_new",
    email_addresses: [
      { id: "email_1", email_address: "student@college.edu", verification: { status: "verified" } },
    ],
    primary_email_address_id: "email_1",
    first_name: "Asha",
    last_name: "Rao",
    public_metadata: {},
    ...overrides,
  },
});

const STORED = {
  id: "user-1",
  clerkId: "clerk_new",
  email: "student@college.edu",
  role: "STUDENT",
  disabledAt: null,
};

/** No account for this identity yet, and the email is free. */
function freshIdentity() {
  asMock(prisma.user.findUnique).mockResolvedValue(null);
  asMock(prisma.user.findFirst).mockResolvedValue(null);
  asMock(prisma.user.create).mockResolvedValue({ ...STORED });
}

describe("Clerk webhook — signature", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delivery.claim.mockResolvedValue("claimed");
    delivery.complete.mockResolvedValue(undefined);
    delivery.fail.mockResolvedValue(undefined);
    process.env.CLERK_WEBHOOK_SECRET = "whsec_test";
    freshIdentity();
    applyAdminInvitation.mockResolvedValue({ applied: false });
  });

  it("refuses a request with no Svix headers, and reads nothing", async () => {
    const response = await POST(request(userCreated(), {}));

    expect(response.status).toBe(400);
    expect(verify).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("refuses a forged signature, and reads nothing", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    verify.mockImplementation(() => {
      throw new Error("No matching signature found");
    });

    const response = await POST(request(userCreated({ unsafe_metadata: { token: "forged-secret" } })));

    expect(response.status).toBe(400);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
    const logged = JSON.stringify(errorLog.mock.calls);
    errorLog.mockRestore();
    expect(logged).toContain('"failureCategory":"signature"');
    expect(logged).not.toContain("student@college.edu");
    expect(logged).not.toContain("forged-secret");
  });

  it("refuses to run at all when no secret is configured", async () => {
    delete process.env.CLERK_WEBHOOK_SECRET;

    const response = await POST(request());

    expect(response.status).toBe(503);
    expect(verify).not.toHaveBeenCalled();
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("verifies the raw body byte for byte, not a re-serialised copy", async () => {
    clerkSends(userCreated());
    // Formatted as a sender might: spaces, newlines, a key order JSON.stringify
    // would not reproduce. The signature covers exactly these bytes.
    const raw = '{ "data": {"id":"clerk_new"},\n  "type" : "user.created" }';
    incomingHeaders.current = new Headers({ "content-type": "application/json", ...SIGNED_HEADERS });
    await POST(
      new Request("https://campushire.test/api/webhooks/clerk", {
        method: "POST",
        headers: incomingHeaders.current,
        body: raw,
      }) as never
    );

    const [body, headers] = verify.mock.calls[0] as [string, Record<string, string>];
    expect(body).toBe(raw);
    expect(headers).toMatchObject(SIGNED_HEADERS);
  });
});

describe("Clerk webhook — user.created", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delivery.claim.mockResolvedValue("claimed");
    delivery.complete.mockResolvedValue(undefined);
    delivery.fail.mockResolvedValue(undefined);
    process.env.CLERK_WEBHOOK_SECRET = "whsec_test";
    freshIdentity();
    updateUserMetadata.mockResolvedValue(undefined);
    applyAdminInvitation.mockResolvedValue({ applied: false });
  });

  it("creates the account as a STUDENT, bound by clerkId", async () => {
    clerkSends(userCreated());

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(asMock(prisma.user.findUnique).mock.calls[0]![0].where).toEqual({ clerkId: "clerk_new" });
    expect(asMock(prisma.user.create).mock.calls[0]![0].data).toMatchObject({
      clerkId: "clerk_new",
      email: "student@college.edu",
      name: "Asha Rao",
      role: "STUDENT",
    });
  });

  it("a retried delivery updates the same account — never a second one", async () => {
    clerkSends(userCreated());
    asMock(prisma.user.findUnique).mockResolvedValue({ ...STORED });
    asMock(prisma.user.update).mockResolvedValue({ ...STORED });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(asMock(prisma.user.update).mock.calls[0]![0].where).toEqual({ clerkId: "clerk_new" });
  });

  it("never overwrites a stored name with a blank one", async () => {
    clerkSends(userCreated({ first_name: null, last_name: null }));
    asMock(prisma.user.findUnique).mockResolvedValue({ ...STORED });
    asMock(prisma.user.update).mockResolvedValue({ ...STORED });

    await POST(request());

    expect(asMock(prisma.user.update).mock.calls[0]![0].data).not.toHaveProperty("name");
  });

  it("SEC-002: an unverified primary email opens no account and looks nothing up", async () => {
    clerkSends(
      userCreated({
        email_addresses: [
          { id: "email_1", email_address: "tpo@college.edu", verification: { status: "unverified" } },
        ],
      })
    );
    // Even if the address belongs to an existing account, that is never checked.
    asMock(prisma.user.findFirst).mockResolvedValue({ id: "super-1" });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
    expect(applyAdminInvitation).not.toHaveBeenCalled();
    expect(updateUserMetadata).not.toHaveBeenCalled();
  });

  it("SEC-002 #3: a role claim in the event creates a STUDENT; only the invitation domain can decide otherwise", async () => {
    clerkSends(
      userCreated({
        public_metadata: { role: "SUPER_ADMIN" },
        unsafe_metadata: { role: "SUPER_ADMIN", departmentId: "dept-cse" },
      })
    );

    await POST(request());

    expect(asMock(prisma.user.create).mock.calls[0]![0].data.role).toBe("STUDENT");
    expect(updateUserMetadata).toHaveBeenCalledWith("clerk_new", { publicMetadata: { role: "STUDENT" } });
  });

  it("logs only event metadata, never email, credentials or signed URLs", async () => {
    clerkSends(userCreated({ unsafe_metadata: {
      token: "top-secret-token",
      signedUrl: "https://storage.example/private?sig=top-secret",
    } }));
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await POST(request());

    const logged = JSON.stringify([log.mock.calls, warn.mock.calls, error.mock.calls]);
    log.mockRestore();
    warn.mockRestore();
    error.mockRestore();
    expect(logged).not.toContain("student@college.edu");
    expect(logged).not.toContain("top-secret-token");
    expect(logged).not.toContain("https://storage.example");
    expect(logged).toContain('"eventType":"user.created"');
    expect(logged).toContain('"eventId":"msg_1"');
  });

  it("does nothing when Clerk sends no primary email", async () => {
    clerkSends(
      userCreated({ email_addresses: [], primary_email_address_id: null })
    );

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it("SEC-002: an email already on another account is refused — nothing written, nothing inherited", async () => {
    clerkSends(userCreated());
    // The address belongs to an existing (e.g. Super Admin) account.
    asMock(prisma.user.findFirst).mockResolvedValue({ id: "super-1" });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.user.upsert).not.toHaveBeenCalled();
    expect(applyAdminInvitation).not.toHaveBeenCalled();
    expect(updateUserMetadata).not.toHaveBeenCalled();
    // The check is case-insensitive.
    expect(asMock(prisma.user.findFirst).mock.calls[0]![0].where.email).toEqual({
      equals: "student@college.edu",
      mode: "insensitive",
    });
  });

  it("asks the invitation domain to decide the role — the email alone promotes nobody", async () => {
    clerkSends(
      userCreated({ public_metadata: { role: "SUPER_ADMIN", departmentId: "dept-x" } })
    );

    await POST(request());

    expect(applyAdminInvitation).toHaveBeenCalledWith({
      userId: "user-1",
      email: "student@college.edu",
      metadata: { role: "SUPER_ADMIN", departmentId: "dept-x" },
      emailVerified: true,
    });
    expect(asMock(prisma.user.create).mock.calls[0]![0].data.role).toBe("STUDENT");
  });

  describe("SUPER_ADMIN_EMAILS pre-provisioning", () => {
    const saved = process.env.SUPER_ADMIN_EMAILS;
    beforeEach(() => {
      process.env.SUPER_ADMIN_EMAILS = "tpo@college.edu, other@college.edu";
      asMock(prisma.auditLog.create).mockResolvedValue({});
    });
    afterEach(() => {
      process.env.SUPER_ADMIN_EMAILS = saved;
    });

    it("opens a listed, verified address as SUPER_ADMIN, audits it and mirrors the role", async () => {
      clerkSends(
        userCreated({
          email_addresses: [{ id: "email_1", email_address: "TPO@college.edu", verification: { status: "verified" } }],
        })
      );
      asMock(prisma.user.create).mockResolvedValue({ ...STORED, email: "TPO@college.edu", role: "SUPER_ADMIN" });

      const response = await POST(request());

      expect(response.status).toBe(200);
      expect(asMock(prisma.user.create).mock.calls[0]![0].data.role).toBe("SUPER_ADMIN");
      expect(asMock(prisma.auditLog.create).mock.calls[0]![0].data).toMatchObject({ action: "ROLE_CHANGE", entityType: "User" });
      expect(applyAdminInvitation).not.toHaveBeenCalled();
      expect(updateUserMetadata).toHaveBeenCalledWith("clerk_new", { publicMetadata: { role: "SUPER_ADMIN" } });
    });

    it("an unverified listed address opens no account at all", async () => {
      clerkSends(
        userCreated({
          email_addresses: [{ id: "email_1", email_address: "tpo@college.edu", verification: { status: "unverified" } }],
        })
      );

      await POST(request());

      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("never promotes an account that already exists — only new accounts", async () => {
      clerkSends(
        userCreated({
          email_addresses: [{ id: "email_1", email_address: "tpo@college.edu", verification: { status: "verified" } }],
        })
      );
      asMock(prisma.user.findUnique).mockResolvedValue({ ...STORED, email: "tpo@college.edu" });
      asMock(prisma.user.update).mockResolvedValue({ ...STORED, email: "tpo@college.edu" });

      await POST(request());

      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(asMock(prisma.user.update).mock.calls[0]![0].data).not.toHaveProperty("role");
      expect(updateUserMetadata).toHaveBeenCalledWith("clerk_new", { publicMetadata: { role: "STUDENT" } });
    });

    it("an unlisted address stays a STUDENT", async () => {
      clerkSends(userCreated());

      await POST(request());

      expect(asMock(prisma.user.create).mock.calls[0]![0].data.role).toBe("STUDENT");
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  it("a deactivated account is not promoted or re-synced", async () => {
    clerkSends(userCreated({ public_metadata: { role: "DEPT_ADMIN", departmentId: "d" } }));
    asMock(prisma.user.findUnique).mockResolvedValue({ ...STORED, disabledAt: new Date() });
    asMock(prisma.user.update).mockResolvedValue({ ...STORED, disabledAt: new Date() });

    await POST(request());

    expect(applyAdminInvitation).not.toHaveBeenCalled();
    expect(updateUserMetadata).not.toHaveBeenCalled();
  });

  it("mirrors the resulting role into Clerk metadata for the middleware", async () => {
    clerkSends(userCreated());
    applyAdminInvitation.mockResolvedValue({ applied: true });

    await POST(request());

    expect(updateUserMetadata).toHaveBeenCalledWith("clerk_new", {
      publicMetadata: { role: "DEPT_ADMIN" },
    });
  });

  it("keeps the account when the metadata mirror fails — the database is the authority", async () => {
    clerkSends(userCreated());
    updateUserMetadata.mockRejectedValue(new Error("Clerk is down"));

    const response = await POST(request());

    expect(response.status).toBe(500);
    expect(prisma.user.create).toHaveBeenCalled();
    expect(delivery.fail).toHaveBeenCalledWith("msg_1");
  });

  it("keeps the account when the invitation step throws", async () => {
    clerkSends(userCreated());
    applyAdminInvitation.mockRejectedValue(new Error("boom"));

    const response = await POST(request());

    expect(response.status).toBe(500);
    expect(prisma.user.create).toHaveBeenCalled();
    expect(delivery.fail).toHaveBeenCalledWith("msg_1");
  });
});

describe("Clerk webhook — user.updated and user.deleted", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delivery.claim.mockResolvedValue("claimed");
    delivery.complete.mockResolvedValue(undefined);
    delivery.fail.mockResolvedValue(undefined);
    process.env.CLERK_WEBHOOK_SECRET = "whsec_test";
    asMock(prisma.user.findUnique).mockResolvedValue({ id: "user-1" });
    asMock(prisma.user.findFirst).mockResolvedValue(null);
    asMock(prisma.user.update).mockResolvedValue({
      id: "user-1",
      clerkId: "clerk_new",
      email: "new@college.edu",
    });
    deactivateForDeletedClerkIdentity.mockResolvedValue({ outcome: "deactivated", userId: "user-1", role: "STUDENT" });
  });

  const userUpdated = {
    type: "user.updated",
    data: {
      id: "clerk_new",
      email_addresses: [
        { id: "e1", email_address: "new@college.edu", verification: { status: "verified" } },
      ],
      primary_email_address_id: "e1",
      first_name: "Asha",
      last_name: "Rao",
    },
  };

  it("SEC-002: an unverified new email is not taken — the old email stays", async () => {
    clerkSends({
      ...userUpdated,
      data: {
        ...userUpdated.data,
        email_addresses: [
          { id: "e1", email_address: "tpo@college.edu", verification: { status: "unverified" } },
        ],
      },
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    const call = asMock(prisma.user.update).mock.calls[0]![0];
    expect(call.data).toEqual({ name: "Asha Rao" });
    // Not even looked up: an unverified address is not compared with others.
    expect(prisma.user.findFirst).not.toHaveBeenCalled();
  });

  it("syncs a changed email, and never touches the role", async () => {
    clerkSends(userUpdated);

    await POST(request());

    const call = asMock(prisma.user.update).mock.calls[0]![0];
    expect(call.where).toEqual({ clerkId: "clerk_new" });
    expect(call.data).toEqual({ email: "new@college.edu", name: "Asha Rao" });
    // A webhook cannot promote anyone.
    expect(call.data).not.toHaveProperty("role");
  });

  it("SEC-002: an email change never takes over an address another account holds", async () => {
    clerkSends(userUpdated);
    asMock(prisma.user.findFirst).mockResolvedValue({ id: "other-account" });

    await POST(request());

    const call = asMock(prisma.user.update).mock.calls[0]![0];
    expect(call.data).toEqual({ name: "Asha Rao" });
    // The other account is excluded as "self" is: the check ignores this user.
    expect(asMock(prisma.user.findFirst).mock.calls[0]![0].where.id).toEqual({ not: "user-1" });
  });

  it("ignores an update for an identity with no account", async () => {
    clerkSends(userUpdated);
    asMock(prisma.user.findUnique).mockResolvedValue(null);

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("7. user.deleted deactivates the account by clerkId — it is never deleted", async () => {
    clerkSends({ type: "user.deleted", data: { id: "clerk_new", deleted: true } });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(deactivateForDeletedClerkIdentity).toHaveBeenCalledWith("clerk_new");
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it("12. a replayed user.deleted is acknowledged and changes nothing more", async () => {
    clerkSends({ type: "user.deleted", data: { id: "clerk_new", deleted: true } });
    deactivateForDeletedClerkIdentity.mockResolvedValue({ outcome: "already-deactivated", userId: "user-1" } as never);

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it("acknowledges an event it does not handle, without writing", async () => {
    clerkSends({ type: "session.created", data: { id: "sess_1" } });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.user.delete).not.toHaveBeenCalled();
    expect(deactivateForDeletedClerkIdentity).not.toHaveBeenCalled();
  });

  it("SEC-010: a failed write is reported as a failure, so Svix retries it", async () => {
    clerkSends({ type: "user.deleted", data: { id: "clerk_new", deleted: true } });
    deactivateForDeletedClerkIdentity.mockRejectedValue(new Error("database unavailable"));

    const response = await POST(request());

    expect(response.status).toBe(500);
  });
});
