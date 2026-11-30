"use client";

import { useState } from "react";
import { REVIEW_STATE_LABELS, decideReview, type ReviewAction, type ReviewState } from "../domain/review-workflow";
import type { EligibilityAppeal } from "../data/part2-sample";
import { formatIst } from "./preview-page";

/**
 * Roadmap 2.3: eligibility appeals. A student asks for a review of one
 * criterion; a department reviewer sees the exact decision record (rule
 * revision, hash, inputs) and resolves it. An appeal never changes
 * eligibility itself — approving one refers the rule or the record for
 * correction through the normal channels.
 */

const STATE_BADGE: Record<ReviewState, string> = {
  PROPOSED: "badge-amber",
  APPROVED: "badge-green",
  REJECTED: "badge-red",
  RETURNED: "badge-purple",
  EXECUTED: "badge-gray",
};

// For students: a short pill, and the plain-language meaning under the title.
const STUDENT_STATE_TEXT: Record<ReviewState, { label: string; note: string }> = {
  PROPOSED: { label: "In review", note: "Waiting for your department to review it." },
  APPROVED: { label: "Upheld", note: "Referred for correction." },
  REJECTED: { label: "Not upheld", note: "Your department kept the original decision." },
  RETURNED: { label: "More info needed", note: "Your department asked for more information." },
  EXECUTED: { label: "Closed", note: "This review is closed." },
};

export function AppealsView({
  mode,
  initial,
  reviewer,
  driveOptions,
}: {
  mode: "student" | "admin";
  initial: EligibilityAppeal[];
  reviewer?: string;
  driveOptions?: string[];
}) {
  const [appeals, setAppeals] = useState(initial);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ drive: driveOptions?.[0] ?? "", criterion: "", explanation: "" });

  function act(appeal: EligibilityAppeal, action: ReviewAction) {
    const reason = notes[appeal.id];
    const decision = decideReview(
      { state: appeal.state, proposedBy: appeal.studentName, decidedBy: appeal.reviewer },
      action,
      { id: reviewer ?? "reviewer", mayReview: true },
      reason
    );
    if (!decision.ok) {
      setErrors((current) => ({ ...current, [appeal.id]: decision.error }));
      return;
    }
    setErrors((current) => ({ ...current, [appeal.id]: "" }));
    setAppeals((current) =>
      current.map((item) =>
        item.id === appeal.id
          ? {
              ...item,
              state: decision.next,
              reviewer: reviewer ?? "Reviewer",
              resolution:
                reason?.trim() ||
                (action === "approve" ? "Upheld: referred to the rule owner for correction. Eligibility is re-checked once the rule or record is fixed." : null),
            }
          : item
      )
    );
  }

  const visible = mode === "student" ? appeals.filter((appeal) => appeal.id === "ap-1" || appeal.id.startsWith("new-")) : appeals;
  const open = appeals.filter((appeal) => appeal.state === "PROPOSED").length;

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      {mode === "student" && (
        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Request a review</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 0 }}>
            If you think an eligibility decision used the wrong rule or the wrong value, say which criterion and why. Your
            department sees the exact rules and values the decision used. A review can get a rule or your record corrected;
            it cannot make you eligible on its own.
          </p>
          <form
            style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))" }}
            onSubmit={(event) => {
              event.preventDefault();
              if (!form.criterion.trim() || !form.explanation.trim()) return;
              const now = new Date();
              setAppeals((current) => [
                {
                  id: `new-${now.getTime()}`, studentName: "You", rollNumber: "", drive: form.drive,
                  criterion: form.criterion.trim(), studentValue: "As on your profile", explanation: form.explanation.trim(),
                  submittedAt: now, state: "PROPOSED", reviewer: null, resolution: null,
                  decision: { policyRevision: "Current published rules", ruleHash: "—", evaluatedAt: now, inputs: {}, reasonCodes: [] },
                },
                ...current,
              ]);
              setForm((current) => ({ ...current, criterion: "", explanation: "" }));
            }}
          >
            <select className="input" value={form.drive} onChange={(event) => setForm({ ...form, drive: event.target.value })} aria-label="Drive">
              {(driveOptions ?? []).map((drive) => <option key={drive}>{drive}</option>)}
            </select>
            <input className="input" placeholder="Criterion, e.g. CGPA ≥ 8.0" value={form.criterion} onChange={(event) => setForm({ ...form, criterion: event.target.value })} aria-label="Criterion" />
            <textarea
              className="input"
              placeholder="Why do you think the decision is wrong?"
              value={form.explanation}
              onChange={(event) => setForm({ ...form, explanation: event.target.value })}
              aria-label="Explanation"
              rows={3}
              style={{ gridColumn: "1 / -1" }}
            />
            <button type="submit" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }}>Send for review</button>
          </form>
        </section>
      )}

      {mode === "admin" && (
        <div style={{ fontSize: 13 }} className="on-navy">
          {open} appeal{open === 1 ? "" : "s"} waiting for review. Decisions are recorded with your name and shown to the student in plain language.
        </div>
      )}

      {visible.map((appeal) => (
        <section key={appeal.id} className="card" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <div>
              <h2 className="section-title" style={{ margin: 0 }}>{appeal.drive}</h2>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {mode === "admin" ? `${appeal.studentName} · ${appeal.rollNumber} · ` : ""}submitted {formatIst(appeal.submittedAt)}
                {mode === "student" ? ` · ${STUDENT_STATE_TEXT[appeal.state].note}` : ""}
              </div>
            </div>
            <span className={`badge ${STATE_BADGE[appeal.state]}`}>
              {mode === "student" ? STUDENT_STATE_TEXT[appeal.state].label : REVIEW_STATE_LABELS[appeal.state]}
            </span>
          </div>

          <div style={{ fontSize: 13 }}>
            <strong>{appeal.criterion}</strong> <span style={{ color: "var(--text-secondary)" }}>· value used: {appeal.studentValue}</span>
            <p style={{ margin: "4px 0 0", color: "var(--text-secondary)" }}>“{appeal.explanation}”</p>
          </div>

          {mode === "admin" && (
            <details>
              <summary style={{ fontSize: 12, cursor: "pointer", color: "var(--accent)" }}>Decision record</summary>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", display: "grid", gap: 4, marginTop: 6 }}>
                <div>Rule revision: <strong>{appeal.decision.policyRevision}</strong> · rule set {appeal.decision.ruleHash}</div>
                <div>Evaluated {formatIst(appeal.decision.evaluatedAt, true)} · reason codes: {appeal.decision.reasonCodes.join(", ") || "—"}</div>
                <div>
                  Inputs:{" "}
                  {Object.entries(appeal.decision.inputs).map(([key, value]) => `${key} ${value}`).join(" · ") || "—"}
                </div>
              </div>
            </details>
          )}

          {appeal.resolution && (
            <div style={{ fontSize: 13, padding: "8px 12px", borderRadius: 8, background: "var(--surface-0)" }}>
              <strong>{appeal.reviewer}:</strong> {appeal.resolution}
            </div>
          )}

          {mode === "admin" && appeal.state === "PROPOSED" && (
            <div style={{ display: "grid", gap: 8 }}>
              <input
                className="input"
                placeholder="Reason for the student (required to reject or return)"
                value={notes[appeal.id] ?? ""}
                onChange={(event) => setNotes({ ...notes, [appeal.id]: event.target.value })}
                aria-label="Reason"
              />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => act(appeal, "approve")}>Uphold &amp; refer</button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => act(appeal, "return")}>Ask for more info</button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => act(appeal, "reject")}>Not upheld</button>
              </div>
              {errors[appeal.id] && <div role="alert" style={{ fontSize: 12, color: "var(--red)" }}>{errors[appeal.id]}</div>}
            </div>
          )}
        </section>
      ))}
      {visible.length === 0 && <div className="card" style={{ fontSize: 13 }}>No review requests yet.</div>}
    </div>
  );
}
