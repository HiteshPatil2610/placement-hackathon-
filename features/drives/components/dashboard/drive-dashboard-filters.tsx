"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import {
  DRIVE_DASHBOARD_SORTS,
  activeMoreFilterCount,
  driveDashboardHref,
  hasListFilters,
  type DriveDashboardQuery,
} from "../../domain/drive-dashboard-query";
import { DRIVE_LIST_STATE_KEY } from "./drive-links";
import DateField from "@/components/ui/date-field";
import { FilterSheet, type FilterValues } from "@/components/shared/filter-sheet";

/**
 * Search and filters for the drive list. Nothing is filtered here: every
 * change becomes the URL, and the server answers it with a paged query.
 * Search waits for a pause in typing (400ms) before it asks.
 */

const SEARCH_DEBOUNCE_MS = 400;

export function DriveDashboardFilters({ query }: { query: DriveDashboardQuery }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [term, setTerm] = useState(query.q);
  const [moreOpen, setMoreOpen] = useState(activeMoreFilterCount(query) > 0);
  const lastSent = useRef(query.q);
  const currentHref = driveDashboardHref(query);

  // Remember where the list was, so "Back to Drives" returns to it.
  useEffect(() => {
    try {
      window.sessionStorage.setItem(DRIVE_LIST_STATE_KEY, currentHref);
    } catch {
      // Storage unavailable (private window): Back to Drives opens the default list.
    }
  }, [currentHref]);

  // The URL changed from elsewhere (Clear filters, a KPI card, back button).
  useEffect(() => {
    if (query.q !== lastSent.current) {
      lastSent.current = query.q;
      setTerm(query.q);
    }
  }, [query.q]);

  useEffect(() => {
    const next = term.trim();
    if (next === lastSent.current) return;
    const timer = window.setTimeout(() => {
      lastSent.current = next;
      startTransition(() => router.replace(driveDashboardHref(query, { q: next, page: 1 })));
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [term, query, router]);

  function apply(overrides: Partial<DriveDashboardQuery>) {
    startTransition(() => router.push(driveDashboardHref(query, { ...overrides, page: 1 })));
  }

  const moreCount = activeMoreFilterCount(query);

  /** Phone filter panel: every filter at once, back to page 1. */
  function applyFilterSheet(values: FilterValues) {
    const minPackage = values.minPackage === "" ? null : Number(values.minPackage);
    apply({
      type: values.type as DriveDashboardQuery["type"],
      sort: values.sort as DriveDashboardQuery["sort"],
      driveFrom: values.driveFrom || null,
      driveTo: values.driveTo || null,
      deadlineFrom: values.deadlineFrom || null,
      deadlineTo: values.deadlineTo || null,
      applicants: values.applicants as DriveDashboardQuery["applicants"],
      // An invalid amount leaves the current minimum as it was.
      minPackage:
        minPackage === null || (Number.isFinite(minPackage) && minPackage >= 0) ? minPackage : query.minPackage,
    });
  }

  return (
    <div>
      <div className="drv-toolbar">
        <div className="drv-filterbar" role="search">
          <div style={{ position: "relative" }} className="drv-search">
            <Search
              size={14}
              aria-hidden
              style={{ position: "absolute", left: 10, top: 10, color: "var(--text-muted)" }}
            />
            <input
              type="search"
              className="drv-input"
              style={{ width: "100%", paddingLeft: 30 }}
              placeholder="Search company or role…"
              aria-label="Search drives by company or role"
              value={term}
              maxLength={100}
              onChange={(event) => setTerm(event.target.value)}
            />
          </div>

          <FilterSheet
            values={{
              type: query.type,
              sort: query.sort,
              driveFrom: query.driveFrom ?? "",
              driveTo: query.driveTo ?? "",
              deadlineFrom: query.deadlineFrom ?? "",
              deadlineTo: query.deadlineTo ?? "",
              applicants: query.applicants,
              minPackage: query.minPackage === null ? "" : String(query.minPackage),
            }}
            defaults={{
              type: "all",
              sort: query.sort,
              driveFrom: "",
              driveTo: "",
              deadlineFrom: "",
              deadlineTo: "",
              applicants: "any",
              minPackage: "",
            }}
            onApply={applyFilterSheet}
            fields={[
              {
                field: {
                  key: "type",
                  label: "Drive type",
                  type: "choice",
                  options: [
                    { value: "all", label: "All types" },
                    { value: "central", label: "Central" },
                    { value: "department", label: "Department" },
                  ],
                },
              },
              {
                field: {
                  key: "sort",
                  label: "Sort by",
                  type: "select",
                  options: DRIVE_DASHBOARD_SORTS.map((sort) => ({ value: sort.id, label: sort.label })),
                },
              },
              { field: { key: "driveFrom", label: "Next stage date — from", type: "date" } },
              { field: { key: "driveTo", label: "Next stage date — to", type: "date" } },
              { field: { key: "deadlineFrom", label: "Application deadline — from", type: "date" } },
              { field: { key: "deadlineTo", label: "Application deadline — to", type: "date" } },
              {
                field: {
                  key: "applicants",
                  label: "Applicants",
                  type: "choice",
                  options: [
                    { value: "any", label: "Any" },
                    { value: "with", label: "Has applicants" },
                    { value: "none", label: "No applicants yet" },
                  ],
                },
              },
              { field: { key: "minPackage", label: "Minimum package (LPA)", type: "number", min: 0, step: 0.5 } },
            ]}
          />

          <label className="sr-only" htmlFor="drv-type">
            Drive type
          </label>
          <select
            id="drv-type"
            className="drv-select filters-inline"
            value={query.type}
            onChange={(event) => apply({ type: event.target.value as DriveDashboardQuery["type"] })}
          >
            <option value="all">All types</option>
            <option value="central">Central</option>
            <option value="department">Department</option>
          </select>

          <label className="sr-only" htmlFor="drv-sort">
            Sort by
          </label>
          <select
            id="drv-sort"
            className="drv-select filters-inline"
            value={query.sort}
            onChange={(event) => apply({ sort: event.target.value as DriveDashboardQuery["sort"] })}
          >
            {DRIVE_DASHBOARD_SORTS.map((sort) => (
              <option key={sort.id} value={sort.id}>
                Sort: {sort.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`btn btn-sm filters-inline ${moreOpen || moreCount > 0 ? "btn-outline" : "btn-ghost"}`}
            aria-expanded={moreOpen}
            aria-controls="drv-more-filters"
            onClick={() => setMoreOpen((value) => !value)}
          >
            <SlidersHorizontal size={14} aria-hidden />
            More filters{moreCount > 0 ? ` (${moreCount})` : ""}
          </button>

          {hasListFilters(query) && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setTerm("");
                lastSent.current = "";
                startTransition(() =>
                  router.push(
                    driveDashboardHref(query, {
                      q: "",
                      type: "all",
                      driveFrom: null,
                      driveTo: null,
                      deadlineFrom: null,
                      deadlineTo: null,
                      applicants: "any",
                      minPackage: null,
                      page: 1,
                    })
                  )
                );
              }}
            >
              <X size={14} aria-hidden />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {moreOpen && (
        <div className="drv-more filters-inline" id="drv-more-filters">
          <div>
            <label htmlFor="drv-drive-from">Next stage date — from</label>
            <DateField
              id="drv-drive-from"
              value={query.driveFrom ?? ""}
              onChange={(value) => apply({ driveFrom: value || null })}
            />
          </div>
          <div>
            <label htmlFor="drv-drive-to">Next stage date — to</label>
            <DateField
              id="drv-drive-to"
              value={query.driveTo ?? ""}
              onChange={(value) => apply({ driveTo: value || null })}
            />
          </div>
          <div>
            <label htmlFor="drv-deadline-from">Application deadline — from</label>
            <DateField
              id="drv-deadline-from"
              value={query.deadlineFrom ?? ""}
              onChange={(value) => apply({ deadlineFrom: value || null })}
            />
          </div>
          <div>
            <label htmlFor="drv-deadline-to">Application deadline — to</label>
            <DateField
              id="drv-deadline-to"
              value={query.deadlineTo ?? ""}
              onChange={(value) => apply({ deadlineTo: value || null })}
            />
          </div>
          <div>
            <label htmlFor="drv-applicants">Applicants</label>
            <select
              id="drv-applicants"
              className="drv-select"
              value={query.applicants}
              onChange={(event) =>
                apply({ applicants: event.target.value as DriveDashboardQuery["applicants"] })
              }
            >
              <option value="any">Any</option>
              <option value="with">Has applicants</option>
              <option value="none">No applicants yet</option>
            </select>
          </div>
          <div>
            <label htmlFor="drv-min-package">Minimum package (LPA)</label>
            <input
              id="drv-min-package"
              type="number"
              min={0}
              step={0.5}
              inputMode="decimal"
              className="drv-input"
              defaultValue={query.minPackage ?? ""}
              key={query.minPackage ?? "none"}
              onBlur={(event) => {
                const value = event.target.value.trim();
                const parsed = value === "" ? null : Number(value);
                if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) return;
                if (parsed !== query.minPackage) apply({ minPackage: parsed });
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") (event.target as HTMLInputElement).blur();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
