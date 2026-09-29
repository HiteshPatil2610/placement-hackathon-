import { logSafeError } from "@/lib/security/safe-errors";
import { NextRequest, NextResponse } from "next/server";
import { getActiveDepartmentAdmin, getCurrentUser } from "@/lib/auth";
import { limitAuthenticated, rateLimitResponse } from "@/lib/security/rate-limit";
import { verifyUpload } from "@/lib/files/file-types";
import { readUpload } from "@/lib/files/read-upload";
import { putPublicLogo } from "@/lib/files/storage";

/**
 * POST /api/admin/drives/logo
 *
 * A recruiting company's logo — the one PUBLIC upload (SEC-003): it is shown
 * to every student a drive reaches and carries no personal data. It still
 * gets a random name (no uploader id in the path) and its type is detected
 * from the bytes (SEC-007): JPEG, PNG or WebP only — never SVG, which can
 * carry script. Both department admins and the Super Admin post drives.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user || (user.role !== "DEPT_ADMIN" && user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ success: false, error: "Not authorized" }, { status: 403 });
    }

    // A department admin must still hold their department: a revoked admin's
    // role alone uploads nothing.
    const admin = user.role === "DEPT_ADMIN" ? await getActiveDepartmentAdmin(user.id) : null;
    if (user.role === "DEPT_ADMIN" && !admin) {
      return NextResponse.json({ success: false, error: "Not authorized" }, { status: 403 });
    }
    await limitAuthenticated("logoUpload", user.id, admin?.departmentId);

    const upload = await readUpload(request, "COMPANY_LOGO");
    if (!upload.ok) {
      return NextResponse.json({ success: false, error: upload.error }, { status: upload.status });
    }

    const verdict = verifyUpload("COMPANY_LOGO", upload.bytes);
    if (!verdict.ok) {
      return NextResponse.json({ success: false, error: verdict.message }, { status: 400 });
    }

    const url = await putPublicLogo(upload.bytes, verdict.extension, verdict.mimeType);
    return NextResponse.json({ success: true, url });
  } catch (error) {
    const limited = rateLimitResponse(error);
    if (limited) return limited;
    logSafeError("Company logo upload API error:", error);
    return NextResponse.json({ success: false, error: "Upload failed" }, { status: 500 });
  }
}
