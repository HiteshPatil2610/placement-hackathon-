"use client";

import { useState } from "react";
import { BanStatusBadge } from '@/features/student-bans/components/ban-status-badge';
import { useRouter } from "next/navigation";
import StatusBadge from "@/components/ui/status-badge";
import Pagination from "@/components/ui/pagination";
import { exportToCsv } from "@/lib/csv-export";
import { YEAR_LEVEL_LABELS, yearLevelFor } from "@/features/students/domain/academic-year";
import { batchLabel } from "@/features/students/utils/batch";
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
  totalPages,
  totalCount,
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
      {/* Filters: search first, then the narrowing filters. */}
      <div className="on-navy students-filters" role="search">
        <div className="students-filters-row">
          <input
            type="search"
            className="input students-search"
            aria-label="Search students"
            placeholder="Search by name, MIS, roll number, PRN or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <button type="button" className="btn btn-outline" onClick={handleSearch}>
            Search
          </button>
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
          <button
            type="button"
            className="btn btn-outline students-export"
            onClick={handleExportCsv}
          >
            📥 Export CSV ({totalCount})
          </button>
        </div>

        <div className="students-filters-row filters-inline" role="group" aria-label="Filter students">
          {/* Department, then batch: the batch list belongs to the chosen
              department and only appears once one is picked. */}
          <label className="students-filter">
            <span className="students-filter-label">Department</span>
            <select
              className="select"
              value={filters.deptId}
              onChange={(e) => selectDepartment(e.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.code} — {dept.name}
                </option>
              ))}
            </select>
          </label>

          {filters.deptId && (
            <label className="students-filter">
              <span className="students-filter-label">Batch</span>
              <select
                className="select"
                value={filters.batch}
                onChange={(e) => updateFilter('batch', e.target.value)}
              >
                <option value="">All batches</option>
                {availableBatches.map((year) => (
                  <option key={year} value={year}>
                    {batchLabel(year)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="students-filter" role="group" aria-labelledby="student-status-label">
            <span id="student-status-label" className="students-filter-label">Status</span>
            <div className="students-pills">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st.value}
                  type="button"
                  className={`filter-pill ${filters.status === st.value ? 'active' : ''}`}
                  onClick={() => updateFilter('status', st.value)}
                  aria-pressed={filters.status === st.value}
                >
                  {st.label}
                </button>
              ))}
              {/* Independent of the status buttons: "Not Placed" + this is the
                  old Needs Attention view. */}
              <button
                type="button"
                className={`filter-pill ${filters.hasBacklogs ? 'active' : ''}`}
                onClick={() => updateFilter('backlogs', filters.hasBacklogs ? '' : '1')}
                aria-pressed={filters.hasBacklogs}
              >
                Has backlogs
              </button>
            </div>
          </div>

          {hasActiveFilters && (
            <button type="button" className="btn btn-ghost btn-sm students-clear" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Students Table */}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Roll Number</th>
              <th>Department</th>
              <th>Year</th>
              <th>CGPA</th>
              <th>Backlogs</th>
              <th>Status</th>
              <th>Restriction</th>
              <th style={{ textAlign: 'right' }}>Detail</th>
            </tr>
          </thead>
          <tbody>
            {students.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: 40 }}>
                  <div className="text-muted" style={{ fontSize: 14 }}>No students match these filters.</div>
                </td>
              </tr>
            ) : (
              students.map((student) => (
                <tr
                  key={student.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => setSelectedStudentId(student.id)}
                >
                  <td>
                    <strong style={{ fontSize: 14 }}>{student.name}</strong>
                    <div className="text-muted" style={{ fontSize: 12, marginTop: 2 }}>
                      {student.email}
                    </div>
                  </td>
                  <td>
                    <code style={{ fontSize: 13 }}>{student.rollNumber}</code>
                    <div className="text-muted" style={{ fontSize: 12, marginTop: 2 }}>
                      MIS {student.misNumber ?? '—'}
                    </div>
                  </td>
                  <td>
                    <span style={{ fontWeight: 500 }}>{student.department.code}</span>
                    <div className="text-muted" style={{ fontSize: 12, marginTop: 2 }}>
                      {formatBatch(student.expectedPassoutYear)}
                    </div>
                  </td>
                  <td>{formatYear(student.expectedPassoutYear)}</td>
                  <td style={{ fontWeight: 500 }}>{student.academic?.currentCGPA?.toFixed(2) || '—'}</td>
                  <td>
                    {student.academic?.activeBacklogs !== undefined ? (
                      student.academic.activeBacklogs > 0 ? (
                        <span style={{ color: 'var(--red)' }}>
                          {student.academic.activeBacklogs}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--teal)' }}>0</span>
                      )
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    <StatusBadge
                      variant={PLACEMENT_BADGE_VARIANTS[student.placementState]}
                    >
                      {PLACEMENT_STATE_BADGES[student.placementState].text}
                    </StatusBadge>
                    {student.placedCompanies.length > 0 && (
                      <div
                        className="text-muted"
                        style={{ fontSize: 12, marginTop: 4 }}
                      >
                        {student.placedCompanies.join(', ')}
                      </div>
                    )}
                  </td>
                  <td>
                    <BanStatusBadge restriction={student.restriction} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      aria-label={`View details for ${student.name}`}
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStudentId(student.id);
                      }}
                    >
                      View Details ↗
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Student detail — read-only oversight; editing stays the owning
          department admin's own action (Phase 9, Item 21). */}
      <StudentDetailsDialog
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
        readOnly
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ marginTop: 20 }}>
          <Pagination
            page={currentPage}
            pageSize={50}
            totalCount={totalCount}
            onPageChange={(page) => updateFilter('page', page.toString())}
          />
        </div>
      )}
    </>
  );
}
import { formatBatch } from "@/features/students/utils/batch";
