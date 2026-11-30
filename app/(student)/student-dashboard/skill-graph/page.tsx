import { requireStudent } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { SkillGraph } from '@/features/roadmap/components/skill-graph';
import { sampleSkillAssertions } from '@/features/roadmap/data/part2-sample';
import { TAXONOMY } from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Skill Graph — CampusHire' };

/** Roadmap 3.2 preview: the student's skills on the governed taxonomy, with provenance. */
export default async function SkillGraphPage() {
  const { student } = await requireStudent();
  const skills = await prisma.studentSkill.findMany({
    where: { studentId: student.id },
    select: { skillName: true },
    orderBy: { createdAt: 'asc' },
  });
  const now = new Date();
  return (
    <PreviewPage
      roadmapId="3.2"
      title="Skill Graph"
      description="Your skills mapped to the college's skill taxonomy, so different spellings count as one skill. Every node shows what supports it, who verified it and when it must be rechecked."
    >
      <SkillGraph
        assertions={sampleSkillAssertions(skills.map((skill) => skill.skillName), now)}
        taxonomy={TAXONOMY}
        now={now}
        studentName={student.name}
      />
    </PreviewPage>
  );
}
