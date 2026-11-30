import { SkeletonPageHeader } from "@/components/shared/skeletons";

/** While the profile loads: the header, then an A4-shaped placeholder sheet. */
export default function Loading() {
  return (
    <div>
      <SkeletonPageHeader />
      <div className="skeleton" style={{ width: "min(100%, 794px)", height: 900, margin: "0 auto", borderRadius: 4 }} />
    </div>
  );
}
