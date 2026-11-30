'use client';

import { PackageOpportunityNote } from '@/features/package-policy/components/package-opportunity-note';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Ban,
  Calendar,
  ChevronDown,
  ChevronUp,
  Building2,
  Eye,
  GraduationCap,
  Lock,
  MapPin,
} from 'lucide-react';
import type { ApplicationStage, ApplicationStatus, Drive } from '@prisma/client';
import { getDriveDisplayStatus } from '@/features/drives/utils/drive-status';
import ApplicationReviewModal from '@/components/drives/application-review-modal';
import type { ApplicationReviewData } from '@/features/applications/utils/application-review-fields';
import { formatDeadline, formatNextStageDate } from '@/lib/drive-date-helpers';
import { parseJsonArray } from '@/lib/parse-json-array';
import StatusBadge from '@/components/ui/status-badge';
import StageTrack from './stage-track';
import { formatPackage } from '@/features/drives/utils/format-package';
import type { WithSerializedPackage } from '@/features/drives/utils/serialize-drive';
import { formatReportingTime } from '@/features/drives/domain/reporting-time';
import { RestrictionNote } from '@/features/student-bans/components/restriction-note';
import SafeLink from '@/components/shared/safe-link';
import type { StatusVariant } from '@/components/ui/status-badge';

/** The header pill once a student has applied: the outcome, not just "applied". */
const APPLIED_STATUS: Record<ApplicationStatus, { label: string; variant: StatusVariant }> = {
  IN_PROGRESS: { label: 'In progress', variant: 'amber' },
  SELECTED: { label: 'Selected', variant: 'green' },
  REJECTED: { label: 'Not selected', variant: 'red' },
  WITHDRAWN: { label: 'Withdrawn', variant: 'gray' },
};

export interface DashboardDriveCardProps {
  drive: WithSerializedPackage<Drive> & {
    /** Set when an offer-rejection ban restricts applying to this drive. */
    packageDecision?: import("@/features/package-policy/domain/package-policy").PackageDecision | null;
    applicationRestriction?: { sequence: number; target: number } | null;
  };
  stage: ApplicationStage | null;
  /** Outcome set by the department admin; null when not applied. */
  applicationStatus?: ApplicationStatus | null;
  applicantCount: number;
  departmentCodes: string[];
  /** Fields the submission card shows, resolved from the drive's config. */
  reviewFields: ApplicationReviewData;
  eligible: boolean;
  academicAssurance?: 'PROVISIONAL' | 'CONFIRMED';
  ineligibilityReasons: string[];
}

/**
 * The rich drive card on the student dashboard: eligibility summary, a
 * four-step selection tracker, and the actions available for the student's
 * current relationship to the drive (apply / view / withdraw).
 */
export default function DashboardDriveCard({
  drive,
  stage,
  applicationStatus = null,
  applicantCount,
  departmentCodes,
  reviewFields,
  eligible,
  academicAssurance,
  ineligibilityReasons,
}: DashboardDriveCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const status = getDriveDisplayStatus(drive);
  const isApplied = stage !== null;
  const isOpen = status === 'open';
  // A ban withholds applying (and the external link); the card stays visible.
  const restriction = !isApplied ? drive.applicationRestriction ?? null : null;

  const logoText = drive.companyName.slice(0, 4).toUpperCase();
  const packageText = formatPackage(drive);
  const selectionRounds = parseJsonArray(drive.selectionRounds);
  const hasLogistics = Boolean(
    drive.venue || drive.reportingTime || drive.pptLink || drive.contactPerson
  );
  const logisticsLabel = drive.venue
    ? drive.venue.split(',')[0]
    : 'Logistics set';

  return (
    <div className="drive-card"><PackageOpportunityNote decision={drive.packageDecision} />
      {/* Header */}
      <div className="drive-card-head" style={{ gap: 12 }}>
        {/* Real logo when the admin uploaded one, else the name tile. */}
        {drive.companyLogoUrl ? (
          <Image
            src={drive.companyLogoUrl}
            alt=""
            width={44}
            height={44}
            className="company-avatar"
            style={{ objectFit: 'contain' }}
          />
        ) : (
          <div className="company-avatar" style={{ fontSize: 12 }}>
            {logoText}
          </div>
        )}

        <div style={{ flex: 1, minWidth: 0 }}>
          {/* The title gets the full width (up to two lines); the status
              pills sit on their own row below, never squeezed beside it. */}
          <div
            className="drive-role"
            title={drive.roleName}
            style={{
              overflow: 'hidden',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
            }}
          >
            {drive.roleName}
          </div>

          <div
            className="drive-company"
            style={{ marginTop: 3, fontSize: 13 }}
          >
            <strong style={{ color: 'var(--text-primary)' }}>
              {drive.companyName}
            </strong>
            {' · '}
            {packageText}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {isApplied ? (
              // One status: where this student's application stands.
              <StatusBadge variant={APPLIED_STATUS[applicationStatus ?? 'IN_PROGRESS'].variant}>
                {APPLIED_STATUS[applicationStatus ?? 'IN_PROGRESS'].label}
              </StatusBadge>
            ) : status === 'open' ? (
              <StatusBadge variant="green">Open</StatusBadge>
            ) : status === 'upcoming' ? (
              <StatusBadge variant="purple">Upcoming</StatusBadge>
            ) : (
              <StatusBadge variant="red">Closed</StatusBadge>
            )}
            {/* Students only ever receive drives they qualify for; once
                applied, that goes without saying. */}
            {!isApplied && <StatusBadge variant="teal">✓ Eligible</StatusBadge>}
          </div>
        </div>
      </div>

      {/* Eligibility meta */}
      <div className="drive-meta-row">
        <span>
          <Calendar size={12} aria-hidden /> {formatNextStageDate(drive.nextStageDate)}
        </span>
        <span>
          <GraduationCap size={12} aria-hidden /> Min CGPA: {drive.minCGPA}
        </span>
        {departmentCodes.length > 0 && (
          <span>
            <Building2 size={12} aria-hidden /> {departmentCodes.join(', ')}
          </span>
        )}
      </div>

      <div className="drive-meta-row">
        <span>
          <Ban size={12} aria-hidden /> Backlogs &le; {drive.maxActiveBacklogs}
        </span>
      </div>

      {/* Deadline + logistics */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        {isOpen ? (
          <span
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <Calendar size={12} aria-hidden /> Deadline:{' '}
            {formatDeadline(drive.applicationDeadline)}
          </span>
        ) : status === 'upcoming' ? (
          <span
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <Calendar size={12} aria-hidden /> Opens{' '}
            {formatDeadline(drive.applicationStartDate)} · Deadline:{' '}
            {formatDeadline(drive.applicationDeadline)}
          </span>
        ) : isApplied ? null : (
          // Once applied, a passed deadline is no longer news.
          <span className="drive-chip danger">Deadline passed</span>
        )}

        {hasLogistics && (
          <span className="drive-chip">
            <MapPin size={11} aria-hidden /> {logisticsLabel}
          </span>
        )}
      </div>

      {/* Selection tracker. The outcome is the header pill, so the track
          shows only how far the student got (no second outcome caption). */}
      <StageTrack
        stage={stage}
        pendingLabels={['Apply', 'Online Test', 'Interview', 'Offer']}
      />

      {/* Expandable detail */}
      {expanded && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 8,
            background: 'var(--surface-1)',
            border: '1px solid var(--border)',
            fontSize: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {drive.jobDescriptionText && (
            <div>
              <div
                style={{
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  marginBottom: 4,
                }}
              >
                Job description
              </div>
              <div
                style={{
                  color: 'var(--text-secondary)',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {drive.jobDescriptionText}
              </div>
            </div>
          )}

          {selectionRounds.length > 0 && (
            <div>
              <div
                style={{
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  marginBottom: 4,
                }}
              >
                Selection process
              </div>
              <div style={{ color: 'var(--text-secondary)' }}>
                {selectionRounds.join(' → ')}
              </div>
            </div>
          )}

          {drive.venue && (
            <div style={{ color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Venue:</strong>{' '}
              {drive.venue}
            </div>
          )}
          {drive.reportingTime && (
            <div style={{ color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>
                Reporting time:
              </strong>{' '}
              {formatReportingTime(drive.reportingTime)}
            </div>
          )}
          {drive.contactPerson && (
            <div style={{ color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>Contact:</strong>{' '}
              {drive.contactPerson}
              {drive.contactPhone ? ` (${drive.contactPhone})` : ''}
            </div>
          )}

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            {drive.jobDescriptionUrl && (
              <SafeLink
                href={drive.jobDescriptionUrl}
                fallback={null}
                style={{ color: 'var(--accent)', fontSize: 12 }}
              >
                View JD ↗
              </SafeLink>
            )}
            {drive.externalApplyUrl && !restriction && (
              <SafeLink
                href={drive.externalApplyUrl}
                fallback={null}
                style={{ color: 'var(--accent)', fontSize: 12 }}
              >
                Company portal ↗
              </SafeLink>
            )}
            {drive.pptLink && (
              <SafeLink
                href={drive.pptLink}
                fallback={null}
                style={{ color: 'var(--teal)', fontSize: 12 }}
              >
                Pre-placement talk ↗
              </SafeLink>
            )}
          </div>
        </div>
      )}

      {/* Primary action row */}
      <div
        className="dc-action-row"
        style={{
          marginTop: 'auto',
          paddingTop: 10,
          borderTop: '1px solid var(--border)',
        }}
      >
        {isApplied ? (
          <>
            {/* "Applied" is already the tracker's first step and the header
                pill; "locked" is the "Submitted — final" note below. */}
            <Link
              href={`/student-dashboard/drives/${drive.id}`}
              className="dc-action-btn view"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                textDecoration: 'none',
              }}
            >
              <Eye size={12} aria-hidden /> View Application
            </Link>
          </>
        ) : (
          <>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {applicantCount} applicant{applicantCount === 1 ? '' : 's'}
            </span>
            {isOpen && restriction ? (

        <RestrictionNote restriction={restriction} compact />
            ) : isOpen ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setReviewOpen(true)}
              >
                Apply now
              </button>
            ) : (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {status === 'upcoming'
                  ? `Opens ${formatDeadline(drive.applicationStartDate)}`
                  : 'Closed'}
              </span>
            )}
            <button
              type="button"
              className="dc-link-btn"
              style={{ marginLeft: 'auto' }}
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
            >
              {expanded ? (
                <ChevronUp size={12} aria-hidden />
              ) : (
                <ChevronDown size={12} aria-hidden />
              )}
              Info
            </button>
          </>
        )}
      </div>

      {/* Secondary action row (applied only) */}
      {isApplied && (
        <div
          className="dc-action-row"
          style={{ justifyContent: 'space-between' }}
        >
          <span
            title="Your submitted details are locked once you apply"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 11,
              color: 'var(--text-muted)',
            }}
          >
            <Lock size={11} aria-hidden /> Submitted — final
          </span>

          <button
            type="button"
            className="dc-link-btn"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? (
              <ChevronUp size={12} aria-hidden />
            ) : (
              <ChevronDown size={12} aria-hidden />
            )}
            Drive info
          </button>
        </div>
      )}

      <ApplicationReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        drive={drive}
        fields={reviewFields}
        eligible={eligible}
        academicAssurance={academicAssurance}
        ineligibilityReasons={ineligibilityReasons}
      />

    </div>
  );
}
