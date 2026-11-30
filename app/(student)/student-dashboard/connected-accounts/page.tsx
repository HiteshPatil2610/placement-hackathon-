import { requireStudent } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { ConnectedAccounts } from '@/features/roadmap/components/connected-accounts';
import { OTHER_SOURCES, sampleGithubRepos } from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Connected Accounts — CampusHire' };

/** Roadmap 3.1 preview: consent-based GitHub evidence and other sources. */
export default async function ConnectedAccountsPage() {
  const { student } = await requireStudent();
  const handle = `${student.name.split(' ')[0].toLowerCase()}-demo`;
  return (
    <PreviewPage
      roadmapId="3.1"
      title="Connected Accounts"
      description="Bring in evidence from GitHub, read-only and only with your consent, or add it by hand. Imported items are suggestions your department reviews; they never verify a skill on their own."
    >
      <ConnectedAccounts repos={sampleGithubRepos(new Date(), handle)} handle={handle} otherSources={OTHER_SOURCES} />
    </PreviewPage>
  );
}
