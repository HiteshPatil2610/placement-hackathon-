"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { InfoTip } from "@/components/charts/dashboard";
import type { DepartmentDriveStatus } from "@prisma/client";
import { useToast } from "@/hooks/use-toast";
import { setDepartmentDriveStatus } from "../actions/set-department-drive-status";
import { cancelDepartmentDrive } from "../actions/cancel-drive";

/**
 * The department admin's lifecycle control for their own instance of a drive.
 *
 *   ASSIGNED → CONFIGURED → PUBLISHED → CLOSED → ARCHIVED, or → CANCELLED
 *
 * Publishing is the last step of the configuration wizard (it is validated
 * there, step by step). This panel shows where the drive is and handles the
 * transitions after it: close, archive and cancel. The buttons mirror the
 * server's transition rules for clarity, but the rules are enforced in the
 * actions — a hidden button is not a lock.
 */

interface DepartmentDriveLifecyclePanelProps {
  driveId: string;
  status: DepartmentDriveStatus;
  publishedAt: Date | string | null;
  cancellationReason?: string | null;
}

const STATUS_BADGE: Record<DepartmentDriveStatus, string> = {
  ASSIGNED: "badge-gray",
  CONFIGURED: "badge-purple",
  PUBLISHED: "badge-green",
  CLOSED: "badge-red",
  ARCHIVED: "badge-gray",
  CANCELLED: "badge-red",
};

const STATUS_HELP: Record<DepartmentDriveStatus, string> = {
  ASSIGNED:
    "Assigned to your department by the Super Admin. Configure it, then publish to make it visible to your students.",
  CONFIGURED:
    "Saved as a draft, not yet visible. Complete every step, then publish to release it to your eligible students.",
  PUBLISHED:
    "Live for your eligible students. Its content, eligibility, batches and application form are locked; venue and coordinator details can still be updated.",
  CLOSED:
    "Closed and marked completed — no new applications. Applicants already in the process keep their stage and outcome.",
  ARCHIVED: "Archived. This drive is historical for your department.",
  CANCELLED:
    "Cancelled. Students can no longer apply or find it; applications already made are kept on record.",
};

const STATUS_WORD: Record<DepartmentDriveStatus, string> = {
  ASSIGNED: "Assigned",
  CONFIGURED: "Draft",
  PUBLISHED: "Published",
  CLOSED: "Closed",
  ARCHIVED: "Archived",
  CANCELLED: "Cancelled",
};

const publishedLabelOf = (publishedAt: Date | string | null) =>
  publishedAt !== null
    ? new Date(publishedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : null;

/**
 * Where the drive is: one status chip, the lock note, and what the status
 * means as a tooltip (it used to be a sentence under the panel).
 */
export function LifecycleStatus({
  status,
  publishedAt,
  cancellationReason,
}: Pick<DepartmentDriveLifecyclePanelProps, "status" | "publishedAt" | "cancellationReason">) {
  const publishedLabel = publishedLabelOf(publishedAt);
  const help = `${STATUS_HELP[status]}${status === "CANCELLED" && cancellationReason ? ` Reason: ${cancellationReason}` : ""}`;
  return (
    <span className="drv-life">
      <span className={`badge ${STATUS_BADGE[status]}`}>{STATUS_WORD[status]}</span>
      {status === "PUBLISHED" && (
        <span className="drv-life-note">
          <Lock size={11} aria-hidden />
          Form locked{publishedLabel ? ` · published ${publishedLabel}` : ""}
        </span>
      )}
      <InfoTip text={help} />
    </span>
  );
}

/**
 * Close, archive and cancel (with the reason, which applicants are told).
 * The buttons mirror the server's transition rules; the actions enforce them.
 */
export function LifecycleActions({ driveId, status }: Pick<DepartmentDriveLifecyclePanelProps, "driveId" | "status">) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");

  function handleCancel() {
    startTransition(async () => {
      const result = await cancelDepartmentDrive({ driveId, reason });
      if (!result.success) {
        toast({ title: "Could not cancel", description: result.error, variant: "destructive" });
        return;
      }
      toast({
        title: "Drive cancelled",
        description: `${result.notified} applicant${result.notified === 1 ? "" : "s"} notified.`,
      });
      setCancelling(false);
      router.refresh();
    });
  }

  function handleStatus(next: "CLOSED" | "ARCHIVED") {
    startTransition(async () => {
      const result = await setDepartmentDriveStatus({ driveId, status: next });
      if (!result.success) {
        toast({ title: "Could not update", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: next === "CLOSED" ? "Drive closed and marked completed" : "Drive archived" });
      router.refresh();
    });
  }

  const canCancel = ["ASSIGNED", "CONFIGURED", "PUBLISHED", "CLOSED"].includes(status);

  return (
    <>
      {status === "PUBLISHED" && (
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={isPending}
          title="No new applications; applicants keep their stage and outcome"
          onClick={() => handleStatus("CLOSED")}
        >
          Close drive
        </button>
      )}
      {(status === "CLOSED" || status === "PUBLISHED") && (
        <button type="button" className="btn btn-ghost btn-sm" disabled={isPending} onClick={() => handleStatus("ARCHIVED")}>
          Archive
        </button>
      )}
      {canCancel && !cancelling && (
        <button type="button" className="btn btn-ghost btn-sm dt-danger" disabled={isPending} onClick={() => setCancelling(true)}>
          Cancel drive
        </button>
      )}
      {cancelling && (
        <div className="drv-cancel">
          <textarea
            rows={2}
            maxLength={1000}
            value={reason}
            aria-label="Why is this drive cancelled?"
            placeholder="Why is this drive cancelled? Applicants are told this reason."
            onChange={(e) => setReason(e.target.value)}
          />
          <span className="drv-cancel-actions">
            <button type="button" className="btn btn-ghost btn-sm" disabled={isPending} onClick={() => setCancelling(false)}>
              Keep drive
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={isPending || reason.trim().length < 5}
              onClick={handleCancel}
            >
              {isPending ? "Cancelling…" : "Confirm cancellation"}
            </button>
          </span>
        </div>
      )}
    </>
  );
}

/** The two together, as one bar (the configuration screen uses it as is). */
export function DepartmentDriveLifecyclePanel({
  driveId,
  status,
  publishedAt,
  cancellationReason,
}: DepartmentDriveLifecyclePanelProps) {
  return (
    <section className="card drv-bar" style={{ marginTop: 16 }}>
      <div className="drv-bar-facts">
        <LifecycleStatus status={status} publishedAt={publishedAt} cancellationReason={cancellationReason} />
      </div>
      <div className="drv-bar-tools">
        <LifecycleActions driveId={driveId} status={status} />
      </div>
    </section>
  );
}
