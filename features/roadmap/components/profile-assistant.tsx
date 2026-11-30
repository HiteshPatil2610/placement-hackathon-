"use client";

import { useState } from "react";
import Link from "next/link";

/**
 * Roadmap 3.8, student side: an AI-drafted profile summary. Every sentence
 * links to the profile data it came from, so the student can check it and
 * correct the source. The draft is a proposal, never a verified fact, and is
 * used nowhere until the student accepts it.
 */

export interface SummarySentence {
  text: string;
  sources: string[];
}

type Status = "draft" | "accepted" | "discarded";

export function ProfileAssistant({ sentences, model }: { sentences: SummarySentence[]; model: string }) {
  const [status, setStatus] = useState<Status>("draft");
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(sentences.map((sentence) => sentence.text).join(" "));
  const [active, setActive] = useState<number | null>(null);

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 440px), 1fr))", alignItems: "start" }}>
      <section className="card" style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2 className="section-title" style={{ margin: 0 }}>Profile summary</h2>
          <span className={`badge ${status === "accepted" ? "badge-green" : status === "discarded" ? "badge-gray" : "badge-purple"}`}>
            {status === "accepted" ? "Accepted by you" : status === "discarded" ? "Discarded" : "AI draft · not used yet"}
          </span>
        </div>
        {editing ? (
          <textarea className="input" rows={7} value={text} onChange={(event) => setText(event.target.value)} aria-label="Edit summary" />
        ) : status === "discarded" ? (
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>Draft discarded. Nothing was saved.</p>
        ) : text === sentences.map((sentence) => sentence.text).join(" ") ? (
          <p style={{ fontSize: 14, lineHeight: 1.7, margin: 0 }}>
            {sentences.map((sentence, index) => (
              <span
                key={index}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                tabIndex={0}
                style={{ background: active === index ? "var(--accent-light)" : undefined, borderRadius: 4, cursor: "help" }}
              >
                {sentence.text}{" "}
              </span>
            ))}
          </p>
        ) : (
          <p style={{ fontSize: 14, lineHeight: 1.7, margin: 0 }}>{text}</p>
        )}
        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Drafted by {model}. Hover a sentence to see where it came from.</div>
        {status === "draft" && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { setStatus("accepted"); setEditing(false); }}>Use this summary</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(!editing)}>{editing ? "Done editing" : "Edit"}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStatus("discarded")}>Discard</button>
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>Sources</h2>
        {sentences.map((sentence, index) => (
          <div key={index} className="activity-item" style={{ background: active === index ? "var(--surface-0)" : undefined }} onMouseEnter={() => setActive(index)}>
            <span className="activity-dot" />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12 }}>“{sentence.text}”</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>From: {sentence.sources.join(" · ")}</div>
            </div>
          </div>
        ))}
        <p style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 0 }}>
          Something wrong? <Link href="/student-dashboard/profile" style={{ color: "var(--accent)" }}>Correct it in your profile</Link>; the draft is rebuilt from your data.
          The AI never scores you and is never used in an eligibility or selection decision.
        </p>
      </section>
    </div>
  );
}
