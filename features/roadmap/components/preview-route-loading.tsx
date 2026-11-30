import { SkeletonPageHeader } from "@/components/shared/skeletons";

/** The loading state every roadmap preview route shares: header, banner, then two cards. */
export default function PreviewRouteLoading() {
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <SkeletonPageHeader />
      <div className="skeleton" style={{ height: 48, borderRadius: 14 }} />
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))" }}>
        <div className="skeleton" style={{ height: 320, borderRadius: 14 }} />
        <div className="skeleton" style={{ height: 320, borderRadius: 14 }} />
      </div>
    </div>
  );
}
