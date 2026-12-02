import Link from 'next/link';
import { requireDepartmentAdmin } from '@/lib/auth';
import {
  getDepartmentStudents,
  type RosterYearCategory,
} from '@/features/students/queries/get-department-students';
import { DepartmentScopeBanner } from '@/components/shared/department-scope-banner';
import { StudentRosterClient } from '@/components/admin/students/student-roster-client';
import { readBanPolicy } from '@/features/student-bans/queries/ban-policy';
import { BanPolicySummary } from '@/features/student-bans/components/ban-policy-card';
import { DashHeader, DashPage } from '@/components/charts/dashboard';

export const dynamic = 'force-dynamic';

interface AdminStudentsPageProps {
  searchParams: Promise<{
    search?: string;
    status?: string;
    years?: string;
    page?: string;
    restriction?: string;
  }>;
}

const YEAR_CATEGORIES: readonly RosterYearCategory[] = ['third', 'fourth', 'graduated'];

/**
 * Admin Student Roster Page
 * 
 * Searchable, filterable, paginated table of students in the admin's department.
 * All queries are department-scoped via requireDepartmentAdmin().
 */
export default async function AdminStudentsPage({
  searchParams,
}: AdminStudentsPageProps) {
  // Auth: department admin only
  const { department } = await requireDepartmentAdmin();

  // Parse search params
  const params = await searchParams;
  const search = params.search;
  const status =
    (params.status as 'all' | 'placed' | 'unplaced' | 'pending' | 'opted-out') ||
    'all';
  // Zero or more categories, comma-separated; anything unrecognized is
  // dropped rather than widening the filter to everyone by accident.
  const years = (params.years?.split(',') ?? []).filter((value): value is RosterYearCategory =>
    YEAR_CATEGORIES.includes(value as RosterYearCategory)
  );
  const page = params.page ? parseInt(params.page, 10) : 1;

  // Fetch students
  const banPolicy = await readBanPolicy();
  const studentsResult = await getDepartmentStudents({
    search,
    status,
    years,
    page,
    pageSize: 25,
    restriction: parseRestriction(params.restriction),
  });

  return (
    <DashPage>
      <DepartmentScopeBanner
        departmentName={department.name}
        departmentCode={department.code}
        studentCount={studentsResult.totalCount}
      />

      <DashHeader
        title={`${department.code} students`}
        info={`Verified student records enrolled in ${department.name}. Click a row for the full record.`}
      >
        <Link href="/admin-dashboard/students/import" className="btn btn-outline btn-sm">
          Bulk import
        </Link>
        <Link href="/admin-dashboard/students/add" className="btn btn-primary btn-sm">
          + Add student
        </Link>
      </DashHeader>

      {/* The Super Admin's ban policy, read-only (plan §7.1 item 2). */}
      <BanPolicySummary policy={banPolicy} />

      {/* Client component handles search, filter, table, pagination, CSV export, dialog */}
      <StudentRosterClient
        initialData={studentsResult}
        departmentCode={department.code}
      />
    </DashPage>
  );
}

/** Only the three known states pass; anything else means "everyone". */
function parseRestriction(value: string | undefined): 'allocating' | 'assigned' | 'waived' | undefined {
  return value === 'allocating' || value === 'assigned' || value === 'waived' ? value : undefined;
}
