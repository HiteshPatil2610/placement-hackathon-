"use client";

import { useState } from "react";
import type { ForecastReviewItem } from "../data/part3-sample";

/**
 * Roadmap 3.7: predictive placement analytics. Only aggregate forecast
 * ranges are shown, with the model card (target, window, baseline,
 * calibration, limitations). A private review queue lists *groups* with the
 * factors behind them; officers decide any outreach. No student is labelled
 * by the model, and nothing here changes eligibility, status or
 * notifications.
 */

interface ForecastRow { department: string; eligible: number; placedSoFar: number; low: number; high: number; coverage: string }
interface ModelCard {
  target: string; window: string; model: string; baseline: string;
  results: { metric: string; model: string; baseline: string }[];
  fairness: string; limitations: string[];
}

export function PlacementForecast({ rows, card, queue }: { rows: ForecastRow[]; card: ModelCard; queue: ForecastReviewItem[] }) {
  const [items, setItems] = useState(queue);

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div className="card" role="status" style={{ borderLeft: "3px solid var(--red)", fontSize: 13 }}>
        <strong>Pilot blocked:</strong> {card.fairness}. Forecasts are visible to the TPO only until the review passes.
      </div>

      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>Expected placements by end of season</h2>
        <div style={{ display: "grid", gap: 12 }}>
          {rows.map((row) => {
            const scale = (value: number) => `${(value / row.eligible) * 100}%`;
            return (
              <div key={row.department} style={{ display: "grid", gridTemplateColumns: "60px 1fr 170px", gap: 10, alignItems: "center", fontSize: 12 }}>
                <strong>{row.department}</strong>
                <div style={{ position: "relative", height: 16, borderRadius: 8, background: "var(--surface-1)" }} role="img"
                  aria-label={`${row.placedSoFar} placed so far; forecast ${row.low} to ${row.high} of ${row.eligible}`}>
                  <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: scale(row.placedSoFar), background: "var(--teal)", borderRadius: 8 }} />
                  <span style={{ position: "absolute", left: scale(row.low), width: `calc(${scale(row.high)} - ${scale(row.low)})`, top: -3, bottom: -3, border: "2px solid var(--accent)", borderRadius: 6, background: "var(--accent-light)", opacity: 0.85 }} />
                </div>
                <span>
                  {row.low}–{row.high} of {row.eligible} <span style={{ color: "var(--text-muted)" }}>({row.placedSoFar} so far)</span>
                  <div style={{ fontSize: 10, color: "var(--text-muted)" }}>{row.coverage}</div>
                </span>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 14, marginTop: 10, fontSize: 11, color: "var(--text-secondary)" }}>
          <span><span style={{ display: "inline-block", width: 10, height: 10, background: "var(--teal)", borderRadius: 2 }} /> Placed so far</span>
          <span><span style={{ display: "inline-block", width: 10, height: 10, border: "2px solid var(--accent)", borderRadius: 2 }} /> 80% forecast range</span>
        </div>
      </section>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
        <section className="card" style={{ fontSize: 13, display: "grid", gap: 8 }}>
          <h2 className="section-title" style={{ margin: 0 }}>Model card</h2>
          <div><strong>Predicts:</strong> {card.target}</div>
          <div><strong>Data:</strong> {card.window}</div>
          <div><strong>Model:</strong> {card.model}</div>
          <div><strong>Compared with:</strong> {card.baseline}</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Held-out test</th><th>Model</th><th>Baseline</th></tr></thead>
              <tbody>{card.results.map((result) => <tr key={result.metric}><td>{result.metric}</td><td>{result.model}</td><td>{result.baseline}</td></tr>)}</tbody>
            </table>
          </div>
          <div><strong>Limitations:</strong><ul style={{ margin: "4px 0 0", paddingLeft: 18 }}>{card.limitations.map((item) => <li key={item}>{item}</li>)}</ul></div>
        </section>

        <section className="card" style={{ display: "grid", gap: 10 }}>
          <h2 className="section-title" style={{ margin: 0 }}>Review queue (groups, not students)</h2>
          {items.map((item) => (
            <div key={item.id} style={{ padding: 10, borderRadius: 10, border: "1px solid var(--border)", display: "grid", gap: 4, fontSize: 13 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <strong>{item.group}</strong>
                <span className="badge badge-gray">{item.size} students</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Factors: {item.factors.join(" · ")}</div>
              <div style={{ fontSize: 12 }}>Suggested: {item.suggestion}</div>
              {item.status === "OPEN" ? (
                <div style={{ display: "flex", gap: 6 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, status: "OUTREACH_PLANNED" } : row)))}>Plan outreach</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, status: "DISMISSED" } : row)))}>Dismiss</button>
                </div>
              ) : (
                <span className={`badge ${item.status === "OUTREACH_PLANNED" ? "badge-accent" : "badge-gray"}`} style={{ justifySelf: "start" }}>
                  {item.status === "OUTREACH_PLANNED" ? "Outreach planned by an officer" : "Dismissed"}
                </span>
              )}
            </div>
          ))}
          <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0 }}>Students are never told they are “at risk”; any contact is an ordinary offer of support from an officer.</p>
        </section>
      </div>
    </div>
  );
}
