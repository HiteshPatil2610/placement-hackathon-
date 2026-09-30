import type { StoredFile, StoredFileKind } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sanitizeOriginalName } from "./file-name";
import { fileRef, isFileRef, parseFileRef } from "./file-ref";
import { verifyUpload, type UploadSlot } from "./file-types";
import {
  deleteOwnPublicObject,
  deletePrivateObject,
  isOwnPublicBlobUrl,
  putPrivateObject,
  randomObjectId,
} from "./storage";

/**
 * Private files: storing, referencing, binding, replacing, sweeping
 * (SEC-003 / SEC-007).
 *
 * A private file is a `StoredFile` row plus a private blob with a random key.
 * Records elsewhere (a marksheet column, an announcement) hold its REFERENCE,
 * `/api/files/<id>` — the route that authorizes every read. The reference is
 * not a credential: holding it grants nothing.
 */

export { fileRef, isFileRef, parseFileRef };

/** Which upload rules each kind of file is judged by. */
export const KIND_SLOT: Record<StoredFileKind, UploadSlot> = {
  PROFILE_PHOTO: "PROFILE_PHOTO",
  TENTH_MARKSHEET: "STUDENT_DOCUMENT",
  TWELFTH_MARKSHEET: "STUDENT_DOCUMENT",
  DIPLOMA_MARKSHEET: "STUDENT_DOCUMENT",
  GRADE_CARD: "STUDENT_DOCUMENT",
  EXPERIENCE_CERTIFICATE: "STUDENT_DOCUMENT",
  ANNOUNCEMENT_ATTACHMENT: "ANNOUNCEMENT_ATTACHMENT",
  ROSTER_IMPORT: "ROSTER_IMPORT",
  // Same rules as an announcement attachment: PDF or image, up to 5MB.
  STAGE_ATTACHMENT: "ANNOUNCEMENT_ATTACHMENT",
};

/** The document slots a student uploads into, by the form's `kind` value. */
export const STUDENT_DOCUMENT_KINDS = {
  "tenth-marksheet": "TENTH_MARKSHEET",
  "twelfth-marksheet": "TWELFTH_MARKSHEET",
  "diploma-marksheet": "DIPLOMA_MARKSHEET",
  "grade-card": "GRADE_CARD",
  "experience-certificate": "EXPERIENCE_CERTIFICATE",
} as const satisfies Record<string, StoredFileKind>;

export type StudentDocumentSlot = keyof typeof STUDENT_DOCUMENT_KINDS;

/**
 * How long an uploaded file may sit unbound before it is swept: a roster
 * import lives only between preview and commit; anything else between an
 * upload and the form save that attaches it.
 */
export const UNBOUND_TTL_MS: Record<"ROSTER_IMPORT" | "DEFAULT", number> = {
  ROSTER_IMPORT: 60 * 60 * 1000,
  DEFAULT: 24 * 60 * 60 * 1000,
};

export class FileRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileRejectedError";
  }
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Verify an upload by its bytes and store it privately. The key is random,
 * the extension and Content-Type come from the detected type, the original
 * name is kept only as sanitized display text. If the record cannot be
 * written the blob is removed again, so no untracked object is left behind.
 */
export async function storePrivateUpload(params: {
  kind: StoredFileKind;
  bytes: Uint8Array;
  originalName: unknown;
  uploadedById: string;
  studentId: string | null;
}): Promise<StoredFile> {
  const verdict = verifyUpload(KIND_SLOT[params.kind], params.bytes);
  if (!verdict.ok) throw new FileRejectedError(verdict.message);

  const pathname = `private/${randomObjectId()}.${verdict.extension}`;
  const sha256 = await sha256Hex(params.bytes);

  await putPrivateObject(pathname, params.bytes, verdict.mimeType);
  try {
    return await prisma.storedFile.create({
      data: {
        pathname,
        kind: params.kind,
        contentType: verdict.mimeType,
        size: verdict.size,
        originalName: sanitizeOriginalName(params.originalName),
        sha256,
        uploadedById: params.uploadedById,
        studentId: params.studentId,
      },
    });
  } catch (error) {
    await deletePrivateObject(pathname).catch((cleanup) =>
      console.error("storePrivateUpload: could not remove an unrecorded blob:", cleanup)
    );
    throw error;
  }
}

/**
 * Delete a private file: the record is marked first (compare-and-set, so it is
 * refused by the read route from that instant, and a concurrent release does
 * nothing), then the blob is removed. Idempotent.
 */
export async function releaseFile(id: string, now: Date = new Date()): Promise<boolean> {
  const file = await prisma.storedFile.findUnique({ where: { id }, select: { pathname: true } });
  if (!file) return false;
  const claim = await prisma.storedFile.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: now },
  });
  if (claim.count === 0) return false;
  try {
    await deletePrivateObject(file.pathname);
  } catch (error) {
    // The record already refuses every read, and the blob is private; log so
    // the object can be removed by hand if storage keeps refusing.
    console.error(`releaseFile: blob delete failed for file ${id}:`, error);
  }
  return true;
}

/**
 * Release whatever a record stopped referencing: a replaced or removed
 * private file (by reference), or a legacy public URL from before files were
 * private (so the old public link stops working). Runs only AFTER the record
 * that dropped it has been saved. Failures are logged, never thrown — the
 * save already succeeded.
 */
export async function releaseReplaced(previous: Array<string | null | undefined>, current: Array<string | null | undefined>) {
  const kept = new Set(current.filter(Boolean));
  for (const value of previous) {
    if (!value || kept.has(value)) continue;
    try {
      const id = parseFileRef(value);
      if (id) await releaseFile(id);
      else if (isOwnPublicBlobUrl(value)) await deleteOwnPublicObject(value);
    } catch (error) {
      console.error("releaseReplaced: could not remove a replaced file:", error);
    }
  }
}

/**
 * Decide what a student's file field may be saved as (SEC-003 IDOR guard):
 *  - nothing                                         → null
 *  - exactly what is stored now (incl. a legacy URL) → unchanged
 *  - a reference to a live file this student uploaded, of the right kind
 *                                                     → that reference
 * Anything else — another student's file, a released file, the wrong kind,
 * a new external or legacy URL — is refused. Returns the file ids to mark
 * attached once the save commits.
 */
export async function resolveStudentFileFields(params: {
  studentId: string;
  fields: Array<{ submitted: string | null | undefined; current: string | null | undefined; kind: StoredFileKind }>;
}): Promise<{ values: Array<string | null>; attachIds: string[] }> {
  const values: Array<string | null> = [];
  const attachIds: string[] = [];
  const pending: Array<{ index: number; id: string; kind: StoredFileKind }> = [];

  params.fields.forEach((field, index) => {
    const submitted = field.submitted || null;
    if (!submitted) return values.push(null);
    if (submitted === (field.current || null)) return values.push(submitted);
    const id = parseFileRef(submitted);
    if (!id) throw new FileRejectedError("That file was not uploaded here. Please attach it again.");
    values.push(submitted);
    pending.push({ index, id, kind: field.kind });
  });

  if (pending.length > 0) {
    const rows = await prisma.storedFile.findMany({
      where: { id: { in: pending.map((p) => p.id) } },
      select: { id: true, kind: true, studentId: true, deletedAt: true },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    for (const { id, kind } of pending) {
      const row = byId.get(id);
      if (!row || row.deletedAt || row.studentId !== params.studentId || row.kind !== kind) {
        // Not found, not yours and the wrong slot all read the same.
        throw new FileRejectedError("That file was not uploaded here. Please attach it again.");
      }
      attachIds.push(id);
    }
  }

  return { values, attachIds };
}

/** Mark files as bound to a saved record, so the sweep leaves them alone. */
export async function markAttached(ids: string[], now: Date = new Date()): Promise<void> {
  if (ids.length === 0) return;
  await prisma.storedFile.updateMany({
    where: { id: { in: ids }, attachedAt: null, deletedAt: null },
    data: { attachedAt: now },
  });
}

/**
 * Remove files uploaded but never saved into a record (a closed tab, a
 * previewed but abandoned roster import), oldest first, a bounded batch at a
 * time. Called after uploads (`after()`), so storage cannot fill up with
 * abandoned files, and by `scripts/sweep-orphan-files.ts`.
 */
export async function sweepExpiredFiles(now: Date = new Date(), limit = 25): Promise<number> {
  const rows = await prisma.storedFile.findMany({
    where: {
      deletedAt: null,
      attachedAt: null,
      OR: [
        { kind: "ROSTER_IMPORT", createdAt: { lt: new Date(now.getTime() - UNBOUND_TTL_MS.ROSTER_IMPORT) } },
        { kind: { not: "ROSTER_IMPORT" }, createdAt: { lt: new Date(now.getTime() - UNBOUND_TTL_MS.DEFAULT) } },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true },
  });
  let released = 0;
  for (const row of rows) {
    if (await releaseFile(row.id, now)) released += 1;
  }
  return released;
}

/** Best-effort sweep for `after()`: never throws into a request. */
export async function sweepExpiredFilesQuietly(): Promise<void> {
  try {
    await sweepExpiredFiles();
  } catch (error) {
    console.error("sweepExpiredFiles failed:", error);
  }
}
