import { logSafeError, safeClientError } from "@/lib/security/safe-errors";
import { after } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import { requireStudent } from "@/lib/auth";
import { limitAuthenticated, rateLimitResponse } from "@/lib/security/rate-limit";
import { readUpload } from "@/lib/files/read-upload";
import {
  FileRejectedError,
  STUDENT_DOCUMENT_KINDS,
  fileRef,
  storePrivateUpload,
  sweepExpiredFilesQuietly,
  type StudentDocumentSlot,
} from "@/lib/files/stored-files";

/**
 * POST /api/students/documents
 *
 * A supporting profile document (marksheet, grade card, internship
 * certificate). Private (SEC-003): stored under a random key in the private
 * store, readable only through /api/files/<id> by the student, their
 * department's admins and the Super Admin. The type is detected from the
 * bytes (SEC-007): PDF, JPEG, PNG or WebP. Returns the file's reference; the
 * profile form saves it, and the save checks it is this student's own file.
 */
export async function POST(request: NextRequest) {
  try {
    const { user, student } = await requireStudent();
    await limitAuthenticated("documentUpload", user.id, student.departmentId);

    const upload = await readUpload(request, "STUDENT_DOCUMENT");
    if (!upload.ok) {
      return NextResponse.json({ success: false, error: upload.error }, { status: upload.status });
    }

    const slot = upload.form.get("kind");
    if (typeof slot !== "string" || !(slot in STUDENT_DOCUMENT_KINDS)) {
      return NextResponse.json({ success: false, error: "Unknown document type" }, { status: 400 });
    }

    const stored = await storePrivateUpload({
      kind: STUDENT_DOCUMENT_KINDS[slot as StudentDocumentSlot],
      bytes: upload.bytes,
      originalName: upload.name,
      uploadedById: user.id,
      studentId: student.id,
      departmentId: student.departmentId,
    });
    after(sweepExpiredFilesQuietly);

    return NextResponse.json({ success: true, url: fileRef(stored.id), name: stored.originalName });
  } catch (error) {
    const limited = rateLimitResponse(error);
    if (limited) return limited;
    if (error instanceof FileRejectedError) {
      return NextResponse.json({ success: false, error: safeClientError(error).message, code: "VALIDATION_ERROR" }, { status: 400 });
    }
    if (error instanceof Error && error.name === "AuthorizationError") {
      return NextResponse.json({ success: false, error: safeClientError(error).message, code: "NOT_AUTHORIZED" }, { status: 403 });
    }
    logSafeError("Student document upload API error:", error);
    return NextResponse.json({ success: false, error: "Upload failed", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
