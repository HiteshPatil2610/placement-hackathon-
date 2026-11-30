"use client";

import { useState } from "react";
import {
  EVIDENCE_KIND_LABELS,
  SKILL_STATE_LABELS,
  SKILL_STATE_ORDER,
  daysUntilExpiry,
  skillState,
  type EvidenceKind,
  type SkillAssertion,
  type SkillState,
} from "../domain/skill-lifecycle";
import { formatIst } from "./preview-page";

/** Roadmap 2.1, student side: each skill's lifecycle and the evidence behind it. */

const STATE_BADGE: Record<SkillState, string> = {
  CLAIMED: "badge-gray",
  OBSERVED: "badge-purple",
  EVIDENCE_LINKED: "badge-accent",
  VERIFIED: "badge-green",
  EXPIRED: "badge-red",
};

export function SkillEvidenceView({ initial, now }: { initial: SkillAssertion[]; now: Date }) {
  const [assertions, setAssertions] = useState(initial);
  const [adding, setAdding] = useState<string | null>(null);
  const [kind, setKind] = useState<EvidenceKind>("CERTIFICATE");
  const [title, setTitle] = useState("");

  const counts = SKILL_STATE_ORDER.map((state) => ({
    state,
    count: assertions.filter((assertion) => skillState(assertion, now) === state).length,
  }));

  function addEvidence(skillName: string) {
    if (!title.trim()) return;
    setAssertions((current) =>
      current.map((assertion) =>
        assertion.skillName === skillName
          ? {
              ...assertion,
              evidence: [
                ...assertion.evidence,
                { id: `new-${Date.now()}`, kind, title: title.trim(), addedAt: new Date(), status: "ACTIVE" },
              ],
            }
          : assertion
      )
    );
    setAdding(null);
    setTitle("");
  }

  function removeEvidence(skillName: string, evidenceId: string) {
    setAssertions((current) =>
      current.map((assertion) =>
        assertion.skillName === skillName
          ? {
              ...assertion,
              evidence: assertion.evidence.map((item) =>
                item.id === evidenceId ? { ...item, status: "DELETED" as const } : item
              ),
            }
          : assertion
      )
    );
  }

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div className="card" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {counts.map(({ state, count }, index) => (
          <span key={state} style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span className={`badge ${STATE_BADGE[state]}`}>
              {SKILL_STATE_LABELS[state]} · {count}
            </span>
            {index < counts.length - 1 && <span style={{ color: "var(--text-muted)" }}>→</span>}
          </span>
        ))}
        <span style={{ fontSize: 12, color: "var(--text-muted)", marginLeft: "auto" }}>
          Only <strong>Verified</strong> skills count as verified for recruiters and skill-gap reports.
        </span>
      </div>

      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 380px), 1fr))" }}>
        {assertions.map((assertion) => {
          const state = skillState(assertion, now);
          const expiresIn = daysUntilExpiry(assertion, now);
          const evidence = assertion.evidence.filter((item) => item.status === "ACTIVE");
          const stepIndex = SKILL_STATE_ORDER.indexOf(state);
          return (
            <section key={assertion.skillName} className="card" style={{ display: "grid", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                <h2 className="section-title" style={{ margin: 0 }}>{assertion.skillName}</h2>
                <span className={`badge ${STATE_BADGE[state]}`}>{SKILL_STATE_LABELS[state]}</span>
              </div>

              <div style={{ display: "flex", gap: 4 }} aria-hidden>
                {SKILL_STATE_ORDER.slice(0, 4).map((step, index) => (
                  <span
                    key={step}
                    title={SKILL_STATE_LABELS[step]}
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 2,
                      background: state === "EXPIRED" ? "var(--red)" : index <= stepIndex ? "var(--accent)" : "var(--border)",
                    }}
                  />
                ))}
              </div>

              {assertion.verification && state !== "EVIDENCE_LINKED" && state !== "CLAIMED" && state !== "OBSERVED" && (
                <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  {state === "EXPIRED" ? "Verification lapsed on " : "Verified by "}
                  {state === "EXPIRED"
                    ? `${formatIst(assertion.verification.expiresAt!)}. Add fresh evidence to be re-verified.`
                    : `${assertion.verification.verifier} · ${assertion.verification.method} · ${assertion.verification.confidence.toLowerCase()} confidence`}
                  {state === "VERIFIED" && (
                    <div style={{ color: "var(--text-muted)" }}>
                      “{assertion.verification.rationale}”
                      {expiresIn !== null && (
                        <span style={{ color: expiresIn <= 30 ? "var(--amber)" : undefined }}>
                          {" "}· recheck in {expiresIn} day{expiresIn === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
              {state === "CLAIMED" && (
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Self-reported. Add evidence so your department can verify it.</div>
              )}
              {state === "OBSERVED" && (
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Seen in your projects, but no evidence is linked yet.</div>
              )}
              {state === "EVIDENCE_LINKED" && (
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Evidence linked. Waiting for your department to review it.</div>
              )}

              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 6 }}>
                {evidence.map((item) => (
                  <li key={item.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
                    <span className="badge badge-gray" style={{ fontSize: 10 }}>{EVIDENCE_KIND_LABELS[item.kind]}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>{item.title}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => removeEvidence(assertion.skillName, item.id)}
                      aria-label={`Remove evidence ${item.title}`}
                    >
                      Remove
                    </button>
                  </li>
                ))}
                {evidence.length === 0 && <li style={{ fontSize: 12, color: "var(--text-muted)" }}>No evidence linked.</li>}
              </ul>

              {adding === assertion.skillName ? (
                <form
                  style={{ display: "grid", gap: 8 }}
                  onSubmit={(event) => {
                    event.preventDefault();
                    addEvidence(assertion.skillName);
                  }}
                >
                  <select className="input" value={kind} onChange={(event) => setKind(event.target.value as EvidenceKind)} aria-label="Evidence type">
                    {Object.entries(EVIDENCE_KIND_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                  <input
                    className="input"
                    placeholder="What is it? e.g. AWS Cloud Practitioner certificate"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    aria-label="Evidence description"
                  />
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="submit" className="btn btn-primary btn-sm">Link evidence</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setAdding(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setAdding(assertion.skillName)} style={{ justifySelf: "start" }}>
                  + Add evidence
                </button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
