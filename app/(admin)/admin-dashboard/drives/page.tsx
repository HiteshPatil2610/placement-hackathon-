import { Suspense } from "react";
import Link from "next/link";
import { requireDepartmentAdmin } from "@/lib/auth";
import {
  driveDashboardHref,
  parseDriveDashboardQuery,
  type RawDriveDashboardQuery,
} from "@/features/drives/domain/drive-dashboard-query";
import { DriveKpiCards } from "@/features/drives/components/dashboard/drive-kpi-cards";
import { DriveList } from "@/features/drives/components/dashboard/drive-list";
import { DriveDashboardFilters } from "@/features/drives/components/dashboard/drive-dashboard-filters";
import {
  DriveKpiSkeleton,
  DriveListSkeleton,
} from "@/features/drives/components/dashboard/drive-dashboard-skeletons";

// Every query here is scoped to the signed-in admin's department, so this
// page can never be prerendered - it has no meaning without a session.
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<RawDriveDashboardQuery>;
}

/**
 * Placement Management — the department admin's drive dashboard.
 *
 * Lightweight on purpose: KPI aggregates and one page of drive summaries,
 * each streamed on its own. Configuring a drive happens in its own workspace
 * (`[id]/configure`), viewing it and its applications in the drive workspace
 * (`[id]`) — never underneath this list.
 */
export default async function AdminDrivesPage({ searchParams }: PageProps) {
  const { department } = await requireDepartmentAdmin();
  const raw = await searchParams;
  const query = parseDriveDashboardQuery(raw);

  return (
    <div style={{ maxWidth: 1480, margin: "0 auto" }}>
      <div className="drv-head">
        <div>
          <h1 className="page-title" style={{ margin: 0 }}>
            Placement Management
          </h1>
          <p className="text-secondary" style={{ fontSize: 13.5, margin: "8px 0 0" }}>
            Manage your department&apos;s recruitment drives.{" "}
            <span className="badge badge-accent" style={{ marginLeft: 4 }}>
              {department.code} department
            </span>
          </p>
        </div>
        <Link href="/admin-dashboard/drives/new" className="btn btn-primary">
          + Post Department Drive
        </Link>
      </div>

      <Suspense fallback={<DriveKpiSkeleton />}>
        <DriveKpiCards query={query} />
      </Suspense>

      <DriveDashboardFilters query={query} />

      {/* Keyed by the list state, so a filter or page change shows row
          placeholders instead of freezing the old rows. */}
      <Suspense key={driveDashboardHref(query)} fallback={<DriveListSkeleton />}>
        <DriveList query={query} raw={raw} />
      </Suspense>
    </div>
  );
}
