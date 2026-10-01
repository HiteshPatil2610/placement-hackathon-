import Link from "next/link";
import { getDepartmentDriveKpis } from "../../queries/get-department-drive-dashboard";
import {
  driveDashboardHref,
  type DriveDashboardQuery,
} from "../../domain/drive-dashboard-query";

/**
 * The five KPI cards. Department-wide aggregates, unaffected by the list's
 * filters; each card that maps onto a filter is a link to it, and the one in
 * use is marked as current.
 */
export async function DriveKpiCards({ query }: { query: DriveDashboardQuery }) {
  const kpis = await getDepartmentDriveKpis();
  const reset = { page: 1 };

  const cards = [
    {
      label: "Total Drives",
      value: kpis.total,
      caption: "All drives",
      href: driveDashboardHref(query, { ...reset, tab: "all", applicants: "any" }),
      current: query.tab === "all" && query.applicants === "any",
    },
    {
      label: "Needs Action",
      value: kpis.needsAction,
      caption: "Configuration / setup required",
      href: driveDashboardHref(query, { ...reset, tab: "needs-action" }),
      current: query.tab === "needs-action",
      attention: kpis.needsAction > 0,
    },
    {
      label: "Drafts",
      value: kpis.drafts,
      caption: "Saved for later",
      href: driveDashboardHref(query, { ...reset, tab: "drafts" }),
      current: query.tab === "drafts",
    },
    {
      label: "Active Drives",
      value: kpis.active,
      caption: "Currently published",
      href: driveDashboardHref(query, { ...reset, tab: "active" }),
      current: query.tab === "active",
    },
    {
      label: "Applications",
      value: kpis.applications,
      caption: "Total received",
      href: driveDashboardHref(query, { ...reset, tab: "all", applicants: "with" }),
      current: query.tab === "all" && query.applicants === "with",
    },
  ];

  return (
    <nav aria-label="Drive summary" className="drv-kpis">
      {cards.map((card) => (
        <Link
          key={card.label}
          href={card.href}
          className={`drv-kpi${card.attention ? " drv-kpi-attention" : ""}`}
          aria-current={card.current ? "true" : undefined}
          aria-label={`${card.label}: ${card.value}. ${card.caption}. Show these drives.`}
        >
          <div className="drv-kpi-label">{card.label}</div>
          <div className="drv-kpi-value">{card.value}</div>
          <div className="drv-kpi-caption">{card.caption}</div>
        </Link>
      ))}
    </nav>
  );
}
