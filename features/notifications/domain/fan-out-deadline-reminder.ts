import { prisma } from "@/lib/prisma";
import { deliverNotification } from "@/lib/notifications";
import { isDriveOpen } from "@/features/drives/utils/drive-status";
import { applicantRecipients, loadDriveForAudience, resolveDriveAudience } from "./drive-recipients";

/** The fan-out itself, also what a retry runs. */
export async function fanOutDeadlineReminder(
  payload: { driveId: string; departmentId: string },
  dispatchId: string
): Promise<number> {
  const drive = await loadDriveForAudience(payload.driveId);
  if (!drive) return 0;

  const audience = await resolveDriveAudience(drive, [payload.departmentId]);
  const resolved = audience.resolvedByDepartment.get(payload.departmentId);
  // Only a drive taking applications now: not one that has closed or not opened.
  if (!resolved || !isDriveOpen(resolved)) return 0;

  const applied = new Set(
    (await applicantRecipients(payload.driveId, [payload.departmentId])).map((row) => row.userId)
  );
  const recipients = audience.eligible
    .filter((student) => !applied.has(student.userId))
    .map((student) => ({ userId: student.userId }));

  const deadline = resolved.applicationDeadline;
  const when = deadline.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });

  const result = await deliverNotification(prisma, {
    event: "DRIVE_DEADLINE",
    role: "STUDENT",
    recipients,
    content: {
      title: `Reminder — ${drive.companyName}`,
      message: `Applications for ${resolved.roleName} close on ${when}. You have not applied yet.`,
      actionUrl: `/student-dashboard/drives/${drive.id}`,
    },
    // The same key the automatic reminder uses: one reminder per student per
    // deadline, however it was triggered.
    dedupeKey: `deadline-reminder:${drive.id}:${deadline.toISOString()}`,
    resourceType: "Drive",
    resourceId: drive.id,
    expiresAt: deadline,
    dispatchId,
  });
  return result.delivered;
}
