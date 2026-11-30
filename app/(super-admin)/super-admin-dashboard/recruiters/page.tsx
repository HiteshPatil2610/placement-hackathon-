import { requireSuperAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { RecruiterWorkspace } from '@/features/roadmap/components/recruiter-workspace';
import { RECRUITER_ORGS, SAMPLE_CANDIDATES } from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Recruiters — CampusHire' };

/** Roadmap 3.9 preview: recruiter organisations, drive grants and candidate search. */
export default async function RecruitersPage() {
  await requireSuperAdmin();
  return (
    <PreviewPage
      roadmapId="3.9"
      title="Recruiters"
      description="Give a recruiter organisation access to one drive at a time. Recruiters search only consenting applicants to their drives, see only the fields you allow, and filter on verified skills."
    >
      <RecruiterWorkspace orgs={RECRUITER_ORGS} candidates={SAMPLE_CANDIDATES} skillOptions={['React', 'Node.js', 'TypeScript', 'Java', 'SQL', 'Docker']} />
    </PreviewPage>
  );
}
