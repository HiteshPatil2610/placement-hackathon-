import { requireSuperAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { OutreachView } from '@/features/roadmap/components/outreach-view';
import {
  COMPANY_CONTACTS,
  EMAIL_TEMPLATES,
  SUPPRESSION_LIST,
  sampleCampaigns,
  sampleReplies,
} from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Company Outreach — CampusHire' };

/** Roadmap 3.10 preview: company contacts, campaigns, delivery and replies. */
export default async function OutreachPage() {
  const user = await requireSuperAdmin();
  const now = new Date();
  return (
    <PreviewPage
      roadmapId="3.10"
      title="Company Outreach"
      description="Invite companies to campus from approved templates. You see exactly who will receive an email, and who is left out and why, before you confirm. Bounces and replies come back here."
    >
      <OutreachView
        contacts={COMPANY_CONTACTS}
        suppression={SUPPRESSION_LIST}
        templates={EMAIL_TEMPLATES}
        initialCampaigns={sampleCampaigns(now)}
        replies={sampleReplies(now)}
        officer={user.name ?? 'You'}
        eligible={376}
      />
    </PreviewPage>
  );
}
