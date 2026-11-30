"use client";

import { useState } from "react";
import { computeSkillGaps, type GapStatus, type StudentSkillStatus } from "../domain/skill-gap";
import type { TargetRole } from "../data/part3-sample";
import { formatIst } from "./preview-page";

/**
 * Roadmap 3.3: pick a target role, see which requirements your *verified*
 * skills meet and why each gap is a gap, then work a prioritised path of
 * tasks that each produce reviewable evidence. Nothing here changes drive
 * eligibility.
 */

const STATUS_BADGE: Record<GapStatus, { className: string; label: string }> = {
  MET: { className: "badge-green", label: "Met (verified)" },
  CLAIMED: { className: "badge-amber", label: "Claimed — needs evidence" },
  MISSING: { className: "badge-red", label: "Missing" },
};

export function LearningPath({
  roles,
  skills,
  tasks,
}: {
  roles: TargetRole[];
  skills: StudentSkillStatus[];
  tasks: Record<string, { task: string; evidence: string; hours: number }>;
}) {
  const [roleId, setRoleId] = useState(roles[0]?.id ?? "");
  const [submitted, setSubmitted] = useState<Set<string>>(new Set());
  const role = roles.find((item) => item.id === roleId) ?? roles[0];
  const report = computeSkillGaps(role.requirements, skills);
  const totalHours = report.gaps.reduce((sum, gap) => sum + (tasks[gap.skill]?.hours ?? 0), 0);

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section className="card" style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
        <label style={{ fontSize: 13, display: "grid", gap: 4, minWidth: "min(100%, 280px)", flex: 1 }}>
          Target role
          <select className="input" value={roleId} onChange={(event) => setRoleId(event.target.value)}>
            {roles.map((item) => <option key={item.id} value={item.id}>{item.company} — {item.role}</option>)}
          </select>
        </label>
        <div style={{ textAlign: "center", minWidth: 140 }}>
          <div style={{ fontSize: 30, fontWeight: 500 }}>{report.readiness}%</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>of requirements met by verified skills (weighted)</div>
        </div>
        <div style={{ fontSize: 12, color: "var(--text-muted)", flexBasis: "100%" }}>
          Requirements from: {role.source}, snapshot {formatIst(role.snapshotDate)}.
        </div>
      </section>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Requirement by requirement</h2>
          {report.rows.map((row) => (
            <div key={row.skill} className="pref-row" style={{ alignItems: "flex-start", gap: 12 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>
                  {row.skill} <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{["", "nice to have", "important", "must have"][row.weight]}</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{row.explanation}</div>
              </div>
              <span className={`badge ${STATUS_BADGE[row.status].className}`} style={{ whiteSpace: "nowrap" }}>{STATUS_BADGE[row.status].label}</span>
            </div>
          ))}
        </section>

        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Your learning path</h2>
          <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 0 }}>
            {report.gaps.length === 0
              ? "No gaps for this role. Keep your evidence current."
              : `${report.gaps.length} step${report.gaps.length === 1 ? "" : "s"}, about ${totalHours} hours. Must-haves first. Each step ends in evidence your department reviews.`}
          </p>
          <ol style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 10 }}>
            {report.gaps.map((gap, index) => {
              const task = tasks[gap.skill];
              const done = submitted.has(`${role.id}:${gap.skill}`);
              return (
                <li key={gap.skill} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <span aria-hidden style={{ width: 24, height: 24, borderRadius: 12, flexShrink: 0, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 600, background: done ? "var(--teal)" : "var(--accent-light)", color: done ? "#fff" : "var(--accent)" }}>
                    {done ? "✓" : index + 1}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 500 }}>{gap.skill}</div>
                    <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>{task?.task ?? "Ask your mentor for a task for this skill."}</div>
                    {task && <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Evidence: {task.evidence} · ~{task.hours} h</div>}
                    {done ? (
                      <span className="badge badge-amber" style={{ fontSize: 11, marginTop: 4 }}>Evidence submitted — awaiting review</span>
                    ) : (
                      <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => setSubmitted(new Set(submitted).add(`${role.id}:${gap.skill}`))}>
                        Mark done &amp; submit evidence
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </div>
  );
}
