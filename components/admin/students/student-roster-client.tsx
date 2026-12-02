'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import type { DepartmentStudentsResult } from '@/features/students/queries/get-department-students';
import { StudentDetailsDialog } from './student-details-dialog';
import { StudentDropDialog } from './student-drop-dialog';
import { Download } from 'lucide-react';
import { DataTableFooter, DataTableSearch, initialsOf } from '@/components/shared/data-table';
import { FilterSheet, type FilterValues } from '@/components/shared/filter-sheet';
import { exportToCsv } from '@/lib/csv-export';
import { formatBatch } from '@/features/students/utils/batch';
import { describeStanding } from '@/features/students/domain/academic-year';
import { PLACEMENT_STATE_BADGES } from '@/features/students/utils/placement-status';
import { BanStatusBadge, RESTRICTION_FILTER_OPTIONS } from '@/features/student-bans/components/ban-status-badge';

type RosterStatusFilter =
  | 'all'
  | 'placed'
  | 'unplaced'
  | 'pending'
  | 'opted-out';

type RosterYearCategory = 'third' | 'fourth' | 'graduated';

const ROSTER_STATUS_FILTERS: { value: RosterStatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'placed', label: 'Placed' },
  { value: 'unplaced', label: 'Eligible' },
  { value: 'pending', label: 'Pending' },
  { value: 'opted-out', label: 'Opted Out' },
];

const YEAR_FILTERS: { value: RosterYearCategory; label: string }[] = [
  { value: 'fourth', label: '4th Year' },
  { value: 'third', label: '3rd Year' },
  { value: 'graduated', label: 'Graduated' },
];

interface StudentRosterClientProps {
  initialData: DepartmentStudentsResult;
  departmentCode: string;
}

/**
 * Student Roster Client Component
 * 
 * Handles search, status filter, table display, pagination, CSV export, and detail dialog.
 * Search and filter changes update URL params which triggers server re-fetch.
 */
export function StudentRosterClient({
  initialData,
  departmentCode,
}: StudentRosterClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [droppingStudent, setDroppingStudent] = useState<
    { id: string; name: string; rollNumber: string | null } | null
  >(null);
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');

  const currentStatus =
    (searchParams.get('status') as RosterStatusFilter) || 'all';
  const currentYears = (searchParams.get('years')?.split(',').filter(Boolean) ?? []) as RosterYearCategory[];
  const currentRestriction = searchParams.get('restriction') ?? '';

  function handleRestrictionFilter(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set('restriction', value);
    else params.delete('restriction');
    params.delete('page');
    router.push(`${pathname}?${params.toString()}`);
  }

  // Search waits for a 300ms pause in typing; each keystroke cancels the
  // previous timer, so one query goes out per pause, not per character.
  const searchTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(searchTimer.current), []);

  function handleSearchChange(value: string) {
    setSearchInput(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set('search', value);
      } else {
        params.delete('search');
      }
      params.delete('page'); // Reset to page 1
      router.push(`${pathname}?${params.toString()}`);
    }, 300);
  }

  /** Phone filter panel: every filter at once, then back to page 1. */
  function applyFilterSheet(values: FilterValues) {
    const params = new URLSearchParams(searchParams.toString());
    const set = (key: string, value: string, empty: string) => {
      if (value && value !== empty) params.set(key, value);
      else params.delete(key);
    };
    set('years', values.years ?? '', '');
    set('status', values.status ?? 'all', 'all');
    set('restriction', values.restriction ?? '', '');
    params.delete('page');
    router.push(`${pathname}?${params.toString()}`);
  }

  function handleStatusFilter(status: RosterStatusFilter) {
    const params = new URLSearchParams(searchParams.toString());
    if (status === 'all') {
      params.delete('status');
    } else {
      params.set('status', status);
    }
    params.delete('page'); // Reset to page 1
    router.push(`${pathname}?${params.toString()}`);
  }

  function handleYearToggle(category: RosterYearCategory) {
    const next = currentYears.includes(category)
      ? currentYears.filter((value) => value !== category)
      : [...currentYears, category];

    const params = new URLSearchParams(searchParams.toString());
    if (next.length === 0) {
      params.delete('years');
    } else {
      params.set('years', next.join(','));
    }
    params.delete('page'); // Reset to page 1
    router.push(`${pathname}?${params.toString()}`);
  }

  function handleYearClear() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('years');
    params.delete('page');
    router.push(`${pathname}?${params.toString()}`);
  }

  function handlePageChange(newPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (newPage === 1) {
      params.delete('page');
    } else {
      params.set('page', String(newPage));
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  function handleExportCsv() {
    const csvData = initialData.data.map((s) => ({
      'MIS No.': s.misNumber ?? '—',
      'PRN No.': s.prnNumber ?? '—',
      'Roll Number': s.rollNumber,
      'Full Name': s.name,
      'Batch': formatBatch(s.expectedPassoutYear),
      'Department': s.department.code,
      'CGPA': s.academic?.currentCGPA ?? '—',
      'Backlogs': s.academic?.activeBacklogs ?? 0,
      'Status': PLACEMENT_STATE_BADGES[s.placementState].text,
      'Placed At': s.placedCompanies.join(', ') || '—',
      'Email': s.email,
      'Phone': s.phoneNumber ?? '—',
    }));

    exportToCsv(`${departmentCode}_students_roster`, csvData);
  }

  // Placement state is derived server-side in the roster query — this only
  // maps it to its badge.
  function getStatusBadge(student: typeof initialData.data[0]) {
    return PLACEMENT_STATE_BADGES[student.placementState];
  }

  const yearAll = currentYears.length === 0;

  return (
    <>
      {/* Status tabs on the navy: the roster's main cut, one tap away. */}
      <nav className="dt-tabs on-navy" aria-label="Placement status">
        {ROSTER_STATUS_FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            className={`dt-tab${currentStatus === filter.value ? ' is-active' : ''}`}
            aria-pressed={currentStatus === filter.value}
            onClick={() => handleStatusFilter(filter.value as RosterStatusFilter)}
          >
            {filter.label}
          </button>
        ))}
      </nav>

      <section className="card dt-card">
        <div className="dt-toolbar">
          <DataTableSearch
            value={searchInput}
            onChange={handleSearchChange}
            placeholder="Search name, MIS or roll number"
            label={`Search ${departmentCode} students`}
          />

          {/* Phones: one Filters button opening every filter at once. */}
          <FilterSheet
            values={{ years: currentYears.join(','), status: currentStatus, restriction: currentRestriction }}
            defaults={{ years: '', status: 'all', restriction: '' }}
            onApply={applyFilterSheet}
            fields={[
              { field: { key: 'years', label: 'Year', type: 'multi', options: YEAR_FILTERS } },
              { field: { key: 'status', label: 'Status', type: 'choice', options: ROSTER_STATUS_FILTERS } },
              {
                field: {
                  key: 'restriction',
                  label: 'Application restriction',
                  type: 'select',
                  options: RESTRICTION_FILTER_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
                },
              },
            ]}
          />

          <span className="dt-segment filters-inline" role="group" aria-label="Year">
            <button type="button" className={yearAll ? 'is-active' : undefined} aria-pressed={yearAll} onClick={handleYearClear}>
              All years
            </button>
            {YEAR_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className={currentYears.includes(filter.value) ? 'is-active' : undefined}
                aria-pressed={currentYears.includes(filter.value)}
                onClick={() => handleYearToggle(filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </span>

          <select
            className="select filters-inline"
            value={currentRestriction}
            onChange={(e) => handleRestrictionFilter(e.target.value)}
            aria-label="Application restriction"
          >
            {RESTRICTION_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.value === '' ? 'Any restriction' : option.label}
              </option>
            ))}
          </select>

          <span className="dt-toolbar-end">
            <button type="button" className="btn btn-outline btn-sm" onClick={handleExportCsv} disabled={initialData.data.length === 0}>
              <Download size={14} aria-hidden /> Export page
            </button>
          </span>
        </div>

        {initialData.data.length === 0 ? (
          <div className="dt-empty">
            <strong>No students match this view</strong>
            <span className="text-muted">Clear the search or pick another status or year.</span>
          </div>
        ) : (
          <div className="table-wrap dt-table-wrap">
            <table className="dt-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Roll no.</th>
                  <th>Year</th>
                  <th className="is-num">CGPA</th>
                  <th className="is-num">Backlogs</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {initialData.data.map((student) => {
                  const statusBadge = getStatusBadge(student);
                  const backlogs = student.academic?.activeBacklogs ?? 0;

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
                      <td className="dt-nowrap">{describeStanding(student.expectedPassoutYear)}</td>
                      <td className="is-num">{student.academic?.currentCGPA ?? <span className="text-muted">—</span>}</td>
                      <td className="is-num">
                        {backlogs > 0 ? <span className="dt-warn">{backlogs}</span> : <span className="text-muted">0</span>}
                      </td>
                      <td>
                        <span className={`badge ${statusBadge.className}`}>{statusBadge.text}</span>
                        {/* Only when there is one: most students have no restriction. */}
                        {student.restriction && (
                          <span className="dt-sub-badge">
                            <BanStatusBadge restriction={student.restriction} />
                          </span>
                        )}
                      </td>
                      <td className="dt-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm dt-danger"
                          aria-label={`Drop ${student.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDroppingStudent({ id: student.id, name: student.name, rollNumber: student.rollNumber });
                          }}
                        >
                          Drop
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <DataTableFooter
          page={initialData.page}
          pageSize={initialData.pageSize}
          totalCount={initialData.totalCount}
          onPageChange={handlePageChange}
          noun="students"
        />
      </section>

      {/* Student Details Dialog */}
      <StudentDetailsDialog
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
      />

      {/* Mark as Drop / Undo, straight from the row */}
      <StudentDropDialog student={droppingStudent} onClose={() => setDroppingStudent(null)} />
    </>
  );
}
