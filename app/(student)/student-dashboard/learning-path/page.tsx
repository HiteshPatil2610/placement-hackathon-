import { requireStudent } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { LearningPath } from '@/features/roadmap/components/learning-path';
import { sampleSkillAssertions } from '@/features/roadmap/data/part2-sample';
import { LEARNING_TASKS, sampleTargetRoles } from '@/features/roadmap/data/part3-sample';
import { skillState } from '@/features/roadmap/domain/skill-lifecycle';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Learning Path — CampusHire' };

/** Roadmap 3.3 preview: target-role skill gaps and a learning path built on evidence. */
export default async function LearningPathPage() {
  const { student } = await requireStudent();
  const skills = await prisma.studentSkill.findMany({
    where: { studentId: student.id },
    select: { skillName: true },
    orderBy: { createdAt: 'asc' },
  });
  const now = new Date();
  // The same sample verification states the Skill Evidence preview shows.
  const statuses = sampleSkillAssertions(skills.map((skill) => skill.skillName), now).map((assertion) => ({
    skill: assertion.skillName,
    verified: skillState(assertion, now) === 'VERIFIED',
  }));

  return (
    <PreviewPage
      roadmapId="3.3"
      title="Learning Path"
      description="Pick a role you are aiming for. See which of its requirements your verified skills already meet, why each gap is a gap, and a step-by-step path where every step ends in evidence."
    >
      <LearningPath roles={sampleTargetRoles(now)} skills={statuses} tasks={LEARNING_TASKS} />
    </PreviewPage>
  );
}
