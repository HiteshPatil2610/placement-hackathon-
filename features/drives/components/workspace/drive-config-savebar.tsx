"use client";

import { AlertCircle, CheckCircle2, Loader2, PencilLine } from "lucide-react";

/**
 * The bar under every configuration step: where the saved draft stands, and
 * the ways out — save and stay, save and move on, save and leave, or go back.
 * "Saved" is shown only after the server has answered; a failed save says so
 * and offers to try again.
 */

export type SaveState =
  | { kind: "idle" }
  | { kind: "dirty" }
  | { kind: "saving" }
  | { kind: "saved"; at: Date }
  | { kind: "error"; message: string };

function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  switch (state.kind) {
    case "saving":
      return (
        <span className="drv-save-state" role="status">
          <Loader2 size={14} aria-hidden /> Saving…
        </span>
      );
    case "saved":
      return (
        <span className="drv-save-state drv-save-state-ok" role="status">
          <CheckCircle2 size={14} aria-hidden /> Saved ✓ at{" "}
          {state.at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })} — you can leave
          and continue later
        </span>
      );
    case "error":
      return (
        <span className="drv-save-state drv-save-state-error" role="alert">
          <AlertCircle size={14} aria-hidden /> Save failed. Your changes were not saved. {state.message}
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ marginLeft: 6 }}
            onClick={onRetry}
          >
            Try Again
          </button>
        </span>
      );
    case "dirty":
      return (
        <span className="drv-save-state" role="status">
          <PencilLine size={14} aria-hidden /> Unsaved changes
        </span>
      );
    case "idle":
      return (
        <span className="drv-save-state" role="status">
          <CheckCircle2 size={14} aria-hidden /> Up to date
        </span>
      );
  }
}

export function DriveConfigSaveBar({
  state,
  canSave,
  onSave,
  onSaveAndExit,
  onBack,
  onNext,
  nextLabel,
}: {
  state: SaveState;
  /** False on steps with nothing of their own to save and no unsaved edits. */
  canSave: boolean;
  onSave: () => void;
  onSaveAndExit: () => void;
  onBack: (() => void) | null;
  onNext: (() => void) | null;
  nextLabel: string;
}) {
  const busy = state.kind === "saving";
  return (
    <div className="drv-stepbar">
      <SaveStatus state={state} onRetry={onSave} />
      <div className="drv-stepbar-actions">
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={onSaveAndExit}>
          {canSave ? "Save Draft & Exit" : "Exit"}
        </button>
        {onBack && (
          <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={onBack}>
            ← Back
          </button>
        )}
        {canSave && (
          <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={onSave}>
            {busy ? "Saving…" : "Save Draft"}
          </button>
        )}
        {onNext && (
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={onNext}>
            {nextLabel}
          </button>
        )}
      </div>
    </div>
  );
}
