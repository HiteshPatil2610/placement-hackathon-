import { Briefcase, Building, GraduationCap, IndianRupee, Send, Users } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth";
import { getSystemStats } from "@/features/departments/queries/get-system-stats";
import { getDepartmentMatrix } from "@/features/departments/queries/get-department-matrix";
import { getPlacementBreakdown } from "@/features/departments/queries/get-placement-breakdown";
import { departmentFlags, MIN_POOL, RATE_GAP_POINTS } from "@/features/departments/domain/department-attention";
import { percentOfPool } from "@/features/students/utils/placement-status";
import { formatLpa } from "@/components/charts";
import { DashGrid, DashHeader, DashPage, FigureChips, HeaderPill, Kpi, KpiStrip, Panel, RankedList, StepFunnel } from "@/components/charts/dashboard";

export const dynamic = "force-dynamic";

/**
 * Placement reports (Super Admin) — "How is placement going across the
 * institution, and where does it come from?" Classic strip (dashboard-design
 * layout ideas): KPI strip → the funnel beside departments against the
 * institution's rate → companies beside packages → the full comparison table.
 * Every rate is placed ÷ eligible pool (`eligiblePoolSql` / `percentOfPool`),
 * the same definition as the department dashboards. Explanations are tooltips.
 */
export default async function GlobalReportsPage() {
  await requireSuperAdmin();

  const [stats, departments, breakdown] = await Promise.all([
    getSystemStats(),
    getDepartmentMatrix(),
    getPlacementBreakdown(),
  ]);

  const eligible = departments.reduce((sum, d) => sum + d.eligibleStudents, 0);
  const applied = departments.reduce((sum, d) => sum + d.appliedStudents, 0);
  const placedInPool = departments.reduce((sum, d) => sum + d.placedInPool, 0);
  const participation = percentOfPool(applied, eligible);
  const rate = stats.overallPlacementRate;
  const packages = new Map(breakdown.byDepartment.map((row) => [row.departmentId, row]));
  // Bar lengths only (never sums or comparisons of money): the amounts stay text everywhere else.
  const lengthOf = (text: string | null | undefined) => (text ? Number.parseFloat(text) || 0 : 0);
  const asOf = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  // The best value in each column of the table is set in full ink.
  const best = {
    rate: Math.max(0, ...departments.map((d) => d.placementRate)),
    median: Math.max(0, ...departments.map((d) => lengthOf(packages.get(d.id)?.median))),
  };

  return (
    <DashPage>
      <DashHeader
        title="Placement reports"
        info="All departments. A rate is a share of the eligible pool: registered students who are opted in or already placed."
      >
        <HeaderPill live>As of {asOf}</HeaderPill>
      </DashHeader>

      <KpiStrip>
        <Kpi
          label="Placement rate"
          value={`${rate}%`}
          meter={rate}
          baseline={`${placedInPool} of ${eligible} eligible`}
          icon={<GraduationCap size={15} />}
          tip="Placed students in the eligible pool ÷ the eligible pool."
        />
        <Kpi
          label="Students placed"
          value={stats.placedStudents}
          baseline={`of ${stats.totalStudents} on the roll`}
          icon={<Users size={15} />}
          tip="Students holding an active placement, campus or off-campus."
        />
        <Kpi
          label="Participation"
          value={`${participation}%`}
          baseline={`${applied} applied`}
          icon={<Send size={15} />}
          tip="Students in the eligible pool who have applied to at least one drive."
        />
        <Kpi
          label="Median package"
          value={formatLpa(breakdown.median)}
          baseline={breakdown.highest ? `top ${formatLpa(breakdown.highest)}` : "no packages yet"}
          icon={<IndianRupee size={15} />}
          tip={`Median of ${breakdown.withPackage} active offers with a recorded package (INR, lakh per annum).`}
        />
        <Kpi
          label="Companies hiring"
          value={breakdown.companiesHiring}
          baseline={`${breakdown.totalOffers} offers`}
          icon={<Building size={15} />}
          tip="Distinct companies with an active offer to a student."
        />
        <Kpi
          label="Drives open"
          value={stats.openDrives}
          baseline={`of ${stats.totalDrives} this season`}
          icon={<Briefcase size={15} />}
          warm={stats.openDrives === 0 && stats.totalDrives > 0}
          tip="Drives taking applications right now."
        />
      </KpiStrip>

      {departments.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: 24, fontSize: 14 }}>
          Reports appear here once a department is added.
        </div>
      ) : (
        <DashGrid>
          <Panel
            span={5}
            title="From eligible to placed"
            figure={`${rate}%`}
            info="The whole institution's eligible pool at each step. The chip between steps is the share lost; the largest loss is highlighted."
            table={
              <table>
                <thead><tr><th>Department</th><th>Eligible</th><th>Applied</th><th>Placed</th></tr></thead>
                <tbody>
                  {departments.map((d) => (
                    <tr key={d.id}><td>{d.name}</td><td>{d.eligibleStudents}</td><td>{d.appliedStudents}</td><td>{d.placedInPool}</td></tr>
                  ))}
                </tbody>
              </table>
            }
          >
            <StepFunnel
              steps={[
                { label: "Eligible", value: eligible },
                { label: "Applied", value: applied },
                { label: "Placed", value: placedInPool },
              ]}
            />
            {/* Each is exact on its own: placed students may hold an off-campus
                offer without any application, so "applied, not placed" would not be. */}
            <FigureChips
              items={[
                { label: "Not applied yet", value: eligible - applied, tip: "Eligible students who have not applied to any drive" },
                { label: "Not placed yet", value: eligible - placedInPool, tip: "Eligible students without an active placement" },
                { label: "Active offers", value: breakdown.totalOffers, tip: "Active placements, campus and off-campus" },
              ]}
            />
          </Panel>

          <Panel
            span={7}
            title="Placement rate by department"
            info={`Highest first. The line is the institution's ${rate}%. A flag marks ${RATE_GAP_POINTS}+ points below it, or under half the pool applying; pools under ${MIN_POOL} are never flagged.`}
          >
            <RankedList
              max={100}
              reference={{ value: rate, label: `Institution ${rate}%` }}
              rows={departments.map((d) => ({
                key: d.id,
                label: d.name,
                sub: d.code,
                value: d.placementRate,
                valueLabel: `${d.placementRate}%`,
                aside: `${d.placedInPool}/${d.eligibleStudents}`,
                tip: `${d.placedInPool} of ${d.eligibleStudents} eligible students placed; ${d.appliedStudents} have applied`,
                href: `/super-admin-dashboard/departments/${d.id}`,
                flags: departmentFlags(d, rate),
              }))}
            />
          </Panel>

          <Panel
            span={6}
            title="Top recruiting companies"
            figure={breakdown.companiesHiring}
            info="Active offers per company, most first; the highest package offered beside it."
            table={
              <table>
                <thead><tr><th>Company</th><th>Offers</th><th>Highest package</th></tr></thead>
                <tbody>
                  {breakdown.topCompanies.map((c) => (
                    <tr key={c.company}><td>{c.company}</td><td>{c.offers}</td><td>{formatLpa(c.highest)}</td></tr>
                  ))}
                </tbody>
              </table>
            }
          >
            {breakdown.topCompanies.length === 0 ? (
              <p className="text-muted" style={{ fontSize: 13, margin: 0 }}>
                Companies appear here once the first offer is recorded.
              </p>
            ) : (
              <RankedList
                keepOrder
                rows={breakdown.topCompanies.map((c) => ({
                  key: c.company,
                  label: c.company,
                  value: c.offers,
                  valueLabel: `${c.offers} offer${c.offers === 1 ? "" : "s"}`,
                  aside: c.highest ? formatLpa(c.highest) : "—",
                  tip: `${c.company}: ${c.offers} active offer${c.offers === 1 ? "" : "s"}${c.highest ? `, highest ${formatLpa(c.highest)}` : ""}`,
                }))}
              />
            )}
          </Panel>

          <Panel
            span={6}
            title="Packages by department"
            figure={formatLpa(breakdown.median)}
            info="Median of active offers with a recorded package (INR, lakh per annum); the highest offer beside it."
            table={
              <table>
                <thead><tr><th>Department</th><th>Offers</th><th>With package</th><th>Median</th><th>Highest</th></tr></thead>
                <tbody>
                  {departments.map((d) => {
                    const p = packages.get(d.id);
                    return (
                      <tr key={d.id}>
                        <td>{d.name}</td><td>{p?.offers ?? 0}</td><td>{p?.withPackage ?? 0}</td>
                        <td>{formatLpa(p?.median)}</td><td>{formatLpa(p?.highest)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            }
          >
            <RankedList
              rows={departments.map((d) => {
                const p = packages.get(d.id);
                return {
                  key: d.id,
                  label: d.name,
                  sub: d.code,
                  value: lengthOf(p?.median),
                  valueLabel: formatLpa(p?.median),
                  aside: p?.highest ? `top ${formatLpa(p.highest)}` : "no offers",
                  tip: p?.median
                    ? `Median ${formatLpa(p.median)} and highest ${formatLpa(p.highest)}, from ${p.withPackage} offers with a package`
                    : "No offer with a package yet",
                };
              })}
            />
          </Panel>

          <section className="dash-panel" data-span="12">
            <div className="table-wrap">
              <table className="dash-compare">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Eligible</th>
                    <th>Applied</th>
                    <th>Placed</th>
                    <th>Placement rate</th>
                    <th>Median package</th>
                    <th>Open drives</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((d) => {
                    const median = packages.get(d.id)?.median;
                    return (
                      <tr key={d.id}>
                        <td>
                          <strong style={{ fontWeight: 500 }}>{d.name}</strong>
                          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{d.code}</div>
                        </td>
                        <td>{d.eligibleStudents}</td>
                        <td>{d.appliedStudents}</td>
                        <td>{d.placedInPool}</td>
                        <td className={d.placementRate === best.rate && best.rate > 0 ? "is-best" : undefined}>{d.placementRate}%</td>
                        <td className={median && lengthOf(median) === best.median ? "is-best" : undefined}>{formatLpa(median)}</td>
                        <td>{d.openDrives}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </DashGrid>
      )}
    </DashPage>
  );
}
