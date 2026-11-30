"use client";

import { useState } from "react";
import type { DraftQuestion } from "../data/part3-sample";

/**
 * Roadmap 3.4 / 3.8, staff side: question-set versions (immutable once an
 * attempt has used them) and AI-drafted interview questions that a person
 * must approve, edit or reject before they are published.
 */

export function QuestionBank({
  versions,
  drafts,
  reviewer,
}: {
  versions: { set: string; version: number; questions: number; status: string; usedBy: number; note: string }[];
  drafts: DraftQuestion[];
  reviewer: string;
}) {
  const [items, setItems] = useState(drafts);
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  const pending = items.filter((item) => item.status === "DRAFT").length;

  const decide = (id: string, status: DraftQuestion["status"], question?: string) =>
    setItems((current) => current.map((item) => (item.id === id ? { ...item, status, question: question ?? item.question } : item)));

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Question set</th><th>Version</th><th>Questions</th><th>Status</th><th>Attempts</th><th>Note</th></tr></thead>
            <tbody>
              {versions.map((version) => (
                <tr key={`${version.set}-${version.version}`}>
                  <td><strong>{version.set}</strong></td>
                  <td>v{version.version}</td>
                  <td>{version.questions}</td>
                  <td><span className={`badge ${version.status === "Published" ? "badge-green" : "badge-amber"}`}>{version.status}</span></td>
                  <td>{version.usedBy}</td>
                  <td style={{ fontSize: 12 }}>{version.note}{version.usedBy > 0 && " 🔒"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card" style={{ display: "grid", gap: 10 }}>
        <h2 className="section-title" style={{ margin: 0 }}>AI-drafted interview questions · {pending} to review</h2>
        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
          Drafts are proposals. Nothing reaches a student until a staff member approves it; your decision is recorded with the model and prompt version.
        </p>
        {items.map((item) => (
          <div key={item.id} style={{ padding: 12, borderRadius: 10, border: "1px solid var(--border)", display: "grid", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{item.role} · {item.model}</span>
              <span className={`badge ${item.status === "APPROVED" ? "badge-green" : item.status === "REJECTED" ? "badge-red" : "badge-purple"}`}>
                {item.status === "DRAFT" ? "AI draft" : item.status === "APPROVED" ? `Approved by ${reviewer}` : "Rejected"}
              </span>
            </div>
            {editing === item.id ? (
              <textarea className="input" rows={2} value={text} onChange={(event) => setText(event.target.value)} aria-label="Edit question" />
            ) : (
              <div style={{ fontSize: 14 }}>{item.question}</div>
            )}
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Why: {item.rationale}</div>
            {item.status === "DRAFT" && (
              <div style={{ display: "flex", gap: 8 }}>
                {editing === item.id ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => { decide(item.id, "APPROVED", text.trim() || item.question); setEditing(null); }}>Save &amp; approve</button>
                ) : (
                  <>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => decide(item.id, "APPROVED")}>Approve</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => { setEditing(item.id); setText(item.question); }}>Edit</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => decide(item.id, "REJECTED")}>Reject</button>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
