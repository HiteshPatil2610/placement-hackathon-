import { requireDepartmentAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { QuestionBank } from '@/features/roadmap/components/question-bank';
import { AI_DRAFT_QUESTIONS, QUESTION_BANK_VERSIONS } from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Question Bank — CampusHire' };

/** Roadmap 3.4 / 3.8 preview: versioned question sets and AI-drafted questions under review. */
export default async function QuestionBankPage() {
  const { user } = await requireDepartmentAdmin();
  return (
    <PreviewPage
      roadmapId="3.4 · 3.8"
      title="Question Bank"
      description="Mock-drive question sets are versioned and locked once students have used them, so every score can be reproduced. AI-drafted interview questions wait here for staff review."
    >
      <QuestionBank versions={QUESTION_BANK_VERSIONS} drafts={AI_DRAFT_QUESTIONS} reviewer={user.name ?? 'You'} />
    </PreviewPage>
  );
}
