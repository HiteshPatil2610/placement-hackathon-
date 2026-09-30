import type { StoredFile, User } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActiveDepartmentAdmin } from "@/lib/auth";
import { getAnnouncement } from "@/features/announcements/queries/get-announcements";
import { fileRef } from "./stored-files";
import { fileExpired, fileIsReferenced } from "./file-lifecycle";

/**
 * Who may read a private file (SEC-003). Decided on every request, from the
 * session and the database — never from the URL, which names a file but
 * authorizes nothing.
 *
 *  Student files (photo, marksheets, grade cards, certificates):
 *    the student it belongs to; an ACTIVE admin of that student's CURRENT
 *    department; the Super Admin.
 *  Announcement attachments:
 *    whoever uploaded it (before the announcement is saved); otherwise exactly
 *    whoever can read an announcement it is attached to — the announcement's
 *    own audience, schedule and management rules (`getAnnouncement`).
 *  Stage attachments (details sent with a promotion to a recruitment stage):
 *    whoever uploaded it; an ACTIVE admin of the department whose drive the
 *    promotion belongs to; the Super Admin; and a student only if one of
 *    THEIR applications was moved by a promotion carrying this file.
 *  Roster imports:
 *    nobody through the route. Only the import commit reads them, server-side.
 *  A deleted (replaced, removed, swept) file: nobody.
 */

export type FileAccessDecision =
  | {
      allowed: true;
      reason: "OWNER" | "DEPARTMENT_ADMIN" | "SUPER_ADMIN" | "UPLOADER" | "ANNOUNCEMENT_AUDIENCE" | "PROMOTED_STUDENT";
    }
  | { allowed: false; reason: "DELETED" | "EXPIRED" | "SERVER_ONLY" | "NOT_PERMITTED" };

const STUDENT_KINDS = new Set<StoredFile["kind"]>([
  "PROFILE_PHOTO",
  "TENTH_MARKSHEET",
  "TWELFTH_MARKSHEET",
  "DIPLOMA_MARKSHEET",
  "GRADE_CARD",
  "EXPERIENCE_CERTIFICATE",
]);

export async function decideFileAccess(
  user: User,
  file: Pick<StoredFile, "id" | "kind" | "studentId" | "uploadedById" | "deletedAt" | "attachedAt" | "createdAt">
): Promise<FileAccessDecision> {
  if (file.deletedAt) return { allowed: false, reason: "DELETED" };
  if (fileExpired(file)) return { allowed: false, reason: "EXPIRED" };
  if (file.kind === "ROSTER_IMPORT") return { allowed: false, reason: "SERVER_ONLY" };
  if (file.attachedAt && !(await fileIsReferenced(prisma, file.id))) return { allowed: false, reason: "NOT_PERMITTED" };

  if (STUDENT_KINDS.has(file.kind)) {
    if (!file.studentId) return { allowed: false, reason: "NOT_PERMITTED" };
    const student = await prisma.student.findUnique({
      where: { id: file.studentId },
      select: { userId: true, departmentId: true },
    });
    if (!student) return { allowed: false, reason: "NOT_PERMITTED" };
    if (!file.attachedAt && student.userId !== user.id) return { allowed: false, reason: "NOT_PERMITTED" };

    if (user.role === "STUDENT") {
      return student.userId === user.id
        ? { allowed: true, reason: "OWNER" }
        : { allowed: false, reason: "NOT_PERMITTED" };
    }
    if (user.role === "DEPT_ADMIN") {
      const admin = await getActiveDepartmentAdmin(user.id);
      return admin && admin.departmentId === student.departmentId
        ? { allowed: true, reason: "DEPARTMENT_ADMIN" }
        : { allowed: false, reason: "NOT_PERMITTED" };
    }
    return user.role === "SUPER_ADMIN"
      ? { allowed: true, reason: "SUPER_ADMIN" }
      : { allowed: false, reason: "NOT_PERMITTED" };
  }

  if (file.kind === "ANNOUNCEMENT_ATTACHMENT") {
    if (!file.attachedAt) {
      const active = user.role === "SUPER_ADMIN" || (user.role === "DEPT_ADMIN" && await getActiveDepartmentAdmin(user.id));
      return file.uploadedById === user.id && active
        ? { allowed: true, reason: "UPLOADER" }
        : { allowed: false, reason: "NOT_PERMITTED" };
    }
    const announcements = await prisma.announcement.findMany({
      where: { attachmentUrl: fileRef(file.id) },
      select: { id: true },
    });
    for (const { id } of announcements) {
      if (await getAnnouncement(user, id)) return { allowed: true, reason: "ANNOUNCEMENT_AUDIENCE" };
    }
    return { allowed: false, reason: "NOT_PERMITTED" };
  }

  if (file.kind === "STAGE_ATTACHMENT") {
    if (file.uploadedById === user.id) return { allowed: true, reason: "UPLOADER" };
    if (user.role === "SUPER_ADMIN") return { allowed: true, reason: "SUPER_ADMIN" };

    const promotions = await prisma.stagePromotion.findMany({
      where: { attachmentUrl: fileRef(file.id) },
      select: { id: true, instance: { select: { departmentId: true } } },
      take: 20,
    });
    if (promotions.length === 0) return { allowed: false, reason: "NOT_PERMITTED" };

    if (user.role === "DEPT_ADMIN") {
      const admin = await getActiveDepartmentAdmin(user.id);
      return admin && promotions.some((promotion) => promotion.instance.departmentId === admin.departmentId)
        ? { allowed: true, reason: "DEPARTMENT_ADMIN" }
        : { allowed: false, reason: "NOT_PERMITTED" };
    }
    if (user.role === "STUDENT") {
      const received = await prisma.applicationStageEvent.findFirst({
        where: {
          promotionId: { in: promotions.map((promotion) => promotion.id) },
          application: { student: { userId: user.id } },
        },
        select: { id: true },
      });
      return received
        ? { allowed: true, reason: "PROMOTED_STUDENT" }
        : { allowed: false, reason: "NOT_PERMITTED" };
    }
    return { allowed: false, reason: "NOT_PERMITTED" };
  }

  return { allowed: false, reason: "NOT_PERMITTED" };
}

/** Student documents are sensitive: every read of one is audited. */
export function isAuditedKind(kind: StoredFile["kind"]): boolean {
  return kind !== "PROFILE_PHOTO";
}
