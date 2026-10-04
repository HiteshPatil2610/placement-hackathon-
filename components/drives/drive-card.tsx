'use client';

import { PackageOpportunityNote } from '@/features/package-policy/components/package-opportunity-note';
import Image from 'next/image';
import { useState } from 'react';
import type { Drive } from '@prisma/client';
import { getDriveDisplayStatus } from '@/features/drives/utils/drive-status';
import { formatDeadline, formatNextStageDate } from '@/lib/drive-date-helpers';
import { parseJsonArray } from '@/lib/parse-json-array';
import {
  eligibleDepartmentIdsOf,
  type HasEligibleDepartmentLinks,
} from '@/features/drives/utils/eligible-departments';
import StatusBadge from '@/components/ui/status-badge';

import { formatPackage } from '@/features/drives/utils/format-package';
import type { WithSerializedPackage } from '@/features/drives/utils/serialize-drive';
import { formatReportingTime } from '@/features/drives/domain/reporting-time';
import { RestrictionNote } from '@/features/student-bans/components/restriction-note';
import SafeLink from '@/components/shared/safe-link';

interface DriveCardProps {
  drive: WithSerializedPackage<Drive & HasEligibleDepartmentLinks> & {
    /** Set when an offer-rejection ban restricts applying to this drive. */
    packageDecision?: import("@/features/package-policy/domain/package-policy").PackageDecision | null;
    applicationRestriction?: { sequence: number; target: number } | null;
  };
  isApplied: boolean;
  applicantCount?: number;
  departmentMap?: Record<string, string>; // dept ID -> dept code
  onApplyClick: (driveId: string) => void;
}

/**
 * DriveCard component - displays a single drive with V1 constraints
 *
 * V1 Changes from temp frontend:
 * - NO stage stepper (V1 has no application stage tracking)
 * - NO withdraw button (applications are immutable)
 * - NO edit button (applications are immutable)
 * - NO readiness/resume scores (deferred out of V1)
 * - Status is COMPUTED from deadline + next stage date, never stored
 * - Only shows eligible drives (server filters)
 */
export function DriveCard({
  drive,
  isApplied,
  applicantCount = 0,
  departmentMap = {},
  onApplyClick,
}: DriveCardProps) {
  const [expanded, setExpanded] = useState(false);

  const status = getDriveDisplayStatus(drive);
  const isOpen = status === 'open';
  // A ban withholds applying (and the external link); the card stays visible.
  const restriction = !isApplied ? drive.applicationRestriction ?? null : null;
  const canApply = isOpen && !restriction;

  const departmentCodes = eligibleDepartmentIdsOf(drive)
    .map((id) => departmentMap[id])
    .filter((code): code is string => Boolean(code));

  const logoText = drive.companyName.slice(0, 4).toUpperCase();
  const packageText = formatPackage(drive);

  const hasLogistics = Boolean(
    drive.venue || drive.reportingTime || drive.pptLink || drive.externalApplyUrl
  );
  const venueShort = drive.venue ? drive.venue.split(',')[0] : 'Logistics set';

  const selectionRounds = parseJsonArray(drive.selectionRounds);

  return (
    <div
      className="drive-card"
      style={{
        padding: 20,
        borderRadius: 16,
        border: '1px solid var(--border)',
        background: 'var(--surface-2)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        {/* Real logo when the admin uploaded one, else the name tile. */}
        {drive.companyLogoUrl ? (
          <Image
            src={drive.companyLogoUrl}
            alt=""
            width={46}
            height={46}
            style={{
              borderRadius: 12,
              objectFit: 'contain',
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              flexShrink: 0,
            }}
          />
        ) : (
          <div
            className="company-avatar"
            style={{
              width: 46,
              height: 46,
              borderRadius: 12,
              background: 'var(--accent-light)',
              color: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 500,
              fontSize: 12,
              letterSpacing: '0.02em',
              flexShrink: 0,
            }}
          >
            {logoText}
          </div>
        )}

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              justifyContent: 'space-between',
            }}
          >
            <div
              className="drive-role"
              style={{
                fontWeight: 500,
                fontSize: 16,
                color: 'var(--text-primary)',
                textOverflow: 'ellipsis',
                overflow: 'hidden',
                whiteSpace: 'nowrap',
              }}
              title={drive.roleName}
            >
              {drive.roleName}
            </div>
            {status === 'open' && <StatusBadge variant="green">Open</StatusBadge>}
            {status === 'upcoming' && (
              <StatusBadge variant="purple">Upcoming</StatusBadge>
            )}
            {status === 'closed' && <StatusBadge variant="red">Closed</StatusBadge>}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
            <strong style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{drive.companyName}</strong>
            {' · '}
            {packageText}
          </div>
        </div>
      </div>

      {/* Eligibility meta */}
      <div
        style={{
          display: 'flex',
          gap: '6px 14px',
          flexWrap: 'wrap',
          fontSize: 12,
          color: 'var(--text-secondary)',
          padding: '10px 12px',
          borderRadius: 10,
          background: 'var(--surface-0)',
        }}
      >
        <span>📅 {formatNextStageDate(drive.nextStageDate)}</span>
        <span>🎓 Min CGPA: {drive.minCGPA}</span>
        {departmentCodes.length > 0 && <span>🏢 {departmentCodes.join(', ')}</span>}
      </div>

      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
        🚫 Backlogs ≤ {drive.maxActiveBacklogs}
      </div>

      {/* Deadline + logistics */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        {isOpen ? (
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            📅 Deadline: {formatDeadline(drive.applicationDeadline)}
          </span>
        ) : status === 'upcoming' ? (
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            📅 Opens {formatDeadline(drive.applicationStartDate)} · Deadline:{' '}
            {formatDeadline(drive.applicationDeadline)}
          </span>
        ) : (
          <span
            style={{
              fontSize: 10,
              fontWeight: 600,
              padding: '3px 8px',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--red-light)',
              color: 'var(--red)',
            }}
          >
            Deadline passed
          </span>
        )}

        {hasLogistics && (
          <span
            style={{
              fontSize: 10,
              padding: '3px 8px',
              borderRadius: 'var(--radius-pill)',
              background: 'var(--surface-1)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border)',
            }}
          >
            📍 {venueShort}
          </span>
        )}
      </div>

      {/* Expandable details panel */}
      {expanded && (
        <div
          style={{
            padding: '14px 16px',
            borderRadius: 12,
            background: 'var(--surface-0)',
            border: '1px solid var(--border)',
            fontSize: 12.5,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {drive.jobDescriptionText && (
            <div>
              <div style={{ fontWeight: 500, color: 'var(--text-primary)', marginBottom: 4 }}>
                Job Description
              </div>
              <div style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                {drive.jobDescriptionText}
              </div>
            </div>
          )}

          {drive.jobDescriptionUrl && (
            <SafeLink
              href={drive.jobDescriptionUrl}
              fallback={null}
              style={{ color: 'var(--accent)', textDecoration: 'none' }}
            >
              📄 View JD (PDF) ↗
            </SafeLink>
          )}

          {selectionRounds.length > 0 && (
            <div>
              <div style={{ fontWeight: 500, color: 'var(--text-primary)', marginBottom: 4 }}>
                Selection Process
              </div>
              <div style={{ color: 'var(--text-secondary)' }}>
                {selectionRounds.join(' → ')}
              </div>
            </div>
          )}

          {hasLogistics && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
              <div style={{ fontWeight: 500, color: 'var(--text-primary)', marginBottom: 6 }}>
                Venue &amp; Logistics
              </div>
              {drive.venue && (
                <div style={{ marginBottom: 4 }}>
                  📍 <strong>Venue:</strong> {drive.venue}
                </div>
              )}
              {drive.reportingTime && (
                <div style={{ marginBottom: 4 }}>
                  ⏰ <strong>Reporting Time:</strong> {formatReportingTime(drive.reportingTime)}
                </div>
              )}
              {drive.contactPerson && (
                <div style={{ marginBottom: 4 }}>
                  👤 <strong>Contact:</strong> {drive.contactPerson}
                  {drive.contactPhone && ` (${drive.contactPhone})`}
                </div>
              )}
            </div>
          )}

          {((drive.externalApplyUrl && !restriction) || drive.pptLink) && (
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {drive.externalApplyUrl && !restriction && (
                <SafeLink
                  href={drive.externalApplyUrl}
                  fallback={null}
                  style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none', fontSize: 11 }}
                >
                  🔗 Company Portal ↗
                </SafeLink>
              )}
              {drive.pptLink && (
                <SafeLink
                  href={drive.pptLink}
                  fallback={null}
                  style={{ color: 'var(--teal)', fontWeight: 600, textDecoration: 'none', fontSize: 11 }}
                >
                  🎥 PPT Link ↗
                </SafeLink>
              )}
            </div>
          )}
        </div>
      )}

      {/* Action strip */}
      <div
        className="dc-action-row"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginTop: 'auto',
          paddingTop: 14,
          borderTop: '1px solid var(--border)',
          flexWrap: 'wrap',
        }}
      >
        {isApplied ? (
          <>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 'var(--radius-pill)',
                background: 'var(--teal-light)',
                color: 'var(--teal)',
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              ✓ Applied
            </span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ fontSize: 11 }}
              onClick={() => onApplyClick(drive.id)}
            >
              👁 View Application
            </button>
          </>
        ) : (
          <>
            <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              {applicantCount} applicant{applicantCount !== 1 ? 's' : ''}
            </span>
            {canApply ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ fontSize: 12 }}
                onClick={() => onApplyClick(drive.id)}
              >
                Apply now
              </button>
            ) : restriction && isOpen ? (

        <RestrictionNote restriction={restriction} compact />
            ) : (
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {status === 'upcoming'
                  ? `Opens ${formatDeadline(drive.applicationStartDate)}`
                  : 'Closed'}
              </span>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          style={{
            marginLeft: 'auto',
            padding: '4px 8px',
            fontSize: 11,
            fontWeight: 500,
            border: 'none',
            background: 'transparent',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
          }}
        >
          {expanded ? '▲ Less' : '▾ Info'}
        </button>
      </div>
    </div>
  );
}
