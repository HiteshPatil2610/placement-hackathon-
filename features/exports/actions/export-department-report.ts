"use server";

import * as XLSX from "xlsx";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { AuthorizationError, requireDepartmentAdmin } from "@/lib/auth";
import { createAuditLog, AuditAction, AuditEntityType } from "@/lib/audit";
import { rowsToCsv } from "@/lib/csv-format";
import { limitAction, RateLimitError } from "@/lib/security/rate-limit";
import { logSafeError, safeClientError } from "@/lib/security/safe-errors";
import { getDepartmentInsights } from "@/features/students/queries/get-department-insights";
import { formatPackage } from "@/features/drives/utils/format-package";
import {
  applicationInDataset,
  MAX_EXPORT_ROWS,
} from "../domain/export-datasets";
import {
  buildDriveRows,
  buildSummaryRows,
  DRIVE_COLUMNS,
  isReportFormat,
  reportFilename,
  SUMMARY_COLUMNS,
  type ReportScope,
} from "../domain/placement-report";

/**
 * The department placement report as a file (roadmap 1.3).
 *
 * DEPT_ADMIN only, always their own department — taken from the session,
 * never from the request. The client chooses only the batch and semester
 * filters (the same two the Reports page has) and the format. The funnel
 * comes from `getDepartmentInsights`, the page's own query, so the file and
 * the page show the same numbers. Rate-limited and audited like every export.
 *
 * The file holds aggregates per drive, no student rows.
 */

export type DepartmentReportResult =
  | { success: true; filename: string; format: "csv"; csv: string }
  | { success: true; filename: string; format: "xlsx"; base64: string }
  | { success: false; error: string };

const inputSchema = z.object({
  batchYear: z.number().int().min(2000).max(2100).nullable(),
  semester: z.number().int().min(1).max(8).nullable(),
  format: z.string(),
});

export async function exportDepartmentReport(input: {
  batchYear: number | null;
  semester: number | null;
  format: string;
}): Promise<DepartmentReportResult> {
  try {
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success || !isReportFormat(parsed.data.format)) {
      return { success: false, error: "Choose a valid batch, semester and format." };
    }
    const { batchYear, semester } = parsed.data;
    const format = parsed.data.format;

    const { user, department } = await requireDepartmentAdmin();
    await limitAction("export", user.id, department.id);

    const [funnel, applications] = await Promise.all([
      getDepartmentInsights({ batchYear, semester }),
      prisma.driveApplication.findMany({
        where: {
          // The department's own students, with the page's filters.
          student: {
            departmentId: department.id,
            ...(batchYear !== null ? { expectedPassoutYear: batchYear } : {}),
            ...(semester !== null ? { academic: { currentSemester: semester } } : {}),
          },
        },
        take: MAX_EXPORT_ROWS + 1,
        select: {
          driveId: true,
          status: true,
          appliedAt: true,
          currentStage: { select: { stageType: true } },
          drive: {
            select: { companyName: true, roleName: true, packageDisplay: true, packageOffered: true },
          },
        },
      }),
    ]);

    if (applications.length > MAX_EXPORT_ROWS) {
      return {
        success: false,
        error: `More than ${MAX_EXPORT_ROWS.toLocaleString()} applications match. Filter by batch to narrow the report.`,
      };
    }

    const scope: ReportScope = {
      departmentName: department.name,
      departmentCode: department.code,
      batchYear,
      semester,
      generatedAt: new Date(),
    };

    const summary = buildSummaryRows(funnel, scope);
    const drives = buildDriveRows(
      applications.map((application) => ({
        driveId: application.driveId,
        companyName: application.drive.companyName,
        roleName: application.drive.roleName,
        packageText: formatPackage(application.drive),
        status: application.status,
        pastScreening: applicationInDataset("shortlisted", {
          status: application.status,
          stageType: application.currentStage?.stageType ?? null,
        }),
        appliedAt: application.appliedAt,
      }))
    );

    await createAuditLog({
      action: AuditAction.EXPORT,
      entityType: AuditEntityType.DEPARTMENT,
      entityId: department.id,
      metadata: {
        report: "department-placement-report",
        format,
        batchYear,
        semester,
        driveCount: drives.length,
        applicationCount: applications.length,
      },
    });

    const filename = reportFilename(scope);

    if (format === "csv") {
      const csv = [
        rowsToCsv(summary, [...SUMMARY_COLUMNS]),
        rowsToCsv(drives, [...DRIVE_COLUMNS]) || DRIVE_COLUMNS.join(","),
      ].join("\r\n\r\n");
      return { success: true, filename, format, csv };
    }

    const workbook = XLSX.utils.book_new();
    // Every cell is written as a value (text or number), never a formula.
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(summary, { header: [...SUMMARY_COLUMNS] }),
      "Summary"
    );
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(drives, { header: [...DRIVE_COLUMNS] }),
      "By drive"
    );
    const base64 = XLSX.write(workbook, { type: "base64", bookType: "xlsx" }) as string;
    return { success: true, filename, format, base64 };
  } catch (error) {
    if (error instanceof RateLimitError || error instanceof AuthorizationError) {
      return { success: false, error: safeClientError(error).message };
    }
    logSafeError("exportDepartmentReport error:", error);
    return { success: false, error: "The report could not be built. Please try again." };
  }
}
