"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import StatusBadge from "@/components/ui/status-badge";
import { formatNextStageDate, formatDeadline } from "@/lib/drive-date-helpers";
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

/** Color class for each dept instance status. */
const DEPT_STATUS_BADGE: Record<string, string> = {
  ASSIGNED: "badge-gray",
  CONFIGURED: "badge-purple",
  PUBLISHED: "badge-green",
  CLOSED: "badge-amber",
  ARCHIVED: "badge-gray",
  CANCELLED: "badge-red",
};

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
    return (
      <span className="text-muted" style={{ fontSize: 12 }}>
        No departments assigned
      </span>
    );
  }
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 10px" }}>
      {summary.map((dept) => (
        <span key={dept.departmentId} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12 }}>
          <span style={{ fontWeight: 600, color: "var(--text-secondary)" }}>{dept.departmentCode}</span>
          <span className={`badge ${DEPT_STATUS_BADGE[dept.status] ?? "badge-gray"}`} style={{ fontSize: 11 }}>
            {DEPT_STATUS_LABEL[dept.status] ?? dept.status}
          </span>
        </span>
      ))}
    </div>
  );
}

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
  const listRef = useRef<HTMLDivElement>(null);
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
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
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
    <div>
      {/* Page header */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 16,
          marginBottom: 20,
        }}
      >
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>
            Central Drives
          </h1>
          <p className="text-secondary" style={{ fontSize: 14, marginTop: 4 }}>
            Configure institutional campus placement drives across all
            engineering departments.
          </p>
        </div>
        <Link href={POST_DRIVE_HREF} className="btn btn-primary">
          + Post Drive
        </Link>
      </div>

      {/* KPI strip: four tiles, split 4 or 2 + 2 for the space the page has. */}
      <div className="tiles-even-wrap" style={{ marginBottom: 24 }}>
      <div className="tiles-even" data-n={4} style={{ "--tiles-gap": "16px" } as React.CSSProperties}>
        {[
          { label: "Master Drives", value: drives.length, tone: "var(--accent)" },
          { label: "Dept Drives Published", value: totalPublished, tone: "var(--teal)" },
          { label: "Awaiting Config", value: totalAssigned, tone: "var(--amber)" },
          { label: "Total Applications", value: totalApps, tone: "var(--accent)" },
        ].map(({ label, value, tone }) => (
          <div key={label} className="kpi-card">
            <div className="text-secondary" style={{ fontSize: 13, fontWeight: 500, display: "flex", alignItems: "center", gap: 8 }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: tone, flexShrink: 0 }} />
              {label}
            </div>
            <div style={{ fontSize: 32, fontWeight: 500, letterSpacing: '-0.03em', color: "var(--text-primary)", margin: "10px 0 0", lineHeight: 1.05 }}>
              {value}
            </div>
          </div>
        ))}
      </div>
      </div>

      {drives.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: 40 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🏢</div>
          <div style={{ fontSize: 14, marginBottom: 6 }}>
            No central drives yet
          </div>
          <div className="text-muted" style={{ fontSize: 12, marginBottom: 16 }}>
            Post a central drive to open it across every active department.
          </div>
          <Link href={POST_DRIVE_HREF} className="btn btn-primary btn-sm">
            + Post Drive
          </Link>
        </div>
      ) : (
        <div className="master-detail-grid">
          {/* ── Master list ── */}
          <div ref={listRef} className="on-navy" style={{ minWidth: 0, scrollMarginTop: 16 }}>
            <div style={{ marginBottom: 12 }}>
              <input
                type="search"
                aria-label="Search drives by company or role"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by company or role…"
                className="input"
                style={{ width: "100%", minHeight: 40, fontSize: 14 }}
              />
            </div>

            {/* Status, department and next stage date narrow the list further. */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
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
                className="select filters-inline"
                aria-label="Drive status"
                value={filters.status}
                onChange={(e) =>
                  setFilters({ ...filters, status: e.target.value as DriveFilterInput["status"] })
                }
                style={{ minHeight: 38 }}
              >
                <option value="">Any status</option>
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="ARCHIVED">Archived</option>
              </select>
              <select
                className="select filters-inline"
                aria-label="Department"
                value={filters.departmentId}
                onChange={(e) => setFilters({ ...filters, departmentId: e.target.value })}
                style={{ minHeight: 38 }}
              >
                <option value="">Any department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.code}
                  </option>
                ))}
              </select>
              <div className="filters-inline" style={{ display: "contents" }}>
              <DateField
                size="sm"
                aria-label="Next stage date from"
                placeholder="From"
                value={filters.from}
                onChange={(value) => setFilters({ ...filters, from: value })}
              />
              <DateField
                size="sm"
                aria-label="Next stage date to"
                placeholder="To"
                value={filters.to}
                onChange={(value) => setFilters({ ...filters, to: value })}
              />
              </div>
              {filtering && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setSearch("");
                    setFilters({ status: "", departmentId: "", from: "", to: "" });
                  }}
                >
                  Clear
                </button>
              )}
            </div>

            {visibleDrives.length === 0 ? (
              <div className="text-secondary" style={{ fontSize: 14, padding: "20px 4px" }}>
                {filtering ? "No drives match these filters." : "No drives yet."}
              </div>
            ) : (
              <div style={{ display: "grid", gap: 10, maxHeight: "calc(100vh - 300px)", overflowY: "auto" }}>
                {visibleDrives.map((drive) => {
                  const status = getDriveStatus(drive);
                  const isSelected = drive.id === selectedId;
                  const packageText = formatPackage(drive);

                  return (
                    <button
                      type="button"
                      key={drive.id}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => selectDrive(drive.id)}
                      style={{
                        display: "block",
                        width: "100%",
                        textAlign: "left",
                        cursor: "pointer",
                        padding: "14px 16px",
                        borderRadius: 12,
                        background: isSelected ? "var(--accent-light)" : "var(--surface-2)",
                        border: `1px solid ${isSelected ? "var(--accent)" : "var(--border)"}`,
                        borderLeft: `3px solid ${isSelected ? "var(--accent)" : "transparent"}`,
                      }}
                    >
                      {/* Company + status */}
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 4 }}>
                        <strong style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)" }}>
                          {drive.companyName}
                        </strong>
                        <StatusBadge variant={status === "open" ? "teal" : "gray"}>
                          {status === "open" ? "Open" : "Closed"}
                        </StatusBadge>
                      </div>

                      {/* Role + package */}
                      <div className="text-secondary" style={{ fontSize: 13, marginBottom: 8 }}>
                        {drive.roleName}
                        {" · "}
                        <strong style={{ color: "var(--text-primary)" }}>{packageText}</strong>
                      </div>

                      {/* Applications count */}
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                        <span className="text-muted" style={{ fontSize: 12 }}>
                          {drive._count.applications} application{drive._count.applications !== 1 ? "s" : ""}
                        </span>
                        <span className="text-muted" style={{ fontSize: 12 }}>
                          {formatNextStageDate(new Date(drive.nextStageDate))}
                        </span>
                      </div>

                      {/* Per-department status hierarchy */}
                      <DeptStatusHierarchy summary={drive.deptStatusSummary} />

                      {/* Master lifecycle badge */}
                      {drive.lifecycleStatus !== "PUBLISHED" && (
                        <div style={{ marginTop: 6 }}>
                          <span
                            className={`badge ${
                              drive.lifecycleStatus === "DRAFT"
                                ? "badge-amber"
                                : drive.lifecycleStatus === "CANCELLED"
                                  ? "badge-red"
                                  : "badge-gray"
                            }`}
                            style={{ fontSize: 11 }}
                          >
                            Master: {drive.lifecycleStatus}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Detail panel ── */}
          <div ref={detailRef} className="on-navy" style={{ minWidth: 0, scrollMarginTop: 16 }}>
            {/* Only when the detail is stacked under the list. */}
            <button type="button" className="btn btn-ghost btn-sm master-detail-back" onClick={backToList}>
              ← Back to drives list
            </button>
            {selectedDrive ? (
              <CentralDriveDetailPanel
                drive={selectedDrive}
                departments={departments}
              />
            ) : (
              <div className="card" style={{ padding: 40, textAlign: "center" }}>
                <div className="text-muted" style={{ fontSize: 13 }}>
                  Select a drive from the list to see details.
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
