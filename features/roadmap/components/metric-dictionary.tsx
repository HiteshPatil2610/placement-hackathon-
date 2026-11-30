import type { DepartmentOutcome, MetricDefinition } from "../data/part2-sample";

/**
 * Roadmap 2.4: the metric dictionary (each metric's formula, denominator,
 * population, window, source and owner) and cohort outcomes, where an
 * outcome that was not recorded is shown as *missing*, never folded into 0.
 */

const STATUS_BADGE: Record<MetricDefinition["status"], string> = {
  APPROVED: "badge-green",
  DRAFT: "badge-amber",
  BLOCKED: "badge-gray",
};

const STATUS_LABEL: Record<MetricDefinition["status"], string> = {
  APPROVED: "Approved",
  DRAFT: "Draft — needs sign-off",
  BLOCKED: "Blocked — data not collected",
};

const SEGMENTS = [
  { key: "placed", label: "Placed", color: "var(--teal)" },
  { key: "higherStudies", label: "Higher studies", color: "var(--accent)" },
  { key: "entrepreneurship", label: "Entrepreneurship", color: "var(--gold)" },
  { key: "notRecorded", label: "Not recorded", color: "var(--border-strong)" },
] as const;

export function MetricDictionary({ metrics, outcomes }: { metrics: MetricDefinition[]; outcomes: DepartmentOutcome[] }) {
  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>Graduate outcomes by department</h2>
        <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 0 }}>
          Share of the graduating batch. The grey part is students with no outcome recorded. It is shown as missing, not as unplaced.
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          {outcomes.map((row) => (
            <div key={row.department} style={{ display: "grid", gridTemplateColumns: "60px 1fr 130px", gap: 10, alignItems: "center", fontSize: 12 }}>
              <strong>{row.department}</strong>
              <div style={{ display: "flex", height: 14, borderRadius: 7, overflow: "hidden", background: "var(--surface-1)" }} role="img"
                aria-label={SEGMENTS.map((segment) => `${segment.label} ${row[segment.key]}`).join(", ")}>
                {SEGMENTS.map((segment) => (
                  <span key={segment.key} title={`${segment.label}: ${row[segment.key]}`}
                    style={{ width: `${(row[segment.key] / row.graduating) * 100}%`, background: segment.color }} />
                ))}
              </div>
              <span style={{ color: "var(--text-secondary)" }}>
                {Math.round((row.notRecorded / row.graduating) * 100)}% missing of {row.graduating}
              </span>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 10, fontSize: 11, color: "var(--text-secondary)" }}>
          {SEGMENTS.map((segment) => (
            <span key={segment.key} style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: segment.color }} /> {segment.label}
            </span>
          ))}
        </div>
      </section>

      <section>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Metric</th>
                <th>Formula</th>
                <th>Denominator / population</th>
                <th>Window</th>
                <th>Source</th>
                <th>Owner</th>
                <th>Data coverage</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {metrics.map((metric) => (
                <tr key={metric.name}>
                  <td><strong>{metric.name}</strong></td>
                  <td>{metric.formula}</td>
                  <td>
                    {metric.denominator}
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{metric.population}</div>
                  </td>
                  <td>{metric.window}</td>
                  <td style={{ fontSize: 12 }}>{metric.source}</td>
                  <td>{metric.owner}</td>
                  <td>{metric.coverage === null ? <span style={{ color: "var(--text-muted)" }}>Not collected</span> : `${metric.coverage}%`}</td>
                  <td><span className={`badge ${STATUS_BADGE[metric.status]}`}>{STATUS_LABEL[metric.status]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
