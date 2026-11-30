"use client";

import { useState } from "react";
import { SKILL_STATE_LABELS, activeEvidence, skillState, type SkillAssertion, type SkillState } from "../domain/skill-lifecycle";
import { buildTaxonomyIndex, mapToTaxonomy, type TaxonomyEntry } from "../domain/skill-taxonomy";
import { formatIst } from "./preview-page";

/**
 * Roadmap 3.2: the verified skill graph. The student's skills are mapped to
 * the governed taxonomy and grouped by category; each node shows what
 * supports it. A portable credential lists only verified skills, and is a
 * preview until the institution chooses a trust and revocation model.
 */

const NODE_STYLE: Record<SkillState, { background: string; color: string; border: string }> = {
  VERIFIED: { background: "var(--teal)", color: "#fff", border: "var(--teal)" },
  EVIDENCE_LINKED: { background: "var(--accent-light)", color: "var(--accent)", border: "var(--accent)" },
  OBSERVED: { background: "var(--surface-1)", color: "var(--text-primary)", border: "var(--border-strong)" },
  CLAIMED: { background: "var(--surface-0)", color: "var(--text-secondary)", border: "var(--border)" },
  EXPIRED: { background: "var(--red-light)", color: "var(--red)", border: "var(--red)" },
};

export function SkillGraph({ assertions, taxonomy, now, studentName }: { assertions: SkillAssertion[]; taxonomy: TaxonomyEntry[]; now: Date; studentName: string }) {
  const index = buildTaxonomyIndex(taxonomy);
  const mapped = mapToTaxonomy(assertions.map((a) => a.skillName), index).map((match, i) => ({ ...match, assertion: assertions[i] }));
  const categories = [...new Set(taxonomy.map((entry) => entry.category))];
  const [open, setOpen] = useState<string | null>(mapped.find((m) => m.entry)?.input ?? null);
  const [credential, setCredential] = useState(false);
  const focus = mapped.find((m) => m.input === open);
  const verified = mapped.filter((m) => m.entry && skillState(m.assertion, now) === "VERIFIED");

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section className="card">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
          <h2 className="section-title" style={{ margin: 0 }}>Your skill graph</h2>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(["VERIFIED", "EVIDENCE_LINKED", "OBSERVED", "CLAIMED", "EXPIRED"] as SkillState[]).map((state) => (
              <span key={state} style={{ fontSize: 11, display: "inline-flex", gap: 4, alignItems: "center" }}>
                <span style={{ width: 10, height: 10, borderRadius: 5, background: NODE_STYLE[state].background, border: `1px solid ${NODE_STYLE[state].border}` }} />
                {SKILL_STATE_LABELS[state]}
              </span>
            ))}
          </div>
        </div>
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 170px), 1fr))" }}>
          {categories.map((category) => {
            const nodes = mapped.filter((m) => m.entry?.category === category);
            return (
              <div key={category} style={{ padding: 10, borderRadius: 10, background: "var(--surface-0)", border: "1px solid var(--border)", minHeight: 90 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", marginBottom: 8 }}>{category}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {nodes.map((node) => {
                    const state = skillState(node.assertion, now);
                    const style = NODE_STYLE[state];
                    const size = 1 + activeEvidence(node.assertion).length;
                    return (
                      <button
                        key={node.input}
                        type="button"
                        onClick={() => setOpen(node.input)}
                        aria-pressed={open === node.input}
                        title={`${node.entry!.name}: ${SKILL_STATE_LABELS[state]}`}
                        style={{
                          padding: `${4 + size * 2}px ${8 + size * 2}px`, borderRadius: 999, fontSize: 12, fontWeight: 500,
                          background: style.background, color: style.color, border: `1.5px solid ${style.border}`, cursor: "pointer",
                          outline: open === node.input ? "2px solid var(--accent)" : "none", outlineOffset: 2,
                        }}
                      >
                        {node.entry!.name}
                      </button>
                    );
                  })}
                  {nodes.length === 0 && <span style={{ fontSize: 11, color: "var(--text-muted)" }}>—</span>}
                </div>
              </div>
            );
          })}
        </div>
        {mapped.some((m) => !m.entry) && (
          <p style={{ fontSize: 12, color: "var(--amber)", margin: "10px 0 0" }}>
            Not in the taxonomy yet (sent to the placement cell to map): {mapped.filter((m) => !m.entry).map((m) => m.input).join(", ")}
          </p>
        )}
      </section>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>What supports it</h2>
          {focus?.entry ? (
            <div style={{ fontSize: 13, display: "grid", gap: 6 }}>
              <div>
                <strong>{focus.entry.name}</strong>{" "}
                <span className="badge badge-gray" style={{ fontSize: 10 }}>{SKILL_STATE_LABELS[skillState(focus.assertion, now)]}</span>
              </div>
              <div style={{ color: "var(--text-secondary)" }}>
                Taxonomy entry <code>{focus.entry.id}</code> (taxonomy v2025.3){focus.entry.aliases.length ? ` · also matches ${focus.entry.aliases.join(", ")}` : ""}
              </div>
              {activeEvidence(focus.assertion).map((item) => (
                <div key={item.id}>• {item.title} <span style={{ color: "var(--text-muted)" }}>({formatIst(item.addedAt)})</span></div>
              ))}
              {focus.assertion.verification ? (
                <div style={{ color: "var(--text-secondary)" }}>
                  Verified by {focus.assertion.verification.verifier} ({focus.assertion.verification.method}),{" "}
                  {focus.assertion.verification.confidence.toLowerCase()} confidence: “{focus.assertion.verification.rationale}”
                  {focus.assertion.verification.expiresAt && ` Recheck by ${formatIst(focus.assertion.verification.expiresAt)}.`}
                </div>
              ) : (
                <div style={{ color: "var(--text-muted)" }}>No verification yet.</div>
              )}
            </div>
          ) : (
            <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>Choose a skill in the graph.</p>
          )}
        </section>

        <section className="card" style={{ display: "grid", gap: 10 }}>
          <h2 className="section-title" style={{ margin: 0 }}>Portable credential</h2>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}>
            A signed record of your <strong>verified</strong> skills that you can share outside CampusHire. Claimed and expired skills are never included.
          </p>
          <button type="button" className="btn btn-outline btn-sm" style={{ justifySelf: "start" }} onClick={() => setCredential(!credential)}>
            {credential ? "Hide preview" : `Preview credential (${verified.length} verified skill${verified.length === 1 ? "" : "s"})`}
          </button>
          {credential && (
            <pre style={{ fontSize: 11, background: "var(--surface-0)", border: "1px solid var(--border)", borderRadius: 8, padding: 10, overflowX: "auto", margin: 0 }}>
{JSON.stringify(
  {
    type: "VerifiedSkillsCredential (preview)",
    issuer: "Sahyadri Institute of Technology — Training & Placement Cell",
    subject: studentName,
    issued: formatIst(now),
    skills: verified.map((m) => ({
      skill: m.entry!.name,
      taxonomyId: m.entry!.id,
      verifiedBy: m.assertion.verification?.verifier,
      expires: m.assertion.verification?.expiresAt ? formatIst(m.assertion.verification.expiresAt) : null,
    })),
    status: "Not issued: the institution has not chosen a signing and revocation model yet",
  },
  null,
  2
)}
            </pre>
          )}
        </section>
      </div>
    </div>
  );
}
