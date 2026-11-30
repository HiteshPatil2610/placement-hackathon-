"use client";

import { useState } from "react";
import type { DemandSignal } from "../data/part3-sample";
import { formatIst } from "./preview-page";

/**
 * Roadmap 3.6: the industry skill-gap profiler agent. It extracts skill
 * phrases from approved job descriptions and maps them to the taxonomy with
 * a confidence; officers approve, correct or reject each mapping before it
 * becomes guidance. Every signal shows its source and date. The agent never
 * touches eligibility or labels a student.
 */

const LOW_CONFIDENCE = 0.7;

export function SkillDemand({
  initial,
  taxonomyNames,
  trend,
  periods,
}: {
  initial: DemandSignal[];
  taxonomyNames: string[];
  trend: { skill: string; periods: number[] }[];
  periods: string[];
}) {
  const [signals, setSignals] = useState(initial);
  const max = Math.max(...trend.flatMap((row) => row.periods));
  const update = (id: string, patch: Partial<DemandSignal>) =>
    setSignals((current) => current.map((signal) => (signal.id === id ? { ...signal, ...patch } : signal)));

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section>
        <div className="on-navy" style={{ fontSize: 12, marginBottom: 8 }}>
          Last agent run: 6 approved JDs · extractor v0.5 · prompt r3 · raw JD text kept 90 days.
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Phrase found</th><th>Maps to</th><th>Confidence</th><th>Source</th><th>Decision</th></tr></thead>
            <tbody>
              {signals.map((signal) => (
                <tr key={signal.id}>
                  <td>“{signal.phrase}”<div style={{ fontSize: 11, color: "var(--text-muted)" }}>{signal.role}</div></td>
                  <td>
                    {signal.status === "PENDING" ? (
                      <select className="input" style={{ width: "auto" }} value={signal.mappedTo ?? ""} onChange={(event) => update(signal.id, { mappedTo: event.target.value || null })} aria-label="Taxonomy skill">
                        <option value="">Not mapped</option>
                        {taxonomyNames.map((name) => <option key={name}>{name}</option>)}
                      </select>
                    ) : (
                      signal.mappedTo ?? "—"
                    )}
                  </td>
                  <td>
                    {Math.round(signal.confidence * 100)}%
                    {signal.confidence < LOW_CONFIDENCE && <div><span className="badge badge-amber" style={{ fontSize: 11 }}>low — check</span></div>}
                  </td>
                  <td style={{ fontSize: 12 }}>{signal.source}<div style={{ color: "var(--text-muted)" }}>{formatIst(signal.sourceDate)}</div></td>
                  <td>
                    {signal.status === "PENDING" ? (
                      <div style={{ display: "flex", gap: 4 }}>
                        <button type="button" className="btn btn-primary btn-sm" disabled={!signal.mappedTo} onClick={() => update(signal.id, { status: "APPROVED" })}>Approve</button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => update(signal.id, { status: "REJECTED" })}>Reject</button>
                      </div>
                    ) : (
                      <span className={`badge ${signal.status === "APPROVED" ? "badge-green" : "badge-red"}`}>{signal.status.toLowerCase()}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>Demand over time (approved signals in JDs)</h2>
        <div style={{ display: "grid", gap: 8 }}>
          {trend.map((row) => (
            <div key={row.skill} style={{ display: "grid", gridTemplateColumns: "100px 1fr", gap: 10, alignItems: "end", fontSize: 12 }}>
              <strong>{row.skill}</strong>
              <div style={{ display: "flex", gap: 6, alignItems: "flex-end", height: 44 }}>
                {row.periods.map((value, index) => (
                  <div key={index} style={{ display: "grid", justifyItems: "center", gap: 2, flex: 1 }} title={`${periods[index]}: ${value}`}>
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{value}</span>
                    <span style={{ width: "100%", maxWidth: 70, height: Math.max(3, (value / max) * 30), borderRadius: 3, background: index === row.periods.length - 1 ? "var(--accent)" : "var(--border-strong)" }} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "100px 1fr", gap: 10, fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>
          <span />
          <div style={{ display: "flex", gap: 6 }}>{periods.map((period) => <span key={period} style={{ flex: 1, textAlign: "center" }}>{period}</span>)}</div>
        </div>
      </section>
    </div>
  );
}
