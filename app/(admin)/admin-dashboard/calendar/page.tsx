import { requireDepartmentAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { DriveCalendar } from '@/features/roadmap/components/drive-calendar';
import { RESOURCES, sampleScheduleEvents } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Drive Calendar — CampusHire' };

/** Roadmap 2.5 preview: the shared calendar with clash prevention. */
export default async function DriveCalendarPage() {
  const { user } = await requireDepartmentAdmin();
  const departments = await prisma.department.findMany({ where: { isActive: true }, select: { code: true }, orderBy: { code: 'asc' } });
  return (
    <PreviewPage
      roadmapId="2.5"
      title="Drive Calendar"
      description="Company visits, talks, tests, interviews and offers on one calendar. Booking the same room, or the same department's students, at overlapping times is refused unless you override it with a reason."
    >
      <DriveCalendar
        initial={sampleScheduleEvents(new Date())}
        resources={RESOURCES}
        departments={departments.map((department) => department.code)}
        officer={user.name ?? 'You'}
      />
    </PreviewPage>
  );
}
