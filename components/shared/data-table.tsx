"use client";

import { Search } from "lucide-react";

/**
 * Pieces every list page shares (CSS: "Data table pages", dt-* in
 * globals.css; first built for Super Admin Placements). A list page is:
 * filter tabs on the navy, then one `.card.dt-card` holding a `.dt-toolbar`,
 * the `.dt-table`, and a `DataTableFooter`.
 */

/** "Aarav Kulkarni" → "AK". */
export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

/** The search box of a toolbar: an icon, the field, focus on the whole pill. */
export function DataTableSearch({
  value,
  onChange,
  onSubmit,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Enter applies the search (when the page does not search as you type). */
  onSubmit?: () => void;
  placeholder: string;
  label: string;
}) {
  return (
    <label className="dt-search">
      <Search size={15} aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && onSubmit) {
            event.preventDefault();
            onSubmit();
          }
        }}
        placeholder={placeholder}
        aria-label={label}
      />
    </label>
  );
}

/** "Showing 26–50 of 112" and the pager, at the foot of the table card. */
export function DataTableFooter({
  page,
  pageSize,
  totalCount,
  onPageChange,
  noun = "records",
}: {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  noun?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const first = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, totalCount);
  return (
    <footer className="dt-footer">
      <span className="text-muted">{totalCount === 0 ? `No ${noun}` : `Showing ${first}–${last} of ${totalCount}`}</span>
      {totalPages > 1 && (
        <span className="dt-pager">
          <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            ← Previous
          </button>
          <span className="text-secondary">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next →
          </button>
        </span>
      )}
    </footer>
  );
}
