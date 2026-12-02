import Link from "next/link";
import { CalendarClock, CalendarDays, Check, Clock, IndianRupee, Lock, MapPin, Presentation, UserRound, Users } from "lucide-react";
import { formatDeadline, formatNextStageDate } from "@/lib/drive-date-helpers";
import { formatReportingTime } from "../domain/reporting-time";
import { preDriveSessionLine } from "../domain/pre-drive-session";
import type { DepartmentDrivePreview } from "../queries/get-department-drive-preview";
import type { DriveRecruitment } from "@/features/recruitment/queries/get-drive-recruitment";
import { DashGrid, Kpi, KpiStrip, Panel } from "@/components/charts/dashboard";

/**
 * The Overview and Eligibility tabs of a department drive's workspace.
 *
 * Both render what the server returns: the drive as this department's
 * students receive it (`getDepartmentDrivePreview`, built by the student
 * drive view) and the counts the recruitment query derives from the
 * configured stages. Nothing is computed here — in particular no eligibility.
 *
 * Layout (ui-context §3.19): a KPI strip, then the drive's facts beside its
 * logistics and recruitment steps; explanations are tooltips.
 */

/** A label over a value, for the drive's facts. */
function Fact({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="drv-fact-tile">
      <span className="drv-fact-icon" aria-hidden>
        {icon}
      </span>
      <span>
        <span className="drv-fact-label">{label}</span>
        <span className="drv-fact-value">{children}</span>
      </span>
    </div>
  );
}

/** A logistics line: icon, label, value; "—" when it is not set yet. */
function Line({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="drv-line">
      <span className="drv-fact-icon" aria-hidden>
        {icon}
      </span>
      <span className="drv-line-label">{label}</span>
      <span className="drv-line-value">{value || <span className="text-muted">Not set</span>}</span>
    </div>
  );
}

export function DriveOverviewTab({
  driveId,
  preview,
  counts,
}: {
  driveId: string;
  preview: DepartmentDrivePreview;
  counts: DriveRecruitment["counts"];
}) {
  const { logistics } = preview;
  const description = preview.jobDescriptionText?.trim() ?? "";
  const longDescription = description.length > 420;

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <KpiStrip>
        <Kpi label="Eligible" value={counts.eligible} tip="Your students the eligibility rules let in right now." />
        <Kpi label="Applied" value={counts.applied} tip="Applications from your students." />
        <Kpi label="Shortlisted" value={counts.shortlisted} tip="Past the first stage and still in the process." />
        <Kpi label="Selected" value={counts.selected} tip="Given an offer by this drive." />
        <Kpi label="Rejected" value={counts.rejected} tip="Not selected at some stage." />
        <Kpi label="Placed" value={counts.placed} tip="Placement recorded from this drive." />
      </KpiStrip>

      <DashGrid>
        <Panel span={7} title="The drive">
          <div className="drv-facts-grid">
            <Fact icon={<UserRound size={15} />} label="Role">
              {preview.roleName}
            </Fact>
            <Fact icon={<IndianRupee size={15} />} label="Package">
              {preview.packageText}
            </Fact>
            <Fact icon={<CalendarClock size={15} />} label="Applications close">
              {formatDeadline(new Date(preview.applicationDeadline))}
            </Fact>
            <Fact icon={<CalendarDays size={15} />} label="Next stage">
              {formatNextStageDate(new Date(preview.nextStageDate))}
            </Fact>
          </div>

          {description &&
            (longDescription ? (
              <details className="drv-jd">
                <summary>
                  <span className="drv-jd-text drv-jd-clamped">{description}</span>
                  <span className="drv-jd-more">Show full description</span>
                </summary>
                <p className="drv-jd-text">{description}</p>
              </details>
            ) : (
              <p className="drv-jd-text">{description}</p>
            ))}

          {preview.skills.length > 0 && (
            <div className="drv-skills" aria-label="Skills">
              {preview.skills.map((skill) => (
                <span key={skill} className="drv-skill">
                  {skill}
                </span>
              ))}
            </div>
          )}
        </Panel>

        <div className="dash-panel drv-side" data-span="5">
          <section className="card drv-side-card">
            <h2 className="dash-panel-title">Logistics</h2>
            <Line icon={<MapPin size={15} />} label="Venue" value={logistics.venue} />
            <Line icon={<Clock size={15} />} label="Reporting" value={formatReportingTime(logistics.reportingTime)} />
            <Line
              icon={<Users size={15} />}
              label="Coordinator"
              value={
                logistics.coordinatorName
                  ? `${logistics.coordinatorName}${logistics.coordinatorPhone ? ` · ${logistics.coordinatorPhone}` : ""}`
                  : ""
              }
            />
            {logistics.preDriveSession && (
              <Line
                icon={<Presentation size={15} />}
                label="Pre-placement talk"
                value={preDriveSessionLine(logistics.preDriveSession)}
              />
            )}
          </section>

          <section className="card drv-side-card">
            <div className="dash-panel-head">
              <h2 className="dash-panel-title">Recruitment process</h2>
              <Link href={`/admin-dashboard/drives/${driveId}?tab=pipeline`} className="dash-list-action">
                Manage
              </Link>
            </div>
            {preview.recruitmentStages.length === 0 ? (
              <p className="text-muted" style={{ fontSize: 13, margin: 0 }}>
                No stages yet.
              </p>
            ) : (
              <ol className="drv-steps">
                {preview.recruitmentStages.map((stage, index) => (
                  <li key={stage.name}>
                    <span className="drv-step-num">{index + 1}</span>
                    {stage.name}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </DashGrid>
    </div>
  );
}

export function DriveEligibilityTab({
  driveId,
  preview,
  eligibleCount,
  isCentral,
  locked,
}: {
  driveId: string;
  preview: DepartmentDrivePreview;
  eligibleCount: number;
  isCentral: boolean;
  locked: boolean;
}) {
  const rules = [
    `Batch ${preview.batches?.length ? preview.batches.join(", ") : "— none selected"}`,
    ...(preview.eligibility.length > 0 ? preview.eligibility : []),
  ];

  return (
    <DashGrid>
      <Panel
        span={7}
        title="Who can apply"
        figure={`${eligibleCount} eligible now`}
        info="Decided by the eligibility engine, the same one students see. Students who are already placed never see the drive."
        tools={
          <Link href={`/admin-dashboard/drives/${driveId}?tab=eligible`} className="dash-list-action">
            See who qualifies
          </Link>
        }
      >
        <ul className="drv-rules">
          {rules.map((rule) => (
            <li key={rule}>
              <span className="drv-rule-check" aria-hidden>
                <Check size={13} />
              </span>
              {rule}
            </li>
          ))}
        </ul>
        {preview.eligibility.length === 0 && (
          <p className="text-muted" style={{ fontSize: 12, margin: 0 }}>
            No academic rules beyond the batches.
          </p>
        )}
      </Panel>

      <div className="dash-panel" data-span="5">
        <section className="card drv-side-card">
          <h2 className="dash-panel-title">Changing the rules</h2>
          {locked ? (
            <p className="drv-lock-note">
              <Lock size={14} aria-hidden /> Published: eligibility is read-only now.
            </p>
          ) : isCentral ? (
            <Link href={`/admin-dashboard/drives/${driveId}/configure`} className="btn btn-outline btn-sm" style={{ justifySelf: "start" }}>
              Open the configuration
            </Link>
          ) : (
            <Link href={`/admin-dashboard/drives/${driveId}/edit`} className="btn btn-outline btn-sm" style={{ justifySelf: "start" }}>
              Edit the drive
            </Link>
          )}
        </section>
      </div>
    </DashGrid>
  );
}
