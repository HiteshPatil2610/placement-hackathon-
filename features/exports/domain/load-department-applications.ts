import { prisma } from "@/lib/prisma";
import { formatPackage } from "@/features/drives/utils/format-package";
import { applicationInDataset, MAX_EXPORT_ROWS } from "./export-datasets";
import type { ReportApplication } from "./placement-report";

/**
 * One department's applications, shaped for the per-drive breakdown
 * (`buildDriveRows`). Shared by the department placement report file and the
 * Reports page, so the screen and the download count the same rows.
 *
 * Not a server action and takes a department id: callers must pass the
 * session's own department (`requireDepartmentAdmin`), never a request value.
 * Returns "TOO_MANY" rather than a truncated list.
 */
export async function loadDepartmentApplications(
  departmentId: string,
  filters: { batchYear: number | null; semester: number | null }
): Promise<ReportApplication[] | "TOO_MANY"> {
  const applications = await prisma.driveApplication.findMany({
    where: {
      student: {
        departmentId,
        ...(filters.batchYear !== null ? { expectedPassoutYear: filters.batchYear } : {}),
        ...(filters.semester !== null ? { academic: { currentSemester: filters.semester } } : {}),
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
  });
  if (applications.length > MAX_EXPORT_ROWS) return "TOO_MANY";

  return applications.map((application) => ({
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
  }));
}
