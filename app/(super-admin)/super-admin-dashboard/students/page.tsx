import { requireSuperAdmin } from "@/lib/auth";
import { getDepartments } from "@/features/departments/queries/get-departments";
import {
  getAllStudents,
  getAllStudentsBatches,
  type AllStudentsPlacementFilter,
} from "@/features/students/queries/get-all-students";
import { SuperAdminStudentsClient } from "./super-admin-students-client";

interface SearchParams {
  deptId?: string;
  status?: string;
  batch?: string;
  backlogs?: string;
  search?: string;
  page?: string;
  restriction?: string;
}

const STATUS_VALUES: AllStudentsPlacementFilter[] = ["placed", "not-placed", "not-yet-eligible"];

export default async function SuperAdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireSuperAdmin();

  const params = await searchParams;
  const page = Number(params.page) || 1;
  const deptId = params.deptId || undefined;
  const status: AllStudentsPlacementFilter = STATUS_VALUES.includes(
    params.status as AllStudentsPlacementFilter
  )
    ? (params.status as AllStudentsPlacementFilter)
    : "all";
  // Batch narrows a department's list, so it only applies once one is chosen.
  const parsedBatch = deptId && params.batch ? Number.parseInt(params.batch, 10) : null;
  const batchYear = parsedBatch !== null && Number.isFinite(parsedBatch) ? parsedBatch : null;
  const search = params.search || "";
  const hasBacklogs = params.backlogs === "1";

  const [result, departments, availableBatches] = await Promise.all([
    getAllStudents({
      page,
      pageSize: 50,
      search,
      deptId,
      batchYear,
      status,
      hasBacklogs,
      restriction:
        params.restriction === 'allocating' || params.restriction === 'assigned' || params.restriction === 'waived'
          ? params.restriction
          : undefined,
    }),
    getDepartments({ page: 1, pageSize: 100, includeInactive: false }),
    deptId ? getAllStudentsBatches(deptId) : Promise.resolve([]),
  ]);

  const totalPages = Math.ceil(result.totalCount / result.pageSize);

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 className="page-title" style={{ margin: 0 }}>Institution Student Directory</h1>
        <p className="text-secondary" style={{ fontSize: 14, margin: '4px 0 0' }}>
          Every student across all departments · {result.totalCount} in this view
        </p>
      </div>

      <SuperAdminStudentsClient
        students={result.data}
        currentPage={result.page}
        totalPages={totalPages}
        totalCount={result.totalCount}
        departments={departments.data}
        availableBatches={availableBatches}
        filters={{
          deptId: deptId || '',
          status,
          batch: batchYear !== null ? String(batchYear) : '',
          hasBacklogs,
          search,
        }}
      />
    </div>
  );
}
