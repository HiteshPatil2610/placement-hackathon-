import { logSafeError, safeClientError } from "@/lib/security/safe-errors";
import { after } from 'next/server';
import { NextRequest, NextResponse } from 'next/server';
import { requireDepartmentAdmin } from '@/lib/auth';
import { acquireOperationLease, limitAuthenticated, rateLimitResponse } from '@/lib/security/rate-limit';
import { verifyUpload } from '@/lib/files/file-types';
import { readUpload } from '@/lib/files/read-upload';
import {
  FileRejectedError,
  fileRef,
  releaseFile,
  storePrivateUpload,
  sweepExpiredFilesQuietly,
} from '@/lib/files/stored-files';
import { judgeImportFile } from '@/features/excel-import/domain/judge-import-file';
import type { ImportPreview } from '@/features/excel-import/schemas/import';

// POST /api/admin/students/import
// Accepts multipart/form-data with a 'file' field.
// The sheet is a department's roster (names, emails, phones, MIS/PRN/roll
// numbers), so it is stored PRIVATELY (SEC-003) under a random key, readable
// only by the commit step on the server — never by URL. Its type is detected
// from the bytes (SEC-007): XLSX, XLS or CSV. Parses and judges every row and
// writes nothing to the student tables; the commit re-judges the stored bytes.
// A preview that is never committed is deleted by the sweep after an hour.
export async function POST(request: NextRequest) {
  let releaseLease: (() => Promise<void>) | null = null;
  try {
    let adminContext;
    try {
      adminContext = await requireDepartmentAdmin();
    } catch {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { department, user } = adminContext;
    await limitAuthenticated('rosterPreview', user.id, department.id);
    releaseLease = await acquireOperationLease('roster', department.id);

    const upload = await readUpload(request, 'ROSTER_IMPORT');
    if (!upload.ok) {
      return NextResponse.json({ error: upload.error }, { status: upload.status });
    }

    const verdict = verifyUpload('ROSTER_IMPORT', upload.bytes);
    if (!verdict.ok) {
      return NextResponse.json({ error: 'Unsupported file format. Upload .xlsx, .xls, or .csv only.' }, { status: 400 });
    }

    // Stored transiently so the commit judges the very same bytes.
    const stored = await storePrivateUpload({
      kind: 'ROSTER_IMPORT',
      bytes: upload.bytes,
      originalName: upload.name,
      uploadedById: user.id,
      studentId: null,
      departmentId: department.id,
    });
    after(sweepExpiredFilesQuietly);

    // The parser is told the DETECTED format, never the uploader's file name.
    const judged = await judgeImportFile(Buffer.from(upload.bytes), `import.${verdict.extension}`, department);

    if (!judged.success) {
      await releaseFile(stored.id);
      return NextResponse.json({ error: judged.error }, { status: 422 });
    }

    const preview: ImportPreview = {
      ...judged.evaluation,
      fileName: stored.originalName ?? `roster.${verdict.extension}`,
      fileRef: fileRef(stored.id),
      departmentCode: department.code,
    };

    return NextResponse.json(preview);
  } catch (error) {
    const limited = rateLimitResponse(error);
    if (limited) return limited;
    if (error instanceof FileRejectedError) {
      return NextResponse.json({ error: safeClientError(error).message, code: "VALIDATION_ERROR" }, { status: 400 });
    }
    logSafeError('Import preview error:', error);
    return NextResponse.json(
      { error: 'Unexpected error during file processing.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  } finally {
    if (releaseLease) await releaseLease().catch((error) => logSafeError('Roster lease release failed:', error));
  }
}
