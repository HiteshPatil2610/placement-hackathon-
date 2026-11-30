import { requireSuperAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { AccreditationPacks } from '@/features/roadmap/components/accreditation-packs';
import { PACK_TEMPLATES, samplePackVersions } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Accreditation Packs — CampusHire' };

/** Roadmap 2.8 preview: versioned, reproducible accreditation report packs. */
export default async function AccreditationPage() {
  const user = await requireSuperAdmin();
  const departments = await prisma.department.findMany({ where: { isActive: true }, select: { code: true }, orderBy: { code: 'asc' } });
  return (
    <PreviewPage
      roadmapId="2.8"
      title="Accreditation Packs"
      description="Generate NAAC, NBA and NIRF report packs from approved metric definitions. Each version records its parameters and data coverage, so it can be reproduced exactly."
    >
      <AccreditationPacks
        initial={samplePackVersions(new Date())}
        templates={PACK_TEMPLATES}
        departments={departments.map((department) => department.code)}
        officer={user.name ?? 'You'}
      />
    </PreviewPage>
  );
}
