import { requireSuperAdmin } from "@/lib/auth";
import { getSystemStats } from "@/features/departments/queries/get-system-stats";
import { getDepartmentMatrix } from "@/features/departments/queries/get-department-matrix";
import { getPlacementBreakdown } from "@/features/departments/queries/get-placement-breakdown";
import { percentOfPool } from "@/features/students/utils/placement-status";
import {
  ChartCard,
  FUNNEL_COLORS,
  FunnelRows,
  RankedBars,
  StatTile,
  formatLpa,
} from "@/components/charts";

export const dynamic = "force-dynamic";

const STAGES = ["Eligible", "Applied", "Placed"];

/**
 * Global Reports (Super Admin): where departments are compared. Every
 * Placement Rate is placed ÷ eligible pool (`eligiblePoolSql` /
 * `percentOfPool`), the same definition as the department dashboards.
 * Built on the chart kit (components/charts): one blue ramp for the funnel,
 * one hue for magnitudes, a table view under every chart.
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
  const packages = new Map(breakdown.byDepartment.map((row) => [row.departmentId, row]));
  // Bar lengths only (never sums or comparisons of money): the amounts stay text everywhere else.
  const lengthOf = (text: string | null) => (text ? Number.parseFloat(text) || 0 : 0);
  const asOf = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

  return (
    <div style={{ maxWidth: 1280, margin: "0 auto", display: "grid", gap: 20, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div>
        <h1 className="page-title" style={{ margin: 0 }}>Placement reports</h1>
        <p style={{ fontSize: 14, margin: "6px 0 0" }}>
          All departments, as of {asOf}. Rates are shares of the eligible pool: registered students who are opted in or already placed.
        </p>
      </div>

      <div className="viz-stats">
        <StatTile
          hero
          label="Placement rate"
          value={`${stats.overallPlacementRate}%`}
          meter={stats.overallPlacementRate}
          caption={`${placedInPool} of ${eligible} in the eligible pool`}
        />
        <StatTile label="Students placed" value={stats.placedStudents} caption={`of ${stats.totalStudents} on the roll`} />
        <StatTile label="Participation" value={`${participation}%`} caption={`${applied} of ${eligible} have applied`} />
        <StatTile
          label="Median package"
          value={formatLpa(breakdown.median)}
          caption={breakdown.withPackage ? `Highest ${formatLpa(breakdown.highest)} · ${breakdown.withPackage} offers with a package` : "No package recorded yet"}
        />
        <StatTile label="Companies hiring" value={breakdown.companiesHiring} caption={`${breakdown.totalOffers} active offers`} />
        <StatTile label="Drives open now" value={stats.openDrives} caption={`${stats.totalDrives} drives this season`} />
      </div>

      {departments.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: 24, fontSize: 14 }}>No departments yet.</div>
      ) : (
        <>
          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 460px), 1fr))", alignItems: "start" }}>
            <ChartCard
              title="From eligible to placed"
              note="Each department's funnel on one shared scale. The percentage is the share of that department's eligible pool."
              legend={STAGES.map((label, index) => ({ label, color: FUNNEL_COLORS[index] }))}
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
              <FunnelRows
                stages={STAGES}
                rows={departments.map((d) => ({
                  key: d.id,
                  label: d.code,
                  sub: d.name,
                  values: [d.eligibleStudents, d.appliedStudents, d.placedInPool],
                }))}
              />
            </ChartCard>

            <ChartCard
              title="Placement rate by department"
              note="Highest first. The line marks the institution's rate."
              table={
                <table>
                  <thead><tr><th>Department</th><th>Placed</th><th>Eligible pool</th><th>Rate</th></tr></thead>
                  <tbody>
                    {departments.map((d) => (
                      <tr key={d.id}><td>{d.name}</td><td>{d.placedInPool}</td><td>{d.eligibleStudents}</td><td>{d.placementRate}%</td></tr>
                    ))}
                  </tbody>
                </table>
              }
            >
              <RankedBars
                max={100}
                reference={{ value: stats.overallPlacementRate, label: `Institution ${stats.overallPlacementRate}%` }}
                rows={departments.map((d) => ({
                  key: d.id,
                  label: d.code,
                  sub: d.name,
                  value: d.placementRate,
                  valueLabel: (
                    <>
                      <strong>{d.placementRate}%</strong> · {d.placedInPool}/{d.eligibleStudents}
                    </>
                  ),
                  tip: `${d.name}: ${d.placedInPool} of ${d.eligibleStudents} placed (${d.placementRate}%)`,
                }))}
              />
            </ChartCard>
          </div>

          <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 460px), 1fr))", alignItems: "start" }}>
            <ChartCard
              title="Top recruiting companies"
              note="Active offers per company, most first."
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
                <p style={{ fontSize: 13, color: "var(--text-muted)", margin: 0 }}>No offers recorded yet.</p>
              ) : (
                <RankedBars
                  keepOrder
                  rows={breakdown.topCompanies.map((c) => ({
                    key: c.company,
                    label: c.company,
                    value: c.offers,
                    valueLabel: (
                      <>
                        <strong>{c.offers}</strong> offer{c.offers === 1 ? "" : "s"}{c.highest ? ` · up to ${formatLpa(c.highest)}` : ""}
                      </>
                    ),
                    tip: `${c.company}: ${c.offers} active offer${c.offers === 1 ? "" : "s"}${c.highest ? `, highest ${formatLpa(c.highest)}` : ""}`,
                  }))}
                />
              )}
            </ChartCard>

            <ChartCard
              title="Packages by department"
              note="Median of active offers with a recorded package (INR, lakh per annum)."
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
              <RankedBars
                rows={departments.map((d) => {
                  const p = packages.get(d.id);
                  return {
                    key: d.id,
                    label: d.code,
                    sub: d.name,
                    value: lengthOf(p?.median ?? null),
                    valueLabel: p?.median ? (
                      <>
                        <strong>{formatLpa(p.median)}</strong> · top {formatLpa(p.highest)}
                      </>
                    ) : (
                      <span>No offers yet</span>
                    ),
                    tip: p?.median
                      ? `${d.name}: median ${formatLpa(p.median)}, highest ${formatLpa(p.highest)} (${p.withPackage} offers)`
                      : `${d.name}: no offer with a package yet`,
                  };
                })}
              />
            </ChartCard>
          </div>

          <section>
            <div className="table-wrap">
              <table>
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
                  {departments.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <strong>{d.name}</strong>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{d.code}</div>
                      </td>
                      <td>{d.eligibleStudents}</td>
                      <td>{d.appliedStudents}</td>
                      <td>{d.placedInPool}</td>
                      <td><strong style={{ fontWeight: 500 }}>{d.placementRate}%</strong></td>
                      <td>{formatLpa(packages.get(d.id)?.median)}</td>
                      <td>{d.openDrives}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
