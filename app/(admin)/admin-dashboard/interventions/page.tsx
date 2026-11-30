import { requireDepartmentAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { InterventionsView } from '@/features/roadmap/components/interventions-view';
import { COHORT_GAPS, sampleInterventions } from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Interventions — CampusHire' };

/** Roadmap 3.5 preview: interventions, cohort gaps and before/after verified skills. */
export default async function InterventionsPage() {
  const { user } = await requireDepartmentAdmin();
  return (
    <PreviewPage
      roadmapId="3.5"
      title="Interventions"
      description="Plan workshops, mentor groups and project sprints for the cohort's biggest skill gaps, then follow participation, completion and the change in verified skills."
    >
      <InterventionsView initial={sampleInterventions(new Date())} cohortGaps={COHORT_GAPS} officer={user.name ?? 'You'} />
    </PreviewPage>
  );
}
