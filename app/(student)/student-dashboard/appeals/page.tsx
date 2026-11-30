import { requireStudent } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { AppealsView } from '@/features/roadmap/components/appeals-view';
import { sampleAppeals } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Eligibility Reviews — CampusHire' };

/** Roadmap 2.3 preview: a student's requests for review of an eligibility decision. */
export default async function StudentAppealsPage() {
  const { student } = await requireStudent();
  // Drive names only, for the form's picker.
  const drives = await prisma.drive.findMany({
    where: { lifecycleStatus: 'PUBLISHED', eligibleDepartmentLinks: { some: { departmentId: student.departmentId } } },
    select: { companyName: true, roleName: true },
    orderBy: { applicationDeadline: 'desc' },
    take: 20,
  });
  const now = new Date();

  return (
    <PreviewPage
      roadmapId="2.3"
      title="Eligibility Reviews"
      description="Ask your department to review an eligibility decision you think is wrong, and follow its outcome."
    >
      <AppealsView
        mode="student"
        initial={sampleAppeals(now, student.name)}
        driveOptions={drives.map((drive) => `${drive.companyName} — ${drive.roleName}`)}
      />
    </PreviewPage>
  );
}
