import { requireStudent } from '@/lib/auth';
import { getMyApplications } from '@/features/applications/queries/get-my-applications';
import { getDriveStatus } from '@/features/drives/utils/drive-status';
import { formatNextStageDate } from '@/lib/drive-date-helpers';
import StatusBadge from '@/components/ui/status-badge';
import Pagination from '@/components/ui/pagination';
import Link from 'next/link';
import { Fragment } from 'react';
import { PromotionDetails } from '@/features/applications/components/promotion-details';
import { ChevronRight } from 'lucide-react';

import { formatPackage } from '@/features/drives/utils/format-package';
interface ApplicationsPageProps {
  searchParams: Promise<{
    page?: string;
  }>;
}

/**
 * My Applications Page
 *
 * Shows all applications submitted by the student
 */
export default async function ApplicationsPage({ searchParams }: ApplicationsPageProps) {
  const { user, student } = await requireStudent();

  // Parse page from search params
  const params = await searchParams;
  const page = parseInt(params.page || '1', 10);
  const pageSize = 25;

  // Get applications
  const applicationsResult = await getMyApplications(student.id, page, pageSize);

  // Empty state
  if (applicationsResult.totalCount === 0) {
    return (
      <div style={{ maxWidth: 1600, margin: '0 auto' }}>
        <div className="page-head">
          <h1 className="page-title" style={{ margin: 0 }}>
            My Applications
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
            Track all your submitted applications
          </p>
        </div>

        <div
          style={{
            padding: '72px 24px',
            textAlign: 'center',
            borderRadius: 16,
            border: '1px solid var(--border)',
            background: 'var(--surface-0)',
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 16 }}>🗂</div>
          <h2
            style={{
              fontSize: 20,
              fontWeight: 500,
              letterSpacing: '-0.02em',
              color: 'var(--text-primary)',
              marginBottom: 8,
            }}
          >
            No applications yet
          </h2>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 20 }}>
            Browse eligible drives and apply to get started.
          </p>
          <Link href="/student-dashboard/drives" className="btn btn-primary">
            Browse Drives →
          </Link>
        </div>
      </div>
    );
  }

  const activeCount = applicationsResult.data.filter((a) => getDriveStatus(a.drive) === 'open').length;
  const closedCount = applicationsResult.data.filter((a) => getDriveStatus(a.drive) === 'closed').length;

  const thStyle: React.CSSProperties = {
    padding: '12px 18px',
    textAlign: 'left',
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--text-muted)',
    letterSpacing: '0.01em',
  };
  const tdStyle: React.CSSProperties = {
    padding: '16px 18px',
    fontSize: 13,
    color: 'var(--text-primary)',
    verticalAlign: 'middle',
  };
  const subTextStyle: React.CSSProperties = {
    fontSize: 12,
    color: 'var(--text-muted)',
    marginTop: 3,
  };

  const summaryStats = [
    { label: 'Total Applications', value: applicationsResult.totalCount },
    { label: 'Active Drives', value: activeCount },
    { label: 'Closed Drives', value: closedCount },
  ];

  return (
    <div>
      {/* My Applications */}
      <section style={{ paddingBottom: 36 }}>
        <div
          className="page-head"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h1 className="page-title" style={{ margin: 0 }}>
              My Applications
            </h1>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              {applicationsResult.totalCount} application{applicationsResult.totalCount !== 1 ? 's' : ''} submitted
            </p>
          </div>
          <Link href="/student-dashboard/drives" className="btn btn-primary">
            Browse Drives <ChevronRight size={14} />
          </Link>
        </div>

        {/* Applications Table */}
        <div
          className="table-wrap"
        >
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--surface-0)', borderBottom: '1px solid var(--border)' }}>
                  <th style={thStyle}>Company</th>
                  <th style={thStyle}>Role &amp; Package</th>
                  <th style={thStyle}>Submission</th>
                  <th style={thStyle}>Next Milestone</th>
                  <th style={thStyle}>Status</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {applicationsResult.data.map((application, index) => {
                  const driveStatus = getDriveStatus(application.drive);
                  const appliedDate = new Date(application.appliedAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  });

                  const isLast = index === applicationsResult.data.length - 1;
                  const details = application.driveCancelled ? null : application.stageDetails;

                  return (
                    <Fragment key={application.id}>
                    <tr
                      style={{
                        borderBottom: !isLast && !details ? '1px solid var(--border)' : 'none',
                      }}
                    >
                      <td style={{ ...tdStyle, fontSize: 14, fontWeight: 500 }}>
                        {application.drive.companyName}
                      </td>
                      <td style={tdStyle}>
                        {application.drive.roleName}
                        <div style={subTextStyle}>{formatPackage(application.drive)}</div>
                      </td>
                      <td style={tdStyle}>
                        {appliedDate}
                        {application.snapshotCgpa && (
                          <div
                            style={subTextStyle}
                            title={`Applied with CGPA ${application.snapshotCgpa}, ${application.snapshotBacklogs} backlogs`}
                          >
                            CGPA: {application.snapshotCgpa}
                          </div>
                        )}
                      </td>
                      <td style={tdStyle}>{formatNextStageDate(application.drive.nextStageDate)}</td>
                      <td style={tdStyle}>
                        {application.driveCancelled ? (
                          <StatusBadge variant="red">CANCELLED</StatusBadge>
                        ) : driveStatus === 'open' ? (
                          <StatusBadge variant="green">OPEN</StatusBadge>
                        ) : driveStatus === 'upcoming' ? (
                          <StatusBadge variant="amber">UPCOMING</StatusBadge>
                        ) : (
                          <StatusBadge variant="red">CLOSED</StatusBadge>
                        )}
                        {/* Recruitment progress — set by the department, read-only here. */}
                        {application.stageLabel && (
                          <div style={subTextStyle}>
                            Stage: {application.stageLabel}
                            {application.status === 'SELECTED' && ' · Selected'}
                            {application.status === 'REJECTED' && ' · Not selected'}
                          </div>
                        )}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        <Link
                          href={`/student-dashboard/drives/${application.drive.id}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 13,
                            fontWeight: 500,
                            color: 'var(--accent)',
                            textDecoration: 'none',
                          }}
                        >
                          View drive <ChevronRight size={14} />
                        </Link>
                      </td>
                    </tr>
                    {/* What the department sent with the promotion into this stage. */}
                    {details && (
                      <tr style={{ borderBottom: isLast ? 'none' : '1px solid var(--border)' }}>
                        <td colSpan={6} style={{ padding: '0 18px 16px' }}>
                          <PromotionDetails
                            details={details}
                            title={`Next round details${application.stageLabel ? ` — ${application.stageLabel}` : ''}`}
                          />
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {applicationsResult.totalCount > pageSize && (
            <Pagination
              page={applicationsResult.page}
              pageSize={applicationsResult.pageSize}
              totalCount={applicationsResult.totalCount}
              onPageChange={(newPage) => {
                // This will be handled by the client-side navigation
                // We need a client component wrapper for this
              }}
            />
          )}
        </div>
      </section>

      {/* Application Summary */}
      <section>
        <div>
          <h2 className="section-title" style={{ margin: '0 0 16px' }}>
            Application Summary
          </h2>
          {/* Tiles split evenly for the space the page has (sidebar open or not). */}
          <div className="tiles-even-wrap">
          <div
            className="tiles-even"
            data-n={summaryStats.length}
            style={{ '--tiles-gap': '16px' } as React.CSSProperties}
          >
            {summaryStats.map((stat) => (
              <div key={stat.label} className="kpi-card">
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    marginBottom: 10,
                  }}
                >
                  {stat.label}
                </div>
                <div className="kpi-value">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
          </div>
        </div>
      </section>
    </div>
  );
}
