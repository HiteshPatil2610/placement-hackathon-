"use client";

import { useState } from "react";
import type { ReportPackVersion } from "../data/part2-sample";
import { formatIst } from "./preview-page";

/**
 * Roadmap 2.8: versioned accreditation report packs. Each generated version
 * records its template, period, departments, who generated it, data coverage
 * and sign-off, so an officer can reproduce it later from the same
 * parameters.
 */

export function AccreditationPacks({
  initial,
  templates,
  departments,
  officer,
}: {
  initial: ReportPackVersion[];
  templates: { id: string; label: string }[];
  departments: string[];
  officer: string;
}) {
  const [versions, setVersions] = useState(initial);
  const [template, setTemplate] = useState(templates[0]?.label ?? "");
  const [period, setPeriod] = useState("2026–27");
  const [scope, setScope] = useState("All");
  const [busy, setBusy] = useState(false);

  function generate() {
    setBusy(true);
    setTimeout(() => {
      setVersions((current) => [
        {
          id: `rp-${current.length + 1}`, template, period, departments: scope, generatedBy: officer, generatedAt: new Date(),
          coverage: "Placement 100% · Higher studies 38% · Package 90% (season in progress)", signedOff: null,
        },
        ...current,
      ]);
      setBusy(false);
    }, 700);
  }

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section className="card" style={{ display: "grid", gap: 10 }}>
        <h2 className="section-title" style={{ margin: 0 }}>Generate a report pack</h2>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))" }}>
          <select className="input" value={template} onChange={(event) => setTemplate(event.target.value)} aria-label="Template">
            {templates.map((item) => <option key={item.id}>{item.label}</option>)}
          </select>
          <select className="input" value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Period">
            <option>2026–27</option>
            <option>2025–26</option>
            <option>2024–25</option>
          </select>
          <select className="input" value={scope} onChange={(event) => setScope(event.target.value)} aria-label="Departments">
            <option>All</option>
            {departments.map((code) => <option key={code}>{code}</option>)}
          </select>
        </div>
        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
          Every figure comes from the approved metric dictionary. Missing outcomes are reported as missing, and packages are in INR LPA.
        </p>
        <button type="button" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }} onClick={generate} disabled={busy}>
          {busy ? "Generating…" : "Generate PDF + Excel pack"}
        </button>
      </section>

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Version</th><th>Template</th><th>Period</th><th>Departments</th><th>Generated</th><th>Data coverage</th><th>Sign-off</th></tr>
          </thead>
          <tbody>
            {versions.map((version, index) => (
              <tr key={version.id}>
                <td>v{versions.length - index}</td>
                <td>{version.template}</td>
                <td>{version.period}</td>
                <td>{version.departments}</td>
                <td>
                  {formatIst(version.generatedAt, true)}
                  <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{version.generatedBy}</div>
                </td>
                <td style={{ fontSize: 12 }}>{version.coverage}</td>
                <td>
                  {version.signedOff ? (
                    <span className="badge badge-green">{version.signedOff}</span>
                  ) : (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setVersions((current) => current.map((item) => (item.id === version.id ? { ...item, signedOff: "IQAC coordinator" } : item)))}>
                      Request sign-off
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
