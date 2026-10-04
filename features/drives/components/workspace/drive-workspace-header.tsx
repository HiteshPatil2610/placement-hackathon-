import type { ReactNode } from "react";
import { formatRelativeTime } from "@/lib/format-relative-time";
import type { DriveKind } from "../../domain/drive-kind";
import type { DriveDashboardStatus } from "../../domain/drive-dashboard-status";
import {
  DriveSourceBadge,
  DriveStatusPill,
} from "../dashboard/drive-status-pill";
import { BackToDrivesLink } from "../dashboard/back-to-drives-link";

/**
 * The top of every drive screen — configuration, view and edit: back to the
 * list, the company and role, where the drive came from, its status and when
 * it last changed. The same words the dashboard row uses.
 */
export function DriveWorkspaceHeader({
  companyName,
  roleName,
  kind,
  departmentCode,
  status,
  stageName,
  selectedCount,
  savedAt,
  savedLabel = "Last saved",
  children,
  actions,
}: {
  companyName: string;
  roleName: string;
  kind: DriveKind;
  departmentCode: string;
  status: DriveDashboardStatus | null;
  /** The round, for a drive in recruitment. */
  stageName?: string | null;
  /** Selected so far, for a completed drive. */
  selectedCount?: number;
  savedAt?: Date | null;
  savedLabel?: string;
  /** Extra meta (applicant count, deadline, …). */
  children?: ReactNode;
  /** Buttons on the right. */
  actions?: ReactNode;
}) {
  return (
    <div>
      <BackToDrivesLink />
      <header className="drv-ws-head">
        <div className="drv-ws-identity">
          <span className="drv-ws-mark" aria-hidden>
            {companyName.trim().charAt(0).toUpperCase() || "?"}
          </span>
          <div style={{ minWidth: 0 }}>
            <h1 className="drv-ws-title">{companyName}</h1>
            <div className="drv-ws-role">{roleName}</div>
            <div className="drv-ws-meta">
              <DriveSourceBadge kind={kind} />
              <span>
                {kind === "CENTRAL"
                  ? "Posted by Super Admin"
                  : `Created by ${departmentCode} Admin`}
              </span>
              {status && (
                <>
                  <span className="drv-ws-sep" aria-hidden>
                    ·
                  </span>
                  <span className="sr-only">Status:</span>
                  <DriveStatusPill
                    status={status}
                    stageName={stageName}
                    selectedCount={selectedCount}
                  />
                </>
              )}
              {savedAt && (
                <>
                  <span className="drv-ws-sep" aria-hidden>
                    ·
                  </span>
                  <span>
                    {savedLabel}: {formatRelativeTime(savedAt)}
                  </span>
                </>
              )}
              {children}
            </div>
          </div>
        </div>
        {actions && (
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            {actions}
          </div>
        )}
      </header>
    </div>
  );
}
