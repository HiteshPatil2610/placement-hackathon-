"use client";

import { Check, Lock } from "lucide-react";
import {
  DEPARTMENT_DRIVE_STEPS,
  type DepartmentDriveReadiness,
  type DepartmentDriveStepId,
} from "../../domain/department-drive-readiness";

/**
 * The configuration steps, kept in view while a long step scrolls. Each
 * step's state comes from the server's readiness for the *saved*
 * configuration — the function publishing runs — so "complete" here means
 * complete as publishing will judge it:
 *
 *   ✓   complete
 *   !   has issues (listed on hover and at the top of the step)
 *   🔒  Publish, blocked until every other step is complete
 *   n   the current step is highlighted whatever its state
 */
export function DriveConfigStepper({
  current,
  readiness,
  onSelect,
}: {
  current: DepartmentDriveStepId;
  readiness: DepartmentDriveReadiness;
  onSelect: (step: DepartmentDriveStepId) => void;
}) {
  const byId = new Map(readiness.steps.map((step) => [step.id, step]));
  const contentSteps = readiness.steps.filter((step) => step.id !== "publish");
  const done = contentSteps.filter((step) => step.complete).length + (readiness.published ? 1 : 0);
  const blocking = readiness.issues.length;

  return (
    <nav className="drv-stepper" aria-label="Configuration steps">
      <div className="drv-stepper-title">Configuration</div>
      <ol>
        {DEPARTMENT_DRIVE_STEPS.map((entry, index) => {
          const state = byId.get(entry.id);
          const complete = Boolean(state?.complete);
          const isPublish = entry.id === "publish";
          const blocked = isPublish && !complete && !readiness.ready;
          const hasIssues = !complete && !isPublish && (state?.issues.length ?? 0) > 0;
          const stateText = complete
            ? isPublish
              ? "Published"
              : "Complete"
            : blocked
              ? "Blocked"
              : isPublish
                ? "Ready to publish"
                : hasIssues
                  ? `${state?.issues.length} to fix`
                  : "Not started";
          const className = [
            "drv-step",
            complete ? "drv-step-done" : "",
            hasIssues ? "drv-step-issue" : "",
            blocked ? "drv-step-blocked" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <li key={entry.id}>
              <button
                type="button"
                className={className}
                aria-current={entry.id === current ? "step" : undefined}
                title={state?.issues.join(" ") || undefined}
                onClick={() => onSelect(entry.id)}
              >
                <span className="drv-step-mark" aria-hidden>
                  {complete ? <Check size={13} /> : blocked ? <Lock size={11} /> : hasIssues ? "!" : index + 1}
                </span>
                <span>
                  {entry.label}
                  <span className="drv-step-state">{stateText}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="drv-stepper-foot">
        <strong>
          {done} / {DEPARTMENT_DRIVE_STEPS.length}
        </strong>{" "}
        steps complete
        {!readiness.published && (
          <div style={{ marginTop: 4 }}>
            {blocking === 0
              ? "Nothing is blocking publication."
              : `${blocking} item${blocking === 1 ? "" : "s"} blocking publication.`}
          </div>
        )}
      </div>
    </nav>
  );
}
