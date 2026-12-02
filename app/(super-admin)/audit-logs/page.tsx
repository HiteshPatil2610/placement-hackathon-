import { AuditLogsTable } from "@/components/audit/AuditLogsTable";
import { getAuditLogs } from "@/features/audit/queries/get-audit-logs";
import { requireSuperAdmin } from "@/lib/auth";
import { DashHeader, DashPage } from "@/components/charts/dashboard";

export const dynamic = "force-dynamic";

export default async function AuditLogsPage() {
  // Authorization: Super Admin only
  await requireSuperAdmin();

  // Fetch initial data server-side
  const initialData = await getAuditLogs({
    page: 1,
    pageSize: 25,
  });

  return (
    <DashPage>
      <DashHeader
        title="Audit Log"
        info="An immutable record of every administrative action across the system, newest first. Entries cannot be edited or deleted."
      />
      <AuditLogsTable initialData={initialData} />
    </DashPage>
  );
}
