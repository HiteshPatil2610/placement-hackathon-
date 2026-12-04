"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatNextStageDate } from "@/lib/drive-date-helpers";
import { getDriveStatus } from "../utils/drive-status";
import { CentralDriveDetailPanel } from "./central-drive-detail-panel";
import {
  EMPTY_DRIVE_FILTER,
  driveFilterActive,
  filterDrives,
  type DriveFilterInput,
} from "../domain/drive-list-filter";
import type { CentralDriveListItem, DriveDeptStatusSummary } from "../queries/get-central-drives";
import { formatPackage } from "../utils/format-package";
import DateField from "@/components/ui/date-field";
import { FilterSheet } from "@/components/shared/filter-sheet";
import { Building2, FileText, Hourglass, Plus, Radio } from "lucide-react";
import { DashHeader, Kpi, KpiStrip } from "@/components/charts/dashboard";
import { DataTableSearch } from "@/components/shared/data-table";

interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}

interface CentralDrivesViewProps {
  drives: CentralDriveListItem[];
  departments: DepartmentOption[];
}

/** The one drive form, as the Super Admin's Post Drive page. */
const POST_DRIVE_HREF = "/super-admin-dashboard/drives/new";

/** Short human label for a DepartmentDriveStatus. */
const DEPT_STATUS_LABEL: Record<string, string> = {
  ASSIGNED: "Assigned",
  CONFIGURED: "Configuring",
  PUBLISHED: "Published",
  CLOSED: "Closed",
  ARCHIVED: "Archived",
  CANCELLED: "Cancelled",
};

function DeptStatusHierarchy({ summary }: { summary: DriveDeptStatusSummary[] }) {
  if (summary.length === 0) {
    return <span className="cd-depts-none">No departments assigned</span>;
  }
  return (
    <span className="cd-depts">
      {summary.map((dept) => (
        <span
          key={dept.departmentId}
          className="cd-dept"
          data-status={dept.status}
          title={`${dept.departmentCode}: ${DEPT_STATUS_LABEL[dept.status] ?? dept.status}`}
        >
          <span className="cd-dept-dot" aria-hidden />
          {dept.departmentCode}
          <span className="sr-only">, {DEPT_STATUS_LABEL[dept.status] ?? dept.status}</span>
        </span>
      ))}
    </span>
  );
}

const MASTER_WORD: Record<string, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
  CANCELLED: "Cancelled",
};

export function CentralDrivesView({
  drives,
  departments,
}: CentralDrivesViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    drives[0]?.id ?? null
  );
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Omit<DriveFilterInput, "search">>({
    status: "",
    departmentId: "",
    from: "",
    to: "",
  });

  // Keep the selection valid as the server list refreshes
  useEffect(() => {
    if (drives.length === 0) {
      setSelectedId(null);
      return;
    }

    setSelectedId((current) =>
      current && drives.some((drive) => drive.id === current)
        ? current
        : drives[0].id
    );
  }, [drives]);

  const selectedDrive = drives.find((drive) => drive.id === selectedId) ?? null;

  // Narrower screens stack the detail under the list (`.master-detail-grid`):
  // bring it into view, or choosing a drive would seem to do nothing.
  const detailRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLElement>(null);
  function backToList() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    listRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    // Focus returns to the drive that was open, else the search field.
    const list = listRef.current;
    const target =
      list?.querySelector<HTMLElement>("[aria-current='true']") ?? list?.querySelector<HTMLElement>("input");
    target?.focus({ preventScroll: true });
  }
  function selectDrive(id: string) {
    setSelectedId(id);
    // Stacked when the detail starts below the list's top, whatever the screen.
    const list = listRef.current;
    const detail = detailRef.current;
    if (!list || !detail || detail.getBoundingClientRect().top <= list.getBoundingClientRect().top + 8) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() =>
      detailRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    );
  }

  const filter: DriveFilterInput = { ...EMPTY_DRIVE_FILTER, ...filters, search };
  const visibleDrives = filterDrives(drives, filter);
  const filtering = driveFilterActive(filter);

  // Summary counts for the header KPI row
  const totalApps = drives.reduce((sum, d) => sum + d._count.applications, 0);
  const totalPublished = drives.reduce((sum, d) => sum + d.publishedCount, 0);
  const totalAssigned = drives.reduce((sum, d) => sum + d.assignedCount + d.configuredCount, 0);

  return (
    <div className="cd-page">
      <DashHeader title="Central Drives" info="Institutional campus drives you post once and assign to departments. Each department runs its own copy.">
        <Link href={POST_DRIVE_HREF} className="btn btn-primary">
          <Plus size={16} aria-hidden /> Post drive
        </Link>
      </DashHeader>

      <KpiStrip>
        <Kpi label="Master drives" value={drives.length} icon={<Building2 size={15} />} tip="Central drives you have posted." />
        <Kpi
          label="Department drives live"
          value={totalPublished}
          icon={<Radio size={15} />}
          tip="Department copies published to students."
        />
        <Kpi
          label="Awaiting configuration"
          value={totalAssigned}
          icon={<Hourglass size={15} />}
          warm={totalAssigned > 0}
          tip="Department copies assigned or saved as a draft, not yet published."
        />
        <Kpi label="Applications" value={totalApps} icon={<FileText size={15} />} tip="Applications across every central drive." />
      </KpiStrip>

      {drives.length === 0 ? (
        <section className="card dt-card">
          <div className="dt-empty">
            <strong>No central drives yet</strong>
            <span className="text-muted">Post a central drive to open it across every active department.</span>
            <Link href={POST_DRIVE_HREF} className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
              <Plus size={14} aria-hidden /> Post drive
            </Link>
          </div>
        </section>
      ) : (
        <div className="master-detail-grid">
          {/* ── Master list ── */}
          <section ref={listRef} className="card cd-list" style={{ scrollMarginTop: 16 }} aria-label="Central drives">
            <div className="cd-list-tools">
              <DataTableSearch value={search} onChange={setSearch} placeholder="Search company or role" label="Search drives by company or role" />
              <div className="cd-list-filters">
                {/* Phones: one Filters button opening every filter at once. */}
                <FilterSheet
                  values={filters}
                  defaults={{ status: "", departmentId: "", from: "", to: "" }}
                  onApply={(values) =>
                    setFilters({
                      status: (values.status ?? "") as DriveFilterInput["status"],
                      departmentId: values.departmentId ?? "",
                      from: values.from ?? "",
                      to: values.to ?? "",
                    })
                  }
                  fields={[
                    {
                      field: {
                        key: "status",
                        label: "Drive status",
                        type: "choice",
                        options: [
                          { value: "", label: "Any" },
                          { value: "DRAFT", label: "Draft" },
                          { value: "PUBLISHED", label: "Published" },
                          { value: "CANCELLED", label: "Cancelled" },
                          { value: "ARCHIVED", label: "Archived" },
                        ],
                      },
                    },
                    {
                      field: {
                        key: "departmentId",
                        label: "Department",
                        type: "select",
                        options: [
                          { value: "", label: "Any department" },
                          ...departments.map((department) => ({ value: department.id, label: `${department.code} — ${department.name}` })),
                        ],
                      },
                    },
                    { field: { key: "from", label: "Next stage date — from", type: "date" } },
                    { field: { key: "to", label: "Next stage date — to", type: "date" } },
                  ]}
                />
                <select
                  className="select select-sm filters-inline"
                  aria-label="Drive status"
                  value={filters.status}
                  onChange={(e) => setFilters({ ...filters, status: e.target.value as DriveFilterInput["status"] })}
                >
                  <option value="">Any status</option>
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
                <select
                  className="select select-sm filters-inline"
                  aria-label="Department"
                  value={filters.departmentId}
                  onChange={(e) => setFilters({ ...filters, departmentId: e.target.value })}
                >
                  <option value="">Any department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.code}
                    </option>
                  ))}
                </select>
                <span className="dt-dates filters-inline cd-list-dates" aria-label="Next stage between">
                  <DateField
                    size="sm"
                    aria-label="Next stage date from"
                    placeholder="Next stage from"
                    value={filters.from}
                    onChange={(value) => setFilters({ ...filters, from: value })}
                  />
                  <span aria-hidden className="text-muted">
                    –
                  </span>
                  <DateField
                    size="sm"
                    aria-label="Next stage date to"
                    placeholder="To"
                    value={filters.to}
                    onChange={(value) => setFilters({ ...filters, to: value })}
                  />
                </span>
              </div>
              <div className="cd-list-count">
                <span>
                  {visibleDrives.length} of {drives.length} drive{drives.length === 1 ? "" : "s"}
                </span>
                {filtering && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setSearch("");
                      setFilters({ status: "", departmentId: "", from: "", to: "" });
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>

            {visibleDrives.length === 0 ? (
              <div className="dt-empty">
                <strong>{filtering ? "No drives match these filters" : "No drives yet"}</strong>
                {filtering && <span className="text-muted">Clear a filter or the search.</span>}
              </div>
            ) : (
              <div className="cd-items">
                {visibleDrives.map((drive) => {
                  const status = getDriveStatus(drive);
                  const isSelected = drive.id === selectedId;
                  const packageText = formatPackage(drive);

                  return (
                    <button
                      type="button"
                      key={drive.id}
                      className={`cd-item${isSelected ? " is-selected" : ""}`}
                      aria-current={isSelected ? "true" : undefined}
                      onClick={() => selectDrive(drive.id)}
                    >
                      <span className="cd-item-head">
                        <span className="cd-item-logo" aria-hidden>
                          {drive.companyName.trim().charAt(0).toUpperCase()}
                        </span>
                        <span className="cd-item-title">
                          <span className="cd-item-company">{drive.companyName}</span>
                          <span className="cd-item-role">
                            {drive.roleName} · <strong>{packageText}</strong>
                          </span>
                        </span>
                        <span className={`cd-open${status === "open" ? " is-open" : ""}`}>{status === "open" ? "Open" : "Closed"}</span>
                      </span>
                      <span className="cd-item-meta">
                        <span>
                          {drive._count.applications} application{drive._count.applications !== 1 ? "s" : ""}
                        </span>
                        <span>Next stage {formatNextStageDate(new Date(drive.nextStageDate))}</span>
                      </span>
                      <DeptStatusHierarchy summary={drive.deptStatusSummary} />
                      {drive.lifecycleStatus !== "PUBLISHED" && (
                        <span
                          className={`badge ${
                            drive.lifecycleStatus === "DRAFT"
                              ? "badge-amber"
                              : drive.lifecycleStatus === "CANCELLED"
                                ? "badge-red"
                                : "badge-gray"
                          }`}
                          style={{ justifySelf: "start" }}
                        >
                          {MASTER_WORD[drive.lifecycleStatus] ?? drive.lifecycleStatus}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* ── Detail panel ── */}
          <div ref={detailRef} style={{ minWidth: 0, scrollMarginTop: 16 }}>
            {/* Only when the detail is stacked under the list. */}
            <button type="button" className="btn btn-ghost btn-sm master-detail-back on-navy" onClick={backToList}>
              ← Back to drives list
            </button>
            {selectedDrive ? (
              <CentralDriveDetailPanel drive={selectedDrive} departments={departments} />
            ) : (
              <section className="card dt-card">
                <div className="dt-empty">
                  <strong>Select a drive</strong>
                  <span className="text-muted">Its details, departments and applications show here.</span>
                </div>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
