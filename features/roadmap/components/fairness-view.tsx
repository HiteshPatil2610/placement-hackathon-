"use client";

import { useState } from "react";
import { disparityCheck, groupRates, type GroupCount } from "../domain/cohort-stats";

/**
 * Roadmap 3.11: fairness monitoring under institution-approved governance.
 * Aggregate selection rates per approved group with sample size and a 95%
 * interval; small groups suppressed; a ratio below the threshold opens a
 * human review case. A flag is a prompt to investigate — never proof of
 * bias, and never an automatic change to any student's result.
 */

interface Governance { approvedGroups: string[]; metric: string; minimumCell: number; threshold: string; retention: string; owner: string }

export function FairnessView({ counts, governance }: { counts: Record<string, Record<string, GroupCount[]>>; governance: Governance }) {
  const stages = Object.keys(counts);
  const [stage, setStage] = useState(stages[0]);
  const [dimension, setDimension] = useState(governance.approvedGroups[0]);
  const [cases, setCases] = useState<{ key: string; note: string }[]>([]);
  const [note, setNote] = useState("");

  const rates = groupRates(counts[stage][dimension], governance.minimumCell);
  const check = disparityCheck(rates);
  const caseKey = `${stage} · ${dimension}`;
  const openCase = cases.find((item) => item.key === caseKey);

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 460px), 1fr))", alignItems: "start" }}>
      <section className="card" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 200px), 1fr))" }}>
          <select className="input" value={stage} onChange={(event) => setStage(event.target.value)} aria-label="Stage">
            {stages.map((item) => <option key={item}>{item}</option>)}
          </select>
          <select className="input" value={dimension} onChange={(event) => setDimension(event.target.value)} aria-label="Group">
            {governance.approvedGroups.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Group</th><th>Applied (n)</th><th>Rate</th><th>95% interval</th></tr></thead>
            <tbody>
              {rates.map((rate) => (
                <tr key={rate.group}>
                  <td>
                    {rate.group}
                    {check.referenceGroup === rate.group && <span className="badge badge-gray" style={{ fontSize: 11, marginLeft: 4 }}>reference</span>}
                    {check.flagged.some((flag) => flag.group === rate.group) && <span className="badge badge-amber" style={{ fontSize: 11, marginLeft: 4 }}>review</span>}
                  </td>
                  <td>{rate.total}</td>
                  {rate.suppressed ? (
                    <td colSpan={2} style={{ fontSize: 12, color: "var(--text-muted)" }}>Suppressed (n &lt; {governance.minimumCell})</td>
                  ) : (
                    <>
                      <td>{rate.rate}%</td>
                      <td>
                        <div style={{ position: "relative", height: 10, width: 140, background: "var(--surface-1)", borderRadius: 5 }}>
                          <span style={{ position: "absolute", left: `${rate.low}%`, width: `${rate.high! - rate.low!}%`, top: 0, bottom: 0, background: "var(--accent-light)", border: "1px solid var(--accent)", borderRadius: 5 }} />
                          <span style={{ position: "absolute", left: `${rate.rate}%`, top: -2, bottom: -2, width: 2, background: "var(--accent)" }} />
                        </div>
                        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{rate.low}–{rate.high}%</span>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {check.flagged.length > 0 ? (
          <div style={{ padding: 10, borderRadius: 10, background: "var(--amber-light)", fontSize: 13, display: "grid", gap: 8 }}>
            <span>
              {check.flagged.map((flag) => `${flag.group}: ${flag.ratio} of the ${check.referenceGroup} rate`).join("; ")}. This is below the review threshold. It is a
              prompt to investigate, not a finding of bias, and changes no student&apos;s result.
            </span>
            {openCase ? (
              <span className="badge badge-accent" style={{ justifySelf: "start" }}>Review case open: “{openCase.note}”</span>
            ) : (
              <div style={{ display: "flex", gap: 6 }}>
                <input className="input" placeholder="First note for the reviewer" value={note} onChange={(event) => setNote(event.target.value)} aria-label="Review note" />
                <button type="button" className="btn btn-primary btn-sm" disabled={!note.trim()} onClick={() => { setCases([...cases, { key: caseKey, note: note.trim() }]); setNote(""); }}>Open review</button>
              </div>
            )}
          </div>
        ) : (
          <div style={{ fontSize: 13, color: "var(--teal)" }}>✓ No group is below the review threshold at this stage.</div>
        )}
      </section>

      <section className="card" style={{ fontSize: 13, display: "grid", gap: 6 }}>
        <h2 className="section-title" style={{ margin: 0 }}>Governance (approved)</h2>
        <div><strong>Groups monitored:</strong> {governance.approvedGroups.join("; ")}</div>
        <div><strong>Metric:</strong> {governance.metric}</div>
        <div><strong>Minimum group size:</strong> {governance.minimumCell}</div>
        <div><strong>Review trigger:</strong> {governance.threshold}</div>
        <div><strong>Retention:</strong> {governance.retention}</div>
        <div><strong>Owner:</strong> {governance.owner}</div>
        <p style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 0 }}>
          Group attributes are held in a restricted store, separate from recruiter views, and are never used in eligibility or selection.
        </p>
      </section>
    </div>
  );
}
