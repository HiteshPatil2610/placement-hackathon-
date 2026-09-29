import { logSafeError } from "@/lib/security/safe-errors";
import { Webhook } from "svix";
import { headers } from "next/headers";
import { WebhookEvent } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { applyAdminInvitation } from "@/features/admin-accounts/domain/accept-invitation";
import { deactivateForDeletedClerkIdentity } from "@/features/admin-accounts/domain/account-deactivation";
import { emailBelongsToAnotherAccount, isVerifiedEmail } from "@/lib/auth";
import { clerkClient } from "@clerk/nextjs/server";
import { Prisma } from "@prisma/client";
import { limitPublic, rateLimitResponse } from "@/lib/security/rate-limit";

/**
 * Clerk Webhook Handler
 * 
 * Handles user lifecycle events from Clerk:
 * - user.created: Create CampusHire User record
 * - user.updated: Sync email updates
 * - user.deleted: Deactivate the account (never delete it)
 *
 * A Clerk identity is bound to an account by clerkId only, never by email
 * (SEC-002): an address already on another account is refused, not re-linked.
 * 
 * Security: Verifies webhook signature using CLERK_WEBHOOK_SECRET
 */
export async function POST(req: Request) {
  try {
    await limitPublic("webhook", req.headers);
  } catch (error) {
    const limited = rateLimitResponse(error);
    if (limited) return limited;
    throw error;
  }
  // Get the Webhook secret from environment
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET;

  if (!WEBHOOK_SECRET) {
    logSafeError("Missing CLERK_WEBHOOK_SECRET environment variable");
    return new Response("Webhook secret not configured", { status: 500 });
  }

  // Get the headers
  const headerPayload = await headers();
  const svix_id = headerPayload.get("svix-id");
  const svix_timestamp = headerPayload.get("svix-timestamp");
  const svix_signature = headerPayload.get("svix-signature");

  // If there are no headers, error out
  if (!svix_id || !svix_timestamp || !svix_signature) {
    return new Response("Error: Missing svix headers", { status: 400 });
  }

  // The signature covers the exact bytes Clerk sent, so they are verified as
  // received. Parsing and re-serialising first (as this handler used to) only
  // matches while key order, spacing and number formatting survive the round
  // trip — a formatting difference would be rejected as a forgery.
  const body = await req.text();

  // Create a new Svix instance with your webhook secret
  const wh = new Webhook(WEBHOOK_SECRET);

  let evt: WebhookEvent;

  // Verify the webhook signature (and Svix's timestamp tolerance, which bounds
  // how long a captured delivery can be replayed); `verify` throws on any
  // failure. Only then are the verified bytes parsed. The event is NOT taken
  // from `verify`'s return value: svix 2.x returns nothing from it, and
  // reading `.type` off that crashed every genuine delivery — so no
  // `user.deleted` ever deactivated an account.
  try {
    wh.verify(body, {
      "svix-id": svix_id,
      "svix-timestamp": svix_timestamp,
      "svix-signature": svix_signature,
    });
  } catch (err) {
    logSafeError("Error verifying webhook:", err);
    return new Response("Error: Invalid signature", { status: 400 });
  }

  try {
    evt = JSON.parse(body) as WebhookEvent;
  } catch {
    return new Response("Error: Invalid payload", { status: 400 });
  }
  if (!evt || typeof evt !== "object" || typeof evt.type !== "string" || !evt.data) {
    return new Response("Error: Invalid payload", { status: 400 });
  }

  // Handle the webhook event
  const eventType = evt.type;

  try {
    switch (eventType) {
      case "user.created":
        await handleUserCreated(evt);
        break;

      case "user.updated":
        await handleUserUpdated(evt);
        break;

      case "user.deleted":
        await handleUserDeleted(evt);
        break;

      default:
        console.log(`Unhandled webhook event: ${eventType}`);
    }

    return new Response("Webhook processed successfully", { status: 200 });
  } catch (error) {
    logSafeError(`Error processing webhook ${eventType}:`, error);
    // A failure is reported as one (SEC-010), so Svix retries it: a lost
    // `user.deleted` would leave a deleted identity's account active. Every
    // handler is idempotent, so a retry is safe. Expected refusals (a refused
    // identity, an unknown user) return normally and are not retried.
    return new Response("Webhook processing failed", { status: 500 });
  }
}

/**
 * Handle user.created event
 * Creates a new User record in the database with STUDENT role (default for self-registration)
 */
async function handleUserCreated(evt: WebhookEvent) {
  if (evt.type !== "user.created") return;

  const {
    id: clerkId,
    email_addresses,
    primary_email_address_id,
    first_name,
    last_name,
  } = evt.data;

  // Get primary email
  const primaryEmail = email_addresses.find(
    (email) => email.id === primary_email_address_id
  );

  if (!primaryEmail?.email_address) {
    logSafeError("No primary email found for user:", clerkId);
    return;
  }

  const email = primaryEmail.email_address;
  const name = buildName(first_name, last_name);

  // Bound by clerkId only — never by email (SEC-002, same rule as
  // `resolveCurrentAccount` in lib/auth.ts).
  const existing = await prisma.user.findUnique({ where: { clerkId } });

  // An unverified address proves nothing, and it is what roster matching and
  // invitations key on: no account is opened for it, and an existing account
  // does not take it. (`getOrCreateUser` opens the account once Clerk has
  // verified it.) Checked before any email lookup, as in lib/auth.ts.
  if (!isVerifiedEmail(primaryEmail)) {
    console.warn(`SEC-002: user.created for ${clerkId} — primary email not verified; no account opened.`);
    return;
  }

  let user;
  if (existing) {
    // A replayed delivery (or `getOrCreateUser` got here first): refresh the
    // name, and the email only if no other account holds it.
    const emailFree = !(await emailBelongsToAnotherAccount(email, existing.id));
    user = await prisma.user.update({
      where: { clerkId },
      data: {
        ...(emailFree ? { email } : {}),
        // Never overwrite a stored name with nothing.
        ...(name ? { name } : {}),
      },
    });
  } else {
    // The address already belongs to another account (student, admin, Super
    // Admin, or deactivated): refused. The new identity gets no account, and
    // the existing one keeps its own clerkId, role and records.
    if (await emailBelongsToAnotherAccount(email)) {
      console.warn(
        `SEC-002: user.created for ${clerkId} refused — its email is already on another account. ` +
          "An administrator can link it explicitly with scripts/relink-clerk-identity.ts."
      );
      return;
    }
    try {
      user = await prisma.user.create({
        data: {
          clerkId,
          email,
          name,
          role: "STUDENT", // Default role for self-registration
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const target = (error.meta?.target as string[] | undefined) ?? [];
        if (target.includes("email")) {
          console.warn(`SEC-002: user.created for ${clerkId} refused — its email was taken concurrently.`);
          return;
        }
        // The same identity was created concurrently (getOrCreateUser): use it.
        user = await prisma.user.findUniqueOrThrow({ where: { clerkId } });
      } else {
        throw error;
      }
    }
  }

  // A deactivated account is not promoted, and its role is not re-synced.
  if (user.disabledAt) {
    console.warn(`user.created for ${clerkId}: its account is deactivated; left as is.`);
    return;
  }

  // Someone signing up from a department admin invitation: the role and the
  // department come from the invitation the Super Admin issued, matched
  // against an open invitation for this address. Everyone else stays a
  // student. Idempotent, and never trusted from the email alone.
  try {
    const accepted = await applyAdminInvitation({
      userId: user.id,
      email,
      metadata: evt.data.public_metadata as Record<string, unknown> | undefined,
    });
    if (accepted.applied) {
      user.role = "DEPT_ADMIN";
      console.log(`Admin invitation accepted by user ${user.id}`);
    }
  } catch (error) {
    logSafeError("Applying the admin invitation failed:", error);
  }

  // Ids only: the email is personal data and the logs are not access-controlled.
  console.log(`User created/updated in database:`, {
    id: user.id,
    clerkId: user.clerkId,
    role: user.role,
  });

  // Sync role to Clerk publicMetadata for middleware performance
  try {
    const clerk = await clerkClient();
    await clerk.users.updateUserMetadata(clerkId, {
      publicMetadata: {
        role: user.role,
      },
    });
    console.log(`Role synced to Clerk metadata for user ${clerkId}`);
  } catch (error) {
    logSafeError(`Failed to sync role to Clerk metadata:`, error);
    // Don't throw - user is created, metadata sync can be retried later
  }
}

/**
 * Handle user.updated event
 * Syncs email changes from Clerk to database
 */
async function handleUserUpdated(evt: WebhookEvent) {
  if (evt.type !== "user.updated") return;

  const {
    id: clerkId,
    email_addresses,
    primary_email_address_id,
    first_name,
    last_name,
  } = evt.data;

  // Get primary email
  const primaryEmail = email_addresses.find(
    (email) => email.id === primary_email_address_id
  );

  if (!primaryEmail?.email_address) {
    logSafeError("No primary email found for user:", clerkId);
    return;
  }

  const email = primaryEmail.email_address;
  const name = buildName(first_name, last_name);

  const existing = await prisma.user.findUnique({ where: { clerkId }, select: { id: true } });
  if (!existing) {
    // Not a CampusHire account (e.g. a refused identity): nothing to sync.
    console.log(`user.updated for ${clerkId}: no CampusHire account; ignored.`);
    return;
  }

  // An email change is taken only once Clerk has verified the new address, and
  // never onto an address another account holds — either would be the same
  // email-as-identity transfer SEC-002 closes. Otherwise the old email stays.
  const verified = isVerifiedEmail(primaryEmail);
  if (!verified) {
    console.warn(`SEC-002: user.updated for ${clerkId} kept the old email — the new one is not verified.`);
  }
  const emailFree = verified && !(await emailBelongsToAnotherAccount(email, existing.id));
  if (verified && !emailFree) {
    console.warn(`SEC-002: user.updated for ${clerkId} kept the old email — the new one is on another account.`);
  }

  const user = await prisma.user.update({
    where: { clerkId },
    data: { ...(emailFree ? { email } : {}), ...(name ? { name } : {}) },
  });

  console.log(`User synced from Clerk:`, {
    id: user.id,
    clerkId: user.clerkId,
    emailChanged: emailFree,
  });
}

/**
 * Join Clerk's split name fields into the single display name the app stores.
 * Returns null when Clerk has neither, so a blank never overwrites a real name.
 */
function buildName(
  firstName: string | null,
  lastName: string | null
): string | null {
  const name = [firstName, lastName].filter(Boolean).join(" ").trim();
  return name || null;
}

/**
 * Handle user.deleted event (SEC-002 / SEC-010).
 *
 * The Clerk identity is gone; the CampusHire account is **deactivated, not
 * deleted**. Its student record, applications, snapshots, stage events,
 * placements and audit history all stay, and every request as it is refused
 * (lib/auth.ts). Idempotent: a replayed delivery changes nothing.
 * (Previously `prisma.user.delete` cascaded through the student record and
 * all of that history — or failed on audit rows and was swallowed.)
 */
async function handleUserDeleted(evt: WebhookEvent) {
  if (evt.type !== "user.deleted") return;

  const clerkId = evt.data.id;
  if (!clerkId) {
    console.warn("user.deleted without an id; ignored.");
    return;
  }

  const result = await deactivateForDeletedClerkIdentity(clerkId);
  console.log(`user.deleted for ${clerkId}: ${result.outcome}`);
}
