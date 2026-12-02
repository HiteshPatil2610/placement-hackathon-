"use client";

import { useState } from "react";
import { BanStatusBadge } from '@/features/student-bans/components/ban-status-badge';
import { useRouter } from "next/navigation";
import StatusBadge from "@/components/ui/status-badge";
import { Download } from "lucide-react";
import { DataTableFooter, DataTableSearch, initialsOf } from "@/components/shared/data-table";
import { exportToCsv } from "@/lib/csv-export";
import { YEAR_LEVEL_LABELS, yearLevelFor } from "@/features/students/domain/academic-year";
import { batchLabel, formatBatch } from "@/features/students/utils/batch";
import type { Department } from "@prisma/client";
import type { AllStudentsRow } from "@/features/students/queries/get-all-students";
import {
  PLACEMENT_STATE_BADGES,
  type PlacementState,
} from "@/features/students/utils/placement-status";
import { StudentDetailsDialog } from "@/components/admin/students/student-details-dialog";
import { FilterSheet, type FilterValues } from "@/components/shared/filter-sheet";

type StudentWithRelations = AllStudentsRow;

/** StatusBadge variant for each derived placement state. */
const PLACEMENT_BADGE_VARIANTS: Record<
  PlacementState,
  'amber' | 'teal' | 'purple' | 'gray'
> = {
  PENDING: 'amber',
  PLACED: 'teal',
  OPTED_OUT: 'gray',
  ELIGIBLE: 'purple',
};

interface Props {
  students: StudentWithRelations[];
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  departments: Department[];
  availableBatches: number[];
  filters: {
    deptId: string;
    status: string;
    batch: string;
    hasBacklogs: boolean;
    search: string;
  };
}

/** The three placement statuses Item 21 asks for, plus "all". */
const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'placed', label: 'Placed' },
  { value: 'not-placed', label: 'Not Placed' },
  { value: 'not-yet-eligible', label: 'Not Yet Eligible' },
] as const;

/** Year level, derived from the batch and the academic cycle. */
function formatYear(expectedPassoutYear: number | null): string {
  const level = yearLevelFor(expectedPassoutYear);
  return level ? YEAR_LEVEL_LABELS[level] : '—';
}

export function SuperAdminStudentsClient({
  students,
  currentPage,
  totalCount,
  pageSize,
  departments,
  availableBatches,
  filters,
}: Props) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.search);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  function updateFilter(key: string, value: string) {
    const url = new URL(window.location.href);
    if (value) {
      url.searchParams.set(key, value);
    } else {
      url.searchParams.delete(key);
    }
    if (key !== 'page') {
      url.searchParams.delete('page'); // Reset to page 1 when filters change
    }
    router.push(url.pathname + url.search);
  }

  /** A new department has its own batches, so the old batch choice is dropped. */
  function selectDepartment(deptId: string) {
    const url = new URL(window.location.href);
    if (deptId) {
      url.searchParams.set('deptId', deptId);
    } else {
      url.searchParams.delete('deptId');
    }
    url.searchParams.delete('batch');
    url.searchParams.delete('page');
    router.push(url.pathname + url.search);
  }

  const hasActiveFilters = Boolean(
    filters.deptId ||
      filters.batch ||
      (filters.status && filters.status !== 'all') ||
      filters.hasBacklogs ||
      filters.search
  );

  /** Phone filter panel: every filter at once, then back to page 1. */
  function applyFilterSheet(values: FilterValues) {
    const url = new URL(window.location.href);
    for (const key of ['deptId', 'batch', 'status', 'backlogs'] as const) {
      const value = values[key] ?? '';
      if (value && !(key === 'status' && value === 'all')) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    url.searchParams.delete('page');
    router.push(url.pathname + url.search);
  }

  function clearFilters() {
    setSearch('');
    router.push(window.location.pathname);
  }

  function handleSearch() {
    updateFilter('search', search);
  }

  function handleExportCsv() {
    const rows = students.map((student) => ({
      'MIS No.': student.misNumber ?? '',
      'PRN No.': student.prnNumber ?? '',
      'Roll Number': student.rollNumber,
      'Name': student.name,
      'Batch': student.expectedPassoutYear ? formatBatch(student.expectedPassoutYear) : '',
      'Department': student.department.code,
      'Year': formatYear(student.expectedPassoutYear),
      'Email': student.email,
      'Phone': student.phoneNumber || '',
      'CGPA': student.academic?.currentCGPA?.toString() || '',
      'Backlogs': student.academic?.activeBacklogs?.toString() || '0',
      'Status': PLACEMENT_STATE_BADGES[student.placementState].text,
      'Placed At': student.placedCompanies.join(', ') || '',
    }));

    const deptFilter = filters.deptId
      ? departments.find(d => d.id === filters.deptId)?.code || 'filtered'
      : 'all';
    exportToCsv(`campushire_students_${deptFilter}`, rows);
  }

  return (
    <>
      {/* Department tabs on the navy: the directory's main cut. */}
      <nav className="dt-tabs on-navy" aria-label="Department">
        <button
          type="button"
          className={`dt-tab${!filters.deptId ? ' is-active' : ''}`}
          aria-pressed={!filters.deptId}
          onClick={() => selectDepartment('')}
        >
          All departments
        </button>
        {departments.map((dept) => (
          <button
            key={dept.id}
            type="button"
            className={`dt-tab${filters.deptId === dept.id ? ' is-active' : ''}`}
            aria-pressed={filters.deptId === dept.id}
            title={dept.name}
            onClick={() => selectDepartment(dept.id)}
          >
            {dept.code}
          </button>
        ))}
      </nav>

      <section className="card dt-card" role="search">
        <div className="dt-toolbar">
          <DataTableSearch
            value={search}
            onChange={setSearch}
            onSubmit={handleSearch}
            placeholder="Search name, MIS, roll number, PRN or email"
            label="Search students"
          />

          {/* Phones: one Filters button opening every filter at once. */}
          <FilterSheet
            values={{
              deptId: filters.deptId,
              batch: filters.batch,
              status: filters.status || 'all',
              backlogs: filters.hasBacklogs ? '1' : '',
            }}
            defaults={{ deptId: '', batch: '', status: 'all', backlogs: '' }}
            onApply={applyFilterSheet}
            fields={[
              {
                field: {
                  key: 'deptId',
                  label: 'Department',
                  type: 'select',
                  options: [
                    { value: '', label: 'All departments' },
                    ...departments.map((dept) => ({ value: dept.id, label: `${dept.code} — ${dept.name}` })),
                  ],
                },
                // A new department has its own batches.
                resets: ['batch'],
              },
              {
                field: {
                  key: 'batch',
                  label: 'Batch',
                  type: 'select',
                  options: [
                    { value: '', label: 'All batches' },
                    ...availableBatches.map((year) => ({ value: String(year), label: batchLabel(year) })),
                  ],
                },
                // Batches belong to the department already applied.
                hidden: (draft) => !draft.deptId || draft.deptId !== filters.deptId,
              },
              {
                field: {
                  key: 'status',
                  label: 'Status',
                  type: 'choice',
                  options: STATUS_FILTERS.map((st) => ({ value: st.value, label: st.label })),
                },
              },
              { field: { key: 'backlogs', label: 'Has backlogs', type: 'toggle' } },
            ]}
          />

          {/* The batch list belongs to the chosen department. */}
          {filters.deptId && (
            <select
              className="select filters-inline"
              value={filters.batch}
              onChange={(e) => updateFilter('batch', e.target.value)}
              aria-label="Batch"
            >
              <option value="">All batches</option>
              {availableBatches.map((year) => (
                <option key={year} value={year}>
                  Batch {batchLabel(year)}
                </option>
              ))}
            </select>
          )}

          <span className="dt-segment filters-inline" role="group" aria-label="Status">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st.value}
                type="button"
                className={filters.status === st.value ? 'is-active' : undefined}
                aria-pressed={filters.status === st.value}
                onClick={() => updateFilter('status', st.value === 'all' ? '' : st.value)}
              >
                {st.label}
              </button>
            ))}
          </span>

          {/* Independent of the status: "Not placed" + this is the old Needs Attention view. */}
          <button
            type="button"
            className={`dt-toggle filters-inline${filters.hasBacklogs ? ' is-active' : ''}`}
            aria-pressed={filters.hasBacklogs}
            onClick={() => updateFilter('backlogs', filters.hasBacklogs ? '' : '1')}
          >
            Has backlogs
          </button>

          <span className="dt-toolbar-end">
            {hasActiveFilters && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
                Clear filters
              </button>
            )}
            <button type="button" className="btn btn-outline btn-sm" onClick={handleExportCsv} disabled={students.length === 0}>
              <Download size={14} aria-hidden /> Export page
            </button>
          </span>
        </div>

        {students.length === 0 ? (
          <div className="dt-empty">
            <strong>No students match this view</strong>
            <span className="text-muted">Clear the search or a filter, or pick another department.</span>
          </div>
        ) : (
          <div className="table-wrap dt-table-wrap">
            <table className="dt-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Roll no.</th>
                  <th>Department</th>
                  <th className="is-num">CGPA</th>
                  <th className="is-num">Backlogs</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => {
                  const backlogs = student.academic?.activeBacklogs;
                  return (
                    <tr key={student.id} className="dt-row-link" onClick={() => setSelectedStudentId(student.id)}>
                      <td>
                        <span className="dt-person">
                          <span className="dt-avatar" aria-hidden>
                            {initialsOf(student.name)}
                          </span>
                          <span className="dt-person-text">
                            {/* The name opens the record: the row's keyboard way in. */}
                            <button
                              type="button"
                              className="dt-name dt-name-link"
                              aria-label={`View details for ${student.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedStudentId(student.id);
                              }}
                            >
                              {student.name}
                            </button>
                            <span className="dt-meta">{student.email}</span>
                          </span>
                        </span>
                      </td>
                      <td>
                        <span className="dt-name dt-mono">{student.rollNumber}</span>
                        <span className="dt-meta">{student.misNumber ?? 'No MIS'}</span>
                      </td>
                      <td>
                        <span className="dt-name" title={student.department.name}>{student.department.code}</span>
                        <span className="dt-meta">
                          {formatYear(student.expectedPassoutYear)} · {formatBatch(student.expectedPassoutYear)}
                        </span>
                      </td>
                      <td className="is-num">{student.academic?.currentCGPA?.toFixed(2) ?? <span className="text-muted">—</span>}</td>
                      <td className="is-num">
                        {backlogs === undefined ? (
                          <span className="text-muted">—</span>
                        ) : backlogs > 0 ? (
                          <span className="dt-warn">{backlogs}</span>
                        ) : (
                          <span className="text-muted">0</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge variant={PLACEMENT_BADGE_VARIANTS[student.placementState]}>
                          {PLACEMENT_STATE_BADGES[student.placementState].text}
                        </StatusBadge>
                        {student.placedCompanies.length > 0 && (
                          <span className="dt-meta" style={{ marginTop: 4 }}>{student.placedCompanies.join(', ')}</span>
                        )}
                        {/* Only when there is one: most students have no restriction. */}
                        {student.restriction && (
                          <span className="dt-sub-badge">
                            <BanStatusBadge restriction={student.restriction} />
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <DataTableFooter
          page={currentPage}
          pageSize={pageSize}
          totalCount={totalCount}
          onPageChange={(page) => updateFilter('page', page === 1 ? '' : page.toString())}
          noun="students"
        />
      </section>

      {/* Student detail — read-only oversight; editing stays the owning
          department admin's own action (Phase 9, Item 21). */}
      <StudentDetailsDialog
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
        readOnly
      />

    </>
  );
}
