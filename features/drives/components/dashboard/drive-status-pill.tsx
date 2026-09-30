import {
  Archive,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleX,
  PencilLine,
  Send,
  Lock,
  Trophy,
  Workflow,
} from "lucide-react";
import type { DriveKind } from "../../domain/drive-kind";
import {
  DRIVE_DASHBOARD_STATUS_LABELS,
  type DriveDashboardStatus,
} from "../../domain/drive-dashboard-status";

/**
 * A drive's status as an icon plus words — never colour alone — and its
 * source (Central / Department). Used by the dashboard and the workspace, so
 * both call a drive the same thing.
 */

const TONE: Record<DriveDashboardStatus, string> = {
  NEEDS_SETUP: "drv-status-attention",
  DRAFT: "drv-status-draft",
  READY: "drv-status-ready",
  PUBLISHED: "drv-status-live",
  APPLICATIONS_CLOSED: "drv-status-muted",
  IN_RECRUITMENT: "drv-status-ready",
  COMPLETED: "drv-status-live",
  ARCHIVED: "drv-status-muted",
  CANCELLED: "drv-status-danger",
};

const ICON: Record<DriveDashboardStatus, typeof CircleCheck> = {
  NEEDS_SETUP: CircleAlert,
  DRAFT: PencilLine,
  READY: Send,
  PUBLISHED: CircleCheck,
  APPLICATIONS_CLOSED: Lock,
  IN_RECRUITMENT: Workflow,
  COMPLETED: Trophy,
  ARCHIVED: Archive,
  CANCELLED: CircleX,
};

/**
 * The words on the pill. A drive in recruitment is named by its round
 * ("Aptitude"); a completed one says how many were selected.
 */
export function driveStatusText(
  status: DriveDashboardStatus,
  extra: { stageName?: string | null; selectedCount?: number } = {}
): string {
  if (status === "IN_RECRUITMENT" && extra.stageName) return extra.stageName;
  if (status === "COMPLETED") {
    const selected = extra.selectedCount ?? 0;
    return `Completed · ${selected} selected`;
  }
  return DRIVE_DASHBOARD_STATUS_LABELS[status];
}

export function DriveStatusPill({
  status,
  stageName,
  selectedCount,
}: {
  status: DriveDashboardStatus;
  /** The round's stage, for a drive in recruitment. */
  stageName?: string | null;
  /** How many were selected, for a completed drive. */
  selectedCount?: number;
}) {
  const Icon = ICON[status] ?? CircleDashed;
  const text = driveStatusText(status, { stageName, selectedCount });
  return (
    <span
      className={`drv-status ${TONE[status]}`}
      title={status === "IN_RECRUITMENT" ? `Recruitment in progress — current round: ${text}` : undefined}
    >
      <Icon size={12} aria-hidden />
      {status === "IN_RECRUITMENT" && <span className="sr-only">Current round: </span>}
      {text}
    </span>
  );
}

export function DriveSourceBadge({ kind }: { kind: DriveKind }) {
  return kind === "CENTRAL" ? (
    <span className="drv-source drv-source-central" title="Posted by the Super Admin">
      Central
    </span>
  ) : (
    <span className="drv-source drv-source-department" title="Posted by your department">
      Department
    </span>
  );
}

/** Setup progress: a small bar plus "4/7 steps" in words. */
export function DriveSetupProgress({ completed, total }: { completed: number; total: number }) {
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return (
    <div className="drv-progress">
      <div
        className="drv-progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={completed}
        aria-label="Configuration progress"
      >
        <div className="drv-progress-fill" style={{ width: `${percent}%` }} />
      </div>
      {completed}/{total} steps
    </div>
  );
}
