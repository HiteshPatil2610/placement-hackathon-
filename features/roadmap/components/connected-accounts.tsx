"use client";

import { useState } from "react";
import type { GithubRepo } from "../data/part3-sample";
import { formatIst } from "./preview-page";

/**
 * Roadmap 3.1: consent-based GitHub evidence. The flow is: read-only
 * connection, explicit consent for this one purpose, choose repositories,
 * sync metadata (never source code), and revoke at any time. Imported items
 * become *evidence awaiting review*, never verified skills by themselves.
 */

type Stage = "disconnected" | "consent" | "connected" | "revoked";

export function ConnectedAccounts({
  repos,
  handle,
  otherSources,
}: {
  repos: GithubRepo[];
  handle: string;
  otherSources: { id: string; name: string; status: string; note: string }[];
}) {
  const [stage, setStage] = useState<Stage>("disconnected");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(repos.filter((repo) => !repo.isPrivate && repo.suggestedSkills.length).map((repo) => repo.id)));
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [imported, setImported] = useState<{ repo: string; skills: string[] }[]>([]);

  function sync() {
    setSyncing(true);
    setTimeout(() => {
      setImported(repos.filter((repo) => selected.has(repo.id)).map((repo) => ({ repo: repo.name, skills: repo.suggestedSkills })));
      setLastSync(new Date());
      setSyncing(false);
    }, 900);
  }

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 460px), 1fr))", alignItems: "start" }}>
      <section className="card" style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <h2 className="section-title" style={{ margin: 0 }}>GitHub</h2>
          <span className={`badge ${stage === "connected" ? "badge-green" : stage === "revoked" ? "badge-red" : "badge-gray"}`}>
            {stage === "connected" ? `Connected as ${handle}` : stage === "revoked" ? "Access revoked" : "Not connected"}
          </span>
        </div>

        {(stage === "disconnected" || stage === "revoked") && (
          <>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}>
              {stage === "revoked"
                ? "Syncing has stopped. The token was revoked and imported metadata will be deleted within 30 days."
                : "Connect read-only to suggest skill evidence from your public repositories. Your code is never copied."}
            </p>
            <button type="button" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }} onClick={() => setStage("consent")}>
              Connect GitHub (read-only)
            </button>
          </>
        )}

        {stage === "consent" && (
          <div style={{ display: "grid", gap: 10, padding: 12, borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface-0)" }}>
            <strong style={{ fontSize: 14 }}>CampusHire will be able to:</strong>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, display: "grid", gap: 4 }}>
              <li>Read the names, languages, stars and your commit counts of repositories you choose</li>
              <li>Read nothing in private repositories unless you select them</li>
            </ul>
            <strong style={{ fontSize: 14 }}>It will not:</strong>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, display: "grid", gap: 4 }}>
              <li>Copy or store your source code, or write to any repository</li>
              <li>Mark a skill as verified: your department reviews every suggestion</li>
            </ul>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Purpose: “Import evidence from GitHub” · notice v1 · withdraw any time in Privacy &amp; Consent.</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setStage("connected")}>I agree, connect</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setStage("disconnected")}>Cancel</button>
            </div>
          </div>
        )}

        {stage === "connected" && (
          <>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Choose which repositories count as evidence.</div>
            <div className="table-wrap">
              <table>
                <thead><tr><th></th><th>Repository</th><th>Language</th><th>Your commits</th><th>Last push</th></tr></thead>
                <tbody>
                  {repos.map((repo) => (
                    <tr key={repo.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Include ${repo.name}`}
                          checked={selected.has(repo.id)}
                          onChange={() => setSelected((current) => {
                            const next = new Set(current);
                            if (next.has(repo.id)) next.delete(repo.id); else next.add(repo.id);
                            return next;
                          })}
                        />
                      </td>
                      <td>
                        {repo.name} {repo.isPrivate && <span className="badge badge-gray" style={{ fontSize: 10 }}>private</span>}
                        {repo.suggestedSkills.length > 0 && <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Suggests: {repo.suggestedSkills.join(", ")}</div>}
                      </td>
                      <td>{repo.language}</td>
                      <td>{repo.commitsByYou}</td>
                      <td>{formatIst(repo.lastPush)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={sync} disabled={syncing || selected.size === 0}>
                {syncing ? "Syncing…" : "Sync now"}
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  setStage("revoked");
                  setImported([]);
                  setLastSync(null);
                }}
              >
                Disconnect &amp; revoke access
              </button>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {lastSync ? `Last synced ${formatIst(lastSync, true)} · next automatic sync in 24 hours` : "Not synced yet"}
              </span>
            </div>
          </>
        )}
      </section>

      <div style={{ display: "grid", gap: 16 }}>
        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Imported evidence</h2>
          {imported.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>Nothing imported yet. Connect GitHub and sync.</p>
          ) : (
            imported.map((item) => (
              <div key={item.repo} className="activity-item">
                <span className="activity-dot" />
                <div style={{ flex: 1 }}>
                  <strong>{item.repo}</strong>
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    {item.skills.length ? `Suggested evidence for ${item.skills.join(", ")}` : "No skills suggested"} ·{" "}
                    <span className="badge badge-amber" style={{ fontSize: 10 }}>awaiting department review</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Other evidence sources</h2>
          {otherSources.map((source) => (
            <div key={source.id} className="pref-row" style={{ alignItems: "flex-start", gap: 12 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{source.name}</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{source.note}</div>
              </div>
              <span className={`badge ${source.status === "Available" ? "badge-green" : source.status === "Planned" ? "badge-gray" : "badge-amber"}`} style={{ whiteSpace: "nowrap" }}>
                {source.status}
              </span>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
