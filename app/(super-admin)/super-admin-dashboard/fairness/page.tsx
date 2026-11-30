import { requireSuperAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { FairnessView } from '@/features/roadmap/components/fairness-view';
import { FAIRNESS_COUNTS, FAIRNESS_GOVERNANCE } from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fairness Monitoring — CampusHire' };

/** Roadmap 3.11 preview: aggregate selection-rate monitoring with human review. */
export default async function FairnessPage() {
  await requireSuperAdmin();
  return (
    <PreviewPage
      roadmapId="3.11"
      title="Fairness Monitoring"
      description="Selection rates by the groups your institution approved, with sample sizes and uncertainty. A large gap opens a review for a person to investigate; it never changes a result by itself."
    >
      <FairnessView counts={FAIRNESS_COUNTS} governance={FAIRNESS_GOVERNANCE} />
    </PreviewPage>
  );
}
