import { requireDepartmentAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { VerificationQueue } from '@/features/roadmap/components/verification-queue';
import { sampleVerificationQueue } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Skill Verification — CampusHire' };

/** Roadmap 2.1 preview: the department's queue of skill claims with evidence. */
export default async function SkillVerificationPage() {
  const { user, department } = await requireDepartmentAdmin();
  return (
    <PreviewPage
      roadmapId="2.1"
      title="Skill Verification"
      description={`Review the evidence ${department.code} students have linked to their skills. A verification records who checked it, how, how confident you are and when it must be rechecked.`}
    >
      <VerificationQueue initial={sampleVerificationQueue(new Date())} reviewer={user.name ?? 'You'} />
    </PreviewPage>
  );
}
