import Link from "next/link";
import { Building, GraduationCap, MapPin, ScrollText, Ticket } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth";
import { getGlobalPlacements } from "@/features/students/queries/get-global-placements";
import { DashHeader, DashPage, Kpi, KpiStrip } from "@/components/charts/dashboard";
import { GlobalPlacementsClient } from "./global-placements-client";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    page?: string;
    dept?: string;
    company?: string;
    batch?: string;
    q?: string;
    from?: string;
    to?: string;
    status?: string;
    drive?: string;
  }>;
}

const STATUS_WORD = { active: "placed", revoked: "revoked", all: "all records" } as const;

/**
 * Placements (Super Admin) — "Who got placed, where, and for how much?"
 * Every placement across the institution, read-only, filterable by
 * department, company, batch, placement date, drive and student. The data is
 * the same `StudentPlacement` record that excludes a placed student from new
 * drives, so this view and that rule cannot disagree.
 *
 * Layout (dashboard-design ideas, ui-context §3.16): header, a KPI strip for
 * the current view, department tabs that are both the breakdown and the
 * filter, then one table card with its toolbar and pager.
 */
export default async function GlobalPlacementsPage({ searchParams }: PageProps) {
  await requireSuperAdmin();
  const query = await searchParams;

  const page = Number.parseInt(query.page ?? "1", 10);
  const batch = Number.parseInt(query.batch ?? "", 10);
  const status = query.status === "revoked" || query.status === "all" ? query.status : "active";

  const result = await getGlobalPlacements({
    page: Number.isFinite(page) ? page : 1,
    pageSize: 25,
    departmentId: query.dept || undefined,
    company: query.company || undefined,
    expectedPassoutYear: Number.isFinite(batch) ? batch : undefined,
    search: query.q || undefined,
    from: query.from || undefined,
    to: query.to || undefined,
    driveId: query.drive || undefined,
    status,
  });

  return (
    <DashPage>
      <DashHeader
        title="Placements"
        info="Every placement across all departments. Read-only: department admins record and revoke placements. The numbers below follow the filters."
      >
        <Link href="/super-admin-dashboard/reports" className="btn btn-outline btn-sm">
          Placement reports
        </Link>
      </DashHeader>

      <KpiStrip>
        <Kpi
          label="Students placed"
          value={result.placedStudents}
          baseline="in this view"
          icon={<GraduationCap size={15} />}
          tip="Distinct students with a placement in this view."
        />
        <Kpi
          label="Records"
          value={result.totalCount}
          baseline={STATUS_WORD[status]}
          icon={<ScrollText size={15} />}
          tip="Placement records in this view; a student can hold more than one offer."
        />
        <Kpi
          label="Companies"
          value={result.companiesInView}
          baseline="hiring"
          icon={<Building size={15} />}
          tip="Distinct companies across the records in this view."
        />
        <Kpi
          label="Campus drives"
          value={result.campusCount}
          baseline="via CampusHire"
          icon={<Ticket size={15} />}
          tip="Placements that came from a drive's application."
        />
        <Kpi
          label="Off-campus"
          value={result.offCampusCount}
          baseline="recorded by admins"
          icon={<MapPin size={15} />}
          tip="Offers a department admin recorded by hand (found outside CampusHire)."
        />
      </KpiStrip>

      <GlobalPlacementsClient
        result={result}
        filters={{
          dept: query.dept ?? "",
          company: query.company ?? "",
          batch: Number.isFinite(batch) ? String(batch) : "",
          q: query.q ?? "",
          from: query.from ?? "",
          to: query.to ?? "",
          status,
          drive: query.drive ?? "",
        }}
      />
    </DashPage>
  );
}
