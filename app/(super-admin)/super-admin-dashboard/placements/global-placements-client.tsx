"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Search, X } from "lucide-react";
import { exportToCsv } from "@/lib/csv-export";
import type { GlobalPlacementsResult } from "@/features/students/queries/get-global-placements";
import { batchLabel, formatBatch } from "@/features/students/utils/batch";
import DateField from "@/components/ui/date-field";

interface Filters {
  dept: string;
  company: string;
  batch: string;
  q: string;
  from: string;
  to: string;
  status: string;
  drive: string;
}

const CLEARED: Filters = { dept: "", company: "", batch: "", q: "", from: "", to: "", status: "active", drive: "" };

const STATUS_OPTIONS = [
  { value: "active", label: "Placed" },
  { value: "revoked", label: "Revoked" },
  { value: "all", label: "All" },
] as const;

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

const placedOn = (date: Date | string) =>
  new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/**
 * The Super Admin's global placement view. Filters live in the URL (so a view
 * can be shared and survives a refresh); the server applies them. Nothing is
 * editable here.
 *
 * Department tabs are both the breakdown and the department filter. The
 * table card holds one toolbar row (search, company, batch, dates, status,
 * export), the table, and the pager. A Status column appears only when the
 * view can contain revoked records.
 */
export function GlobalPlacementsClient({ result, filters }: { result: GlobalPlacementsResult; filters: Filters }) {
  const router = useRouter();
  const [draft, setDraft] = useState(filters);
  const totalPages = Math.max(1, Math.ceil(result.totalCount / result.pageSize));
  const filtersActive = Object.entries(filters).some(
    ([key, value]) => value && key !== "dept" && !(key === "status" && value === "active")
  );
  const showStatus = filters.status !== "active";
  const first = result.totalCount === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const last = Math.min(result.page * result.pageSize, result.totalCount);

  // Every department gets a tab, with its count in this view (0 when none).
  const counts = new Map(result.byDepartment.map((dept) => [dept.id, dept.count]));
  const allCount = result.byDepartment.reduce((sum, dept) => sum + dept.count, 0);

  function go(next: Filters, page = 1) {
    const params = new URLSearchParams();
    (Object.keys(next) as (keyof Filters)[]).forEach((key) => {
      if (next[key] && !(key === "status" && next[key] === "active")) params.set(key, next[key]);
    });
    if (page > 1) params.set("page", String(page));
    router.push(`/super-admin-dashboard/placements${params.toString() ? `?${params.toString()}` : ""}`);
  }

  const update = (key: keyof Filters, value: string, apply = true) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    if (apply) go(next);
  };

  function handleExport() {
    exportToCsv(
      `placements_${new Date().toISOString().split("T")[0]}`,
      result.rows.map((row) => ({
        Student: row.studentName,
        "Roll Number": row.rollNumber ?? "",
        Department: row.departmentCode,
        Batch: row.expectedPassoutYear ? batchLabel(row.expectedPassoutYear) : "",
        Company: row.companyName,
        Role: row.roleName,
        Package: row.packageDisplay ?? "",
        "Placed On": new Date(row.placedAt).toLocaleDateString("en-IN"),
        Source: row.source === "APPLICATION" ? "Campus drive" : "Off-campus",
        Status: row.revokedAt ? "Revoked" : "Placed",
      }))
    );
  }

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      {/* Department tabs: the breakdown and the filter in one row. */}
      <nav className="dt-tabs on-navy" aria-label="Department">
        <button
          type="button"
          className={`dt-tab${filters.dept === "" ? " is-active" : ""}`}
          aria-pressed={filters.dept === ""}
          onClick={() => update("dept", "")}
        >
          All <span className="dt-tab-count">{allCount}</span>
        </button>
        {result.options.departments.map((dept) => (
          <button
            key={dept.id}
            type="button"
            className={`dt-tab${filters.dept === dept.id ? " is-active" : ""}`}
            aria-pressed={filters.dept === dept.id}
            title={dept.name}
            onClick={() => update("dept", dept.id)}
          >
            {dept.code} <span className="dt-tab-count">{counts.get(dept.id) ?? 0}</span>
          </button>
        ))}
      </nav>

      <section className="card dt-card">
        <form
          className="dt-toolbar"
          onSubmit={(event) => {
            event.preventDefault();
            go(draft);
          }}
        >
          <label className="dt-search">
            <Search size={15} aria-hidden />
            <input
              type="search"
              value={draft.q}
              onChange={(event) => update("q", event.target.value, false)}
              placeholder="Search name, roll number or email"
              aria-label="Search student"
            />
          </label>

          <select className="select" value={draft.company} onChange={(event) => update("company", event.target.value)} aria-label="Company">
            <option value="">All companies</option>
            {result.options.companies.map((company) => (
              <option key={company} value={company}>
                {company}
              </option>
            ))}
          </select>

          <select className="select" value={draft.batch} onChange={(event) => update("batch", event.target.value)} aria-label="Batch">
            <option value="">All batches</option>
            {result.options.batchYears.map((year) => (
              <option key={year} value={String(year)}>
                Batch {batchLabel(year)}
              </option>
            ))}
          </select>

          <span className="dt-dates">
            <DateField size="sm" aria-label="Placed from" value={draft.from} onChange={(value) => update("from", value)} />
            <span aria-hidden className="text-muted">–</span>
            <DateField size="sm" aria-label="Placed to" value={draft.to} onChange={(value) => update("to", value)} />
          </span>

          <span className="dt-segment" role="group" aria-label="Status">
            {STATUS_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={draft.status === option.value ? "is-active" : undefined}
                aria-pressed={draft.status === option.value}
                onClick={() => update("status", option.value)}
              >
                {option.label}
              </button>
            ))}
          </span>

          <span className="dt-toolbar-end">
            {filtersActive && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  const cleared = { ...CLEARED, dept: filters.dept };
                  setDraft(cleared);
                  go(cleared);
                }}
              >
                Clear filters
              </button>
            )}
            <button type="button" className="btn btn-outline btn-sm" onClick={handleExport} disabled={result.rows.length === 0}>
              <Download size={14} aria-hidden /> Export page
            </button>
          </span>
        </form>

        {filters.drive && (
          <div className="dt-chip-row">
            <span className="dt-filter-chip">
              One drive only
              <button type="button" aria-label="Show all drives" onClick={() => go({ ...filters, drive: "" })}>
                <X size={12} aria-hidden />
              </button>
            </span>
          </div>
        )}

        {result.rows.length === 0 ? (
          <div className="dt-empty">
            <strong>{filtersActive || filters.dept ? "No placements match this view" : "No placements recorded yet"}</strong>
            <span className="text-muted">
              {filtersActive || filters.dept
                ? "Clear a filter or pick another department."
                : "Placements appear here once a student is selected or a department records one."}
            </span>
          </div>
        ) : (
          <div className="table-wrap dt-table-wrap">
            <table className="dt-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Company &amp; role</th>
                  <th className="is-num">Package</th>
                  <th>Batch</th>
                  <th>Placed on</th>
                  <th>Source</th>
                  {showStatus && <th>Status</th>}
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.id} className={row.revokedAt ? "is-revoked" : undefined}>
                    <td>
                      <span className="dt-person">
                        <span className="dt-avatar" aria-hidden>
                          {initialsOf(row.studentName)}
                        </span>
                        <span className="dt-person-text">
                          <span className="dt-name">{row.studentName}</span>
                          <span className="dt-meta">
                            {row.rollNumber ?? "—"} · <span title={row.departmentName}>{row.departmentCode}</span>
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="dt-col-wide">
                      <span className="dt-name">{row.companyName}</span>
                      <span className="dt-meta">{row.roleName}</span>
                    </td>
                    <td className="is-num">{row.packageDisplay ?? <span className="text-muted">—</span>}</td>
                    <td>{formatBatch(row.expectedPassoutYear)}</td>
                    <td>{placedOn(row.placedAt)}</td>
                    <td>
                      <span className={`dt-source ${row.source === "APPLICATION" ? "is-campus" : "is-off"}`}>
                        {row.source === "APPLICATION" ? "Campus drive" : "Off-campus"}
                      </span>
                    </td>
                    {showStatus && (
                      <td>
                        <span className={`badge ${row.revokedAt ? "badge-red" : "badge-green"}`}>
                          {row.revokedAt ? "Revoked" : "Placed"}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <footer className="dt-footer">
          <span className="text-muted">
            {result.totalCount === 0 ? "No records" : `Showing ${first}–${last} of ${result.totalCount}`}
          </span>
          {totalPages > 1 && (
            <span className="dt-pager">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={result.page === 1}
                onClick={() => go(filters, result.page - 1)}
              >
                ← Previous
              </button>
              <span className="text-secondary">
                Page {result.page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={result.page >= totalPages}
                onClick={() => go(filters, result.page + 1)}
              >
                Next →
              </button>
            </span>
          )}
        </footer>
      </section>
    </div>
  );
}
