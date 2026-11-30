import { requireStudent } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { SkillEvidenceView } from '@/features/roadmap/components/skill-evidence-view';
import { sampleSkillAssertions } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Skill Evidence — CampusHire' };

/** Roadmap 2.1 preview: the student's own skill names, with sample evidence and verification states. */
export default async function SkillEvidencePage() {
  const { student } = await requireStudent();
  const skills = await prisma.studentSkill.findMany({
    where: { studentId: student.id },
    select: { skillName: true },
    orderBy: { createdAt: 'asc' },
  });
  const now = new Date();

  return (
    <PreviewPage
      roadmapId="2.1"
      title="Skill Evidence"
      description="Back each skill on your profile with evidence. Your department verifies it, and only verified skills count as verified for recruiters and skill-gap reports."
    >
      <SkillEvidenceView initial={sampleSkillAssertions(skills.map((skill) => skill.skillName), now)} now={now} />
    </PreviewPage>
  );
}
