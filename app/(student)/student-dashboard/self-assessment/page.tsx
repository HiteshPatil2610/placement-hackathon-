import { requireStudent } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { MockDrive } from '@/features/roadmap/components/mock-drive';
import { MOCK_QUESTION_SET, TOPIC_TO_SKILL } from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Self Assessment — CampusHire' };

/** Roadmap 3.4 preview: a timed mock drive with a score report. */
export default async function SelfAssessmentPage() {
  await requireStudent();
  return (
    <PreviewPage
      roadmapId="3.4"
      title="Self Assessment"
      description="Take a timed mock drive and get a report by round and topic, with an explanation for every question. Weak topics feed your learning path."
    >
      <MockDrive set={MOCK_QUESTION_SET} topicToSkill={TOPIC_TO_SKILL} />
    </PreviewPage>
  );
}
