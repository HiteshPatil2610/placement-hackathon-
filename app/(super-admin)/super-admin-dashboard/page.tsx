import Link from "next/link";
import { Briefcase, Building2, GraduationCap, Users } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth";
import { getSystemStats } from "@/features/departments/queries/get-system-stats";
import { getDepartmentMatrix } from "@/features/departments/queries/get-department-matrix";
import { getSuperAdminActionItems } from "@/features/dashboard/queries/get-action-items";
import { ActionRequiredPanel } from "@/features/dashboard/components/action-required-panel";
import { getRecentCentralDrives } from "@/features/drives/queries/get-central-drives";
import { ensureAcademicCutoverRecorded } from "@/features/students/actions/academic-cutover";
import { eligibleDepartmentIdsOf } from "@/features/drives/utils/eligible-departments";
import { departmentFlags, MIN_POOL, RATE_GAP_POINTS } from "@/features/departments/domain/department-attention";
import { DashGrid, DashHeader, DashPage, HeaderPill, Kpi, KpiStrip, Panel, RankedList } from "@/components/charts/dashboard";

const CENTRAL_DRIVES_SHOWN = 6;

/**
 * Institutional Overview — "Is placement on track, and which department
 * needs me?" Monitor grid (dashboard-design layout ideas): the KPI strip,
 * then departments as ranked rows against the institution's rate, each
 * problem flagged on its own row with the way in beside it. Explanations are
 * tooltips; the full comparison table lives on Placement reports.
 */
export default async function SuperAdminDashboardPage() {
  await requireSuperAdmin();

  // The annual cutover is recorded on the first Super Admin visit after
  // July 1 (no scheduler). Idempotent, and a failure never blocks the page.
  const [stats, departments, centralDrives, actionItems] = await Promise.all([
    getSystemStats(),
    getDepartmentMatrix(),
    // The "Central drives" panel: Super Admin drives only, by origin.
    getRecentCentralDrives(),
    getSuperAdminActionItems(),
    ensureAcademicCutoverRecorded(),
  ]);

  const rate = stats.overallPlacementRate;
  const codeById = new Map(departments.map((d) => [d.id, d.code]));
  const rows = departments.map((d) => ({ department: d, flags: departmentFlags(d, rate) }));
  const flagged = rows.filter((row) => row.flags.length > 0).length;
  const asOf = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

  return (
    <DashPage>
      <DashHeader
        title="Institutional Overview"
        info="Every number is live. A placement rate is placed students ÷ the eligible pool (registered, and opted in or already placed)."
      >
        {actionItems.length === 0 && <HeaderPill>Nothing waiting</HeaderPill>}
        <HeaderPill live>As of {asOf}</HeaderPill>
        <Link href="/super-admin-dashboard/reports" className="btn btn-outline btn-sm">
          Placement reports
        </Link>
      </DashHeader>

      {/* Only when something is waiting: an empty card would say it in a block of space. */}
      {actionItems.length > 0 && <ActionRequiredPanel items={actionItems} />}

      <KpiStrip>
        <Kpi
          label="Students"
          value={stats.totalStudents}
          baseline={`${stats.registeredStudents} registered`}
          icon={<Users size={15} />}
          href="/super-admin-dashboard/students"
          tip={`${stats.registeredStudents} have signed in; ${stats.pendingStudents} were imported and have not registered yet; ${stats.optedOutStudents} opted out of placement.`}
        />
        <Kpi
          label="Placed"
          value={`${rate}%`}
          meter={rate}
          baseline={`${stats.placedStudents} students placed`}
          icon={<GraduationCap size={15} />}
          href="/super-admin-dashboard/students?status=placed"
          tip="Placement rate: placed ÷ eligible pool, the same figure every dashboard shows."
        />
        <Kpi
          label="Drives open"
          value={stats.openDrives}
          baseline={`of ${stats.totalDrives} this season`}
          icon={<Briefcase size={15} />}
          href="/super-admin-dashboard/drives"
          warm={stats.openDrives === 0 && stats.totalDrives > 0}
          tip="Drives taking applications right now, out of every drive this season."
        />
        <Kpi
          label="Departments"
          value={stats.activeDepartments}
          baseline={flagged > 0 ? `${flagged} flagged below` : "none flagged"}
          icon={<Building2 size={15} />}
          href="/super-admin-dashboard/departments"
          tip={`${stats.activeDepartments} active of ${stats.totalDepartments}. A department is flagged at ${RATE_GAP_POINTS}+ points under the institution's rate, or when under half its pool has applied.`}
        />
      </KpiStrip>

      <DashGrid>
        <Panel
          span={7}
          title="Departments"
          figure={`${rate}%`}
          info={`Placement rate per department, highest first. The line is the institution's ${rate}%. A flag marks ${RATE_GAP_POINTS}+ points below it, or under half the pool applying; pools under ${MIN_POOL} are never flagged.`}
        >
          {rows.length === 0 ? (
            <p className="text-muted" style={{ fontSize: 13, margin: 0 }}>
              Departments appear here once one is added.
            </p>
          ) : (
            <RankedList
              max={100}
              reference={{ value: rate, label: `Institution ${rate}%` }}
              rows={rows.map(({ department: d, flags }) => ({
                key: d.id,
                label: d.name,
                sub: `${d.code} · ${d.openDrives} open drive${d.openDrives === 1 ? "" : "s"}`,
                value: d.placementRate,
                valueLabel: `${d.placementRate}%`,
                aside: `${d.placedInPool}/${d.eligibleStudents}`,
                tip: `${d.placedInPool} of ${d.eligibleStudents} eligible students placed; ${d.appliedStudents} have applied`,
                href: `/super-admin-dashboard/departments/${d.id}`,
                flags,
              }))}
            />
          )}
        </Panel>

        <Panel
          span={5}
          title="Central drives"
          figure={centralDrives.length}
          info="Drives posted by the placement office, newest first, with the departments each is open to."
          tools={
            centralDrives.length > CENTRAL_DRIVES_SHOWN ? (
              <Link href="/super-admin-dashboard/drives" className="dash-list-action">
                View all
              </Link>
            ) : null
          }
        >
          {centralDrives.length === 0 ? (
            <p className="text-muted" style={{ fontSize: 13, margin: 0 }}>
              Central drives appear here once you post one.
            </p>
          ) : (
            <div className="dash-list">
              {centralDrives.slice(0, CENTRAL_DRIVES_SHOWN).map((drive) => (
                <div key={drive.id} className="dash-list-row">
                  <span className="dash-list-name">
                    <span className="dash-list-label">{drive.companyName}</span>
                    <span className="dash-list-sub">
                      {drive.roleName} ·{" "}
                      {eligibleDepartmentIdsOf(drive)
                        .map((id) => codeById.get(id) ?? id)
                        .join(", ") || "No departments yet"}
                    </span>
                  </span>
                  <span className="dash-list-end">
                    <Link href={`/super-admin-dashboard/drives/${drive.id}/applications`} className="dash-list-action">
                      Open
                    </Link>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </DashGrid>
    </DashPage>
  );
}
