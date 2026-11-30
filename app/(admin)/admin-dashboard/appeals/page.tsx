import { requireDepartmentAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { AppealsView } from '@/features/roadmap/components/appeals-view';
import { sampleAppeals } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Eligibility Appeals — CampusHire' };

/** Roadmap 2.3 preview: the department's queue of eligibility review requests. */
export default async function AdminAppealsPage() {
  const { user } = await requireDepartmentAdmin();
  return (
    <PreviewPage
      roadmapId="2.3"
      title="Eligibility Appeals"
      description="Students who think an eligibility decision was wrong. Each shows the exact rule revision and values used. Upholding an appeal refers it for correction; it never makes a student eligible directly."
    >
      <AppealsView mode="admin" initial={sampleAppeals(new Date())} reviewer={user.name ?? 'You'} />
    </PreviewPage>
  );
}
