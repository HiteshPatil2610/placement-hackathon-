import { Webhook } from "svix";
import { headers } from "next/headers";
import { WebhookEvent } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { applyAdminInvitation } from "@/features/admin-accounts/domain/accept-invitation";
import { deactivateForDeletedClerkIdentity } from "@/features/admin-accounts/domain/account-deactivation";
import { createAccountForVerifiedIdentity } from "@/features/admin-accounts/domain/super-admin-allowlist";
import { emailBelongsToAnotherAccount, isVerifiedEmail } from "@/lib/auth";
import { clerkClient } from "@clerk/nextjs/server";
import { Prisma } from "@prisma/client";
import { limitPublic, rateLimitResponse } from "@/lib/security/rate-limit";
import { claimWebhookDelivery, completeWebhookDelivery, failWebhookDelivery } from "@/lib/security/webhook-delivery";

type WebhookResult = "processed" | "ignored" | "failed";
type FailureCategory = "configuration" | "signature" | "payload" | "processing" | "invitation" | "role_sync" | "none";

function logWebhookEvent(type: string, id: string | null, result: WebhookResult, failureCategory: FailureCategory = "none") {
  const eventType = ["user.created", "user.updated", "user.deleted"].includes(type) ? type : "other";
  const eventId = id && /^msg_[A-Za-z0-9_-]{1,80}$/.test(id) ? id : "unavailable";
  const entry = { eventType, eventId, result, failureCategory };
  if (result === "failed") console.error("Clerk webhook", entry);
  else console.log("Clerk webhook", entry);
}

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
    logWebhookEvent("other", null, "failed", "configuration");
    return new Response("Webhook temporarily unavailable", { status: 503, headers: { "Retry-After": "5" } });
  }

  // Get the headers
  const headerPayload = await headers();
  const svix_id = headerPayload.get("svix-id");
  const svix_timestamp = headerPayload.get("svix-timestamp");
  const svix_signature = headerPayload.get("svix-signature");

  // If there are no headers, error out
  if (!svix_id || !svix_timestamp || !svix_signature) {
    logWebhookEvent("other", svix_id, "failed", "signature");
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
  } catch {
    logWebhookEvent("other", svix_id, "failed", "signature");
    return new Response("Error: Invalid signature", { status: 400 });
  }

  try {
    evt = JSON.parse(body) as WebhookEvent;
  } catch {
    logWebhookEvent("other", svix_id, "failed", "payload");
    return new Response("Error: Invalid payload", { status: 400 });
  }
  if (!isValidEvent(evt)) {
    logWebhookEvent("other", svix_id, "failed", "payload");
    return new Response("Error: Invalid payload", { status: 400 });
  }

  // Handle the webhook event
  const eventType = evt.type;

  if (!/^msg_[A-Za-z0-9_-]{1,80}$/.test(svix_id)) {
    logWebhookEvent(eventType, null, "failed", "payload");
    return new Response("Invalid webhook delivery", { status: 400 });
  }

  let claim;
  try {
    claim = await claimWebhookDelivery(svix_id, eventType, body);
  } catch {
    logWebhookEvent(eventType, svix_id, "failed", "processing");
    return new Response("Webhook temporarily unavailable", { status: 503, headers: { "Retry-After": "5" } });
  }
  if (claim === "processed") return new Response("Webhook processed successfully", { status: 200 });
  if (claim === "busy") return new Response("Webhook temporarily unavailable", { status: 503, headers: { "Retry-After": "5" } });
  if (claim === "mismatch") return new Response("Invalid webhook delivery", { status: 400 });

  try {
    let result: WebhookResult = "ignored";
    switch (eventType) {
      case "user.created":
        result = await handleUserCreated(evt, svix_id);
        break;

      case "user.updated":
        result = await handleUserUpdated(evt);
        break;

      case "user.deleted":
        result = await handleUserDeleted(evt);
        break;

      default:
        result = "ignored";
    }

    await completeWebhookDelivery(svix_id);
    logWebhookEvent(eventType, svix_id, result);

    return new Response("Webhook processed successfully", { status: 200 });
  } catch {
    try { await failWebhookDelivery(svix_id); } catch { /* A failed ledger write is still a retryable failure. */ }
    logWebhookEvent(eventType, svix_id, "failed", "processing");
    // A failure is reported as one (SEC-010), so Svix retries it: a lost
    // `user.deleted` would leave a deleted identity's account active. Every
    // handler is idempotent, so a retry is safe. Expected refusals (a refused
    // identity, an unknown user) return normally and are not retried.
    return new Response("Webhook processing failed", { status: 500 });
  }
}

function isValidEvent(evt: WebhookEvent): boolean {
  if (!evt || typeof evt !== "object" || typeof evt.type !== "string" ||
      !evt.data || typeof evt.data !== "object" || Array.isArray(evt.data)) return false;
  if (evt.type === "user.deleted") return typeof evt.data.id === "string" && evt.data.id.length > 0;
  if (evt.type === "user.created" || evt.type === "user.updated") {
    const data = evt.data as typeof evt.data & {
      email_addresses?: unknown;
      primary_email_address_id?: unknown;
    };
    return typeof data.id === "string" && data.id.length > 0 &&
      Array.isArray(data.email_addresses) &&
      data.email_addresses.every((email: unknown) =>
        !!email && typeof email === "object" &&
        typeof (email as { id?: unknown }).id === "string" &&
        typeof (email as { email_address?: unknown }).email_address === "string") &&
      (data.primary_email_address_id === null || typeof data.primary_email_address_id === "string");
  }
  return true;
}

/**
 * Handle user.created event
 * Creates a new User record in the database with STUDENT role (default for self-registration)
 */
async function handleUserCreated(evt: WebhookEvent, eventId: string): Promise<WebhookResult> {
  if (evt.type !== "user.created") return "ignored";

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
    return "ignored";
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
    return "ignored";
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
      return "ignored";
    }
    try {
      // STUDENT by default; SUPER_ADMIN only for a pre-provisioned address.
      user = await createAccountForVerifiedIdentity({ clerkId, email, name });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const target = (error.meta?.target as string[] | undefined) ?? [];
        if (target.includes("email")) {
          return "ignored";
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
    return "ignored";
  }

  // Someone signing up from a department admin invitation: the role and the
  // department come from the invitation the Super Admin issued, matched
  // against an open invitation for this address. Everyone else stays a
  // student. Idempotent, and never trusted from the email alone. A
  // pre-provisioned Super Admin is never turned into a department admin.
  if (user.role === "STUDENT") {
    try {
      const accepted = await applyAdminInvitation({
        userId: user.id,
        email,
        metadata: evt.data.public_metadata as Record<string, unknown> | undefined,
        // Checked above: unverified addresses never get this far.
        emailVerified: true,
      });
      if (accepted.applied) {
        user.role = "DEPT_ADMIN";
      }
    } catch {
      logWebhookEvent(evt.type, eventId, "failed", "invitation");
      throw new Error("Invitation processing failed");
    }
  }

  // Sync role to Clerk publicMetadata for middleware performance
  try {
    const clerk = await clerkClient();
    await clerk.users.updateUserMetadata(clerkId, {
      publicMetadata: {
        role: user.role,
      },
    });
  } catch {
    logWebhookEvent(evt.type, eventId, "failed", "role_sync");
    throw new Error("Role sync failed");
  }
  return "processed";
}

/**
 * Handle user.updated event
 * Syncs email changes from Clerk to database
 */
async function handleUserUpdated(evt: WebhookEvent): Promise<WebhookResult> {
  if (evt.type !== "user.updated") return "ignored";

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
    return "ignored";
  }

  const email = primaryEmail.email_address;
  const name = buildName(first_name, last_name);

  const existing = await prisma.user.findUnique({ where: { clerkId }, select: { id: true } });
  if (!existing) {
    return "ignored";
  }

  // An email change is taken only once Clerk has verified the new address, and
  // never onto an address another account holds — either would be the same
  // email-as-identity transfer SEC-002 closes. Otherwise the old email stays.
  const verified = isVerifiedEmail(primaryEmail);
  if (!verified) {
    // Keep the old address.
  }
  const emailFree = verified && !(await emailBelongsToAnotherAccount(email, existing.id));
  if (verified && !emailFree) {
    // Keep the old address.
  }

  await prisma.user.update({
    where: { clerkId },
    data: { ...(emailFree ? { email } : {}), ...(name ? { name } : {}) },
  });

  return "processed";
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
async function handleUserDeleted(evt: WebhookEvent): Promise<WebhookResult> {
  if (evt.type !== "user.deleted") return "ignored";

  const clerkId = evt.data.id;
  if (!clerkId) {
    return "ignored";
  }

  const result = await deactivateForDeletedClerkIdentity(clerkId);
  return result.outcome === "deactivated" ? "processed" : "ignored";
}
