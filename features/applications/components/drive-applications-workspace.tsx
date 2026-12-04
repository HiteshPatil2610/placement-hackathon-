"use client";

import { Fragment, useEffect, useState } from "react";
import { FilterSheet } from "@/components/shared/filter-sheet";
import { useRouter } from "next/navigation";
import type { ApplicationStatus, RecruitmentStageType } from "@prisma/client";
import { exportToCsv } from "@/lib/csv-export";
import type { DriveApplicationItem } from "../queries/get-drive-applications";
import { STAGE_LABELS, STATUS_LABELS } from "../utils/application-progress";
import { StageHistory } from "./stage-history";
import { SubmissionRecord } from "./submission-record";
import { PromotionRoundCard } from "./promotion-round-card";
import { batchLabel, formatBatch } from "@/features/students/utils/batch";
import DateField from "@/components/ui/date-field";
import { StudentDetailsDialog } from "@/components/admin/students/student-details-dialog";
import { isAcademicRecordConfirmed } from "@/features/students/utils/academic-verification";
import { Download, Search } from "lucide-react";
import { DataTableFooter, initialsOf } from "@/components/shared/data-table";
import { InfoTip } from "@/components/charts/dashboard";

/**
 * The Applications tab of a department drive: who applied, where they are in
 * the drive's configured pipeline, filters, stage history — and one
 * **Promote students** button that opens the promotion card.
 *
 * Stages and outcomes are never set by hand here. They change only through a
 * promotion round (`PromotionRoundCard`): the ticked applicants at a stage
 * move to the next one, the rest are marked not selected, and at the Offer
 * stage the round is the final selection. The table only shows the result.
 *
 * The stages come from the drive's active pipeline — whatever it is: nothing
 * here names Aptitude, Technical, HR or Offer. Filters live in the URL, so a
 * filtered view can be shared and survives a refresh; the server applies them
 * inside the department scope.
 */

export interface StageOption {
  id: string;
  name: string;
  stageType: RecruitmentStageType;
  isEnabled: boolean;
}

interface Filters {
  q: string;
  batch: string;
  stage: string;
  status: string;
  placement: string;
  from: string;
  to: string;
}


const STATUS_BADGE: Record<ApplicationStatus, string> = {
  IN_PROGRESS: "badge-purple",
  SELECTED: "badge-green",
  REJECTED: "badge-red",
  WITHDRAWN: "badge-gray",
};

/** What the table calls an outcome: a rejection reads "Not selected". */
const OUTCOME_LABEL: Record<ApplicationStatus, string> = {
  ...STATUS_LABELS,
  REJECTED: "Not selected",
};

export function DriveApplicationsWorkspace({
  driveId,
  stages,
  applications,
  totalCount,
  page,
  pageSize,
  filters,
  companyName,
  roleName,
  batchYears,
  cancelled,
}: {
  driveId: string;
  /** The drive's active pipeline for this department, in order. */
  stages: StageOption[];
  applications: DriveApplicationItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  filters: Filters;
  companyName: string;
  roleName: string;
  /** Kept for callers; the final selection shows its own confirmation. */
  packageText?: string | null;
  /** Batch years this department's students have, for the filter. */
  batchYears: number[];
  cancelled: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(filters);
  const [promoting, setPromoting] = useState(false);
  // The student whose profile is open to review their academic record.
  const [reviewingStudentId, setReviewingStudentId] = useState<string | null>(null);
  // One expanded panel at a time, keyed "<applicationId>:<panel>" so opening
  // the submission closes the history rather than stacking two rows.
  const [open, setOpen] = useState<string | null>(null);
  const toggleDetail = (applicationId: string, panel: "history" | "submission") => {
    const key = `${applicationId}:${panel}`;
    setOpen((current) => (current === key ? null : key));
  };

  // A new page or filter is a new list: nothing carries over.
  useEffect(() => {
    setOpen(null);
  }, [applications]);
  useEffect(
    () => setDraft(filters),
    [filters.q, filters.batch, filters.stage, filters.status, filters.placement, filters.from, filters.to] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const filtersActive = Boolean(
    filters.q ||
      filters.batch ||
      filters.stage ||
      filters.status ||
      filters.placement ||
      filters.from ||
      filters.to
  );

  function go(next: Partial<Filters> & { page?: number }) {
    const merged = { ...filters, ...next };
    const params = new URLSearchParams({ tab: "applications" });
    if (merged.q) params.set("q", merged.q);
    if (merged.batch) params.set("batch", merged.batch);
    if (merged.stage) params.set("stage", merged.stage);
    if (merged.status) params.set("status", merged.status);
    if (merged.placement) params.set("placement", merged.placement);
    if (merged.from) params.set("from", merged.from);
    if (merged.to) params.set("to", merged.to);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    router.push(`/admin-dashboard/drives/${driveId}?${params.toString()}`);
  }

  function handleExport() {
    exportToCsv(
      `${companyName}_${roleName}_applicants_${new Date().toISOString().split("T")[0]}`,
      applications.map((app) => ({
        Name: app.student.name,
        "Roll Number": app.student.rollNumber ?? "",
        Batch: app.student.expectedPassoutYear ? batchLabel(app.student.expectedPassoutYear) : "",
        "CGPA (at application)": app.snapshotCgpa ?? "N/A",
        "Backlogs (at application)": app.snapshotBacklogs ?? "N/A",
        "Applied Date": new Date(app.appliedAt).toLocaleDateString("en-IN"),
        Stage: app.currentStage?.name ?? STAGE_LABELS[app.stage],
        Status: OUTCOME_LABEL[app.status],
      }))
    );
  }

  const hasPipeline = stages.some((stage) => stage.isEnabled);

  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      {promoting && !cancelled && <PromotionRoundCard driveId={driveId} onClose={() => setPromoting(false)} />}

      <section className="card dt-card drv-apps-card">
        <form
          className="dt-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            go({ ...draft, page: 1 });
          }}
        >
          <label className="dt-search">
            <Search size={15} aria-hidden />
            <input
              type="search"
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              placeholder="Search name, roll number or email"
              aria-label="Search applicants"
            />
          </label>
          {/* Phones: one Filters button opening every filter at once. */}
          <FilterSheet
            values={{
              stage: filters.stage,
              status: filters.status,
              batch: filters.batch,
              placement: filters.placement,
              from: filters.from,
              to: filters.to,
            }}
            defaults={{ stage: "", status: "", batch: "", placement: "", from: "", to: "" }}
            onApply={(values) =>
              go({
                ...draft,
                stage: values.stage ?? "",
                status: values.status ?? "",
                batch: values.batch ?? "",
                placement: values.placement ?? "",
                from: values.from ?? "",
                to: values.to ?? "",
                page: 1,
              })
            }
            fields={[
              {
                field: {
                  key: "stage",
                  label: "Stage",
                  type: "select",
                  options: [{ value: "", label: "All stages" }, ...stages.map((stage) => ({ value: stage.id, label: stage.name }))],
                },
              },
              {
                field: {
                  key: "status",
                  label: "Status",
                  type: "choice",
                  options: [
                    { value: "", label: "Any" },
                    { value: "IN_PROGRESS", label: "In progress" },
                    { value: "SELECTED", label: "Selected" },
                    { value: "REJECTED", label: "Not selected" },
                  ],
                },
              },
              {
                field: {
                  key: "batch",
                  label: "Batch",
                  type: "select",
                  options: [
                    { value: "", label: "All batches" },
                    ...batchYears.map((year) => ({ value: String(year), label: `Batch ${batchLabel(year)}` })),
                  ],
                },
              },
              {
                field: {
                  key: "placement",
                  label: "Placement",
                  type: "choice",
                  options: [
                    { value: "", label: "Any" },
                    { value: "unplaced", label: "Not placed" },
                    { value: "placed", label: "Placed" },
                  ],
                },
              },
              { field: { key: "from", label: "Applied from", type: "date" } },
              { field: { key: "to", label: "Applied to", type: "date" } },
            ]}
          />
          <select
            className="filters-inline select"
            value={draft.stage}
            onChange={(e) => go({ ...draft, stage: e.target.value, page: 1 })}
            aria-label="Stage"
          >
            <option value="">All stages</option>
            {stages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.name}
              </option>
            ))}
          </select>
          <select
            className="filters-inline select"
            value={draft.status}
            onChange={(e) => go({ ...draft, status: e.target.value, page: 1 })}
            aria-label="Status"
          >
            <option value="">Any status</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="SELECTED">Selected</option>
            <option value="REJECTED">Not selected</option>
          </select>
          <select
            className="filters-inline select"
            value={draft.batch}
            onChange={(e) => go({ ...draft, batch: e.target.value, page: 1 })}
            aria-label="Batch"
          >
            <option value="">All batches</option>
            {batchYears.map((year) => (
              <option key={year} value={String(year)}>
                Batch {batchLabel(year)}
              </option>
            ))}
          </select>
          <select
            className="filters-inline select"
            value={draft.placement}
            onChange={(e) => go({ ...draft, placement: e.target.value, page: 1 })}
            aria-label="Placement"
          >
            <option value="">Any placement</option>
            <option value="unplaced">Not placed</option>
            <option value="placed">Placed</option>
          </select>
          <span className="dt-dates filters-inline" aria-label="Applied between">
            <DateField
              size="sm"
              value={draft.from}
              aria-label="Applied from"
              placeholder="Applied from"
              onChange={(value) => go({ ...draft, from: value, page: 1 })}
            />
            <span aria-hidden className="text-muted">–</span>
            <DateField
              size="sm"
              value={draft.to}
              aria-label="Applied to"
              placeholder="To"
              onChange={(value) => go({ ...draft, to: value, page: 1 })}
            />
          </span>
          {filtersActive && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => go({ q: "", batch: "", stage: "", status: "", placement: "", from: "", to: "", page: 1 })}
            >
              Clear filters
            </button>
          )}
          <span className="dt-toolbar-end">
            <button type="button" className="btn btn-outline btn-sm" onClick={handleExport} disabled={applications.length === 0}>
              <Download size={14} aria-hidden /> Export page
            </button>
            {/* The one way applicants move through the pipeline. */}
            {!cancelled && hasPipeline && !promoting && (
              <>
                <InfoTip text="Stages move only through promotion rounds: pick who goes through from a stage and add the date, venue, link, instructions or a file. Everyone not picked is marked not selected." />
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setPromoting(true)}>
                  Promote students →
                </button>
              </>
            )}
          </span>
        </form>

        {cancelled && (
          <div className="dt-error" role="status">
            This drive was cancelled. Applications are kept as they were and no longer move.
          </div>
        )}

        {applications.length === 0 ? (
          <div className="dt-empty">
            <strong>{filtersActive ? "No applications match these filters" : "No applications yet for this drive"}</strong>
            <span className="text-muted">
              {filtersActive ? "Clear a filter or widen the dates." : "Applications appear here once students apply."}
            </span>
          </div>
        ) : (
          <div className="table-wrap dt-table-wrap">
            <table className="dt-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th className="is-num">CGPA</th>
                  <th>Stage</th>
                  <th>Outcome</th>
                  <th aria-label="Details" />
                </tr>
              </thead>
              <tbody>
                {applications.map((app) => {
                  const elsewhere = app.student.placements.filter((placement) => placement.applicationId !== app.id);
                  // Selection needs the current academic record verified; flag
                  // it while the applicant can still be moved, not at the end.
                  const provisional =
                    !cancelled && app.status === "IN_PROGRESS" && !isAcademicRecordConfirmed(app.student.academic);
                  const recordRejected = app.student.academic?.verificationStatus === "REJECTED";
                  return (
                    <Fragment key={app.id}>
                      <tr>
                        <td>
                          <span className="dt-person">
                            <span className="dt-avatar" aria-hidden>
                              {initialsOf(app.student.name)}
                            </span>
                            <span className="dt-person-text">
                              <span className="dt-name">{app.student.name}</span>
                              <span className="dt-meta">
                                <span className="dt-mono">{app.student.rollNumber}</span> · {formatBatch(app.student.expectedPassoutYear)}
                              </span>
                              {(elsewhere.length > 0 || provisional) && (
                                <span className="dt-flags">
                                  {elsewhere.length > 0 && (
                                    <span className="badge badge-gray" title={`Placed at ${elsewhere.map((p) => p.companyName).join(", ")}`}>
                                      Placed elsewhere
                                    </span>
                                  )}
                                  {provisional && (
                                    <span
                                      className={`badge ${recordRejected ? "badge-red" : "badge-amber"}`}
                                      title={
                                        recordRejected
                                          ? "The department rejected this student's academic record. Selection is blocked until a corrected record is verified."
                                          : "Academic record not verified by the department yet. Verify it before the final round, or selection will be refused."
                                      }
                                    >
                                      {recordRejected ? "Record rejected" : "Provisional"}
                                    </span>
                                  )}
                                </span>
                              )}
                            </span>
                          </span>
                        </td>
                        <td className="is-num" title={`Backlogs at application: ${app.snapshotBacklogs ?? "N/A"}`}>
                          {app.snapshotCgpa?.toFixed(2) ?? <span className="text-muted">N/A</span>}
                        </td>
                        <td>
                          <span className="dt-stage">{app.currentStage?.name ?? STAGE_LABELS[app.stage]}</span>
                          <span className="dt-meta">
                            Applied {new Date(app.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        </td>
                        <td>
                          <span className={`badge ${STATUS_BADGE[app.status]}`}>{OUTCOME_LABEL[app.status]}</span>
                        </td>
                        <td className="dt-actions">
                          {provisional && app.student.academic && (
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => setReviewingStudentId(app.student.id)}>
                              Verify record
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-expanded={open === `${app.id}:submission`}
                            onClick={() => toggleDetail(app.id, "submission")}
                          >
                            {open === `${app.id}:submission` ? "Hide" : "Submission"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            aria-expanded={open === `${app.id}:history`}
                            onClick={() => toggleDetail(app.id, "history")}
                          >
                            {open === `${app.id}:history` ? "Hide" : "History"}
                          </button>
                        </td>
                      </tr>
                      {open === `${app.id}:history` && (
                        <tr className="dt-detail-row">
                          <td colSpan={5}>
                            <StageHistory applicationId={app.id} />
                          </td>
                        </tr>
                      )}
                      {open === `${app.id}:submission` && (
                        <tr className="dt-detail-row">
                          <td colSpan={5}>
                            <SubmissionRecord applicationId={app.id} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <DataTableFooter page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={(next) => go({ page: next })} noun="applications" />
      </section>

      <StudentDetailsDialog
        studentId={reviewingStudentId}
        onClose={() => setReviewingStudentId(null)}
        onAcademicReviewed={() => router.refresh()}
      />
    </div>
  );
}
