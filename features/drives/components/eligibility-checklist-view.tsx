import {
  PROVISIONAL_EXPLANATION,
  VERDICT_LABELS,
  type ChecklistStatus,
  type EligibilityChecklist,
} from "../domain/eligibility-checklist";

/**
 * The student's eligibility checklist for one drive: each criterion, their own
 * value, and what to do about anything not met or missing. Renders only what
 * `buildEligibilityChecklist` produced from the evaluator — it decides nothing.
 */

const STATUS_STYLE: Record<ChecklistStatus, { icon: string; color: string; label: string }> = {
  MET: { icon: "✓", color: "var(--teal)", label: "Met" },
  NOT_MET: { icon: "✗", color: "var(--red)", label: "Not met" },
  MISSING: { icon: "?", color: "var(--amber)", label: "Missing from your profile" },
};

const VERDICT_BADGE = {
  ELIGIBLE: "badge-green",
  PROVISIONAL: "badge-amber",
  NOT_ELIGIBLE: "badge-red",
} as const;

export function EligibilityChecklistView({
  checklist,
  children,
}: {
  checklist: EligibilityChecklist;
  /** Extra rows the page owns (department, application window). */
  children?: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span className={`badge ${VERDICT_BADGE[checklist.verdict]}`}>
          {VERDICT_LABELS[checklist.verdict]}
        </span>
        {checklist.verdict === "PROVISIONAL" && (
          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{PROVISIONAL_EXPLANATION}</span>
        )}
      </div>

      {checklist.rows.map((row) => {
        const style = STATUS_STYLE[row.status];
        return (
          <div key={row.key} style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <span aria-label={style.label} title={style.label} style={{ fontSize: 18, color: style.color, minWidth: 14 }}>
              {style.icon}
            </span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, color: "var(--text-primary)" }}>
                {row.description}
                {(row.actual !== null || row.status === "MISSING") && (
                  <span style={{ color: "var(--text-secondary)" }}>
                    {" · "}
                    {row.actual !== null ? `You: ${row.actual}` : "Not on record"}
                  </span>
                )}
              </div>
              {row.reason && (
                <div style={{ fontSize: 12, color: style.color, marginTop: 2 }}>{row.reason}</div>
              )}
            </div>
          </div>
        );
      })}

      {children}
    </div>
  );
}
