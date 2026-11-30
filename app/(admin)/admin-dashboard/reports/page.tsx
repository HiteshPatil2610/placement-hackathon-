import { requireDepartmentAdmin } from "@/lib/auth";
import { getDepartmentInsights } from "@/features/students/queries/get-department-insights";
import { InsightsFilters } from "@/features/students/components/insights-filters";
import BarChart from "@/components/shared/bar-chart";
import DonutChart from "@/components/shared/donut-chart";
import { DepartmentReportDownload } from "@/features/exports/components/department-report-download";

// Every query here is scoped to the signed-in admin's department, so this
// page can never be prerendered - it has no meaning without a session.
export const dynamic = 'force-dynamic';

interface ReportsPageProps {
  searchParams: Promise<{ batch?: string; semester?: string }>;
}

/**
 * Department Insights (Phase 9, Item 20) — the same "Reports & Analytics"
 * tab, redesigned rather than replaced. Eligible/Applied/Placed is a funnel:
 * each rate is a fraction of the eligible pool, not of the whole roster, so a
 * student who never registered or opted out doesn't silently drag a rate
 * down. Batch and semester filter every metric together (one query, so
 * nothing can disagree). No line chart: there is no stored history to plot,
 * and the tracker is explicit that history is never invented for one.
 */
export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const { department } = await requireDepartmentAdmin();
  const params = await searchParams;
  const batchYear = params.batch ? Number.parseInt(params.batch, 10) : null;
  const semester = params.semester ? Number.parseInt(params.semester, 10) : null;

  const insights = await getDepartmentInsights({
    batchYear: Number.isFinite(batchYear) ? batchYear : null,
    semester: Number.isFinite(semester) ? semester : null,
  });

  const notYetEligible = insights.totalStudents - insights.eligibleStudents;
  const notPlaced = insights.eligibleStudents - insights.placedStudents;

  // Presentation only: every number below comes from `insights` as is.
  const tiles: {
    label: string;
    value: string | number;
    caption: string;
    meter?: number;
    tone?: "accent" | "teal";
  }[] = [
    {
      label: "Eligible students",
      value: insights.eligibleStudents,
      caption: `of ${insights.totalStudents} on the roster`,
    },
    {
      label: "Applied students",
      value: insights.appliedStudents,
      caption: `${insights.participationRate}% of eligible`,
    },
    {
      label: "Placed students",
      value: insights.placedStudents,
      caption: `${insights.placementRate}% of eligible`,
    },
    {
      label: "Placement rate",
      value: `${insights.placementRate}%`,
      caption: "Placed ÷ eligible",
      meter: insights.placementRate,
      tone: "teal",
    },
    {
      label: "Participation rate",
      value: `${insights.participationRate}%`,
      caption: "Applied ÷ eligible",
      meter: insights.participationRate,
      tone: "accent",
    },
    {
      label: "Active drives",
      value: insights.activeDrivesCount,
      caption: `Taking applications for ${department.code}`,
    },
  ];

  return (
    <div className="insights-page">
      <div className="insights-head">
        <h1 className="page-title" style={{ margin: 0 }}>Department Insights</h1>
        <p className="text-secondary" style={{ fontSize: 14, margin: "4px 0 0" }}>
          Placement funnel for {department.name} department.
        </p>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <InsightsFilters
          availableBatches={insights.availableBatches}
          availableSemesters={insights.availableSemesters}
        />
        {/* The same filters, so the file matches what is on screen. */}
        <DepartmentReportDownload
          batchYear={Number.isFinite(batchYear) ? batchYear : null}
          semester={Number.isFinite(semester) ? semester : null}
        />
      </div>

      {/* Priority metrics: one row of six on wide screens. */}
      <div className="insights-kpis">
        {tiles.map((tile) => (
          <div key={tile.label} className="kpi-card insights-kpi">
            <div className="insights-kpi-label">{tile.label}</div>
            <div className="insights-kpi-value">{tile.value}</div>
            {tile.meter !== undefined && (
              <div className="insights-meter" aria-hidden="true">
                <span
                  className={`insights-meter-fill ${tile.tone ?? "accent"}`}
                  style={{ width: `${Math.min(100, Math.max(0, tile.meter))}%` }}
                />
              </div>
            )}
            <div className="insights-kpi-caption">{tile.caption}</div>
          </div>
        ))}
      </div>

      <div className="insights-charts">
        <section className="card insights-chart-card">
          <div className="insights-card-head">
            <h2 className="section-title" style={{ margin: 0 }}>Eligible vs. Applied vs. Placed</h2>
            <p className="insights-card-note">Each stage as a share of the eligible pool.</p>
          </div>
          <BarChart
            shareOf={insights.eligibleStudents}
            data={[
              { label: "Eligible", value: insights.eligibleStudents, color: "var(--viz-stage-1)" },
              { label: "Applied", value: insights.appliedStudents, color: "var(--viz-stage-2)" },
              { label: "Placed", value: insights.placedStudents, color: "var(--viz-stage-3)" },
            ]}
          />
        </section>

        <section className="card insights-chart-card">
          <div className="insights-card-head">
            <h2 className="section-title" style={{ margin: 0 }}>Roster Breakdown</h2>
            <p className="insights-card-note">Every student on the roster for this view.</p>
          </div>
          <DonutChart
            centerLabel="students"
            data={[
              { label: "Placed", value: insights.placedStudents, color: "var(--viz-placed)" },
              { label: "Not placed", value: notPlaced, color: "var(--viz-not-placed)" },
              { label: "Not yet eligible", value: notYetEligible, color: "var(--viz-neutral)" },
            ]}
          />
        </section>
      </div>
    </div>
  );
}
