import { logSafeError, safeClientError } from "@/lib/security/safe-errors";
import { after } from "next/server";
import { NextRequest, NextResponse } from "next/server";
import { AuthenticationError, AuthorizationError, requireStudent } from "@/lib/auth";
import { limitAuthenticated, rateLimitResponse } from "@/lib/security/rate-limit";
import { readUpload } from "@/lib/files/read-upload";
import {
  FileRejectedError,
  fileRef,
  storePrivateUpload,
  sweepExpiredFilesQuietly,
} from "@/lib/files/stored-files";

/**
 * POST /api/students/profile-photo
 *
 * A student's photo is personal data, so it is private like their documents
 * (SEC-003): random key, private store, readable only through /api/files/<id>
 * by the student, their department's admins and the Super Admin. JPEG, PNG or
 * WebP, detected from the bytes (SEC-007). Returns the reference;
 * `updateProfilePhoto` saves it after checking it is this student's photo.
 */
export async function POST(request: NextRequest) {
  try {
    const { user, student } = await requireStudent();
    await limitAuthenticated("photoUpload", user.id, student.departmentId);

    const upload = await readUpload(request, "PROFILE_PHOTO");
    if (!upload.ok) {
      return NextResponse.json({ success: false, error: upload.error }, { status: upload.status });
    }

    const stored = await storePrivateUpload({
      kind: "PROFILE_PHOTO",
      bytes: upload.bytes,
      originalName: upload.name,
      uploadedById: user.id,
      studentId: student.id,
      departmentId: student.departmentId,
    });
    after(sweepExpiredFilesQuietly);

    return NextResponse.json({ success: true, url: fileRef(stored.id) });
  } catch (error) {
    const limited = rateLimitResponse(error);
    if (limited) return limited;
    if (error instanceof FileRejectedError) {
      return NextResponse.json({ success: false, error: safeClientError(error).message, code: "VALIDATION_ERROR" }, { status: 400 });
    }
    if (error instanceof AuthenticationError) {
      return NextResponse.json({ success: false, error: safeClientError(error).message, code: "NOT_AUTHORIZED" }, { status: 401 });
    }
    if (error instanceof AuthorizationError) {
      return NextResponse.json({ success: false, error: safeClientError(error).message, code: "NOT_AUTHORIZED" }, { status: 403 });
    }
    logSafeError("Profile photo upload API error:", error);
    return NextResponse.json({ success: false, error: "Failed to upload photo", code: "INTERNAL_ERROR" }, { status: 500 });
  }
}
