import { SkeletonLine } from "@/components/shared/skeletons";
import {
  DriveKpiSkeleton,
  DriveListSkeleton,
} from "@/features/drives/components/dashboard/drive-dashboard-skeletons";

/**
 * Placement Management loading skeleton — the dashboard's own shape: compact
 * header, five KPI cards, the filter bar, the status tabs and table rows.
 */
export default function Loading() {
  return (
    <div style={{ maxWidth: 1480, margin: "0 auto" }}>
      <div className="drv-head" aria-hidden>
        <div>
          <SkeletonLine height={28} width={300} />
          <SkeletonLine height={13} width={360} style={{ marginTop: 10 }} />
        </div>
        <SkeletonLine height={36} width={190} style={{ borderRadius: 8 }} />
      </div>
      <DriveKpiSkeleton />
      <div className="drv-toolbar" aria-hidden>
        <div className="drv-filterbar">
          <SkeletonLine height={34} width={260} style={{ borderRadius: 8 }} />
          <SkeletonLine height={34} width={110} style={{ borderRadius: 8 }} />
          <SkeletonLine height={34} width={180} style={{ borderRadius: 8 }} />
        </div>
      </div>
      <DriveListSkeleton />
    </div>
  );
}
