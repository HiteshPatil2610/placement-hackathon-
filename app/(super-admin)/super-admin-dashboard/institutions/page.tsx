import { requireSuperAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { InstitutionsView } from '@/features/roadmap/components/institutions-view';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Institutions — CampusHire' };

/** Roadmap 2.6 preview: colleges as isolated tenants. */
export default async function InstitutionsPage() {
  await requireSuperAdmin();
  return (
    <PreviewPage
      roadmapId="2.6"
      title="Institutions"
      description="Each college is a separate tenant: its students, drives, files and reports are never visible to another. A new college is admitted only after the isolation suite passes."
    >
      <InstitutionsView />
    </PreviewPage>
  );
}
