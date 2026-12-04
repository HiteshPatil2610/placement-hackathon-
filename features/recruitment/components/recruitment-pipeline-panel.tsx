"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { STAGE_TYPE_LABELS, validatePipelineStages } from "../domain/pipeline";
import { proposePipelineChange, saveDraftPipeline } from "../actions/manage-pipeline";
import type { DriveRecruitment, StageCount } from "../queries/get-drive-recruitment";
import { Clock, Lock, Pencil } from "lucide-react";
import { DashGrid, Panel } from "@/components/charts/dashboard";
import { PipelineEditor, fromStageDrafts, toStageDrafts, type StageDraft } from "./pipeline-editor";

/**
 * A department drive's recruitment, for its department admin: the counts by
 * configured stage, the active pipeline, and how to change it.
 *
 * A Super Admin drive's stages are the Super Admin's: the department admin
 * reviews them and proposes changes, with a reason, that wait for approval.
 * A department's own drive is edited directly until it is published, then
 * the same way. The panel never activates anything itself, and the server
 * enforces the same rule regardless of what this component shows.
 */
export function RecruitmentPipelinePanel({
  driveId,
  recruitment,
}: {
  driveId: string;
  recruitment: DriveRecruitment;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [drafts, setDrafts] = useState<StageDraft[]>([]);
  const [reason, setReason] = useState("");

  const { counts, activeVersion, plannedStages } = recruitment;
  // Proposal mode: the change waits for the Super Admin.
  const locked = recruitment.requiresApproval;
  const shownStages = activeVersion?.stages ?? plannedStages ?? [];
  const pending = recruitment.requests.find((request) => request.status === "PENDING");

  const startEditing = () => {
    setDrafts(
      toStageDrafts(
        shownStages.length > 0
          ? shownStages
          : [
              { name: "Application", stageType: "APPLICATION" },
              { name: "Offer", stageType: "OFFER" },
            ]
      )
    );
    setReason("");
    setEditing(true);
  };

  const submit = () =>
    startTransition(async () => {
      const stages = fromStageDrafts(drafts);
      const result = locked
        ? await proposePipelineChange({ driveId, stages, reason })
        : await saveDraftPipeline({ driveId, stages });

      if (!result.success) {
        toast({
          title: locked ? "Could not submit the proposal" : "Could not save the pipeline",
          description: [result.error, ...(result.errors ?? [])].join(" "),
          variant: "destructive",
        });
        return;
      }
      toast({
        title: locked ? "Proposal sent for approval" : "Pipeline saved",
        description: locked ? "It takes effect only once the Super Admin approves it." : undefined,
      });
      setEditing(false);
      router.refresh();
    });

  const valid = validatePipelineStages(fromStageDrafts(drafts)).ok;
  const details = new Map(shownStages.map((stage) => [stage.id, stage]));
  // Before anyone applies there are no counts yet: list the stages with zeros.
  const rows: StageCount[] =
    counts.byStage.length > 0
      ? counts.byStage
      : shownStages.map((stage) => ({
          stageId: stage.id,
          name: stage.name,
          stageType: stage.stageType,
          version: null,
          active: true,
          inProgress: 0,
          selected: 0,
          rejected: 0,
        }));
  const stageMeta = (row: StageCount) => {
    const stage = row.stageId ? details.get(row.stageId) : undefined;
    return [
      !row.stageType ? "Not mapped" : STAGE_TYPE_LABELS[row.stageType] === row.name ? null : STAGE_TYPE_LABELS[row.stageType],
      stage?.scheduledAt
        ? new Date(stage.scheduledAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
        : null,
      stage?.location ?? null,
      stage && !stage.isEnabled ? "inactive" : null,
      stage && !stage.visibleToStudents ? "hidden from students" : null,
    ]
      .filter(Boolean)
      .join(" · ");
  };

  return (
    <DashGrid>
      <Panel
        span={8}
        title={editing ? (locked ? "Propose a change" : "Edit the stages") : "Stages"}
        info="Applicants move between stages only through promotion rounds on the Applications tab."
        figure={editing ? undefined : String(rows.length)}
      >
        {editing ? (
          <div style={{ display: "grid", gap: 10 }}>
            <PipelineEditor drafts={drafts} onChange={setDrafts} />
            {locked && (
              <textarea
                className="input"
                rows={2}
                value={reason}
                maxLength={1000}
                placeholder="Why this change is needed (required, the Super Admin sees this)"
                aria-label="Reason for the change"
                onChange={(e) => setReason(e.target.value)}
              />
            )}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={isPending || !valid || (locked && reason.trim().length < 5)}
                onClick={submit}
              >
                {isPending ? "Saving…" : locked ? "Submit for approval" : "Save pipeline"}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={isPending} onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : rows.length === 0 ? (
          <div className="dt-empty">
            <strong>No stages yet</strong>
            <span className="text-muted">Add the rounds this drive runs, from application to offer.</span>
          </div>
        ) : (
          <div className="table-wrap dt-table-wrap">
            <table className="dt-table">
              <thead>
                <tr>
                  <th>Stage</th>
                  <th className="is-num">In progress</th>
                  <th className="is-num">Selected</th>
                  <th className="is-num">Not selected</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={row.stageId ?? "unmapped"}>
                    <td>
                      <span className="dt-person">
                        <span className="drv-step-num" aria-hidden>
                          {index + 1}
                        </span>
                        <span className="dt-person-text">
                          <span className="dt-name">
                            {row.name}
                            {!row.active && row.version !== null && (
                              <span className="badge badge-gray" style={{ marginLeft: 6 }}>
                                v{row.version}
                              </span>
                            )}
                          </span>
                          <span className="dt-meta">{stageMeta(row)}</span>
                        </span>
                      </span>
                    </td>
                    <td className="is-num">{row.inProgress}</td>
                    <td className="is-num">{row.selected}</td>
                    <td className="is-num">{row.rejected}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="dash-panel drv-side" data-span="4">
        <section className="card drv-side-card">
          <div className="dash-panel-head">
            <h2 className="dash-panel-title">Pipeline</h2>
            <span className="badge badge-gray">{activeVersion ? `Version ${activeVersion.version}` : "Not started"}</span>
          </div>
          <p className="drv-lock-note">
            {locked ? <Lock size={14} aria-hidden /> : <Pencil size={14} aria-hidden />}
            {locked ? "Changes need Super Admin approval." : "Not published yet: edit it directly."}
          </p>
          {!activeVersion && (
            <p className="text-muted" style={{ fontSize: 12, margin: 0 }}>
              These stages become version 1 when the drive is published.
            </p>
          )}
          {!editing && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ justifySelf: "start" }}
              disabled={Boolean(pending)}
              onClick={startEditing}
              title={pending ? "A proposal is already waiting for approval" : undefined}
            >
              {locked ? "Propose a change" : "Edit pipeline"}
            </button>
          )}
          {pending && (
            <div className="drv-pending" role="status">
              <Clock size={14} aria-hidden />
              <span>
                Proposal by {pending.requestedBy} on {new Date(pending.createdAt).toLocaleDateString("en-IN")} is waiting for the
                Super Admin: “{pending.reason}”. The current pipeline stays until it is approved.
              </span>
            </div>
          )}
        </section>

        {(recruitment.versions.length > 0 || recruitment.requests.length > 0) && (
          <section className="card drv-side-card">
            <h2 className="dash-panel-title">History</h2>
            <ul className="drv-history">
              {recruitment.versions.map((version) => (
                <li key={version.id}>
                  <span className="drv-history-title">
                    Version {version.version} <span className="text-muted">· {version.status.toLowerCase()}</span>
                  </span>
                  <span className="dt-meta">
                    {new Date(version.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    {version.createdBy ? ` · ${version.createdBy}` : ""}
                    {version.note ? ` · ${version.note}` : ""}
                  </span>
                </li>
              ))}
              {recruitment.requests.map((request) => (
                <li key={request.id}>
                  <span className="drv-history-title">
                    Change request <span className="text-muted">· {request.status.toLowerCase()}</span>
                  </span>
                  <span className="dt-meta">
                    By {request.requestedBy}
                    {request.reviewNote ? ` · ${request.reviewNote}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </DashGrid>
  );
}
