import { requireDepartmentAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { ApprovalsQueue } from '@/features/roadmap/components/approvals-queue';
import { sampleProposals } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Approvals — CampusHire' };

/** Roadmap 2.7 preview: human approval of candidate-affecting proposals. */
export default async function ApprovalsPage() {
  const { user } = await requireDepartmentAdmin();
  return (
    <PreviewPage
      roadmapId="2.7"
      title="Approvals"
      description="Anything that affects a candidate, whether proposed by staff or recommended by an AI assistant, waits here for a permitted person to approve it. Nothing runs until then, and every step is audited."
    >
      <ApprovalsQueue initial={sampleProposals(new Date())} reviewer={user.name ?? 'You'} />
    </PreviewPage>
  );
}
