import { requireSuperAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { StatTile } from '@/components/charts';
import { MetricDictionary } from '@/features/roadmap/components/metric-dictionary';
import { METRIC_DICTIONARY, SAMPLE_OUTCOMES } from '@/features/roadmap/data/part2-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Cohort Analytics — CampusHire' };

/** Roadmap 2.4 preview: the metric dictionary and cohort outcomes. */
export default async function CohortAnalyticsPage() {
  await requireSuperAdmin();
  const totals = SAMPLE_OUTCOMES.reduce(
    (sum, row) => ({
      graduating: sum.graduating + row.graduating,
      placed: sum.placed + row.placed,
      higher: sum.higher + row.higherStudies,
      missing: sum.missing + row.notRecorded,
    }),
    { graduating: 0, placed: 0, higher: 0, missing: 0 }
  );
  const pct = (value: number) => `${Math.round((value / totals.graduating) * 100)}%`;

  return (
    <PreviewPage
      roadmapId="2.4"
      title="Cohort Analytics"
      description="Every figure comes from a named definition with a formula, denominator, time window, source and owner. Metrics whose data is not collected yet stay blocked rather than showing a misleading number."
    >
      <div className="viz-stats">
        <StatTile hero label="Placed" value={pct(totals.placed)} meter={(totals.placed / totals.graduating) * 100} caption={`${totals.placed} of ${totals.graduating} graduating (2025–26)`} />
        <StatTile label="Higher studies" value={pct(totals.higher)} caption={`${totals.higher} students · draft metric`} />
        <StatTile label="Outcome not recorded" value={pct(totals.missing)} caption="Shown as missing, not zero" />
      </div>
      <MetricDictionary metrics={METRIC_DICTIONARY} outcomes={SAMPLE_OUTCOMES} />
    </PreviewPage>
  );
}
