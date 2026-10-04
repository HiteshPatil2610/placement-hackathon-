import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuditAction, AuditEntityType, createAuditLogInTransaction } from "@/lib/audit";
import { deliverNotificationSafely, superAdminRecipients } from "@/lib/notifications";
import { isInvitationExpired } from "./invitation-policy";

/**
 * Turning an accepted Clerk invitation into department admin authorization.
 *
 * Clerk owns the sign-up; what it hands back is the invitation's public
 * metadata, which the Super Admin set when they invited. That is what is
 * trusted here — never the email address the person typed, and never a role
 * claim from the client. The invitation must still be open and must still
 * point at the department it was issued for.
 *
 * Runs from two places, because either can arrive first: the Clerk
 * `user.created` webhook, and `getOrCreateUser` when someone reaches the app
 * before the webhook does. It is idempotent — the second one finds the work
 * already done.
 */

export interface InvitationMetadata {
  role?: unknown;
  departmentId?: unknown;
  invitedName?: unknown;
}

/** The department an invitation's metadata names, if it names one properly. */
export function invitedDepartmentIdFrom(metadata: InvitationMetadata | null | undefined): string | null {
  if (!metadata || metadata.role !== "DEPT_ADMIN") return null;
  const departmentId = metadata.departmentId;
  return typeof departmentId === "string" && departmentId.length > 0 ? departmentId : null;
}

export function invitedNameFrom(metadata: InvitationMetadata | null | undefined): string | null {
  const name = metadata?.invitedName;
  return typeof name === "string" && name.trim().length > 0 ? name.trim().slice(0, 200) : null;
}

export interface AcceptanceOutcome {
  applied: boolean;
  departmentId?: string;
  reason?: "NO_INVITATION" | "EXPIRED" | "ALREADY_ADMIN" | "DEPARTMENT_INACTIVE" | "NOT_INVITED";
}

/**
 * Make a signed-up user the department admin their invitation names.
 *
 * `userId` is a CampusHire user that already exists (created by the webhook
 * or by `getOrCreateUser`). The invitation is matched on the department from
 * the metadata *and* the email, so a metadata blob alone cannot promote an
 * address nobody invited.
 *
 * Clerk copies the invitation's metadata onto the user only when the sign-up
 * redeems the ticket. Signing up with Google (on the invitation page or on
 * /sign-up) skips the ticket, yet Clerk still marks the invitation accepted —
 * and the invitee landed as a student. So when the caller vouches that the
 * address is verified (`emailVerified`), the open invitation the Super Admin
 * issued for that exact address is authority enough on its own: proving you
 * own the inbox is what the invitation email proves too. An unverified
 * address never takes this path.
 */
export async function applyAdminInvitation(params: {
  userId: string;
  email: string;
  metadata: InvitationMetadata | null | undefined;
  emailVerified?: boolean;
}): Promise<AcceptanceOutcome> {
  const departmentId = invitedDepartmentIdFrom(params.metadata);
  if (!departmentId && params.emailVerified !== true) {
    return { applied: false, reason: "NOT_INVITED" };
  }

  const email = params.email.toLowerCase().trim();

  const [invitation, existingAdmin] = await Promise.all([
    prisma.adminInvitation.findFirst({
      // Without metadata, any open invitation for the verified address; the
      // department written below always comes from this stored row.
      where: { email, ...(departmentId ? { departmentId } : {}), status: "INVITED" },
      orderBy: { invitedAt: "desc" },
      include: { department: { select: { code: true, isActive: true } } },
    }),
    prisma.departmentAdmin.findUnique({ where: { userId: params.userId } }),
  ]);

  // No open invitation for this address and department: the metadata proves
  // nothing on its own.
  if (!invitation) return { applied: false, reason: "NO_INVITATION" };
  // A lapsed invitation is never honoured, whatever reached us: Clerk expires
  // the link too, and this holds even if it did not.
  const now = new Date();
  if (isInvitationExpired(invitation, now)) return { applied: false, reason: "EXPIRED" };
  if (!invitation.department.isActive) return { applied: false, reason: "DEPARTMENT_INACTIVE" };
  if (existingAdmin) return { applied: false, reason: "ALREADY_ADMIN" };

  await prisma.$transaction(async (tx) => {
    // Only one acceptance wins, however many times this runs.
    const claim = await tx.adminInvitation.updateMany({
      where: { id: invitation.id, status: "INVITED" },
      data: { status: "ACCEPTED", acceptedAt: now, acceptedByUserId: params.userId },
    });
    if (claim.count === 0) throw new Error("already accepted");

    await tx.user.update({
      where: { id: params.userId },
      data: {
        role: "DEPT_ADMIN",
        // The name the Super Admin invited them under, unless they gave one.
        ...(invitation.name ? { name: invitation.name } : {}),
      },
    });

    await tx.departmentAdmin.create({
      data: {
        userId: params.userId,
        // From the invitation the Super Admin issued — the stored row, not the
        // metadata that led to it. The lookup above already requires them to
        // agree; this keeps the authority on the database row regardless.
        departmentId: invitation.departmentId,
        status: "ACTIVE",
        // They are here: the invitation is accepted and they have arrived.
        firstSeenAt: now,
      } satisfies Prisma.DepartmentAdminUncheckedCreateInput,
    });

    await createAuditLogInTransaction(
      tx,
      {
        action: AuditAction.APPROVE,
        entityType: AuditEntityType.ADMIN_INVITATION,
        entityId: invitation.id,
        metadata: {
          event: "invitation-accepted",
          email,
          departmentCode: invitation.department.code,
          userId: params.userId,
        },
      },
      params.userId
    );
  });

  // The Super Admins asked for this person; tell them it happened.
  await deliverNotificationSafely({
    event: "ADMIN_ACCEPTED_INVITATION",
    role: "SUPER_ADMIN",
    recipients: await superAdminRecipients().catch(() => []),
    content: {
      title: `${invitation.name} accepted the ${invitation.department.code} admin invitation`,
      message: `${email} signed up and now administers ${invitation.department.code}.`,
      actionUrl: "/super-admin-dashboard/admins",
    },
    dedupeKey: `admin-accepted:${params.userId}`,
    resourceType: "AdminInvitation",
    resourceId: invitation.id,
  });

  return { applied: true, departmentId: invitation.departmentId };
}

/**
 * An account that already exists as a student, but whose address the Super
 * Admin has an open admin invitation for — the invitee who signed up before
 * (or without) the invitation reaching the sign-up. Promoted on their next
 * visit, so they land on the admin dashboard rather than the student one.
 *
 * Someone with a student record is a real student and is left alone; the
 * invite form refuses such addresses anyway. The stored email was verified
 * when the account was opened (`resolveCurrentAccount`, the webhook).
 */
export async function applyPendingInvitationToStudent(user: {
  id: string;
  email: string;
  role: string;
}): Promise<AcceptanceOutcome> {
  if (user.role !== "STUDENT") return { applied: false, reason: "NOT_INVITED" };

  const email = user.email.toLowerCase().trim();
  const [open, student] = await Promise.all([
    prisma.adminInvitation.findFirst({ where: { email, status: "INVITED" }, select: { id: true } }),
    prisma.student.findUnique({ where: { userId: user.id }, select: { id: true } }),
  ]);
  if (!open || student) return { applied: false, reason: "NOT_INVITED" };

  return applyAdminInvitation({ userId: user.id, email, metadata: null, emailVerified: true });
}
