import { notFound } from "next/navigation";
import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth";
import { getSuperAdminDriveApplications } from "@/features/applications/queries/get-super-admin-drive-applications";
import { formatDeadline } from "@/lib/drive-date-helpers";
import { SuperAdminApplicationsClient } from "./super-admin-applications-client";
import { ExportMenu } from "@/features/exports/components/export-menu";
import { EXPORT_DATASETS } from "@/features/exports/domain/export-datasets";
import { ArrowLeft } from "lucide-react";
import { HeaderPill } from "@/components/charts/dashboard";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    page?: string;
    dept?: string;
    q?: string;
    batch?: string;
    status?: string;
    placement?: string;
    from?: string;
    to?: string;
  }>;
}

export default async function SuperAdminDriveApplicationsPage({
  params,
  searchParams,
}: PageProps) {
  await requireSuperAdmin();

  const { id: driveId } = await params;
  const filters = await searchParams;
  const { page: pageParam, dept } = filters;
  const batch = Number.parseInt(filters.batch ?? "", 10);
  const status = ["IN_PROGRESS", "SELECTED", "REJECTED", "WITHDRAWN"].find(
    (value) => value === filters.status
  ) as "IN_PROGRESS" | "SELECTED" | "REJECTED" | "WITHDRAWN" | undefined;
  const placement =
    filters.placement === "placed" || filters.placement === "unplaced" ? filters.placement : undefined;
  const parsedPage = Number.parseInt(pageParam ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  let result;
  try {
    result = await getSuperAdminDriveApplications(driveId, {
      page,
      pageSize: 50,
      departmentCode: dept || undefined,
      search: filters.q,
      expectedPassoutYear: Number.isFinite(batch) ? batch : undefined,
      status,
      placement,
      appliedFrom: filters.from,
      appliedTo: filters.to,
    });
  } catch {
    notFound();
  }

  const base = `/super-admin-dashboard/drives/${driveId}/applications`;
  const allCount = result.byDepartment.reduce((sum, entry) => sum + entry.count, 0);
  // A department tab keeps the other filters; "page" starts over.
  const tabHref = (code: string | null) => {
    const params = new URLSearchParams();
    for (const key of ["q", "status", "batch", "placement", "from", "to"] as const) {
      const value = filters[key];
      if (value) params.set(key, value);
    }
    if (code) params.set("dept", code);
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  };

  return (
    <div className="drv-ws-page">
      <Link href="/super-admin-dashboard/drives" className="sa-apps-back on-navy">
        <ArrowLeft size={15} aria-hidden /> Central Drives
      </Link>

      <div className="dash-header on-navy">
        <div className="sa-apps-title">
          <h1 className="page-title dash-header-title">{result.companyName}</h1>
          <p className="sa-apps-sub">
            {result.roleName}
            {result.isCentralDrive && <span className="badge badge-purple">Central drive</span>}
          </p>
        </div>
        <div className="dash-header-tools">
          <HeaderPill>
            {result.totalCount} application{result.totalCount !== 1 ? "s" : ""}
          </HeaderPill>
          <HeaderPill>Closes {formatDeadline(result.applicationDeadline)}</HeaderPill>
        </div>
      </div>

      <section className="card drv-bar" aria-label="Export">
        <div className="drv-bar-facts">
          <span className="drv-fact">
            Download covers <strong>every department</strong>
          </span>
        </div>
        <div className="drv-bar-tools">
          {/* "Eligible students" is a per-department judgement, so it is not offered. */}
          <ExportMenu driveId={driveId} datasets={EXPORT_DATASETS.filter((dataset) => dataset !== "eligible")} />
        </div>
      </section>

      {result.byDepartment.length > 0 && (
        <nav className="dt-tabs on-navy" aria-label="Departments">
          <Link href={tabHref(null)} className={`dt-tab${!dept ? " is-active" : ""}`} aria-current={!dept ? "page" : undefined}>
            All departments <span className="dt-tab-count">{allCount}</span>
          </Link>
          {result.byDepartment.map((entry) => {
            const active = dept === entry.departmentCode;
            return (
              <Link
                key={entry.departmentCode}
                href={tabHref(entry.departmentCode)}
                className={`dt-tab${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                title={entry.departmentName}
              >
                {entry.departmentCode} <span className="dt-tab-count">{entry.count}</span>
              </Link>
            );
          })}
        </nav>
      )}

      <SuperAdminApplicationsClient
        driveId={driveId}
        applications={result.applications}
        totalCount={result.totalCount}
        currentPage={page}
        pageSize={50}
        activeDeptFilter={dept || null}
        filters={{
          q: filters.q ?? "",
          status: status ?? "",
          batch: Number.isFinite(batch) ? String(batch) : "",
          placement: placement ?? "",
          from: filters.from ?? "",
          to: filters.to ?? "",
        }}
      />
    </div>
  );
}
