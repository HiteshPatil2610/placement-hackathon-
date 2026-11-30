import { requireSuperAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { DataRequestsQueue } from '@/features/roadmap/components/data-requests-queue';
import { RETENTION_POLICY, sampleDataRequests } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Data Requests — CampusHire' };

/** Roadmap 2.2 preview: data-rights requests with an owner, due date and status. */
export default async function DataRequestsPage() {
  const user = await requireSuperAdmin();
  const now = new Date();
  return (
    <PreviewPage
      roadmapId="2.2"
      title="Data Requests"
      description="Requests from students to see, correct, export or delete their data. Each has an owner and a due date, and completing one is audited."
    >
      <DataRequestsQueue
        initial={sampleDataRequests(now)}
        owners={[user.name ?? 'You', 'Prof. Anil Kulkarni', 'Prof. Sunita Joshi', 'Prof. Ramesh Iyer', 'Prof. Vikram Patil']}
        retention={RETENTION_POLICY}
        now={now}
      />
    </PreviewPage>
  );
}
