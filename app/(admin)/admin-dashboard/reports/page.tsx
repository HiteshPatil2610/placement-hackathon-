import { requireDepartmentAdmin } from "@/lib/auth";
import { getDepartmentInsights } from "@/features/students/queries/get-department-insights";
import { getDepartmentDriveFunnel } from "@/features/exports/queries/get-department-drive-funnel";
import { InsightsFilters } from "@/features/students/components/insights-filters";
import { DepartmentReportDownload } from "@/features/exports/components/department-report-download";
import { ChartCard, FUNNEL_COLORS, FunnelRows, SegmentedBar, StatTile } from "@/components/charts";

// Every query here is scoped to the signed-in admin's department, so this
// page can never be prerendered - it has no meaning without a session.
export const dynamic = 'force-dynamic';

interface ReportsPageProps {
  searchParams: Promise<{ batch?: string; semester?: string }>;
}

const STAGES = ["Eligible", "Applied", "Placed"];

/** Outcome colours for a drive's applications: one blue ramp plus the de-emphasis grey. */
const OUTCOME = {
  selected: "var(--viz-stage-3)",
  inProgress: "var(--viz-stage-1)",
  closed: "var(--viz-neutral)",
};

/**
 * Department reports. One filter row (batch, semester) scopes everything
 * below it, and the download writes the same numbers to Excel/CSV. Each rate
 * is a share of the eligible pool, so a student who never registered or
 * opted out doesn't drag a rate down. Built on the chart kit
 * (components/charts); every chart has a table view.
 */
export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const { department } = await requireDepartmentAdmin();
  const params = await searchParams;
  const parsedBatch = params.batch ? Number.parseInt(params.batch, 10) : null;
  const parsedSemester = params.semester ? Number.parseInt(params.semester, 10) : null;
  const filters = {
    batchYear: Number.isFinite(parsedBatch) ? parsedBatch : null,
    semester: Number.isFinite(parsedSemester) ? parsedSemester : null,
  };

  const [insights, drives] = await Promise.all([getDepartmentInsights(filters), getDepartmentDriveFunnel(filters)]);

  const notYetEligible = insights.totalStudents - insights.eligibleStudents;
  const notPlaced = insights.eligibleStudents - insights.placedStudents;

  return (
    <div className="insights-page" style={{ display: "grid", gap: 20, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div>
        <h1 className="page-title" style={{ margin: 0 }}>Reports</h1>
        <p style={{ fontSize: 14, margin: "6px 0 0" }}>
          {department.name}. Rates are shares of the eligible pool: registered students who are opted in or already placed.
        </p>
      </div>

      <div className="on-navy" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <InsightsFilters availableBatches={insights.availableBatches} availableSemesters={insights.availableSemesters} />
        {/* The same filters, so the file matches what is on screen. */}
        <DepartmentReportDownload batchYear={filters.batchYear} semester={filters.semester} />
      </div>

      <div className="viz-stats">
        <StatTile
          hero
          label="Placement rate"
          value={`${insights.placementRate}%`}
          meter={insights.placementRate}
          caption={`${insights.placedStudents} of ${insights.eligibleStudents} in the eligible pool`}
        />
        <StatTile label="Participation" value={`${insights.participationRate}%`} meter={insights.participationRate} caption={`${insights.appliedStudents} have applied`} />
        <StatTile label="Eligible pool" value={insights.eligibleStudents} caption={`of ${insights.totalStudents} on the roster`} />
        <StatTile label="Drives open now" value={insights.activeDrivesCount} caption={`Taking applications for ${department.code}`} />
      </div>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
        <ChartCard
          title="From eligible to placed"
          note="Each stage with its share of the eligible pool."
          legend={STAGES.map((label, index) => ({ label, color: FUNNEL_COLORS[index] }))}
          table={
            <table>
              <thead><tr><th>Stage</th><th>Students</th><th>Share of eligible pool</th></tr></thead>
              <tbody>
                <tr><td>Eligible</td><td>{insights.eligibleStudents}</td><td>100%</td></tr>
                <tr><td>Applied</td><td>{insights.appliedStudents}</td><td>{insights.participationRate}%</td></tr>
                <tr><td>Placed</td><td>{insights.placedStudents}</td><td>{insights.placementRate}%</td></tr>
              </tbody>
            </table>
          }
        >
          <FunnelRows
            stages={STAGES}
            rows={[{ key: department.id, label: department.code, sub: "This view", values: [insights.eligibleStudents, insights.appliedStudents, insights.placedStudents] }]}
          />
        </ChartCard>

        <ChartCard
          title="Where the roster stands"
          note="Every student in this view, by placement state."
          table={
            <table>
              <thead><tr><th>State</th><th>Students</th></tr></thead>
              <tbody>
                <tr><td>Placed</td><td>{insights.placedStudents}</td></tr>
                <tr><td>Eligible, not placed yet</td><td>{notPlaced}</td></tr>
                <tr><td>Not yet eligible</td><td>{notYetEligible}</td></tr>
              </tbody>
            </table>
          }
        >
          <SegmentedBar
            parts={[
              { label: "Placed", value: insights.placedStudents, color: "var(--viz-placed)", ink: "light" },
              { label: "Eligible, not placed yet", value: notPlaced, color: "var(--viz-not-placed)", ink: "dark" },
              { label: "Not yet eligible", value: notYetEligible, color: "var(--viz-neutral)", ink: "dark" },
            ]}
          />
        </ChartCard>
      </div>

      <ChartCard
        title="Drives this season"
        note={`Applications from ${department.code} students, per drive. Most applications first.`}
        legend={[
          { label: "Selected", color: OUTCOME.selected },
          { label: "In progress", color: OUTCOME.inProgress },
          { label: "Rejected or withdrawn", color: OUTCOME.closed },
        ]}
      >
        {drives.tooMany ? (
          <p style={{ fontSize: 13, margin: 0 }}>Too many applications to show here. Filter by batch, or download the report.</p>
        ) : drives.rows.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>No applications in this view yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Drive</th>
                  <th>Applications</th>
                  <th style={{ minWidth: 180 }}>Outcome</th>
                  <th>Selected</th>
                  <th>Selection rate</th>
                </tr>
              </thead>
              <tbody>
                {drives.rows.map((row) => {
                  const applications = Number(row.Applications);
                  const selected = Number(row.Selected);
                  const inProgress = Number(row["In progress"]);
                  const closed = Number(row.Rejected) + Number(row.Withdrawn);
                  const segments = [
                    { label: "Selected", value: selected, color: OUTCOME.selected },
                    { label: "In progress", value: inProgress, color: OUTCOME.inProgress },
                    { label: "Rejected or withdrawn", value: closed, color: OUTCOME.closed },
                  ].filter((segment) => segment.value > 0);
                  return (
                    <tr key={`${row.Company}-${row.Role}`}>
                      <td>
                        <strong style={{ fontWeight: 500 }}>{row.Company}</strong>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{row.Role} · {row.Package}</div>
                      </td>
                      <td>{applications}</td>
                      <td>
                        <div
                          className="viz-segments"
                          style={{ height: 8 }}
                          role="img"
                          aria-label={`Selected ${selected}, in progress ${inProgress}, rejected or withdrawn ${closed}`}
                        >
                          {segments.map((segment) => (
                            <span
                              key={segment.label}
                              className="viz-segment"
                              style={{ flex: `${segment.value} 1 0`, background: segment.color, padding: 0, borderRadius: 999 }}
                              data-tip={`${segment.label}: ${segment.value}`}
                              tabIndex={0}
                            />
                          ))}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                          {inProgress} in progress · {closed} closed
                        </div>
                      </td>
                      <td>{selected}</td>
                      <td>{row["Selection rate"]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>
    </div>
  );
}
