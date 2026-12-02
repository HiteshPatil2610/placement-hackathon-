"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Search } from "lucide-react";
import type { SuperAdminApplicationItem } from "@/features/applications/queries/get-super-admin-drive-applications";
import { STAGE_LABELS, STATUS_LABELS } from "@/features/applications/utils/application-progress";
import { exportToCsv } from "@/lib/csv-export";
import DateField from "@/components/ui/date-field";
import { DataTableFooter, initialsOf } from "@/components/shared/data-table";

const STATUS_BADGE: Record<string, string> = {
  IN_PROGRESS: "badge-purple",
  SELECTED: "badge-green",
  REJECTED: "badge-red",
  WITHDRAWN: "badge-gray",
};

export interface SuperAdminApplicationFilters {
  q: string;
  status: string;
  batch: string;
  placement: string;
  from: string;
  to: string;
}

interface SuperAdminApplicationsClientProps {
  driveId: string;
  applications: SuperAdminApplicationItem[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  activeDeptFilter: string | null;
  filters: SuperAdminApplicationFilters;
}

/**
 * One table card for a central drive's applications across departments:
 * a plain GET form as the toolbar (a filtered view is a shareable link, and
 * the query validates every value again), the table, and the pager.
 */
export function SuperAdminApplicationsClient({
  driveId,
  applications,
  totalCount,
  currentPage,
  pageSize,
  activeDeptFilter,
  filters,
}: SuperAdminApplicationsClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const base = `/super-admin-dashboard/drives/${driveId}/applications`;
  const filtersActive = Object.values(filters).some(Boolean);

  // Paging keeps every filter in the address.
  function goToPage(page: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (page > 1) params.set("page", String(page));
    else params.delete("page");
    const query = params.toString();
    router.push(query ? `${base}?${query}` : base);
  }

  function handleExport() {
    exportToCsv(
      `drive_${driveId}_applications_${new Date().toISOString().split("T")[0]}`,
      applications.map((app) => ({
        Name: app.student.name,
        "Roll Number": app.student.rollNumber ?? "",
        Department: app.student.department.code,
        "CGPA (snapshot)": app.snapshotCgpa ?? "N/A",
        "Backlogs (snapshot)": app.snapshotBacklogs ?? "N/A",
        "Applied On": new Date(app.appliedAt).toLocaleDateString("en-IN"),
        Stage: app.currentStage?.name ?? STAGE_LABELS[app.stage],
        Status: STATUS_LABELS[app.status],
      }))
    );
  }

  return (
    <section className="card dt-card">
      <form className="dt-toolbar" method="get" action={base}>
        {activeDeptFilter && <input type="hidden" name="dept" value={activeDeptFilter} />}
        <label className="dt-search">
          <Search size={15} aria-hidden />
          <input name="q" type="search" defaultValue={filters.q} placeholder="Search name, roll no or email" aria-label="Search" />
        </label>
        <select name="status" defaultValue={filters.status} aria-label="Status" className="select select-sm">
          <option value="">Any status</option>
          <option value="IN_PROGRESS">In progress</option>
          <option value="SELECTED">Selected</option>
          <option value="REJECTED">Rejected</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
        <select name="placement" defaultValue={filters.placement} aria-label="Placement" className="select select-sm">
          <option value="">Any placement</option>
          <option value="unplaced">Not placed</option>
          <option value="placed">Placed</option>
        </select>
        <input
          name="batch"
          type="number"
          min={1900}
          max={2999}
          defaultValue={filters.batch}
          placeholder="Passout year"
          aria-label="Passout year"
          className="input dt-year-input"
        />
        <span className="dt-dates" aria-label="Applied between">
          <DateField name="from" size="sm" defaultValue={filters.from} aria-label="Applied from" placeholder="Applied from" />
          <span aria-hidden className="text-muted">
            –
          </span>
          <DateField name="to" size="sm" defaultValue={filters.to} aria-label="Applied to" placeholder="To" />
        </span>
        <button type="submit" className="btn btn-outline btn-sm">
          Apply
        </button>
        {filtersActive && (
          <Link href={activeDeptFilter ? `${base}?dept=${encodeURIComponent(activeDeptFilter)}` : base} className="btn btn-ghost btn-sm">
            Clear
          </Link>
        )}
        <span className="dt-toolbar-end">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExport} disabled={applications.length === 0}>
            <Download size={14} aria-hidden /> Export page
          </button>
        </span>
      </form>

      {applications.length === 0 ? (
        <div className="dt-empty">
          <strong>
            {filtersActive
              ? "No applications match these filters"
              : activeDeptFilter
                ? `No applications from ${activeDeptFilter} yet`
                : "No applications yet for this drive"}
          </strong>
          <span className="text-muted">
            {filtersActive
              ? "Clear a filter or widen the dates."
              : "Applications appear once a department publishes the drive and its students apply."}
          </span>
        </div>
      ) : (
        <div className="table-wrap dt-table-wrap">
          <table className="dt-table">
            <thead>
              <tr>
                <th>Student</th>
                <th className="is-num">CGPA</th>
                <th className="is-num">Backlogs</th>
                <th>Stage</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {applications.map((app) => {
                const placedElsewhere = app.student.placements.filter((p) => p.applicationId !== app.id);
                return (
                  <tr key={app.id}>
                    <td>
                      <span className="dt-person">
                        <span className="dt-avatar" aria-hidden>
                          {initialsOf(app.student.name)}
                        </span>
                        <span className="dt-person-text">
                          <span className="dt-name">{app.student.name}</span>
                          <span className="dt-meta">
                            <span className="dt-mono">{app.student.rollNumber}</span>
                            {!activeDeptFilter && (
                              <span title={app.student.department.name}> · {app.student.department.code}</span>
                            )}
                          </span>
                          {placedElsewhere.length > 0 && (
                            <span className="dt-flags">
                              <span
                                className="badge badge-gray"
                                title={`Placed at ${placedElsewhere.map((p) => p.companyName).join(", ")}`}
                              >
                                Placed elsewhere
                              </span>
                            </span>
                          )}
                        </span>
                      </span>
                    </td>
                    <td className="is-num">{app.snapshotCgpa?.toFixed(2) ?? <span className="text-muted">N/A</span>}</td>
                    <td className="is-num">
                      {app.snapshotBacklogs ? (
                        <span className="dt-warn">{app.snapshotBacklogs}</span>
                      ) : (
                        <span className="text-muted">{app.snapshotBacklogs ?? "N/A"}</span>
                      )}
                    </td>
                    <td>
                      <span className="dt-stage">{app.currentStage?.name ?? STAGE_LABELS[app.stage]}</span>
                      <span className="dt-meta">
                        Applied {new Date(app.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${STATUS_BADGE[app.status] ?? "badge-gray"}`}>{STATUS_LABELS[app.status]}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <DataTableFooter page={currentPage} pageSize={pageSize} totalCount={totalCount} onPageChange={goToPage} noun="applications" />
    </section>
  );
}
