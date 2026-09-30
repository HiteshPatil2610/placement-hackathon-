import type { Prisma, StoredFileKind } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { KIND_SLOT, fileRef, markAttached, releaseFile, storePrivateUpload } from "./stored-files";
import { verifyUpload } from "./file-types";
import { deleteOwnPublicObject, isOwnPublicBlobUrl } from "./storage";

/**
 * Moving files written before SEC-003 — public Blob URLs stored in profile and
 * announcement columns — into private storage (scripts/migrate-private-files.ts).
 *
 * For each legacy URL in this project's public store: download it, verify its
 * type from the bytes as a fresh upload would be, store it privately, swap
 * the column to the new reference ONLY if it still holds the old URL (so a
 * concurrent save wins), mark it attached, then delete the public object so
 * the old link stops working. A file whose bytes are not an allowed type is
 * reported and left for a person to decide.
 */

export interface LegacyFile {
  table: "student" | "studentAcademic" | "semesterMark" | "studentExperience" | "announcement";
  column: string;
  rowId: string;
  url: string;
  kind: StoredFileKind;
  studentId: string | null;
  /** Who the stored file is recorded as uploaded by. */
  uploaderId: string | null;
}

export async function findLegacyFiles(): Promise<LegacyFile[]> {
  const found: LegacyFile[] = [];
  const add = (entry: LegacyFile) => {
    if (isOwnPublicBlobUrl(entry.url)) found.push(entry);
  };

  for (const s of await prisma.student.findMany({
    where: { profilePhotoUrl: { startsWith: "https://" } },
    select: { id: true, userId: true, profilePhotoUrl: true },
  })) {
    add({ table: "student", column: "profilePhotoUrl", rowId: s.id, url: s.profilePhotoUrl!, kind: "PROFILE_PHOTO", studentId: s.id, uploaderId: s.userId });
  }

  const marksheets = [
    ["tenthMarksheetUrl", "TENTH_MARKSHEET"],
    ["twelfthMarksheetUrl", "TWELFTH_MARKSHEET"],
    ["diplomaMarksheetUrl", "DIPLOMA_MARKSHEET"],
  ] as const;
  for (const a of await prisma.studentAcademic.findMany({
    where: { OR: marksheets.map(([column]) => ({ [column]: { startsWith: "https://" } })) },
    select: { id: true, studentId: true, tenthMarksheetUrl: true, twelfthMarksheetUrl: true, diplomaMarksheetUrl: true, student: { select: { userId: true } } },
  })) {
    for (const [column, kind] of marksheets) {
      const url = a[column];
      if (url) add({ table: "studentAcademic", column, rowId: a.id, url, kind, studentId: a.studentId, uploaderId: a.student.userId });
    }
  }

  for (const m of await prisma.semesterMark.findMany({
    where: { gradeCardUrl: { startsWith: "https://" } },
    select: { id: true, studentId: true, gradeCardUrl: true, student: { select: { userId: true } } },
  })) {
    add({ table: "semesterMark", column: "gradeCardUrl", rowId: m.id, url: m.gradeCardUrl!, kind: "GRADE_CARD", studentId: m.studentId, uploaderId: m.student.userId });
  }

  for (const e of await prisma.studentExperience.findMany({
    where: { certificateUrl: { startsWith: "https://" } },
    select: { id: true, studentId: true, certificateUrl: true, student: { select: { userId: true } } },
  })) {
    add({ table: "studentExperience", column: "certificateUrl", rowId: e.id, url: e.certificateUrl!, kind: "EXPERIENCE_CERTIFICATE", studentId: e.studentId, uploaderId: e.student.userId });
  }

  for (const n of await prisma.announcement.findMany({
    where: { attachmentUrl: { startsWith: "https://" } },
    select: { id: true, authorId: true, attachmentUrl: true },
  })) {
    add({ table: "announcement", column: "attachmentUrl", rowId: n.id, url: n.attachmentUrl!, kind: "ANNOUNCEMENT_ATTACHMENT", studentId: null, uploaderId: n.authorId });
  }

  return found;
}

export type MigrationOutcome = "migrated" | "changed-meanwhile" | "not-allowed-type" | "download-failed";

/** Swap a column to the new reference only if it still holds the old URL. */
async function swapColumn(entry: LegacyFile, ref: string, tx: Prisma.TransactionClient): Promise<boolean> {
  const where = { id: entry.rowId, [entry.column]: entry.url };
  const data = { [entry.column]: ref };
  const result =
    entry.table === "student"
      ? await tx.student.updateMany({ where, data })
      : entry.table === "studentAcademic"
        ? await tx.studentAcademic.updateMany({ where, data })
        : entry.table === "semesterMark"
          ? await tx.semesterMark.updateMany({ where, data })
          : entry.table === "studentExperience"
            ? await tx.studentExperience.updateMany({ where, data })
            : await tx.announcement.updateMany({ where, data });
  return result.count === 1;
}

export async function migrateLegacyFile(
  entry: LegacyFile,
  options: { fallbackUploaderId: string; download: (url: string) => Promise<Uint8Array | null> }
): Promise<MigrationOutcome> {
  if (!isOwnPublicBlobUrl(entry.url)) return "download-failed";
  const bytes = await options.download(entry.url);
  if (!bytes) return "download-failed";
  if (!verifyUpload(KIND_SLOT[entry.kind], bytes).ok) return "not-allowed-type";

  let originalName = "legacy-file";
  try {
    originalName = decodeURIComponent(new URL(entry.url).pathname.split("/").pop() ?? "") || originalName;
  } catch {
    // A malformed legacy pathname is untrusted display metadata, not a reason
    // to skip moving otherwise valid bytes out of the public store.
  }
  const stored = await storePrivateUpload({
    kind: entry.kind,
    bytes,
    originalName,
    uploadedById: entry.uploaderId ?? options.fallbackUploaderId,
    studentId: entry.studentId,
    departmentId: entry.studentId
      ? (await prisma.student.findUnique({ where: { id: entry.studentId }, select: { departmentId: true } }))?.departmentId ?? null
      : entry.table === "announcement"
        ? (await prisma.announcement.findUnique({ where: { id: entry.rowId }, select: { departmentId: true } }))?.departmentId ?? null
        : null,
  });

  const swapped = await prisma.$transaction(async (tx) => {
    await markAttached([stored.id], new Date(), tx);
    return swapColumn(entry, fileRef(stored.id), tx);
  });
  if (!swapped) {
    // Someone saved a new value meanwhile: theirs stands; drop the copy.
    await releaseFile(stored.id);
    return "changed-meanwhile";
  }
  // One legacy URL can appear in several rows. Keep its bytes until every
  // reference has been copied; otherwise the second copy loses its source.
  if (!(await findLegacyFiles()).some(file => file.url === entry.url)) {
    await deleteOwnPublicObject(entry.url);
  }
  return "migrated";
}
