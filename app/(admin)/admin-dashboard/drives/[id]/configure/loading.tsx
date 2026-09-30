import { SkeletonLine } from "@/components/shared/skeletons";

/** The configuration workspace: header, stepper on the left, the step on the right. */
export default function Loading() {
  return (
    <div style={{ maxWidth: 1360, margin: "0 auto" }} aria-busy="true" aria-label="Loading configuration">
      <SkeletonLine height={12} width={110} style={{ marginBottom: 16 }} />
      <div className="drv-ws-head" aria-hidden>
        <div>
          <SkeletonLine height={26} width={260} />
          <SkeletonLine height={14} width={180} style={{ marginTop: 8 }} />
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <SkeletonLine height={18} width={70} style={{ borderRadius: 999 }} />
            <SkeletonLine height={18} width={110} style={{ borderRadius: 999 }} />
            <SkeletonLine height={18} width={120} />
          </div>
        </div>
      </div>
      <div className="drv-ws-grid" aria-hidden>
        <div className="drv-stepper">
          {Array.from({ length: 7 }).map((_, index) => (
            <div key={index} style={{ display: "flex", gap: 10, alignItems: "center", padding: 8 }}>
              <SkeletonLine height={22} width={22} style={{ borderRadius: 999 }} />
              <SkeletonLine height={12} width="70%" />
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gap: 16 }}>
          <SkeletonLine height={20} width={220} />
          <div className="card" style={{ padding: 20 }}>
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} style={{ marginBottom: 16 }}>
                <SkeletonLine height={10} width="25%" style={{ marginBottom: 6 }} />
                <SkeletonLine height={34} width="100%" style={{ borderRadius: 8 }} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
