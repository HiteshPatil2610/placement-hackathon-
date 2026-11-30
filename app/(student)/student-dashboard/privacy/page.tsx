import { requireStudent } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { ConsentCenter } from '@/features/roadmap/components/consent-center';
import { CONSENT_PURPOSES, sampleConsentEvents, sampleDataRequests } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Privacy & Consent — CampusHire' };

/** Roadmap 2.2 preview: consent per purpose, its history, and data-rights requests. */
export default async function PrivacyPage() {
  const { student } = await requireStudent();
  const now = new Date();
  const ownRequests = sampleDataRequests(now, student.name).filter((request) => request.studentName === student.name);

  return (
    <PreviewPage
      roadmapId="2.2"
      title="Privacy & Consent"
      description="Choose how your data may be used, see every change you have made, and ask to see, correct, export or delete your data."
    >
      <ConsentCenter purposes={CONSENT_PURPOSES} initialEvents={sampleConsentEvents(now)} initialRequests={ownRequests} />
    </PreviewPage>
  );
}
