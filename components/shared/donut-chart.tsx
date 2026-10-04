export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

/**
 * A plain donut chart for a proportion split (Phase 9, Item 20's
 * "pie/donut for proportion-based metrics"). Built with `conic-gradient`
 * rather than SVG arc math or a charting library — a CSS gradient is enough
 * for a handful of slices.
 */
export default function DonutChart({
  data,
  centerLabel,
}: {
  data: DonutSlice[];
  /** A word under the total in the middle (e.g. "students"). */
  centerLabel?: string;
}) {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  // A thin surface-coloured gap between slices, only when two or more
  // slices are actually drawn (a single full ring has no seam).
  const drawn = data.filter((d) => d.value > 0).length;
  const gap = drawn > 1 ? 1.6 : 0;
  let cursor = 0;
  const stops = data.flatMap((d) => {
    const start = total > 0 ? (cursor / total) * 360 : 0;
    cursor += d.value;
    const end = total > 0 ? (cursor / total) * 360 : 0;
    if (end - start <= 0) return [];
    const inner = Math.max(start, end - gap);
    return [`${d.color} ${start}deg ${inner}deg`, `var(--surface-2) ${inner}deg ${end}deg`];
  });

  const gradient =
    total > 0 ? `conic-gradient(${stops.join(", ")})` : "var(--surface-1)";

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 28, flexWrap: "wrap" }}>
      <div
        style={{
          width: 150,
          height: 150,
          borderRadius: "50%",
          background: gradient,
          flexShrink: 0,
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 24,
            borderRadius: "50%",
            background: "var(--surface-2)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            lineHeight: 1.1,
          }}
        >
          <span style={{ fontSize: 26, fontWeight: 500, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
            {total}
          </span>
          {centerLabel && (
            <span style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>{centerLabel}</span>
          )}
        </div>
      </div>
      <div style={{ display: "grid", gap: 10, flex: "1 1 180px" }}>
        {data.map((d) => (
          <div key={d.label} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <span
              style={{
                width: 12,
                height: 12,
                borderRadius: 3,
                background: d.color,
                display: "inline-block",
              }}
            />
            <span style={{ color: "var(--text-secondary)", flex: 1 }}>{d.label}</span>
            <strong style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)" }}>{d.value}</strong>
            {total > 0 && (
              <span style={{ color: "var(--text-muted)" }}>({Math.round((d.value / total) * 100)}%)</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
