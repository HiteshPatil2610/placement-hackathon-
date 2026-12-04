"use client";

import { PackageConfirmationForm } from '@/features/package-policy/components/package-confirmation-form';
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import {
  DEPARTMENT_EDITABLE_FIELDS,
  DEPARTMENT_EDITABLE_FIELD_LABELS,
  normalizeEditableFields,
  type DepartmentEditableField,
} from "../domain/drive-lifecycle";
import {
  saveMasterPipeline,
  setDepartmentEditPermissions,
} from "../actions/manage-master-drive";
import { masterPipelineStages } from "@/features/recruitment/domain/master-pipeline";
import { STAGE_TYPE_LABELS, validatePipelineStages } from "@/features/recruitment/domain/pipeline";
import {
  PipelineEditor,
  fromStageDrafts,
  toStageDrafts,
  type StageDraft,
} from "@/features/recruitment/components/pipeline-editor";
import type { MasterDriveStatus } from "@prisma/client";
import { Lock, Unlock } from "lucide-react";
import { Panel } from "@/components/charts/dashboard";

/**
 * The Super Admin's settings on an existing master drive: which details
 * departments may edit (LOCKED / EDITABLE), and the master recruitment
 * pipeline. Both are saved by audited server actions that re-validate
 * everything; nothing here is trusted.
 */
export function MasterDriveSettings({
  drive,
}: {
  drive: {
    id: string;
    lifecycleStatus: MasterDriveStatus;
    departmentEditableFields: string[];
    masterPipeline: string | null;
    selectionRounds: string;
  };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const frozen = drive.lifecycleStatus === "CANCELLED" || drive.lifecycleStatus === "ARCHIVED";

  const [editable, setEditable] = useState<DepartmentEditableField[]>(() =>
    normalizeEditableFields(drive.departmentEditableFields)
  );
  const permissionsDirty =
    normalizeEditableFields(editable).join() !==
    normalizeEditableFields(drive.departmentEditableFields).join();

  const current = masterPipelineStages(drive);
  const [editingPipeline, setEditingPipeline] = useState(false);
  const [drafts, setDrafts] = useState<StageDraft[]>([]);

  const report = (result: { success: boolean; error?: string; message?: string; errors?: string[] }, title: string) => {
    if (!result.success) {
      toast({
        title: "Could not save",
        description: [result.error, ...(result.errors ?? [])].filter(Boolean).join(" "),
        variant: "destructive",
      });
      return false;
    }
    toast({ title, description: result.message });
    router.refresh();
    return true;
  };

  const savePermissions = () =>
    startTransition(async () => {
      report(
        await setDepartmentEditPermissions({ driveId: drive.id, editableFields: editable }),
        "Permissions saved"
      );
    });

  const savePipeline = () =>
    startTransition(async () => {
      const ok = report(
        await saveMasterPipeline({ driveId: drive.id, stages: fromStageDrafts(drafts) }),
        "Recruitment stages saved"
      );
      if (ok) setEditingPipeline(false);
    });

  return (
    <div className="cd-stack">
      <Panel
        title="Recruitment stages"
        figure={editingPipeline ? undefined : String(current.length)}
        info="Every department's drive starts from these. Departments propose changes on the Pipeline Requests page. Saving here also updates departments that have not published and have not changed their stages."
        tools={
          !frozen && !editingPipeline ? (
            <button
              type="button"
              className="btn btn-outline btn-sm cd-tools-end"
              disabled={isPending}
              onClick={() => {
                setDrafts(toStageDrafts(current));
                setEditingPipeline(true);
              }}
            >
              Edit stages
            </button>
          ) : undefined
        }
      >
        {editingPipeline ? (
          <div style={{ display: "grid", gap: 10 }}>
            <PipelineEditor drafts={drafts} onChange={setDrafts} />
            <div className="cd-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={isPending || !validatePipelineStages(fromStageDrafts(drafts)).ok}
                onClick={savePipeline}
              >
                {isPending ? "Saving…" : "Save stages"}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={isPending} onClick={() => setEditingPipeline(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <ol className="cd-stages">
            {current.map((stage, index) => (
              <li key={stage.sortOrder} className={stage.isEnabled ? undefined : "is-off"}>
                <span className="drv-step-num">{index + 1}</span>
                <span className="cd-stage-text">
                  <span className="dt-name">{stage.name}</span>
                  <span className="dt-meta">
                    {[
                      STAGE_TYPE_LABELS[stage.stageType] === stage.name ? null : STAGE_TYPE_LABELS[stage.stageType],
                      stage.isEnabled ? null : "inactive",
                      stage.visibleToStudents ? null : "hidden from students",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <Panel
        title="What departments may change"
        figure={`${editable.length} of ${DEPARTMENT_EDITABLE_FIELDS.length}`}
        info="Locked details always show your value. Locking a detail a department already changed puts your value back on drives it has not published yet. Published drives never change."
        tools={
          !frozen ? (
            <button
              type="button"
              className="btn btn-primary btn-sm cd-tools-end"
              disabled={isPending || !permissionsDirty}
              onClick={savePermissions}
            >
              Save
            </button>
          ) : undefined
        }
      >
        <div className="cd-perms">
          {DEPARTMENT_EDITABLE_FIELDS.map((field) => {
            const isEditable = editable.includes(field);
            return (
              <label key={field} className={`cd-perm${isEditable ? " is-on" : ""}`}>
                <span className="cd-perm-name">{DEPARTMENT_EDITABLE_FIELD_LABELS[field]}</span>
                <span className="cd-perm-state">
                  {isEditable ? <Unlock size={13} aria-hidden /> : <Lock size={13} aria-hidden />}
                  {isEditable ? "Editable" : "Locked"}
                </span>
                <input
                  type="checkbox"
                  className="cd-switch"
                  role="switch"
                  checked={isEditable}
                  disabled={frozen || isPending}
                  aria-label={`${DEPARTMENT_EDITABLE_FIELD_LABELS[field]} editable by departments`}
                  onChange={(e) =>
                    setEditable((list) => (e.target.checked ? [...list, field] : list.filter((entry) => entry !== field)))
                  }
                />
              </label>
            );
          })}
        </div>
      </Panel>

      <Panel
        title="Annual package for upgrades"
        info="Confirm the annual INR CTC so placed students can use it for an upgrade. A changed package needs a new confirmation."
      >
        <PackageConfirmationForm kind="DRIVE" id={drive.id} />
      </Panel>
    </div>
  );
}
