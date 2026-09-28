/**
 * Explicitly bind an existing CampusHire account to a new Clerk identity
 * (SEC-002). The app never does this on its own: a new sign-in whose email is
 * already on an account is refused. This is the deliberate, audited way to
 * give a person their account back — e.g. their Clerk account was deleted and
 * they signed up again, or the Clerk instance was replaced.
 *
 * Usage:
 *   npx tsx scripts/relink-clerk-identity.ts <super-admin-email> <account-email> <new-clerk-user-id>            # dry run
 *   npx tsx scripts/relink-clerk-identity.ts <super-admin-email> <account-email> <new-clerk-user-id> --confirm  # apply
 *
 * Refuses unless ALL of these hold:
 *  - the actor is an active Super Admin;
 *  - the account's current Clerk identity no longer exists at Clerk (a live
 *    identity is never displaced);
 *  - the new Clerk user exists, its primary email is the account's email, and
 *    Clerk reports that email as VERIFIED;
 *  - the new Clerk user is not already bound to any CampusHire account.
 *
 * On --confirm: sets the account's clerkId to the new identity; if the account
 * was deactivated only because its Clerk identity was deleted, it is
 * reactivated (a deactivation by a Super Admin stays — use the admin action);
 * the role is mirrored to Clerk; one audit entry records who did it and why.
 * The role, department, student record and history are the account's own and
 * are not changed.
 */
import { config } from "dotenv";
import { resolve } from "path";

// Same env precedence as the other scripts: .env, then .env.local, both
// overriding the shell.
config({ path: resolve(process.cwd(), ".env"), override: true });
config({ path: resolve(process.cwd(), ".env.local"), override: true });

// `@clerk/backend`, constructed in main() from the key loaded above — not
// `@clerk/nextjs/server`'s `clerkClient`, which reads CLERK_SECRET_KEY when it
// is imported (imports run before the config() calls), so a machine-level key
// for a different Clerk application would silently win.
import { createClerkClient, type ClerkClient } from "@clerk/backend";
import { prisma } from "@/lib/prisma";
// Not `@/lib/audit`: it imports `@/lib/auth`, whose React `cache()` exists
// only inside Next.js. The audit row is written directly below, with the
// same fields `createAuditLogInTransaction` writes.

function fail(message: string): never {
  console.error(`Refused: ${message}`);
  process.exit(1);
}

async function clerkUserOrNull(clerk: ClerkClient, id: string) {
  try {
    return await clerk.users.getUser(id);
  } catch (error) {
    const status = (error as { status?: number })?.status;
    if (status === 404) return null;
    throw error;
  }
}

async function main() {
  const [actorEmail, accountEmail, newClerkId] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const confirm = process.argv.includes("--confirm");
  if (!actorEmail || !accountEmail || !newClerkId) {
    fail("usage: npx tsx scripts/relink-clerk-identity.ts <super-admin-email> <account-email> <new-clerk-user-id> [--confirm]");
  }

  const actor = await prisma.user.findFirst({
    where: { email: { equals: actorEmail.trim(), mode: "insensitive" } },
    select: { id: true, role: true, disabledAt: true },
  });
  if (!actor || actor.role !== "SUPER_ADMIN" || actor.disabledAt) fail(`${actorEmail} is not an active Super Admin.`);

  const account = await prisma.user.findFirst({
    where: { email: { equals: accountEmail.trim(), mode: "insensitive" } },
    select: { id: true, clerkId: true, email: true, role: true, disabledAt: true, disabledReason: true },
  });
  if (!account) fail(`no CampusHire account has the email ${accountEmail}.`);
  if (account.clerkId === newClerkId) fail("the account is already bound to that Clerk identity.");

  const alreadyBound = await prisma.user.findUnique({ where: { clerkId: newClerkId }, select: { id: true } });
  if (alreadyBound) fail("that Clerk identity is already bound to another CampusHire account.");

  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) fail("CLERK_SECRET_KEY is not set in .env / .env.local.");
  const clerk = createClerkClient({ secretKey });
  const keyTail = secretKey.slice(-4);
  console.log(`Clerk application: key …${keyTail} (from .env / .env.local)`);

  // A live identity is never displaced.
  const current = await clerkUserOrNull(clerk, account.clerkId);
  if (current) fail("the account's current Clerk identity still exists. Relinking would take the account from it.");

  const next = await clerkUserOrNull(clerk, newClerkId);
  if (!next) fail("the new Clerk user does not exist.");
  const primary = next.emailAddresses.find((e) => e.id === next.primaryEmailAddressId);
  if (!primary || primary.emailAddress.toLowerCase() !== account.email.toLowerCase()) {
    fail("the new Clerk user's primary email is not the account's email.");
  }
  if (primary.verification?.status !== "verified") {
    fail("the new Clerk user's email is not verified at Clerk.");
  }

  const reactivate = account.disabledReason === "CLERK_ACCOUNT_DELETED";
  console.log(
    `Account ${account.email} (${account.role}${account.disabledAt ? `, deactivated: ${account.disabledReason}` : ""})\n` +
      `  bind to Clerk identity ${newClerkId}` +
      (reactivate ? "\n  and reactivate it (it was deactivated because its old identity was deleted)" : "")
  );
  if (!confirm) {
    console.log("\nDry run — nothing changed. Re-run with --confirm to apply.");
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: account.id },
      data: {
        clerkId: newClerkId,
        ...(reactivate ? { disabledAt: null, disabledReason: null, disabledById: null } : {}),
      },
    });
    await tx.auditLog.create({
      data: {
        userId: actor.id,
        action: "ASSIGN",
        entityType: "User",
        entityId: account.id,
        metadata: JSON.stringify({
          event: "clerk-identity-relinked",
          email: account.email,
          role: account.role,
          reactivated: reactivate,
          source: "scripts/relink-clerk-identity.ts",
        }),
      },
    });
  });

  try {
    await clerk.users.updateUserMetadata(newClerkId, { publicMetadata: { role: account.role } });
  } catch (error) {
    console.error("Mirroring the role to Clerk failed (the database is the authority):", error);
  }

  console.log("\nDone. The account is bound to the new identity.");
}

main()
  .catch((error) => {
    console.error("Relink failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
