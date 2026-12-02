import { requireSuperAdmin } from "@/lib/auth";
import { getDepartments } from "@/features/departments/queries/get-departments";
import { Briefcase, Building2, ShieldCheck, Users } from "lucide-react";
import { DepartmentManagementClient } from "./department-management-client";
import { DashHeader, DashPage, Kpi, KpiStrip } from "@/components/charts/dashboard";

interface SearchParams {
  page?: string;
  includeInactive?: string;
}

export default async function DepartmentManagementPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireSuperAdmin();

  const awaitedParams = await searchParams;
  const page = Number(awaitedParams.page) || 1;
  const includeInactive = awaitedParams.includeInactive === 'true';

  const result = await getDepartments({
    page,
    pageSize: 25,
    includeInactive,
  });

  // Totals across the departments listed (every one fits on a page of 25).
  const totals = result.data.reduce(
    (sum, dept) => ({
      students: sum.students + dept.studentCount,
      admins: sum.admins + dept.adminCount,
      drives: sum.drives + dept.driveCount,
      noAdmin: sum.noAdmin + (dept.adminCount === 0 ? 1 : 0),
    }),
    { students: 0, admins: 0, drives: 0, noAdmin: 0 }
  );

  return (
    <DashPage>
      <DashHeader
        title="Departments"
        info="Every department, its people and drives. Deactivating one keeps its students and drives but locks its admins out until it is reactivated."
      />

      <KpiStrip>
        <Kpi label="Departments" value={result.totalCount} baseline={includeInactive ? "including inactive" : "active"} icon={<Building2 size={15} />} />
        <Kpi label="Students" value={totals.students} baseline="on the rolls" icon={<Users size={15} />} />
        <Kpi
          label="Admins"
          value={totals.admins}
          baseline={totals.noAdmin > 0 ? `${totals.noAdmin} department${totals.noAdmin === 1 ? "" : "s"} with none` : "every department covered"}
          icon={<ShieldCheck size={15} />}
          warm={totals.noAdmin > 0}
          tip="Department admins run their department's drives and students."
        />
        <Kpi label="Drives" value={totals.drives} baseline="posted by departments" icon={<Briefcase size={15} />} />
      </KpiStrip>

      <DepartmentManagementClient
        departments={result.data}
        page={result.page}
        pageSize={result.pageSize}
        totalCount={result.totalCount}
        includeInactive={includeInactive}
      />
    </DashPage>
  );
}
