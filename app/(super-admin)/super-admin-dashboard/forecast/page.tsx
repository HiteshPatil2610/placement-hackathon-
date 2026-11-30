import { requireSuperAdmin } from '@/lib/auth';
import { PreviewPage } from '@/features/roadmap/components/preview-page';
import { PlacementForecast } from '@/features/roadmap/components/placement-forecast';
import { FORECAST_REVIEW_QUEUE, FORECAST_ROWS, MODEL_CARD } from '@/features/roadmap/data/part3-sample';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Placement Forecast — CampusHire' };

/** Roadmap 3.7 preview: aggregate forecasts with a model card and a group-level review queue. */
export default async function ForecastPage() {
  await requireSuperAdmin();
  return (
    <PreviewPage
      roadmapId="3.7"
      title="Placement Forecast"
      description="An aggregate forecast of each department's placements, with its uncertainty, its test results against a simple baseline, and its limitations. It never labels a student or changes anything on its own."
    >
      <PlacementForecast rows={FORECAST_ROWS} card={MODEL_CARD} queue={FORECAST_REVIEW_QUEUE} />
    </PreviewPage>
  );
}
