"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  CalendarDays,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  IndianRupee,
  MapPin,
  Phone,
  Presentation,
  UserRound,
  Users,
} from "lucide-react";
import { formatNextStageDate, formatDeadline } from "@/lib/drive-date-helpers";
import { eligibleDepartmentIdsOf } from "../utils/eligible-departments";
import { getDriveStatus } from "../utils/drive-status";
import { MasterDriveSettings } from "./master-drive-settings";
import { DriveAssignmentPanel } from "./drive-assignment-panel";
import type { CentralDriveListItem } from "../queries/get-central-drives";
import { getDriveActivity, type DriveActivityItem } from "../queries/get-drive-activity";
import { formatPackage } from "../utils/format-package";
import { parseJsonArray } from "@/lib/parse-json-array";
import { formatReportingTime } from "@/features/drives/domain/reporting-time";
import SafeLink from "@/components/shared/safe-link";
import { Panel } from "@/components/charts/dashboard";

/**
 * The detail of one master (central) drive, beside the Super Admin's list.
 *
 * Layout (ui-context §3.20): a summary card (identity, status, four facts),
 * pill tabs on the navy, and per tab panels in the dashboard style.
 * Everything shown comes from the list query or the tab's own server call.
 */

interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}

interface CentralDriveDetailPanelProps {
  drive: CentralDriveListItem;
  departments: DepartmentOption[];
}

type DetailTab = "overview" | "departments" | "stages" | "applications" | "activity";

const TABS: { id: DetailTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "departments", label: "Departments" },
  { id: "stages", label: "Stages & rules" },
  { id: "applications", label: "Applications" },
  { id: "activity", label: "Activity" },
];

const DEPT_STATUS_BADGE: Record<string, string> = {
  ASSIGNED: "badge-gray",
  CONFIGURED: "badge-purple",
  PUBLISHED: "badge-green",
  CLOSED: "badge-amber",
  ARCHIVED: "badge-gray",
  CANCELLED: "badge-red",
};

const DEPT_STATUS_WORD: Record<string, string> = {
  ASSIGNED: "Assigned",
  CONFIGURED: "Configuring",
  PUBLISHED: "Published",
  CLOSED: "Closed",
  ARCHIVED: "Archived",
  CANCELLED: "Cancelled",
};

const DEPT_STATUS_HELP: Record<string, string> = {
  ASSIGNED: "Not configured by the department yet",
  CONFIGURED: "Saved as a draft by the department",
  PUBLISHED: "Live to the department's students",
  CLOSED: "No new applications",
  ARCHIVED: "Archived",
  CANCELLED: "Cancelled",
};

const MASTER_BADGE: Record<string, string> = {
  DRAFT: "badge-amber",
  PUBLISHED: "badge-green",
  ARCHIVED: "badge-gray",
  CANCELLED: "badge-red",
};

const MASTER_WORD: Record<string, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
  CANCELLED: "Cancelled",
};

/** An icon, a label and a value; "Not set" when there is no value. */
function Line({ icon, label, children }: { icon: React.ReactNode; label: string; children?: React.ReactNode }) {
  return (
    <div className="drv-line">
      <span className="drv-fact-icon" aria-hidden>
        {icon}
      </span>
      <span className="drv-line-label">{label}</span>
      <span className="drv-line-value">{children || <span className="text-muted">Not set</span>}</span>
    </div>
  );
}

function LinkLine({ icon, label, url }: { icon: React.ReactNode; label: string; url: string | null }) {
  return (
    <Line icon={icon} label={label}>
      {url ? (
        <SafeLink href={url} fallback={null} className="cd-link">
          <span className="cd-link-text">{url.replace(/^https?:\/\//, "")}</span>
          <ExternalLink size={12} aria-hidden />
        </SafeLink>
      ) : null}
    </Line>
  );
}

/** A long block of text: five lines, then "Show all". */
function Clamped({ text }: { text: string }) {
  if (text.length <= 420) return <p className="drv-jd-text">{text}</p>;
  return (
    <details className="drv-jd">
      <summary>
        <span className="drv-jd-text drv-jd-clamped">{text}</span>
        <span className="drv-jd-more">Show all</span>
      </summary>
      <p className="drv-jd-text">{text}</p>
    </details>
  );
}

function OverviewTab({ drive, eligibleCodes }: { drive: CentralDriveListItem; eligibleCodes: string[] }) {
  const skills = parseJsonArray(drive.skills);
  const description = drive.jobDescriptionText?.trim() ?? "";
  const requirements = drive.requirements?.trim() ?? "";

  return (
    <div className="cd-stack">
      <Panel title="About the role">
        {description ? <Clamped text={description} /> : <p className="text-muted cd-note">No description added.</p>}
        {requirements && (
          <div className="cd-sub">
            <h3 className="cd-sub-title">Requirements</h3>
            <Clamped text={requirements} />
          </div>
        )}
        {skills.length > 0 && (
          <div className="drv-skills" aria-label="Skills">
            {skills.map((skill) => (
              <span key={skill} className="drv-skill">
                {skill}
              </span>
            ))}
          </div>
        )}
      </Panel>

      <div className="cd-two">
        <section className="card drv-side-card">
          <h2 className="dash-panel-title">Eligibility</h2>
          <Line icon={<GraduationCap size={15} />} label="Min CGPA">
            {String(drive.minCGPA)}
          </Line>
          <Line icon={<FileText size={15} />} label="Max backlogs">
            {String(drive.maxActiveBacklogs)}
          </Line>
          <Line icon={<Users size={15} />} label="Departments">
            {eligibleCodes.length > 0 ? (
              <span className="cd-codes">
                {eligibleCodes.map((code) => (
                  <span key={code} className="cd-code">
                    {code}
                  </span>
                ))}
              </span>
            ) : null}
          </Line>
        </section>

        <section className="card drv-side-card">
          <h2 className="dash-panel-title">Logistics defaults</h2>
          <Line icon={<MapPin size={15} />} label="Venue">
            {drive.venue}
          </Line>
          <Line icon={<Clock size={15} />} label="Reporting">
            {formatReportingTime(drive.reportingTime)}
          </Line>
          <Line icon={<UserRound size={15} />} label="Contact">
            {drive.contactPerson}
          </Line>
          <Line icon={<Phone size={15} />} label="Phone">
            {drive.contactPhone}
          </Line>
        </section>
      </div>

      <section className="card drv-side-card">
        <h2 className="dash-panel-title">Links</h2>
        <LinkLine icon={<Globe size={15} />} label="Career portal" url={drive.externalApplyUrl} />
        <LinkLine icon={<Presentation size={15} />} label="Pre-placement talk" url={drive.pptLink} />
        <LinkLine icon={<FileText size={15} />} label="JD (PDF)" url={drive.jobDescriptionUrl} />
      </section>
    </div>
  );
}

function ApplicationsTab({ drive }: { drive: CentralDriveListItem }) {
  const { deptStatusSummary, _count } = drive;
  // Any department whose drive was ever live can hold applications.
  const hasApplications = (status: string) => ["PUBLISHED", "CLOSED", "CANCELLED", "ARCHIVED"].includes(status);

  return (
    <Panel
      title="Applications by department"
      figure={String(_count.applications)}
      info="Every department runs its own copy of this drive. Open a department to see its applicants."
      tools={
        _count.applications > 0 ? (
          <Link href={`/super-admin-dashboard/drives/${drive.id}/applications`} className="btn btn-primary btn-sm cd-tools-end">
            All applications →
          </Link>
        ) : undefined
      }
    >
      {deptStatusSummary.length === 0 ? (
        <div className="dt-empty">
          <strong>No departments assigned yet</strong>
          <span className="text-muted">Assign departments from the Departments tab.</span>
        </div>
      ) : (
        <div className="table-wrap dt-table-wrap">
          <table className="dt-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {deptStatusSummary.map((dept) => (
                <tr key={dept.departmentId}>
                  <td>
                    <span className="dt-person">
                      <span className="dt-person-text">
                        <span className="dt-name">{dept.departmentCode}</span>
                        <span className="dt-meta">{dept.departmentName}</span>
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${DEPT_STATUS_BADGE[dept.status] ?? "badge-gray"}`} title={DEPT_STATUS_HELP[dept.status]}>
                      {DEPT_STATUS_WORD[dept.status] ?? dept.status}
                    </span>
                  </td>
                  <td className="dt-actions">
                    {hasApplications(dept.status) && (
                      <Link
                        href={`/super-admin-dashboard/drives/${drive.id}/applications?dept=${encodeURIComponent(dept.departmentCode)}`}
                        className="btn btn-ghost btn-sm"
                      >
                        View applicants
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function ActivityTab({ drive }: { drive: CentralDriveListItem }) {
  const [items, setItems] = useState<DriveActivityItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setItems(null);
    setFailed(false);
    getDriveActivity(drive.id)
      .then((rows) => {
        if (!cancelled) setItems(rows);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [drive.id]);

  return (
    <Panel
      title="Activity"
      info="What has been recorded for this master drive and its department drives, newest first."
      tools={
        <Link href="/audit-logs" className="dash-list-action cd-tools-end">
          Full audit log
        </Link>
      }
    >
      {failed && <div className="dt-error">Could not load the activity.</div>}
      {!failed && items === null && <div className="skeleton" style={{ height: 120, borderRadius: 8 }} />}
      {items && items.length === 0 && (
        <div className="dt-empty">
          <strong>Nothing recorded yet</strong>
          <span className="text-muted">Changes to this drive will show here.</span>
        </div>
      )}
      {items && items.length > 0 && (
        <ol className="cd-timeline">
          {items.map((item) => (
            <li key={item.id}>
              <span className="cd-timeline-dot" aria-hidden />
              <span className="cd-timeline-text">{item.summary}</span>
              <span className="dt-meta">
                {new Date(item.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · {item.actorEmail}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

export function CentralDriveDetailPanel({ drive, departments }: CentralDriveDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");

  const eligibleCodes = useMemo(() => {
    const byId = new Map(departments.map((dept) => [dept.id, dept.code]));
    return eligibleDepartmentIdsOf(drive)
      .map((id) => byId.get(id))
      .filter((code): code is string => Boolean(code));
  }, [drive, departments]);

  const status = getDriveStatus(drive);
  const packageText = formatPackage(drive);
  const publishedCount = drive.deptStatusSummary.filter((d) => d.status === "PUBLISHED").length;
  const totalAssigned = drive.deptStatusSummary.length;
  const applications = drive._count.applications;

  const tabCount: Partial<Record<DetailTab, number>> = {
    departments: totalAssigned,
    applications,
  };

  return (
    <div className="cd-detail">
      <section className="card cd-summary">
        <div className="cd-summary-head">
          <span className="cd-logo" aria-hidden>
            {drive.companyName.trim().charAt(0).toUpperCase()}
          </span>
          <div className="cd-summary-title">
            <h2>{drive.companyName}</h2>
            <p>{drive.roleName}</p>
          </div>
          <div className="cd-summary-badges">
            <span className={`badge ${status === "open" ? "badge-teal" : "badge-gray"}`}>
              {status === "open" ? "Applications open" : "Applications closed"}
            </span>
            <span className={`badge ${MASTER_BADGE[drive.lifecycleStatus] ?? "badge-gray"}`} title="The master drive's own status">
              {MASTER_WORD[drive.lifecycleStatus] ?? drive.lifecycleStatus}
            </span>
          </div>
        </div>
        <div className="cd-facts">
          <div className="drv-fact-tile">
            <span className="drv-fact-icon" aria-hidden>
              <IndianRupee size={15} />
            </span>
            <span>
              <span className="drv-fact-label">Package</span>
              <span className="drv-fact-value">{packageText}</span>
            </span>
          </div>
          <div className="drv-fact-tile">
            <span className="drv-fact-icon" aria-hidden>
              <Users size={15} />
            </span>
            <span>
              <span className="drv-fact-label">Departments live</span>
              <span className="drv-fact-value">
                {publishedCount} of {totalAssigned}
              </span>
            </span>
          </div>
          <div className="drv-fact-tile">
            <span className="drv-fact-icon" aria-hidden>
              <CalendarClock size={15} />
            </span>
            <span>
              <span className="drv-fact-label">Applications close</span>
              <span className="drv-fact-value">{formatDeadline(new Date(drive.applicationDeadline))}</span>
            </span>
          </div>
          <div className="drv-fact-tile">
            <span className="drv-fact-icon" aria-hidden>
              <CalendarDays size={15} />
            </span>
            <span>
              <span className="drv-fact-label">Next stage</span>
              <span className="drv-fact-value">{formatNextStageDate(new Date(drive.nextStageDate))}</span>
            </span>
          </div>
        </div>
      </section>

      {/* A complete tab pattern (UI audit F21): one tab stop, arrow keys,
          Home and End move between tabs and select them. */}
      <div
        role="tablist"
        aria-label="Drive detail tabs"
        className="dt-tabs on-navy cd-tabs"
        onKeyDown={(event) => {
          const ids = TABS.map((entry) => entry.id);
          const at = ids.indexOf(activeTab);
          const next =
            event.key === "ArrowRight"
              ? ids[(at + 1) % ids.length]
              : event.key === "ArrowLeft"
                ? ids[(at - 1 + ids.length) % ids.length]
                : event.key === "Home"
                  ? ids[0]
                  : event.key === "End"
                    ? ids[ids.length - 1]
                    : null;
          if (!next) return;
          event.preventDefault();
          setActiveTab(next);
          document.getElementById(`drive-tab-${next}`)?.focus();
        }}
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`drive-tab-${tab.id}`}
            className={`dt-tab${activeTab === tab.id ? " is-active" : ""}`}
            onClick={() => setActiveTab(tab.id)}
            aria-selected={activeTab === tab.id}
            aria-controls="drive-tab-panel"
            tabIndex={activeTab === tab.id ? 0 : -1}
          >
            {tab.label}
            {Boolean(tabCount[tab.id]) && <span className="dt-tab-count">{tabCount[tab.id]}</span>}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="drive-tab-panel" aria-labelledby={`drive-tab-${activeTab}`} className="cd-panel">
        {activeTab === "overview" && <OverviewTab drive={drive} eligibleCodes={eligibleCodes} />}
        {activeTab === "departments" && <DriveAssignmentPanel driveId={drive.id} lifecycleStatus={drive.lifecycleStatus} />}
        {activeTab === "stages" && <MasterDriveSettings drive={drive} />}
        {activeTab === "applications" && <ApplicationsTab drive={drive} />}
        {activeTab === "activity" && <ActivityTab drive={drive} />}
      </div>
    </div>
  );
}
