import type { ReactNode } from "react";

/**
 * The chart kit (dataviz skill; CSS in globals.css "Data visualisation kit").
 *
 * Plain server-rendered markup, no chart library: every chart is a card with
 * a title, an optional legend, the marks, and a "Show as table" twin so no
 * value is reachable only by colour or by hovering. Tooltips come from each
 * mark's `data-tip` and appear on hover and on keyboard focus.
 *
 * Rules the kit enforces:
 *  - Magnitude is one hue (`--viz-stage-3`); the funnel is the ordinal ramp
 *    `--viz-stage-1..3`; colour never encodes rank.
 *  - Text wears text tokens, never the data colour.
 *  - A legend appears for two or more series; one series has none.
 */

export interface LegendEntry {
  label: string;
  color: string;
}

export function Legend({ entries }: { entries: LegendEntry[] }) {
  if (entries.length < 2) return null;
  return (
    <div className="viz-legend" aria-hidden>
      {entries.map((entry) => (
        <span key={entry.label} className="viz-legend-item">
          <span className="viz-swatch" style={{ background: entry.color }} />
          {entry.label}
        </span>
      ))}
    </div>
  );
}

export function ChartCard({
  title,
  note,
  legend,
  table,
  actions,
  children,
}: {
  title: string;
  note?: ReactNode;
  legend?: LegendEntry[];
  /** The same data as a table: the accessible twin of the chart. */
  table?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card viz-card">
      <div className="viz-card-head">
        <div>
          <h2 className="viz-card-title">{title}</h2>
          {note && <p className="viz-card-note">{note}</p>}
        </div>
        {actions}
      </div>
      {legend && <Legend entries={legend} />}
      {children}
      {table && (
        <details className="viz-table-toggle">
          <summary>Show as table</summary>
          <div className="table-wrap">{table}</div>
        </details>
      )}
    </section>
  );
}

export function StatTile({
  label,
  value,
  caption,
  meter,
  hero = false,
}: {
  label: string;
  value: string | number;
  caption?: ReactNode;
  /** 0–100: draws a meter under the value (a ratio against its whole). */
  meter?: number;
  hero?: boolean;
}) {
  return (
    <div className={`kpi-card viz-stat${hero ? " is-hero" : ""}`}>
      <span className="viz-stat-label">{label}</span>
      <span className="viz-stat-value">{value}</span>
      {meter !== undefined && (
        <div className="viz-meter" role="img" aria-label={`${Math.round(meter)}%`}>
          <span style={{ width: `${Math.min(100, Math.max(0, meter))}%` }} />
        </div>
      )}
      {caption && <span className="viz-stat-caption">{caption}</span>}
    </div>
  );
}

const pct = (value: number, max: number) => (max <= 0 ? 0 : Math.min(100, (value / max) * 100));

export interface RankedRow {
  key: string;
  label: string;
  sub?: string;
  value: number;
  /** What is printed at the bar's tip, e.g. "27%" or "3 offers". */
  valueLabel: ReactNode;
  tip: string;
}

/**
 * Ranked horizontal bars: one hue, largest first, the value at the tip, one
 * shared scale. An optional reference line (an average or a target) crosses
 * every row.
 */
export function RankedBars({
  rows,
  max,
  reference,
  color = "var(--viz-stage-3)",
  keepOrder = false,
}: {
  rows: RankedRow[];
  max?: number;
  reference?: { value: number; label: string };
  color?: string;
  keepOrder?: boolean;
}) {
  const ordered = keepOrder ? rows : [...rows].sort((a, b) => b.value - a.value);
  const scale = max ?? Math.max(1, ...ordered.map((row) => row.value), reference?.value ?? 0);
  return (
    <div className="viz-rows">
      {ordered.map((row) => (
        <div key={row.key} className="viz-row">
          <div className="viz-row-label">
            {row.label}
            {row.sub && <span className="viz-row-sub">{row.sub}</span>}
          </div>
          <div className="viz-bar-line">
            <div className="viz-bar-area">
              <span
                className={`viz-bar${row.value === 0 ? " is-zero" : ""}`}
                style={{ width: `${pct(row.value, scale)}%`, background: color }}
                data-tip={row.tip}
                tabIndex={0}
                aria-label={row.tip}
              />
              {reference && <span className="viz-ref" style={{ left: `${pct(reference.value, scale)}%` }} />}
            </div>
            <span className="viz-value">{row.valueLabel}</span>
          </div>
        </div>
      ))}
      {reference && (
        <div className="viz-row">
          <span />
          <span className="viz-ref-label">│ {reference.label}</span>
        </div>
      )}
    </div>
  );
}

export interface FunnelRow {
  key: string;
  label: string;
  sub?: string;
  /** One value per stage, first stage first (e.g. eligible, applied, placed). */
  values: number[];
}

export const FUNNEL_COLORS = ["var(--viz-stage-1)", "var(--viz-stage-2)", "var(--viz-stage-3)"];

/**
 * A funnel per row, on one shared scale so rows compare: each stage is a
 * thin bar in the ordinal blue ramp, with its count and its share of the
 * first stage at the tip.
 */
export function FunnelRows({ stages, rows }: { stages: string[]; rows: FunnelRow[] }) {
  const scale = Math.max(1, ...rows.map((row) => row.values[0] ?? 0));
  return (
    <div className="viz-rows">
      {rows.map((row) => {
        const base = row.values[0] ?? 0;
        return (
          <div key={row.key} className="viz-row">
            <div className="viz-row-label">
              {row.label}
              {row.sub && <span className="viz-row-sub">{row.sub}</span>}
            </div>
            <div className="viz-plot">
              {stages.map((stage, index) => {
                const value = row.values[index] ?? 0;
                const share = index > 0 && base > 0 ? ` · ${Math.round((value / base) * 100)}%` : "";
                return (
                  <div key={stage} className="viz-bar-line">
                    <div className="viz-bar-area" style={{ height: 10 }}>
                      <span
                        className={`viz-bar${value === 0 ? " is-zero" : ""}`}
                        style={{ width: `${pct(value, scale)}%`, background: FUNNEL_COLORS[index] ?? FUNNEL_COLORS[2] }}
                        data-tip={`${row.label} · ${stage}: ${value}${share}`}
                        tabIndex={0}
                        aria-label={`${row.label} ${stage}: ${value}${share}`}
                      />
                    </div>
                    <span className="viz-value" style={{ minWidth: 64 }}>
                      <strong>{value}</strong>
                      {share && <span>{share}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface Segment {
  label: string;
  value: number;
  color: string;
  /** Text colour inside the block: white on dark fills, near-black on light. */
  ink: "light" | "dark";
}

/** A tall segmented bar: one whole split into at most six parts, with a legend. */
export function SegmentedBar({ parts, unit = "" }: { parts: Segment[]; unit?: string }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const visible = parts.filter((part) => part.value > 0);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div
        className="viz-segments"
        role="img"
        aria-label={parts.map((part) => `${part.label} ${part.value}${unit}`).join(", ")}
      >
        {visible.map((part) => {
          const share = total > 0 ? (part.value / total) * 100 : 0;
          return (
            <span
              key={part.label}
              className="viz-segment"
              style={{
                flex: `${part.value} 1 0`,
                background: part.color,
                color: part.ink === "light" ? "#fff" : "#1a1a1a",
              }}
              data-tip={`${part.label}: ${part.value}${unit} (${Math.round(share)}%)`}
              tabIndex={0}
            >
              {share >= 12 ? `${Math.round(share)}%` : ""}
            </span>
          );
        })}
        {visible.length === 0 && <span className="viz-segment" style={{ flex: 1, background: "var(--viz-track)" }} />}
      </div>
      <div className="viz-legend">
        {parts.map((part) => (
          <span key={part.label} className="viz-legend-item">
            <span className="viz-swatch" style={{ background: part.color }} />
            {part.label} <strong style={{ color: "var(--text-primary)", fontWeight: 500 }}>{part.value}{unit}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

/** "12.50" (INR lakhs per annum, as text from Postgres) → "₹12.5 LPA". Formatting only, never arithmetic. */
export function formatLpa(text: string | null | undefined): string {
  if (!text) return "—";
  const trimmed = text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;
  return `₹${trimmed} LPA`;
}
