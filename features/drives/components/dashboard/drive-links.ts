import type { DriveKind } from "../../domain/drive-kind";
import type { DriveActionTarget } from "../../domain/drive-dashboard-status";
import type { DepartmentDriveStepId } from "../../domain/department-drive-readiness";

/**
 * Where each drive action leads. A Super Admin drive is configured in the
 * configuration workspace; a department's own drive is edited with the drive
 * form it was posted with. Everything else is the drive workspace.
 */

const BASE = "/admin-dashboard/drives";

export function configureHref(driveId: string, kind: DriveKind, step?: DepartmentDriveStepId): string {
  if (kind === "DEPARTMENT") return `${BASE}/${driveId}/edit`;
  return step ? `${BASE}/${driveId}/configure?step=${step}` : `${BASE}/${driveId}/configure`;
}

export function driveActionHref(
  target: DriveActionTarget | "edit-logistics" | "export",
  driveId: string,
  kind: DriveKind
): string {
  switch (target) {
    case "configure":
      return configureHref(driveId, kind);
    case "publish":
      return configureHref(driveId, kind, "publish");
    case "edit-logistics":
      return configureHref(driveId, kind, "details");
    case "view":
      return `${BASE}/${driveId}`;
    case "applications":
    case "export":
      return `${BASE}/${driveId}?tab=applications`;
  }
}

/** sessionStorage key holding the dashboard's last list URL, for "Back to Drives". */
export const DRIVE_LIST_STATE_KEY = "campushire:admin-drive-list";
export const DRIVE_LIST_PATH = BASE;
