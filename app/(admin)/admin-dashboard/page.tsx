import Link from 'next/link';
import { requireDepartmentAdmin } from '@/lib/auth';
import { getAdminDashboardStats } from '@/features/students/queries/get-admin-dashboard-stats';
import { getDepartmentDriveList } from '@/features/drives/queries/get-department-drive-dashboard';
import { DriveSourceBadge, DriveStatusPill } from '@/features/drives/components/dashboard/drive-status-pill';
import { getAdminActionItems } from '@/features/dashboard/queries/get-action-items';
import { ActionRequiredPanel } from '@/features/dashboard/components/action-required-panel';
import { DepartmentScopeBanner } from '@/components/shared/department-scope-banner';
import { Briefcase, GraduationCap, Users } from 'lucide-react';
import { DashGrid, DashHeader, DashPage, HeaderPill, Kpi, KpiStrip } from '@/components/charts/dashboard';

export const dynamic = 'force-dynamic';

/**
 * Admin Home Page (Department Overview)
 * 
 * Shows KPIs, students needing attention, and recent drives for the admin's department.
 * All data is department-scoped via requireDepartmentAdmin().
 */
export default async function AdminDashboardPage() {
  // Auth: department admin only
  const { department } = await requireDepartmentAdmin();

  // Fetch dashboard data
  const [stats, driveList, actionItems] = await Promise.all([
    getAdminDashboardStats(),
    // The Drives page's own list (department and central drives), so the
    // two never disagree about what this department has.
    getDepartmentDriveList({}),
    getAdminActionItems(),
  ]);

  const deptCode = department.code;

  return (
    <DashPage>
      <DepartmentScopeBanner
        departmentName={department.name}
        departmentCode={deptCode}
        studentCount={stats.totalStudents}
        driveCount={stats.openDrivesCount}
      />

      <DashHeader title="Department Overview">
        {actionItems.length === 0 && <HeaderPill>Nothing waiting</HeaderPill>}
        <Link href="/admin-dashboard/reports" className="btn btn-outline btn-sm">
          Reports
        </Link>
      </DashHeader>

      {/* Only when something is waiting: an empty card would say it in a block of space. */}
      {actionItems.length > 0 && <ActionRequiredPanel items={actionItems} />}

      <KpiStrip>
        <Kpi
          label={`${deptCode} students`}
          value={stats.totalStudents}
          baseline={`${stats.pendingStudents} not registered`}
          icon={<Users size={15} />}
          href="/admin-dashboard/students"
          tip={`${stats.pendingStudents} were imported and have not registered yet; ${stats.optedOutStudents} opted out of placement.`}
        />
        <Kpi
          label="Placement rate"
          value={`${stats.placementRate}%`}
          meter={stats.placementRate}
          baseline={`${stats.placedStudents} placed`}
          icon={<GraduationCap size={15} />}
          href="/admin-dashboard/reports"
          tip="Placed students in the eligible pool ÷ the eligible pool."
        />
        <Kpi
          label="Drives open"
          value={stats.openDrivesCount}
          baseline="taking applications"
          icon={<Briefcase size={15} />}
          href="/admin-dashboard/drives"
          warm={stats.openDrivesCount === 0}
          tip="Drives your students can apply to right now."
        />
      </KpiStrip>

      {/* Drives lead (the longer list); the short attention list does not
          stretch to match it. Same grid as the report pages. */}
      <DashGrid align="start">
        {/* Recent drives */}
        <div className="card dash-panel" data-span="7">
          <div className="dash-section-head">
            <h3 className="section-title" style={{ margin: 0 }}>
              Recent Drives for {deptCode}
            </h3>
            <Link href="/admin-dashboard/drives" className="btn btn-outline btn-sm">
              Manage Drives →
            </Link>
          </div>

          {driveList.rows.length === 0 ? (
            <div className="empty-note">
              Drives appear here once you post one or the placement office assigns one to {deptCode}.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {driveList.rows.slice(0, 4).map((drive) => (
                <Link key={drive.driveId} href={`/admin-dashboard/drives/${drive.driveId}`} className="list-row" style={{ textDecoration: 'none' }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="list-row-title">{drive.companyName}</div>
                    <div className="list-row-meta">
                      {drive.roleName} · {drive.packageText}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <DriveSourceBadge kind={drive.kind} />
                    <DriveStatusPill status={drive.status} stageName={drive.stageName} selectedCount={drive.selectedCount} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
        {/* Students needing attention */}
        <div className="card dash-panel" data-span="5">
          <div className="dash-section-head">
            <h3 className="section-title" style={{ margin: 0 }}>
              {deptCode} Students Needing Attention
            </h3>
            <span className="badge badge-gray">
              {stats.studentsNeedingAttention.length >= 5 ? '5+' : stats.studentsNeedingAttention.length}{' '}
              {stats.studentsNeedingAttention.length === 1 ? 'case' : 'cases'}
            </span>
          </div>

          {stats.studentsNeedingAttention.length === 0 ? (
            <div className="empty-note">
              ✓ All {deptCode} students are in good standing!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {stats.studentsNeedingAttention.map((s) => (
                <Link
                  key={s.id}
                  href="/admin-dashboard/students"
                  style={{ textDecoration: 'none' }}
                >
                  <div
                    className="attn-item"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      padding: '12px 14px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="attn-icon urgent">!</div>
                      <div>
                        <div className="list-row-title">
                          {s.name} ({s.rollNumber})
                        </div>
                        <div className="list-row-meta">
                          CGPA: {s.cgpa ?? '—'} · Backlogs: {s.activeBacklogs}
                        </div>
                      </div>
                    </div>
                    <span className="badge badge-red">Attention</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

      </DashGrid>
    </DashPage>
  );
}
