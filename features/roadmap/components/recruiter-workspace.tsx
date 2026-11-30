"use client";

import { useMemo, useState } from "react";
import { searchCandidates, type CandidateRecord, type SharedField } from "../domain/recruiter-search";

/**
 * Roadmap 3.9: recruiter organisations, their drive grants, and a "view as
 * recruiter" search. A recruiter sees only consenting applicants to drives
 * their organisation is granted, only the fields the college approved, and
 * filters on verified skills only, with a reason for every match. Revoking a
 * grant removes access immediately.
 */

interface Org {
  id: string;
  name: string;
  members: string[];
  grants: { driveId: string; drive: string; grantedBy: string; revokedAt: Date | null }[];
}

const FIELD_LABELS: Record<SharedField, string> = { name: "Name", department: "Department", cgpa: "CGPA", email: "Email", phone: "Phone" };

export function RecruiterWorkspace({ orgs, candidates, skillOptions }: { orgs: Org[]; candidates: CandidateRecord[]; skillOptions: string[] }) {
  const [state, setState] = useState(orgs);
  const [orgId, setOrgId] = useState(orgs[0]?.id ?? "");
  const [fields, setFields] = useState<SharedField[]>(["name", "department", "cgpa"]);
  const [skills, setSkills] = useState<string[]>([]);
  const org = state.find((item) => item.id === orgId)!;

  const results = useMemo(() => searchCandidates(candidates, org.grants, fields, skills), [candidates, org, fields, skills]);
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
      <section className="card" style={{ display: "grid", gap: 12 }}>
        <h2 className="section-title" style={{ margin: 0 }}>Recruiter organisations &amp; grants</h2>
        {state.map((item) => (
          <div key={item.id} style={{ padding: 10, borderRadius: 10, border: "1px solid var(--border)", display: "grid", gap: 6 }}>
            <strong style={{ fontSize: 14 }}>{item.name}</strong>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>Members: {item.members.join(", ")}</div>
            {item.grants.map((grant) => (
              <div key={grant.driveId} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 12 }}>
                <span>
                  Drive: {grant.drive} <span style={{ color: "var(--text-muted)" }}>· granted by {grant.grantedBy}</span>
                </span>
                {grant.revokedAt ? (
                  <span className="badge badge-red">revoked</span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      setState((current) =>
                        current.map((o) => (o.id === item.id ? { ...o, grants: o.grants.map((g) => (g.driveId === grant.driveId ? { ...g, revokedAt: new Date() } : g)) } : o))
                      )
                    }
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 12, marginBottom: 6 }}>Fields the college lets recruiters see</legend>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(Object.keys(FIELD_LABELS) as SharedField[]).map((field) => (
              <label key={field} className={`badge ${fields.includes(field) ? "badge-accent" : "badge-gray"}`} style={{ cursor: "pointer" }}>
                <input type="checkbox" className="sr-only" checked={fields.includes(field)} onChange={() => setFields(toggle(fields, field))} />
                {FIELD_LABELS[field]}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="card" style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h2 className="section-title" style={{ margin: 0 }}>View as recruiter</h2>
          <select className="input" style={{ width: "auto" }} value={orgId} onChange={(event) => setOrgId(event.target.value)} aria-label="Recruiter organisation">
            {state.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 12, marginBottom: 6 }}>Must have verified</legend>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {skillOptions.map((skill) => (
              <label key={skill} className={`badge ${skills.includes(skill) ? "badge-accent" : "badge-gray"}`} style={{ cursor: "pointer" }}>
                <input type="checkbox" className="sr-only" checked={skills.includes(skill)} onChange={() => setSkills(toggle(skills, skill))} />
                {skill}
              </label>
            ))}
          </div>
        </fieldset>
        {results.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>
            No candidates. {org.grants.every((grant) => grant.revokedAt) ? "This organisation has no active grant." : "Try fewer skills."}
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr>{fields.map((field) => <th key={field}>{FIELD_LABELS[field]}</th>)}<th>Verified skills</th><th>Why shown</th></tr></thead>
              <tbody>
                {results.map((result) => (
                  <tr key={result.id}>
                    {fields.map((field) => <td key={field}>{result.fields[field]}</td>)}
                    <td style={{ fontSize: 12 }}>{result.verifiedSkills.join(", ")}</td>
                    <td style={{ fontSize: 11, color: "var(--text-secondary)" }}>{result.reasons.join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p style={{ fontSize: 11, color: "var(--text-muted)", margin: 0 }}>
          Listed alphabetically: there is no hidden ranking. Students who did not consent to sharing never appear. Every view and export is audited.
        </p>
      </section>
    </div>
  );
}
