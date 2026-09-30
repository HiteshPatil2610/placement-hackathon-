import type { Prisma, StoredFile } from "@prisma/client";
import { fileRef } from "./file-ref";

export const UNBOUND_TTL_MS = { ROSTER_IMPORT: 60 * 60 * 1000, DEFAULT: 24 * 60 * 60 * 1000 };

export function fileExpired(file: Pick<StoredFile, "kind" | "createdAt" | "attachedAt">, now = new Date()): boolean {
  if (file.attachedAt && file.kind !== "ROSTER_IMPORT") return false;
  const ttl = file.kind === "ROSTER_IMPORT" ? UNBOUND_TTL_MS.ROSTER_IMPORT : UNBOUND_TTL_MS.DEFAULT;
  return file.createdAt.getTime() + ttl <= now.getTime();
}

/** Re-check actual references, including shared grade cards, before deleting. */
export async function fileIsReferenced(tx: Prisma.TransactionClient, id: string): Promise<boolean> {
  return fileValueIsReferenced(tx, fileRef(id));
}

/** Keep a shared legacy public object until its final database reference is gone. */
export async function fileValueIsReferenced(tx: Prisma.TransactionClient, ref: string): Promise<boolean> {
  const rows = await Promise.all([
    tx.student.findFirst({ where: { profilePhotoUrl: ref }, select: { id: true } }),
    tx.studentAcademic.findFirst({ where: { OR: [
      { tenthMarksheetUrl: ref }, { twelfthMarksheetUrl: ref }, { diplomaMarksheetUrl: ref },
    ] }, select: { id: true } }),
    tx.semesterMark.findFirst({ where: { gradeCardUrl: ref }, select: { id: true } }),
    tx.studentExperience.findFirst({ where: { certificateUrl: ref }, select: { id: true } }),
    tx.announcement.findFirst({ where: { attachmentUrl: ref }, select: { id: true } }),
    tx.stagePromotion.findFirst({ where: { attachmentUrl: ref }, select: { id: true } }),
  ]);
  return rows.some(Boolean);
}
