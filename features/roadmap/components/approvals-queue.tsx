"use client";

import { useState } from "react";
import { REVIEW_STATE_LABELS, decideReview, type ReviewAction, type ReviewState } from "../domain/review-workflow";
import type { ProposedAction } from "../data/part2-sample";
import { formatIst } from "./preview-page";

/**
 * Roadmap 2.7: proposals (from staff or an AI assistant) that would affect
 * candidates. Proposal, human decision and execution are three separate,
 * recorded steps; nothing runs until a permitted human approves it, and the
 * proposer can never approve their own proposal.
 */

const STATE_BADGE: Record<ReviewState, string> = {
  PROPOSED: "badge-amber",
  APPROVED: "badge-accent",
  REJECTED: "badge-red",
  RETURNED: "badge-purple",
  EXECUTED: "badge-green",
};

type Trail = { at: Date; text: string };

export function ApprovalsQueue({ initial, reviewer }: { initial: ProposedAction[]; reviewer: string }) {
  const [items, setItems] = useState(initial);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [trail, setTrail] = useState<Record<string, Trail[]>>(() =>
    Object.fromEntries(
      initial.map((item) => [
        item.id,
        [
          { at: item.proposedAt, text: `Proposed by ${item.proposedBy}${item.model ? ` (${item.model})` : ""}` },
          ...(item.decidedBy ? [{ at: item.proposedAt, text: `${REVIEW_STATE_LABELS[item.state]} by ${item.decidedBy}${item.reason ? `: “${item.reason}”` : ""}` }] : []),
        ],
      ])
    )
  );

  function act(item: ProposedAction, action: ReviewAction) {
    const reason = reasons[item.id];
    const decision = decideReview(item, action, { id: reviewer, mayReview: true }, reason);
    if (!decision.ok) {
      setErrors({ ...errors, [item.id]: decision.error });
      return;
    }
    setErrors({ ...errors, [item.id]: "" });
    const decidedBy = action === "execute" ? item.decidedBy : reviewer;
    setItems((current) => current.map((row) => (row.id === item.id ? { ...row, state: decision.next, decidedBy, reason: reason?.trim() || row.reason } : row)));
    setTrail({
      ...trail,
      [item.id]: [
        ...(trail[item.id] ?? []),
        {
          at: new Date(),
          text:
            action === "execute"
              ? `Carried out by ${reviewer} (approved by ${item.decidedBy})`
              : `${REVIEW_STATE_LABELS[decision.next]} by ${reviewer}${reason?.trim() ? `: “${reason.trim()}”` : ""}`,
        },
      ],
    });
  }

  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      {items.map((item) => (
        <section key={item.id} className="card" style={{ display: "grid", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
            <div>
              <h2 className="section-title" style={{ margin: 0 }}>{item.title}</h2>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {item.proposerKind === "AI_AGENT" ? (
                  <span className="badge badge-purple" style={{ fontSize: 11 }}>AI recommendation</span>
                ) : (
                  <span className="badge badge-gray" style={{ fontSize: 11 }}>Staff proposal</span>
                )}{" "}
                {item.proposedBy} · {formatIst(item.proposedAt)} · affects {item.affects}
              </div>
            </div>
            <span className={`badge ${STATE_BADGE[item.state]}`}>{REVIEW_STATE_LABELS[item.state]}</span>
          </div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{item.detail}</div>
          <div style={{ fontSize: 12 }}>
            <strong>Evidence:</strong> {item.evidence.join(" · ")}
          </div>

          {(item.state === "PROPOSED" || item.state === "APPROVED") && (
            <div style={{ display: "grid", gap: 8 }}>
              {item.state === "PROPOSED" && (
                <input className="input" placeholder="Reason (required to reject or return)" value={reasons[item.id] ?? ""} onChange={(event) => setReasons({ ...reasons, [item.id]: event.target.value })} aria-label="Reason" />
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {item.state === "PROPOSED" ? (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => act(item, "approve")}>Approve</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => act(item, "return")}>Return</button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => act(item, "reject")}>Reject</button>
                  </>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => act(item, "execute")}>Carry out now</button>
                )}
              </div>
              {errors[item.id] && <div role="alert" style={{ fontSize: 12, color: "var(--red)" }}>{errors[item.id]}</div>}
            </div>
          )}

          <details>
            <summary style={{ fontSize: 12, cursor: "pointer", color: "var(--accent)" }}>Audit trail</summary>
            <div style={{ marginTop: 6 }}>
              {(trail[item.id] ?? []).map((entry, index) => (
                <div key={index} className="activity-item">
                  <span className="activity-dot" />
                  <div style={{ flex: 1 }}>
                    {entry.text}
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{formatIst(entry.at, true)}</div>
                  </div>
                </div>
              ))}
            </div>
          </details>
        </section>
      ))}
    </div>
  );
}
