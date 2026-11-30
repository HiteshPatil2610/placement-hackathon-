import { ChartCard } from "@/components/charts";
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

// The pill stays one short word; the reason sits under it as a muted note.
const STATUS_LABEL: Record<MetricDefinition["status"], { label: string; note?: string }> = {
  APPROVED: { label: "Approved" },
  DRAFT: { label: "Draft", note: "Needs sign-off" },
  BLOCKED: { label: "Blocked", note: "Data not collected" },
};

// Validated categorical set (placed blue, green, amber) plus the
// de-emphasis grey for "not recorded"; legend and table view always shown.
const SEGMENTS = [
  { key: "placed", label: "Placed", color: "var(--viz-placed)" },
  { key: "higherStudies", label: "Higher studies", color: "var(--viz-cat-2)" },
  { key: "entrepreneurship", label: "Entrepreneurship", color: "var(--viz-cat-3)" },
  { key: "notRecorded", label: "Not recorded", color: "var(--viz-neutral)" },
] as const;

export function MetricDictionary({ metrics, outcomes }: { metrics: MetricDefinition[]; outcomes: DepartmentOutcome[] }) {
  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <ChartCard
        title="Graduate outcomes by department"
        note="Share of each graduating batch. Grey is students with no outcome recorded: shown as missing, never as unplaced."
        legend={SEGMENTS.map((segment) => ({ label: segment.label, color: segment.color }))}
        table={
          <table>
            <thead><tr><th>Department</th><th>Graduating</th>{SEGMENTS.map((segment) => <th key={segment.key}>{segment.label}</th>)}</tr></thead>
            <tbody>
              {outcomes.map((row) => (
                <tr key={row.department}>
                  <td>{row.department}</td><td>{row.graduating}</td>
                  {SEGMENTS.map((segment) => <td key={segment.key}>{row[segment.key]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        }
      >
        <div className="viz-rows">
          {outcomes.map((row) => (
            <div key={row.department} className="viz-row">
              <div className="viz-row-label">
                {row.department}
                <span className="viz-row-sub">{Math.round((row.notRecorded / row.graduating) * 100)}% not recorded of {row.graduating}</span>
              </div>
              <div
                className="viz-segments"
                style={{ height: 12 }}
                role="img"
                aria-label={SEGMENTS.map((segment) => `${segment.label} ${row[segment.key]}`).join(", ")}
              >
                {SEGMENTS.filter((segment) => row[segment.key] > 0).map((segment) => (
                  <span
                    key={segment.key}
                    className="viz-segment"
                    style={{ flex: `${row[segment.key]} 1 0`, background: segment.color, padding: 0 }}
                    data-tip={`${row.department} · ${segment.label}: ${row[segment.key]} (${Math.round((row[segment.key] / row.graduating) * 100)}%)`}
                    tabIndex={0}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </ChartCard>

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
                  <td>
                    <span className={`badge ${STATUS_BADGE[metric.status]}`}>{STATUS_LABEL[metric.status].label}</span>
                    {STATUS_LABEL[metric.status].note && (
                      <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4, whiteSpace: "nowrap" }}>{STATUS_LABEL[metric.status].note}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
