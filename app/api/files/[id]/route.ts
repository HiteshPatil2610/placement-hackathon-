import { prisma } from "@/lib/prisma";
import { limitAuthenticated, rateLimitResponse } from "@/lib/security/rate-limit";
import { AuthenticationError, AuthorizationError, getCurrentUser } from "@/lib/auth";
import { AuditAction, AuditEntityType, createAuditLogInTransaction } from "@/lib/audit";
import { decideFileAccess, isAuditedKind } from "@/lib/files/file-access";
import { contentDisposition } from "@/lib/files/file-name";
import { EXTENSIONS, MIME_TYPES, type DetectedFileType } from "@/lib/files/file-types";
import { readPrivateObject } from "@/lib/files/storage";

/**
 * GET /api/files/<id> — the only way to read a private file (SEC-003).
 *
 * Every request: authenticate (an active account), load the file record,
 * decide access from the session and the database (lib/files/file-access.ts),
 * audit student-document reads and refusals, then stream the bytes from the
 * private store. Nothing is cached, nothing is redirected to a storage URL,
 * and no URL is ever issued — so a link copied out of the app, or kept after
 * the file was replaced, authorizes nothing. Missing, deleted and not-yours
 * all answer 404, so ids cannot be probed.
 */

const ID = /^[a-z0-9]{20,40}$/;

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

async function downloadFile(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;
  if (!ID.test(id)) return notFound();

  let user;
  try {
    user = await getCurrentUser();
  } catch (error) {
    if (error instanceof AuthenticationError) {
      console.warn("file-access", { fileId: id, actorId: null, result: "UNAUTHENTICATED" });
      return new Response("Sign in required", { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    if (error instanceof AuthorizationError) {
      console.warn("file-access", { fileId: id, actorId: null, result: "DENIED" });
      return notFound();
    }
    throw error;
  }
  if (!user) return new Response("Sign in required", { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    await limitAuthenticated("fileRead", user.id);
  } catch (error) {
    const limited = rateLimitResponse(error);
    if (limited) return limited;
    throw error;
  }

  const file = await prisma.storedFile.findUnique({
    where: { id },
    select: {
      id: true,
      kind: true,
      studentId: true,
      uploadedById: true,
      deletedAt: true,
      attachedAt: true,
      createdAt: true,
      pathname: true,
      contentType: true,
      size: true,
      originalName: true,
    },
  });
  if (!file) return notFound();

  const decision = await decideFileAccess(user, file);
  if (isAuditedKind(file.kind) || !decision.allowed) {
    // Who, which file, when, and the outcome — never contents or URLs.
    await createAuditLogInTransaction(prisma, {
      action: decision.allowed ? AuditAction.FILE_ACCESS : AuditAction.FILE_ACCESS_DENIED,
      entityType: AuditEntityType.STORED_FILE,
      entityId: file.id,
      metadata: { kind: file.kind, studentId: file.studentId, reason: decision.reason },
    }, user.id);
  }
  if (!decision.allowed) return notFound();

  const object = await readPrivateObject(file.pathname);
  if (!object) return notFound();

  const type = (Object.keys(MIME_TYPES) as DetectedFileType[]).find((t) => MIME_TYPES[t] === file.contentType);
  const extension = type ? EXTENSIONS[type] : "bin";
  const isImage = file.contentType.startsWith("image/");

  return new Response(object.stream, {
    status: 200,
    headers: {
      // The type detected from the bytes at upload, never a stored claim.
      "Content-Type": file.contentType,
      "Content-Length": String(file.size),
      "Content-Disposition": contentDisposition(isImage ? "inline" : "attachment", file.originalName, `file.${extension}`),
      "X-Content-Type-Options": "nosniff",
      // A file is a document, not a page: nothing in it may run or load.
      // (PDFs are not sandboxed: Chrome's viewer refuses sandboxed documents;
      // their type is verified from the bytes and PDF script runs in the
      // viewer, not in CampusHire's origin.)
      "Content-Security-Policy": isImage
        ? "default-src 'none'; style-src 'unsafe-inline'; sandbox"
        : "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  try {
    return await downloadFile(request, context);
  } catch {
    // Storage/DB errors must not expose keys, URLs, credentials or stacks.
    console.error("Private file request failed");
    return new Response("File unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
