'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import type { DepartmentStudentsResult } from '@/features/students/queries/get-department-students';
import { StudentDetailsDialog } from './student-details-dialog';
import { StudentDropDialog } from './student-drop-dialog';
import Pagination from '@/components/ui/pagination';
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

  return (
    <>
      {/* Search and filter bar */}
      <div
        className="on-navy"
        style={{
          display: 'flex',
          gap: 12,
          marginBottom: 16,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <input
          type="search"
          aria-label={`Search ${departmentCode} students`}
          placeholder={`Search ${departmentCode} students by name, MIS or roll number…`}
          value={searchInput}
          onChange={(e) => handleSearchChange(e.target.value)}
          style={{
            maxWidth: 360,
            flex: 1,
            padding: '9px 12px',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
            fontSize: 13,
          }}
        />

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

        <div className="filters-inline" style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Year:</span>
          <button
            type="button"
            className={`btn btn-sm ${currentYears.length === 0 ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: 11, padding: '4px 8px' }}
            aria-pressed={currentYears.length === 0}
            onClick={handleYearClear}
          >
            All
          </button>
          {YEAR_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`btn btn-sm ${currentYears.includes(filter.value) ? 'btn-primary' : 'btn-outline'}`}
              style={{ fontSize: 11, padding: '4px 8px' }}
              aria-pressed={currentYears.includes(filter.value)}
              onClick={() => handleYearToggle(filter.value)}
            >
              {filter.label}
            </button>
          ))}

          <span style={{ fontSize: 12, color: 'var(--text-secondary)', marginLeft: 8 }}>Status:</span>
          {ROSTER_STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              aria-pressed={currentStatus === filter.value}
              className={`btn btn-sm ${
                currentStatus === filter.value ? 'btn-primary' : 'btn-outline'
              }`}
              style={{ fontSize: 11, padding: '4px 8px' }}
              onClick={() => handleStatusFilter(filter.value as RosterStatusFilter)}
            >
              {filter.label}
            </button>
          ))}
          
          <label style={{ fontSize: 12, color: 'var(--text-secondary)', marginLeft: 8, display: 'inline-flex', gap: 6, alignItems: 'center' }}>
            Restriction:
            <select
              value={currentRestriction}
              onChange={(e) => handleRestrictionFilter(e.target.value)}
              style={{ fontSize: 11, padding: '4px 6px' }}
            >
              {RESTRICTION_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={handleExportCsv}
          style={{ fontSize: 12, padding: '4px 10px' }}
        >
          📥 Export CSV
        </button>
      </div>

      {/* Students table */}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Student Name</th>
              <th>Roll Number</th>
              <th>Department</th>
              <th>CGPA</th>
              <th>Backlogs</th>
              <th>Status</th>
              <th>Application restriction</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {initialData.data.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  style={{
                    textAlign: 'center',
                    padding: 32,
                    color: 'var(--text-secondary)',
                  }}
                >
                  No students found for {departmentCode} matching current criteria.
                </td>
              </tr>
            ) : (
              initialData.data.map((student) => {
                const statusBadge = getStatusBadge(student);
                const hasBacklogs = (student.academic?.activeBacklogs ?? 0) > 0;

                return (
                  <tr
                    key={student.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedStudentId(student.id)}
                  >
                    <td>
                      <div style={{ fontWeight: 600 }}>{student.name}</div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {student.email}
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          fontFamily: 'monospace',
                          fontWeight: 600,
                        }}
                      >
                        {student.rollNumber}
                      </span>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        MIS {student.misNumber ?? '—'}
                      </div>
                    </td>
                    <td>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--accent)',
                        }}
                      >
                        {student.department.code}
                      </span>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {describeStanding(student.expectedPassoutYear)}
                      </div>
                    </td>
                    <td>
                      <strong>{student.academic?.currentCGPA ?? '—'}</strong>{' '}
                      {student.academic?.currentCGPA && (
                        <span
                          style={{
                            fontSize: 11,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          / 10
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        style={{
                          color: hasBacklogs
                            ? 'var(--red, #ef4444)'
                            : 'inherit',
                          fontWeight: hasBacklogs ? 700 : 400,
                        }}
                      >
                        {student.academic?.activeBacklogs ?? 0}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${statusBadge.className}`}>
                        {statusBadge.text}
                      </span>
                    </td>
                    <td>
                      <BanStatusBadge restriction={student.restriction} />
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ fontSize: 11, padding: '3px 8px', marginRight: 6, color: 'var(--red)' }}
                        aria-label={`Drop ${student.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setDroppingStudent({ id: student.id, name: student.name, rollNumber: student.rollNumber });
                        }}
                      >
                        Drop
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{
                          fontSize: 11,
                          padding: '3px 8px',
                        }}
                        aria-label={`View details for ${student.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStudentId(student.id);
                        }}
                      >
                        View Details ↗
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {initialData.totalCount > initialData.pageSize && (
        <div
          style={{
            marginTop: 24,
            background: 'var(--surface-0)',
            border: '1px solid var(--border)',
            borderRadius: 8,
          }}
        >
          <Pagination
            page={initialData.page}
            pageSize={initialData.pageSize}
            totalCount={initialData.totalCount}
            onPageChange={handlePageChange}
          />
        </div>
      )}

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
