import { SkeletonLine } from "@/components/shared/skeletons";

/**
 * Placeholders shaped like the real dashboard, so each part can load on its
 * own without moving the page around: five KPI cards, the tab row and a page
 * of table rows.
 */

export function DriveKpiSkeleton() {
  return (
    <div className="drv-kpis" aria-hidden>
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="drv-kpi">
          <SkeletonLine height={10} width="55%" />
          <SkeletonLine height={24} width="35%" style={{ margin: "10px 0 6px" }} />
          <SkeletonLine height={10} width="70%" />
        </div>
      ))}
    </div>
  );
}

export function DriveListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading drives">
      <div className="drv-tabs" aria-hidden>
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} style={{ padding: "11px 14px" }}>
            <SkeletonLine height={12} width={70} />
          </div>
        ))}
      </div>
      <div className="table-wrap" aria-hidden>
        <div style={{ padding: "12px 18px", borderBottom: "1px solid var(--border)", background: "var(--surface-0)" }}>
          <SkeletonLine height={10} width="40%" />
        </div>
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 0.8fr 1fr 1fr 1fr 0.9fr 1.2fr 1.3fr",
              gap: 16,
              alignItems: "center",
              padding: "14px 18px",
              borderBottom: "1px solid var(--border)",
            }}
          >
            <div>
              <SkeletonLine height={13} width="70%" />
              <SkeletonLine height={10} width="45%" style={{ marginTop: 6 }} />
            </div>
            <SkeletonLine height={16} width={64} style={{ borderRadius: 999 }} />
            <SkeletonLine height={12} width="70%" />
            <SkeletonLine height={12} width="80%" />
            <SkeletonLine height={12} width="80%" />
            <SkeletonLine height={12} width="60%" />
            <SkeletonLine height={18} width={90} style={{ borderRadius: 999 }} />
            <SkeletonLine height={28} width="80%" style={{ justifySelf: "end", borderRadius: 8 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
