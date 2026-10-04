export interface BarChartDatum {
  label: string;
  value: number;
  color: string;
}

/**
 * A plain horizontal bar chart for comparing a handful of counts side by
 * side (Phase 9, Item 20's "bar for comparison"). No charting library: a
 * handful of bars is simpler as a few `<div>`s than as a new dependency.
 */
export default function BarChart({
  data,
  max: sharedMax,
  shareOf,
}: {
  data: BarChartDatum[];
  /** Scale against this instead of this chart's own largest value — so
   *  several charts side by side (one per department) stay comparable. */
  max?: number;
  /** When set, each row also shows its value as a % of this total. */
  shareOf?: number;
}) {
  const max = Math.max(1, sharedMax ?? 0, ...data.map((d) => d.value));

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {data.map((d) => (
        <div key={d.label}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: 8,
              fontSize: 13,
              marginBottom: 6,
            }}
          >
            <span style={{ color: "var(--text-secondary)", fontWeight: 500 }}>{d.label}</span>
            <span>
              <strong style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)" }}>{d.value}</strong>
              {shareOf !== undefined && shareOf > 0 && (
                <span style={{ marginLeft: 6, fontSize: 12, color: "var(--text-muted)" }}>
                  {Math.round((d.value / shareOf) * 100)}%
                </span>
              )}
            </span>
          </div>
          <div
            style={{
              height: 12,
              borderRadius: 4,
              background: "var(--surface-1)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${(d.value / max) * 100}%`,
                background: d.color,
                borderRadius: 4,
                transition: "width 0.3s ease",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
