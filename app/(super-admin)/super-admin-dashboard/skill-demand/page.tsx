import { requireSuperAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { SkillDemand } from '@/features/roadmap/components/skill-demand';
import { DEMAND_TREND, TAXONOMY, TREND_PERIODS, sampleDemandSignals } from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Skill Demand — CampusHire' };

/** Roadmap 3.6 preview: the industry skill-gap profiler agent and its review queue. */
export default async function SkillDemandPage() {
  await requireSuperAdmin();
  return (
    <PreviewPage
      roadmapId="3.6"
      title="Skill Demand"
      description="An agent reads approved job descriptions and suggests which taxonomy skills they ask for. Officers approve, correct or reject each mapping before it shapes learning paths."
    >
      <SkillDemand initial={sampleDemandSignals(new Date())} taxonomyNames={TAXONOMY.map((entry) => entry.name)} trend={DEMAND_TREND} periods={TREND_PERIODS} />
    </PreviewPage>
  );
}
