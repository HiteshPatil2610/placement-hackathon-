import type { Drive } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deliverNotification } from "@/lib/notifications";
import { logSafeError } from "@/lib/security/safe-errors";
import { reconcileStudentBans } from "@/features/student-bans/domain/reconcile-opportunities";
import { restrictionForDrive } from "@/features/student-bans/domain/ban-policy";
import type { HasEligibleDepartmentLinks } from "@/features/drives/utils/eligible-departments";
import { driveAvailableDedupeKey, driveAvailableNotification } from "../domain/newly-eligible-drives";
import { runNotificationDispatch } from "../domain/dispatch";
import { loadDriveForAudience, resolveDriveAudience } from "../domain/drive-recipients";

/**
 * Tell the students who can actually apply that a drive is open to them.
 *
 * This is the only place students hear about a new drive, and it runs only
 * when a department's drive is published (`publishDepartmentDrive`, or a
 * department posting its own drive, which is published at once). Creating or
 * assigning a master drive notifies no student.
 *
 * Recipients come from `resolveDriveAudience` — the same evaluator the drive
 * list, drive page and `applyToDrive` use, per department — so a student is
 * never told about a drive the listing would then hide from them.
 *
 * A fan-out, keyed per drive and department set: publishing twice, or
 * retrying, notifies nobody twice. Failures are recorded on the dispatch and
 * never fail the publish that triggered them.
 */
export async function notifyEligibleStudentsOfDrive(
  drive: Drive & HasEligibleDepartmentLinks,
  /**
   * Restrict the fan-out to specific departments. Publishing is a
   * per-department act, so releasing a central drive in one department must
   * not announce it to the others still configuring theirs.
   */
  options: { departmentIds?: string[]; triggeredById?: string } = {}
): Promise<{ notified: number }> {
  const scope = options.departmentIds ? [...new Set(options.departmentIds)].sort() : null;
  const outcome = await runNotificationDispatch(
    {
      key: `drive-published:${drive.id}:${scope ? scope.join(",") : "all"}`,
      event: "DRIVE_PUBLISHED",
      payload: { driveId: drive.id, departmentIds: scope },
      departmentId: scope?.length === 1 ? scope[0] : null,
      triggeredById: options.triggeredById ?? null,
    },
    ({ dispatchId }) => fanOutDrivePublished(drive, scope ?? undefined, dispatchId)
  );
  return { notified: outcome.delivered };
}

/** The fan-out itself; also what a retry runs, with the drive reloaded. */
export async function fanOutDrivePublished(
  drive: Drive & HasEligibleDepartmentLinks,
  departmentIds: string[] | undefined,
  dispatchId: string
): Promise<number> {
  const audience = await resolveDriveAudience(drive, departmentIds);

  // Offer-rejection bans: allocate at publication (so opportunities are
  // counted in the order drives are published, not the order students happen
  // to look), and tell a student this drive is restricted for them instead of
  // implying they can apply. Only students with an unwaived ban cost anything.
  const restrictedMessage = await restrictionsForPublishedDrive(drive.id, audience.eligible);

  let delivered = 0;

  // One delivery per department: each has its own role title and deadline,
  // and the notification expires when that department's applications close.
  for (const [departmentId, resolved] of audience.resolvedByDepartment) {
    const recipients = audience.eligible
      .filter((student) => student.departmentId === departmentId)
      .map((student) => {
        const restriction = student.studentId ? restrictedMessage.get(student.studentId) : undefined;
        const base = driveAvailableNotification(drive, resolved.roleName);
        const comparison = student.packageDecision?.placed
          ? ` This higher-package opportunity is strictly above ${student.packageDecision.threshold} LPA (${student.packageDecision.baseline} × ${student.packageDecision.multiplier}).` : '';
        if (!restriction) return { userId: student.userId, ...(comparison ? { message: base.message + comparison } : {}) };
        return {
          userId: student.userId,
          message: `${base.message}${comparison}. Your offer-rejection restriction covers this drive (opportunity ${restriction.sequence} of ${restriction.target}), so you cannot apply to it. You can still read its details.`,
        };
      });
    if (recipients.length === 0) continue;

    const result = await deliverNotification(prisma, {
      event: "DRIVE_PUBLISHED",
      role: "STUDENT",
      recipients,
      content: driveAvailableNotification(drive, resolved.roleName),
      // Shared with the profile-save re-check: one notification per student
      // per drive, whichever reaches them first.
      dedupeKey: driveAvailableDedupeKey(drive.id),
      resourceType: "Drive",
      resourceId: drive.id,
      expiresAt: resolved.applicationDeadline,
      dispatchId,
    });
    delivered += result.delivered;
  }

  // A student with no academic record can never be eligible for anything, so
  // a new drive is the moment that gap costs them something. At most one
  // nudge per student per week, by key.
  if (audience.missingAcademic.length > 0) {
    await deliverNotification(prisma, {
      event: "PROFILE_INCOMPLETE",
      role: "STUDENT",
      recipients: audience.missingAcademic,
      content: {
        title: "Complete Your Profile",
        message: "Add your academic details to become eligible for placement drives.",
        actionUrl: "/student-dashboard/profile",
      },
      dedupeKey: `profile-incomplete:week-${Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000))}`,
      resourceType: "Profile",
    });
  }

  return delivered;
}

/** Retry entry point: everything is resolved again from the ids. */
export async function retryDrivePublished(
  payload: { driveId?: unknown; departmentIds?: unknown },
  dispatchId: string
): Promise<number> {
  const drive = await loadDriveForAudience(String(payload.driveId));
  if (!drive) return 0;
  const departmentIds = Array.isArray(payload.departmentIds)
    ? payload.departmentIds.map(String)
    : undefined;
  return fanOutDrivePublished(drive, departmentIds, dispatchId);
}

/**
 * For the students about to be told about a drive: reconcile each one who has
 * an unwaived offer-rejection ban and return, by student id, the restriction
 * this drive now falls under. A failure for one student is logged and skipped
 * — the application gate enforces the ban regardless.
 */
async function restrictionsForPublishedDrive(
  driveId: string,
  eligible: { studentId?: string }[]
): Promise<Map<string, { sequence: number; target: number }>> {
  const result = new Map<string, { sequence: number; target: number }>();
  const ids = eligible.map((student) => student.studentId).filter((id): id is string => Boolean(id));
  if (ids.length === 0) return result;

  let banned: { studentId: string }[] = [];
  try {
    banned = await prisma.studentDriveBan.findMany({
      where: { studentId: { in: ids }, waivedAt: null },
      select: { studentId: true },
      distinct: ["studentId"],
    });
  } catch (error) {
    // Notifications must never wait on bans; the gate enforces them anyway.
    logSafeError("Ban lookup at drive publication failed:", error);
    return result;
  }
  for (const { studentId } of banned) {
    try {
      const bans = await reconcileStudentBans(studentId);
      const restriction = restrictionForDrive(bans, driveId);
      if (restriction) result.set(studentId, { sequence: restriction.sequence, target: restriction.target });
    } catch (error) {
      logSafeError("Ban reconciliation at drive publication failed:", error);
    }
  }
  return result;
}
