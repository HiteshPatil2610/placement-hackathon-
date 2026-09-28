import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { randomBytes } from "node:crypto";
import { Webhook } from "svix";

/**
 * SEC-002 / SEC-010 against a real database (the Neon test branch), with the
 * real webhook route and REAL Svix signatures. Only Clerk's API is simulated.
 *
 * Attack simulation: a legitimate Super Admin and a department admin exist;
 * an attacker creates a second Clerk identity with the same email (and a
 * case variant of it) and tries both ways in — Clerk's `user.created` webhook
 * and a first sign-in. Nothing may link: the original accounts keep their
 * Clerk identity, role, department and status, and no account appears for
 * the attacker.
 *
 * Then the database guarantees the code relies on: case-insensitive email
 * uniqueness, no blank Clerk id, and RESTRICT on every path that could delete
 * application, placement or admin history. Then deletion: a Clerk-deleted
 * identity (delivered twice) is deactivated once, its history — applications,
 * placements, audit rows — stays, and it can no longer authenticate.
 */

// ── Clerk, simulated ────────────────────────────────────────────────────────
const clerkSession = { userId: null as string | null };
const clerkUsers = new Map<string, { email: string; verified: boolean }>();

vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: clerkSession.userId })),
  clerkClient: vi.fn(async () => ({
    users: {
      getUser: vi.fn(async (id: string) => {
        const u = clerkUsers.get(id);
        if (!u) throw new Error("not found");
        return {
          id,
          primaryEmailAddressId: "em_1",
          emailAddresses: [
            {
              id: "em_1",
              emailAddress: u.email,
              verification: { status: u.verified ? "verified" : "unverified" },
            },
          ],
          publicMetadata: {},
        };
      }),
      updateUserMetadata: vi.fn(async () => ({})),
    },
  })),
}));

const incomingHeaders = { current: new Headers() };
vi.mock("next/headers", () => ({ headers: async () => incomingHeaders.current }));

import { prisma } from "@/lib/prisma";
import { createWorld, type World } from "./fixtures";
import {
  AccountDisabledError,
  getCurrentUser,
  requireSuperAdmin,
  resolveCurrentAccount,
} from "@/lib/auth";
import { deactivateAccount } from "@/features/admin-accounts/domain/account-deactivation";
import { POST } from "@/app/api/webhooks/clerk/route";

const SECRET = `whsec_${randomBytes(24).toString("base64")}`;
const signer = new Webhook(SECRET);

async function clerkDelivers(event: unknown) {
  const body = JSON.stringify(event);
  const id = `msg_${randomBytes(6).toString("hex")}`;
  const at = new Date();
  incomingHeaders.current = new Headers({
    "content-type": "application/json",
    "svix-id": id,
    "svix-timestamp": Math.floor(at.getTime() / 1000).toString(),
    "svix-signature": signer.sign(id, at, body),
  });
  return POST(
    new Request("https://campushire.test/api/webhooks/clerk", {
      method: "POST",
      headers: incomingHeaders.current,
      body,
    }) as never
  );
}

const userCreatedEvent = (clerkId: string, email: string, verified = true) => ({
  type: "user.created",
  object: "event",
  data: {
    id: clerkId,
    email_addresses: [
      { id: "em_1", email_address: email, verification: { status: verified ? "verified" : "unverified" } },
    ],
    primary_email_address_id: "em_1",
    first_name: "Mallory",
    last_name: null,
    public_metadata: { role: "SUPER_ADMIN" },
    unsafe_metadata: { role: "SUPER_ADMIN" },
  },
});

/** Postgres refused the delete through this foreign key (restrict_violation). */
async function deleteRefusedBy(run: () => Promise<unknown>, constraint: string) {
  const refusal = await run().then(
    () => null,
    (error: unknown) => String(error)
  );
  expect(refusal, `delete should be refused by ${constraint}`).not.toBeNull();
  expect(refusal).toMatch(/23001|RESTRICT|violates|Foreign key constraint/i);
  expect(refusal).toContain(constraint);
}

let world: World;
const created: string[] = [];
let superAdmin: { id: string; clerkId: string; email: string };
let secondSuperAdmin: { id: string; clerkId: string; email: string };
let deptAdmin: { id: string; clerkId: string; email: string };

beforeAll(async () => {
  process.env.CLERK_WEBHOOK_SECRET = SECRET;
  world = await createWorld();
  const tag = world.tag.toLowerCase();

  superAdmin = await prisma.user.create({
    data: { clerkId: `it_super_${tag}`, email: `tpo.${tag}@integration.test`, role: "SUPER_ADMIN" },
  });
  secondSuperAdmin = await prisma.user.create({
    data: { clerkId: `it_super2_${tag}`, email: `tpo2.${tag}@integration.test`, role: "SUPER_ADMIN" },
  });
  deptAdmin = await prisma.user.create({
    data: { clerkId: `it_dept_${tag}`, email: `hod.${tag}@integration.test`, role: "DEPT_ADMIN" },
  });
  created.push(superAdmin.id, secondSuperAdmin.id, deptAdmin.id);
  await prisma.departmentAdmin.create({
    data: { userId: deptAdmin.id, departmentId: world.department.id, status: "ACTIVE" },
  });
});

afterAll(async () => {
  const everyone = await prisma.user.findMany({
    where: { OR: [{ id: { in: created } }, { clerkId: { startsWith: "it_attacker_" } }] },
    select: { id: true },
  });
  const ids = everyone.map((u) => u.id);
  await prisma.student.updateMany({ where: { userId: { in: ids } }, data: { userId: null } });
  await world?.cleanup();
  await prisma.departmentAdmin.deleteMany({ where: { userId: { in: ids } } });
  await prisma.auditLog.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.updateMany({ where: { id: { in: ids } }, data: { disabledById: null } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
});

async function snapshotOf(id: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id },
    select: {
      clerkId: true,
      email: true,
      role: true,
      disabledAt: true,
      departmentAdmin: { select: { departmentId: true, status: true } },
    },
  });
}

describe("attack simulation: a second Clerk identity with an existing email", () => {
  it("1/2. the webhook refuses to link it to the Super Admin or the department admin — nothing changes", async () => {
    const before = [await snapshotOf(superAdmin.id), await snapshotOf(deptAdmin.id)];

    for (const [target, variant] of [
      [superAdmin.email, superAdmin.email],
      [superAdmin.email, superAdmin.email.toUpperCase()],
      [deptAdmin.email, deptAdmin.email],
      [deptAdmin.email, `  ${deptAdmin.email.replace("hod", "HOD")}`.trim()],
    ]) {
      const attackerId = `it_attacker_${randomBytes(4).toString("hex")}`;
      const response = await clerkDelivers(userCreatedEvent(attackerId, variant));

      expect(response.status, target).toBe(200);
      expect(await prisma.user.count({ where: { clerkId: attackerId } }), variant).toBe(0);
    }

    expect([await snapshotOf(superAdmin.id), await snapshotOf(deptAdmin.id)]).toEqual(before);
  });

  it("1/2. a first sign-in with that identity is refused too — no account, no role, no department", async () => {
    const before = await snapshotOf(superAdmin.id);
    const attackerId = `it_attacker_${randomBytes(4).toString("hex")}`;
    clerkUsers.set(attackerId, { email: superAdmin.email.toUpperCase(), verified: true });
    clerkSession.userId = attackerId;

    expect(await resolveCurrentAccount()).toEqual({ state: "identity-conflict" });
    await expect(requireSuperAdmin()).rejects.toThrow();
    expect(await prisma.user.count({ where: { clerkId: attackerId } })).toBe(0);
    expect(await snapshotOf(superAdmin.id)).toEqual(before);
  });

  it("an unverified email opens no account, even a brand-new one", async () => {
    const attackerId = `it_attacker_${randomBytes(4).toString("hex")}`;
    const email = `fresh.${world.tag.toLowerCase()}@integration.test`;

    expect((await clerkDelivers(userCreatedEvent(attackerId, email, false))).status).toBe(200);
    expect(await prisma.user.count({ where: { clerkId: attackerId } })).toBe(0);

    clerkUsers.set(attackerId, { email, verified: false });
    clerkSession.userId = attackerId;
    expect(await resolveCurrentAccount()).toEqual({ state: "email-unverified" });
    expect(await prisma.user.count({ where: { clerkId: attackerId } })).toBe(0);
  });

  it("3. a genuinely new, verified identity gets a STUDENT account whatever its metadata claims", async () => {
    const newcomerId = `it_attacker_${randomBytes(4).toString("hex")}`;
    const email = `newcomer.${world.tag.toLowerCase()}@integration.test`;

    expect((await clerkDelivers(userCreatedEvent(newcomerId, email))).status).toBe(200);

    const account = await prisma.user.findUniqueOrThrow({
      where: { clerkId: newcomerId },
      select: { role: true, departmentAdmin: true },
    });
    expect(account).toEqual({ role: "STUDENT", departmentAdmin: null });
  });
});

describe("identity invariants in the database", () => {
  it("one account per email, case-insensitively (User_email_lower_key)", async () => {
    const refusal = await prisma.user
      .create({
        data: {
          clerkId: `it_attacker_${randomBytes(4).toString("hex")}`,
          email: superAdmin.email.toUpperCase(),
          role: "STUDENT",
        },
      })
      .then(
        () => null,
        (error: unknown) => String(error)
      );
    expect(refusal).toMatch(/Unique constraint|P2002|User_email_lower_key/);
  });

  it("one account per Clerk identity, and never a blank identity", async () => {
    const duplicate = await prisma.user
      .create({ data: { clerkId: superAdmin.clerkId, email: `dup.${world.tag}@integration.test`, role: "STUDENT" } })
      .then(
        () => null,
        (error: unknown) => String(error)
      );
    expect(duplicate).toMatch(/Unique constraint|P2002/);

    const blank = await prisma.user
      .create({ data: { clerkId: "  ", email: `blank.${world.tag}@integration.test`, role: "STUDENT" } })
      .then(
        () => null,
        (error: unknown) => String(error)
      );
    expect(blank).toMatch(/User_clerkId_not_blank/);
  });

  it("SEC-010: history cannot be deleted through a student or an account (RESTRICT)", async () => {
    const applicant = await world.student({ name: "Restrict Applicant" });
    const drive = await world.openDrive();
    await world.apply(applicant.id, drive.id);
    await deleteRefusedBy(
      () => prisma.student.delete({ where: { id: applicant.id } }),
      "DriveApplication_studentId_fkey"
    );

    const placed = await world.student({ name: "Restrict Placed" });
    await world.placeManually(placed.id);
    await deleteRefusedBy(
      () => prisma.student.delete({ where: { id: placed.id } }),
      "StudentPlacement_studentId_fkey"
    );

    await deleteRefusedBy(
      () => prisma.user.delete({ where: { id: deptAdmin.id } }),
      "DepartmentAdmin_userId_fkey"
    );

    // Everything is still there.
    expect(await prisma.driveApplication.count({ where: { studentId: applicant.id } })).toBe(1);
    expect(await prisma.studentPlacement.count({ where: { studentId: placed.id } })).toBe(1);
    expect(await prisma.departmentAdmin.count({ where: { userId: deptAdmin.id } })).toBe(1);
  });
});

describe("deletion: a Clerk-deleted identity is deactivated, its history kept", () => {
  it("5/6/7/8/9. user.deleted twice → deactivated once; application, placement and audit rows remain", async () => {
    const tag = world.tag.toLowerCase();
    const account = await prisma.user.create({
      data: { clerkId: `it_leaver_${tag}`, email: `leaver.${tag}@integration.test`, role: "STUDENT" },
    });
    created.push(account.id);
    const student = await world.student({ name: "Leaver" });
    await prisma.student.update({ where: { id: student.id }, data: { userId: account.id } });
    const drive = await world.openDrive();
    const application = await world.apply(student.id, drive.id);
    const placement = await world.placeManually(student.id);
    const ownAudit = await prisma.auditLog.create({
      data: { userId: account.id, action: "CREATE", entityType: "DriveApplication", entityId: application.id },
    });

    const deleted = { type: "user.deleted", object: "event", data: { id: account.clerkId, deleted: true } };
    expect((await clerkDelivers(deleted)).status).toBe(200);
    const first = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });
    expect((await clerkDelivers(deleted)).status).toBe(200);
    const second = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });

    expect(first.disabledReason).toBe("CLERK_ACCOUNT_DELETED");
    expect(second.disabledAt).toEqual(first.disabledAt);
    expect(
      await prisma.auditLog.count({ where: { entityType: "User", entityId: account.id, action: "DEACTIVATE" } })
    ).toBe(1);

    expect(await prisma.driveApplication.count({ where: { id: application.id } })).toBe(1);
    expect(await prisma.studentPlacement.count({ where: { id: placement.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { id: ownAudit.id } })).toBe(1);
    expect(await prisma.student.findUnique({ where: { id: student.id }, select: { userId: true } })).toEqual({
      userId: account.id,
    });

    // 10. It can no longer authenticate — whatever Clerk's session says.
    clerkSession.userId = account.clerkId;
    await expect(getCurrentUser()).rejects.toBeInstanceOf(AccountDisabledError);

    // And a new identity with its email does not inherit it.
    const successor = `it_attacker_${randomBytes(4).toString("hex")}`;
    expect((await clerkDelivers(userCreatedEvent(successor, account.email))).status).toBe(200);
    expect(await prisma.user.count({ where: { clerkId: successor } })).toBe(0);
  });

  it("11. a Super Admin deactivated by another cannot authenticate; nobody inherits the role", async () => {
    await deactivateAccount({ actorId: superAdmin.id, targetUserId: secondSuperAdmin.id, reason: "left" });

    const after = await prisma.user.findUniqueOrThrow({ where: { id: secondSuperAdmin.id } });
    expect(after.disabledReason).toBe("DISABLED_BY_SUPER_ADMIN");
    expect(after.role).toBe("SUPER_ADMIN");
    expect(after.clerkId).toBe(secondSuperAdmin.clerkId);

    clerkSession.userId = secondSuperAdmin.clerkId;
    await expect(requireSuperAdmin()).rejects.toBeInstanceOf(AccountDisabledError);

    const successor = `it_attacker_${randomBytes(4).toString("hex")}`;
    expect((await clerkDelivers(userCreatedEvent(successor, secondSuperAdmin.email))).status).toBe(200);
    expect(await prisma.user.count({ where: { clerkId: successor } })).toBe(0);

    // Its identity is then deleted at Clerk: the reason is recorded, so it can
    // never be "reactivated" onto a dead identity.
    const deleted = { type: "user.deleted", object: "event", data: { id: secondSuperAdmin.clerkId, deleted: true } };
    expect((await clerkDelivers(deleted)).status).toBe(200);
    const final = await prisma.user.findUniqueOrThrow({ where: { id: secondSuperAdmin.id } });
    expect(final.disabledReason).toBe("CLERK_ACCOUNT_DELETED");
    expect(final.disabledAt).toEqual(after.disabledAt);
  });
});
