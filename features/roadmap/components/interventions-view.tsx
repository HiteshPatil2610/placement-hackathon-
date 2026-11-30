"use client";

import { useState } from "react";
import type { Intervention } from "../data/part3-sample";
import { formatIst } from "./preview-page";

/**
 * Roadmap 3.5: interventions (workshops, mentor groups, project sprints)
 * with participation, completion and the before/after change in verified
 * skills. Attribution stays descriptive: the page never claims an
 * intervention *caused* a change. Groups below the minimum size are
 * suppressed so a small cohort cannot identify a student.
 */

const MIN_GROUP = 5;

export function InterventionsView({
  initial,
  cohortGaps,
  officer,
}: {
  initial: Intervention[];
  cohortGaps: { skill: string; role: string; students: number; missing: number; claimedOnly: number }[];
  officer: string;
}) {
  const [items, setItems] = useState(initial);
  const [form, setForm] = useState({ name: "", kind: "Workshop" as Intervention["kind"], skill: cohortGaps[0]?.skill ?? "", size: "20" });

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Intervention</th><th>Dates</th><th>Assigned</th><th>Participated</th><th>Completed</th><th>Verified {"→"} after</th><th>Placed since</th></tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const small = item.assigned < MIN_GROUP;
                const pct = (n: number) => `${Math.round((n / item.assigned) * 100)}%`;
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{item.kind} · {item.targetSkill} · by {item.createdBy}</div>
                    </td>
                    <td style={{ fontSize: 12 }}>{formatIst(item.start)} – {formatIst(item.end)}</td>
                    <td>{item.assigned}</td>
                    {small ? (
                      <td colSpan={4} style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        Suppressed: fewer than {MIN_GROUP} students, so results could identify individuals.
                      </td>
                    ) : (
                      <>
                        <td>{item.participated} <span style={{ fontSize: 11, color: "var(--text-muted)" }}>({pct(item.participated)})</span></td>
                        <td>{item.end > new Date() ? <span className="badge badge-amber">in progress</span> : <>{item.completed} <span style={{ fontSize: 11, color: "var(--text-muted)" }}>({pct(item.completed)})</span></>}</td>
                        <td>
                          {item.followUpVerified === null ? (
                            <span style={{ color: "var(--text-muted)" }}>{item.baselineVerified} {"→"} not measured yet</span>
                          ) : (
                            <>
                              {item.baselineVerified} {"→"} <strong>{item.followUpVerified}</strong>
                              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>students with verified {item.targetSkill}</div>
                            </>
                          )}
                        </td>
                        <td>{item.placedAfter ?? <span style={{ color: "var(--text-muted)" }}>—</span>}</td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="on-navy" style={{ fontSize: 12, margin: "8px 0 0" }}>
          Changes are shown side by side, not as causes: other things also changed for these students over the same period.
        </p>
      </section>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Biggest cohort gaps</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Skill</th><th>Target role</th><th>Missing</th><th>Claimed only</th></tr></thead>
              <tbody>
                {cohortGaps.map((gap) => (
                  <tr key={`${gap.skill}-${gap.role}`}>
                    <td><strong>{gap.skill}</strong></td>
                    <td>{gap.role}</td>
                    <td>{gap.missing} / {gap.students}</td>
                    <td>{gap.claimedOnly}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 0 }}>Aggregate counts only; no student is named.</p>
        </section>

        <section className="card" style={{ display: "grid", gap: 8 }}>
          <h2 className="section-title" style={{ margin: 0 }}>Plan an intervention</h2>
          <input className="input" placeholder="Name, e.g. Power BI dashboards weekend" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} aria-label="Name" />
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 140px), 1fr))" }}>
            <select className="input" value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value as Intervention["kind"] })} aria-label="Type">
              <option>Workshop</option><option>Mentor group</option><option>Project sprint</option>
            </select>
            <select className="input" value={form.skill} onChange={(event) => setForm({ ...form, skill: event.target.value })} aria-label="Target skill">
              {[...new Set(cohortGaps.map((gap) => gap.skill))].map((skill) => <option key={skill}>{skill}</option>)}
            </select>
            <input className="input" type="number" min={1} value={form.size} onChange={(event) => setForm({ ...form, size: event.target.value })} aria-label="Cohort size" />
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ justifySelf: "start" }}
            disabled={!form.name.trim()}
            onClick={() => {
              const now = new Date();
              setItems((current) => [
                ...current,
                {
                  id: `iv-new-${current.length}`, name: form.name.trim(), kind: form.kind, createdBy: officer,
                  start: new Date(now.getTime() + 7 * 86_400_000), end: new Date(now.getTime() + 21 * 86_400_000),
                  assigned: Math.max(1, Number(form.size) || 1), participated: 0, completed: 0, targetSkill: form.skill,
                  baselineVerified: 0, followUpVerified: null, placedAfter: null,
                },
              ]);
              setForm({ ...form, name: "" });
            }}
          >
            Create &amp; assign cohort
          </button>
          <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0 }}>The baseline of verified skills is captured when the intervention starts.</p>
        </section>
      </div>
    </div>
  );
}
