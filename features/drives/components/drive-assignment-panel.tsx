"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { DepartmentDriveStatus, MasterDriveStatus } from "@prisma/client";
import { useToast } from "@/hooks/use-toast";
import { getDriveAssignments } from "../queries/get-drive-assignments";
import type { DepartmentAssignmentRow } from "../queries/get-drive-assignments";
import { assignDriveToDepartments } from "../actions/assign-drive-departments";
import { unassignDriveDepartment } from "../actions/unassign-drive-department";
import { setMasterDriveStatus } from "../actions/set-master-drive-status";
import {
  cancelDepartmentDriveAsSuperAdmin,
  cancelMasterDrive,
} from "../actions/cancel-drive";
import { extendDepartmentDriveDeadline } from "../actions/manage-master-drive";
import DateTimePicker from "@/components/ui/date-time-picker";
import { InfoTip } from "@/components/charts/dashboard";

/**
 * The Super Admin's assignment console for one master drive.
 *
 * Shows the explicit Master Drive ↔ Department ↔ Department Drive mapping: every
 * department, whether it is assigned, what state its instance is in, and how
 * many of its students have applied. That last number is why an assignment can
 * or cannot be withdrawn, so it is shown rather than left for the action to
 * refuse after the click — though the action refuses anyway, because a disabled
 * button is not an authorization check.
 */

interface DriveAssignmentPanelProps {
  driveId: string;
  lifecycleStatus: MasterDriveStatus;
}

const STATUS_BADGE: Record<DepartmentDriveStatus, string> = {
  ASSIGNED: "badge-gray",
  CONFIGURED: "badge-purple",
  PUBLISHED: "badge-green",
  CLOSED: "badge-amber",
  ARCHIVED: "badge-gray",
  CANCELLED: "badge-red",
};

const MASTER_BADGE: Record<MasterDriveStatus, string> = {
  DRAFT: "badge-amber",
  PUBLISHED: "badge-green",
  ARCHIVED: "badge-gray",
  CANCELLED: "badge-red",
};

const MASTER_WORD: Record<MasterDriveStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
  CANCELLED: "Cancelled",
};

const STATUS_WORD: Record<DepartmentDriveStatus, string> = {
  ASSIGNED: "Assigned",
  CONFIGURED: "Configuring",
  PUBLISHED: "Published",
  CLOSED: "Closed",
  ARCHIVED: "Archived",
  CANCELLED: "Cancelled",
};

const LIVE_STATUSES: DepartmentDriveStatus[] = ["ASSIGNED", "CONFIGURED", "PUBLISHED", "CLOSED"];

/** A Date as the value a datetime-local input expects, in local time. */
function toLocalInput(value: Date | string): string {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

/** One pending Super Admin action, with its inputs. */
type PendingAction =
  | { kind: "cancel-master" }
  | { kind: "cancel"; row: DepartmentAssignmentRow }
  | { kind: "extend"; row: DepartmentAssignmentRow };

export function DriveAssignmentPanel({
  driveId,
  lifecycleStatus,
}: DriveAssignmentPanelProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [rows, setRows] = useState<DepartmentAssignmentRow[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const [action, setAction] = useState<PendingAction | null>(null);
  const [reason, setReason] = useState("");
  const [newDeadline, setNewDeadline] = useState("");

  function openAction(next: PendingAction) {
    setAction(next);
    setReason("");
    setNewDeadline(
      next.kind === "extend" && next.row.applicationDeadline
        ? toLocalInput(next.row.applicationDeadline)
        : ""
    );
  }

  function runAction() {
    if (!action) return;
    startTransition(async () => {
      const result =
        action.kind === "cancel-master"
          ? await cancelMasterDrive({ driveId, reason })
          : action.kind === "cancel"
            ? await cancelDepartmentDriveAsSuperAdmin({
                driveId,
                departmentId: action.row.departmentId,
                reason,
              })
            : await extendDepartmentDriveDeadline({
                driveId,
                departmentId: action.row.departmentId,
                newDeadline: new Date(newDeadline).toISOString(),
                reason,
              });

      if (!result.success) {
        toast({ title: "Could not complete", description: result.error, variant: "destructive" });
        return;
      }
      toast({
        title: action.kind === "extend" ? "Deadline extended" : "Drive cancelled",
        description:
          "message" in result && result.message
            ? result.message
            : "notified" in result
              ? `${result.notified} people notified.`
              : undefined,
      });
      setAction(null);
      await load();
      router.refresh();
    });
  }

  const load = useCallback(async () => {
    const result = await getDriveAssignments(driveId);
    setRows(result?.rows ?? []);
    setSelected([]);
  }, [driveId]);

  useEffect(() => {
    setRows(null);
    void load();
  }, [load]);

  function handleAssign() {
    if (selected.length === 0) return;

    startTransition(async () => {
      const result = await assignDriveToDepartments({
        driveId,
        departmentIds: selected,
      });

      if (!result.success) {
        toast({
          title: "Could not assign",
          description: result.error,
          variant: "destructive",
        });
        return;
      }

      const parts = [
        result.assigned.length ? `${result.assigned.length} assigned` : null,
        result.alreadyAssigned.length
          ? `${result.alreadyAssigned.length} already assigned`
          : null,
        result.skipped.length ? `${result.skipped.length} skipped` : null,
      ].filter(Boolean);

      toast({
        title: "Assignment updated",
        description: parts.join(" · ") || "No change.",
      });

      await load();
      router.refresh();
    });
  }

  function handleUnassign(row: DepartmentAssignmentRow) {
    startTransition(async () => {
      const result = await unassignDriveDepartment({
        driveId,
        departmentId: row.departmentId,
      });

      if (!result.success) {
        toast({
          title: "Could not unassign",
          description: result.error,
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Department unassigned",
        description: `${row.departmentCode} no longer runs this drive.`,
      });

      await load();
      router.refresh();
    });
  }

  function handleMasterStatus(status: "PUBLISHED" | "ARCHIVED") {
    startTransition(async () => {
      const result = await setMasterDriveStatus({ driveId, status });

      if (!result.success) {
        toast({
          title: "Could not update",
          description: result.error,
          variant: "destructive",
        });
        return;
      }

      toast({ title: `Master drive ${status.toLowerCase()}` });
      router.refresh();
    });
  }

  const assigned = rows?.filter((row) => row.isAssigned) ?? [];
  const unassigned = rows?.filter((row) => !row.isAssigned && row.isActive) ?? [];
  const canAssign = lifecycleStatus === "DRAFT" || lifecycleStatus === "PUBLISHED";

  return (
    <div className="cd-stack">
      <section className="card dash-panel">
        <div className="dash-panel-head">
          <h2 className="dash-panel-title">
            Master drive
            <InfoTip text="The master drive is the template every department's copy starts from. Cancelling it cancels the drive in every department." />
          </h2>
          <span className={`badge ${MASTER_BADGE[lifecycleStatus]}`}>{MASTER_WORD[lifecycleStatus]}</span>
          <span className="cd-tools-end cd-actions">
            {lifecycleStatus === "DRAFT" && (
              <button type="button" className="btn btn-primary btn-sm" disabled={isPending} onClick={() => handleMasterStatus("PUBLISHED")}>
                Publish
              </button>
            )}
            {lifecycleStatus !== "ARCHIVED" && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={isPending} onClick={() => handleMasterStatus("ARCHIVED")}>
                Archive
              </button>
            )}
            {(lifecycleStatus === "DRAFT" || lifecycleStatus === "PUBLISHED") && (
              <button
                type="button"
                className="btn btn-ghost btn-sm dt-danger"
                disabled={isPending}
                onClick={() => openAction({ kind: "cancel-master" })}
              >
                Cancel drive
              </button>
            )}
          </span>
        </div>

        {action && (
          <div className="drv-cancel" role="group" aria-label="Confirm the action">
            <strong className="cd-action-title">
              {action.kind === "cancel-master"
                ? "Cancel this drive in every department"
                : action.kind === "cancel"
                  ? `Cancel the drive for ${action.row.departmentCode}`
                  : `Extend the application deadline for ${action.row.departmentCode}`}
            </strong>
            {action.kind === "extend" && (
              <label className="cd-field">
                <span className="text-muted">New deadline: later than the current one, before the next stage date</span>
                <span style={{ maxWidth: 280 }}>
                  <DateTimePicker
                    size="sm"
                    value={newDeadline}
                    onChange={setNewDeadline}
                    aria-label="New deadline"
                    defaultTime="23:59"
                    timePresets={["17:00", "18:00", "23:59"]}
                  />
                </span>
              </label>
            )}
            <textarea
              className="input"
              rows={2}
              maxLength={1000}
              value={reason}
              aria-label="Reason"
              placeholder={
                action.kind === "extend"
                  ? "Why is the deadline being extended? (recorded in the audit log)"
                  : "Why is this drive cancelled? Applicants are told this reason."
              }
              onChange={(e) => setReason(e.target.value)}
            />
            <div className="cd-actions">
              <button
                type="button"
                className={`btn btn-sm ${action.kind === "extend" ? "btn-primary" : "btn-danger"}`}
                disabled={isPending || reason.trim().length < 5 || (action.kind === "extend" && !newDeadline)}
                onClick={runAction}
              >
                {isPending ? "Working…" : action.kind === "extend" ? "Extend deadline" : "Confirm cancellation"}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={isPending} onClick={() => setAction(null)}>
                Back
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="card dt-card">
        <div className="dt-toolbar cd-card-head">
          <h2 className="dash-panel-title">
            Assigned departments
            <InfoTip text="A department with applications cannot be unassigned: its students' applications are kept." />
          </h2>
          <span className="dash-panel-figure">{rows === null ? "…" : assigned.length}</span>
        </div>
        {rows === null ? (
          <div style={{ padding: 16 }}>
            <div className="skeleton" style={{ height: 120, borderRadius: 8 }} />
          </div>
        ) : assigned.length === 0 ? (
          <div className="dt-empty">
            <strong>Not assigned to any department yet</strong>
            <span className="text-muted">Pick departments below to run this drive.</span>
          </div>
        ) : (
          <div className="table-wrap dt-table-wrap">
            <table className="dt-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Status</th>
                  <th className="is-num">Applied</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {assigned.map((row) => (
                  <tr key={row.departmentId}>
                    <td>
                      <span className="dt-person">
                        <span className="dt-person-text">
                          <span className="dt-name">{row.departmentCode}</span>
                          <span className="dt-meta">{row.departmentName}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${row.status ? STATUS_BADGE[row.status] : "badge-gray"}`}>
                        {row.status ? STATUS_WORD[row.status] : "Not set"}
                      </span>
                      <span className="dt-meta">
                        {row.status === "CANCELLED" && row.cancellationReason
                          ? row.cancellationReason
                          : row.applicationDeadline
                            ? `Closes ${new Date(row.applicationDeadline).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`
                            : null}
                      </span>
                    </td>
                    <td className="is-num">{row.applicationCount}</td>
                    <td className="dt-actions">
                      {row.status === "PUBLISHED" && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={isPending}
                          onClick={() => openAction({ kind: "extend", row })}
                        >
                          Extend
                        </button>
                      )}
                      {row.status && LIVE_STATUSES.includes(row.status) && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm dt-danger"
                          disabled={isPending}
                          onClick={() => openAction({ kind: "cancel", row })}
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={isPending || !row.canUnassign}
                        title={
                          row.canUnassign
                            ? "Remove this department's assignment"
                            : `${row.applicationCount} student(s) have applied — their applications are kept, so this department stays assigned`
                        }
                        onClick={() => handleUnassign(row)}
                      >
                        Unassign
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {rows !== null && unassigned.length > 0 && canAssign && (
        <section className="card dash-panel">
          <div className="dash-panel-head">
            <h2 className="dash-panel-title">Assign to more departments</h2>
          </div>
          <div className="cd-pick" role="group" aria-label="Departments to assign">
            {unassigned.map((row) => {
              const on = selected.includes(row.departmentId);
              return (
                <label key={row.departmentId} className={`cd-pick-item${on ? " is-on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={isPending}
                    onChange={(e) =>
                      setSelected((prev) =>
                        e.target.checked ? [...prev, row.departmentId] : prev.filter((id) => id !== row.departmentId)
                      )
                    }
                  />
                  <span className="cd-pick-code">{row.departmentCode}</span>
                  <span className="cd-pick-name">{row.departmentName}</span>
                </label>
              );
            })}
          </div>
          <div className="cd-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={isPending || selected.length === 0}
              onClick={handleAssign}
            >
              {isPending ? "Assigning…" : `Assign ${selected.length || ""} department${selected.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
