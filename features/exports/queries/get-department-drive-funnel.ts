"use server";

import { requireDepartmentAdmin } from "@/lib/auth";
import { loadDepartmentApplications } from "../domain/load-department-applications";
import { buildDriveRows } from "../domain/placement-report";

/**
 * The per-drive breakdown on the department Reports page: the same rows the
 * placement report file writes (`buildDriveRows`), for the signed-in
 * department admin's own department only.
 */
export async function getDepartmentDriveFunnel(filters: { batchYear: number | null; semester: number | null }) {
  const { department } = await requireDepartmentAdmin();
  const applications = await loadDepartmentApplications(department.id, filters);
  if (applications === "TOO_MANY") return { tooMany: true as const, rows: [] };
  return { tooMany: false as const, rows: buildDriveRows(applications) };
}
