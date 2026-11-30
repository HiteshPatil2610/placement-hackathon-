import { requireSuperAdmin } from '@/lib/auth';
import { PreviewPage, PreviewStat, PreviewStats } from '@/features/roadmap/components/preview-page';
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
      <PreviewStats>
        <PreviewStat label="Graduating (2025–26)" value={totals.graduating} caption="All departments" />
        <PreviewStat label="Placed" value={pct(totals.placed)} caption={`${totals.placed} of the graduating batch`} />
        <PreviewStat label="Higher studies" value={pct(totals.higher)} caption={`${totals.higher} students · draft metric`} />
        <PreviewStat label="Outcome not recorded" value={pct(totals.missing)} caption="Shown as missing, not zero" />
      </PreviewStats>
      <MetricDictionary metrics={METRIC_DICTIONARY} outcomes={SAMPLE_OUTCOMES} />
    </PreviewPage>
  );
}
