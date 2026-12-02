import { Briefcase, GraduationCap, Send, Users } from "lucide-react";
import { requireDepartmentAdmin } from "@/lib/auth";
import { getDepartmentInsights } from "@/features/students/queries/get-department-insights";
import { getDepartmentDriveFunnel } from "@/features/exports/queries/get-department-drive-funnel";
import { InsightsFilters } from "@/features/students/components/insights-filters";
import { DepartmentReportDownload } from "@/features/exports/components/department-report-download";
import { SegmentedBar } from "@/components/charts";
import { DashGrid, DashHeader, DashPage, FigureChips, Kpi, KpiStrip, Panel, StepFunnel } from "@/components/charts/dashboard";

// Every query here is scoped to the signed-in admin's department, so this
// page can never be prerendered - it has no meaning without a session.
export const dynamic = 'force-dynamic';

interface ReportsPageProps {
  searchParams: Promise<{ batch?: string; semester?: string }>;
}

/** Outcome colours for a drive's applications: one blue ramp plus the de-emphasis grey. */
const OUTCOME = {
  selected: "var(--viz-stage-3)",
  inProgress: "var(--viz-stage-1)",
  closed: "var(--viz-neutral)",
};

/**
 * Department reports — "How is my department doing, and which drives are
 * converting?" Classic strip (dashboard-design layout ideas): the header
 * row holds the filters and the download, then the KPI strip, the funnel
 * beside the roster split, and the drives table. Every rate is a share of
 * the eligible pool. Explanations are tooltips; the file matches the screen.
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
    <DashPage>
      <DashHeader
        title="Reports"
        info={`${department.name}. Rates are shares of the eligible pool: registered students who are opted in or already placed. The download holds the same numbers for the same filters.`}
      >
        <InsightsFilters availableBatches={insights.availableBatches} availableSemesters={insights.availableSemesters} />
        <DepartmentReportDownload batchYear={filters.batchYear} semester={filters.semester} />
      </DashHeader>

      <KpiStrip>
        <Kpi
          label="Placement rate"
          value={`${insights.placementRate}%`}
          meter={insights.placementRate}
          baseline={`${insights.placedStudents} of ${insights.eligibleStudents} eligible`}
          icon={<GraduationCap size={15} />}
          tip="Placed students in the eligible pool ÷ the eligible pool."
        />
        <Kpi
          label="Participation"
          value={`${insights.participationRate}%`}
          baseline={`${insights.appliedStudents} applied`}
          icon={<Send size={15} />}
          tip="Students in the eligible pool who have applied to at least one drive."
        />
        <Kpi
          label="Eligible pool"
          value={insights.eligibleStudents}
          baseline={`of ${insights.totalStudents} on the roster`}
          icon={<Users size={15} />}
          tip="Registered students who are opted in or already placed."
        />
        <Kpi
          label="Drives open"
          value={insights.activeDrivesCount}
          baseline={`for ${department.code}`}
          icon={<Briefcase size={15} />}
          href="/admin-dashboard/drives"
          warm={insights.activeDrivesCount === 0}
          tip="Drives taking applications from your students right now."
        />
      </KpiStrip>

      <DashGrid>
        <Panel
          span={6}
          title="From eligible to placed"
          figure={`${insights.placementRate}%`}
          info="Your eligible pool at each step. The chip between steps is the share lost; the largest loss is highlighted."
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
          <StepFunnel
            steps={[
              { label: "Eligible", value: insights.eligibleStudents },
              { label: "Applied", value: insights.appliedStudents },
              { label: "Placed", value: insights.placedStudents },
            ]}
          />
        </Panel>

        <Panel
          span={6}
          title="Where the roster stands"
          figure={insights.totalStudents}
          info="Every student in this view, by placement state."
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
          <FigureChips
            items={[
              {
                label: "Not applied yet",
                value: insights.eligibleStudents - insights.appliedStudents,
                tip: "Eligible students who have not applied to any drive",
                warm: insights.eligibleStudents >= 5 && insights.participationRate < 50,
              },
              { label: "Not placed yet", value: notPlaced, tip: "Eligible students without an active placement" },
              { label: "Not yet eligible", value: notYetEligible, tip: "Unregistered or opted out of placement" },
            ]}
          />
        </Panel>

        <Panel
          span={12}
          title="Drives this season"
          figure={drives.tooMany ? undefined : drives.rows.length}
          info={`Applications from ${department.code} students, per drive, most first. The bar splits each drive's applications by outcome.`}
          tools={
            <span className="viz-legend">
              <span className="viz-legend-item"><span className="viz-swatch" style={{ background: OUTCOME.selected }} />Selected</span>
              <span className="viz-legend-item"><span className="viz-swatch" style={{ background: OUTCOME.inProgress }} />In progress</span>
              <span className="viz-legend-item"><span className="viz-swatch" style={{ background: OUTCOME.closed }} />Rejected or withdrawn</span>
            </span>
          }
        >
          {drives.tooMany ? (
            <p style={{ fontSize: 13, margin: 0 }}>Too many applications to show here. Filter by batch, or download the report.</p>
          ) : drives.rows.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>Drives appear here once your students apply.</p>
          ) : (
            <div className="table-wrap">
              <table className="dash-compare">
                <thead>
                  <tr>
                    <th>Drive</th>
                    <th style={{ minWidth: 200 }}>Outcome</th>
                    <th>Applications</th>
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
                        </td>
                        <td>{applications}</td>
                        <td>{selected}</td>
                        <td>{row["Selection rate"]}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </DashGrid>
    </DashPage>
  );
}
