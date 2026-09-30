import Link from "next/link";
import { formatRelativeTime } from "@/lib/format-relative-time";
import {
  getDepartmentDriveList,
  type DriveDashboardRow,
} from "../../queries/get-department-drive-dashboard";
import {
  DRIVE_DASHBOARD_TABS,
  isWithinDays,
  primaryDriveAction,
  relativeDayLabel,
  secondaryDriveActions,
  type DriveDashboardTab,
} from "../../domain/drive-dashboard-status";
import {
  driveDashboardHref,
  hasListFilters,
  type DriveDashboardQuery,
  type RawDriveDashboardQuery,
} from "../../domain/drive-dashboard-query";
import { DriveSetupProgress, DriveSourceBadge, DriveStatusPill } from "./drive-status-pill";
import { DriveRowMenu } from "./drive-row-menu";
import { driveActionHref } from "./drive-links";

/**
 * The status tabs, the drive table and its pages — one server-side query per
 * view. Rows are summaries only: no job description, rules, form or stages.
 */

const dateText = (date: Date) =>
  date.toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const EMPTY_TAB_COPY: Partial<Record<DriveDashboardTab, { title: string; body: string }>> = {
  "needs-action": { title: "Nothing needs your attention.", body: "No setup required right now." },
  drafts: { title: "No saved drafts.", body: "No setup required right now." },
  active: { title: "No active drives.", body: "Published drives taking applications appear here." },
  closed: { title: "No closed drives.", body: "Drives whose applications have closed appear here." },
  archived: { title: "No archived drives.", body: "Archived drives are kept here for reference." },
};

export async function DriveList({
  query,
  raw,
}: {
  query: DriveDashboardQuery;
  raw: RawDriveDashboardQuery;
}) {
  const list = await getDepartmentDriveList(raw);
  const { rows, page, pageSize, totalCount, tabCounts } = list;
  const filtered = hasListFilters(query);
  const first = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, totalCount);

  return (
    <section aria-label="Drives">
      <nav className="drv-tabs" aria-label="Drive status">
        {DRIVE_DASHBOARD_TABS.map((tab) => (
          <Link
            key={tab.id}
            href={driveDashboardHref(query, { tab: tab.id, page: 1 })}
            className="drv-tab"
            aria-current={query.tab === tab.id ? "page" : undefined}
          >
            {tab.label}
            <span className="drv-tab-count">({tabCounts[tab.id]})</span>
          </Link>
        ))}
      </nav>

      <div className="table-wrap">
        {rows.length === 0 ? (
          <EmptyState query={query} filtered={filtered} />
        ) : (
          <div className="drv-table-scroll">
            <table className="drv-table">
              <caption className="sr-only">
                Placement drives, showing {first} to {last} of {totalCount}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Company / Role</th>
                  <th scope="col">Source</th>
                  <th scope="col">Package</th>
                  <th scope="col">Drive Date</th>
                  <th scope="col">Application Deadline</th>
                  <th scope="col">Applicants</th>
                  <th scope="col">Status</th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <DriveRow key={row.driveId} row={row} />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalCount > 0 && (
          <DrivePagination query={query} page={page} pageSize={pageSize} totalCount={totalCount} first={first} last={last} />
        )}
      </div>
    </section>
  );
}

function DriveRow({ row }: { row: DriveDashboardRow }) {
  const now = new Date();
  const primary = primaryDriveAction(row.status, row.applicantCount);
  const menu = secondaryDriveActions({
    status: row.status,
    lifecycle: row.lifecycle,
    kind: row.kind,
    applicantCount: row.applicantCount,
  });
  // Deadline warnings matter only while applications are being taken.
  const live = row.status === "PUBLISHED";
  const deadlinePassed = row.applicationDeadline.getTime() < now.getTime();
  const deadlineSoon = live && !deadlinePassed && isWithinDays(row.applicationDeadline, 3, now);
  const unpublished = row.status === "NEEDS_SETUP" || row.status === "DRAFT" || row.status === "READY";
  const showRelative = row.status !== "ARCHIVED" && row.status !== "CANCELLED";
  const label = `${row.companyName} — ${row.roleName}`;

  return (
    <tr>
      <td>
        <div className="drv-company">{row.companyName}</div>
        <div className="drv-role">{row.roleName}</div>
      </td>
      <td>
        <DriveSourceBadge kind={row.kind} />
      </td>
      <td style={{ whiteSpace: "nowrap" }}>{row.packageText}</td>
      <td>
        <span style={{ whiteSpace: "nowrap" }}>{dateText(row.nextStageDate)}</span>
        {showRelative && <span className="drv-sub">{relativeDayLabel(row.nextStageDate, now)}</span>}
      </td>
      <td>
        <span style={{ whiteSpace: "nowrap" }}>{dateText(row.applicationDeadline)}</span>
        {showRelative && (
          <span className={`drv-sub${deadlineSoon ? " drv-sub-warn" : ""}`}>
            {deadlinePassed
              ? "Passed"
              : deadlineSoon
                ? `Closing soon · ${relativeDayLabel(row.applicationDeadline, now)}`
                : relativeDayLabel(row.applicationDeadline, now)}
          </span>
        )}
      </td>
      <td style={{ whiteSpace: "nowrap" }}>
        {unpublished ? (
          <span className="text-muted" aria-label="Not published yet">
            —
          </span>
        ) : (
          `${row.applicantCount} applicant${row.applicantCount === 1 ? "" : "s"}`
        )}
      </td>
      <td>
        <DriveStatusPill status={row.status} stageName={row.stageName} selectedCount={row.selectedCount} />
        {unpublished && row.progress && (
          <>
            <DriveSetupProgress completed={row.progress.completed} total={row.progress.total} />
            {row.status !== "READY" && (
              <span className="drv-sub">Continue from: {row.progress.resumeLabel}</span>
            )}
          </>
        )}
        {unpublished && (
          <span className="drv-sub">
            {row.lifecycle === "CONFIGURED" ? "Last saved" : "Received"} {formatRelativeTime(row.updatedAt)}
          </span>
        )}
      </td>
      <td>
        <div className="drv-actions">
          <Link
            href={driveActionHref(primary.target, row.driveId, row.kind)}
            className={`btn btn-sm ${unpublished ? "btn-primary" : "btn-outline"}`}
            aria-label={`${primary.label}: ${label}`}
          >
            {primary.label}
          </Link>
          <DriveRowMenu driveId={row.driveId} kind={row.kind} label={label} items={menu} />
        </div>
      </td>
    </tr>
  );
}

function EmptyState({ query, filtered }: { query: DriveDashboardQuery; filtered: boolean }) {
  if (filtered) {
    return (
      <div className="drv-empty">
        <div className="drv-empty-title">No drives match your filters.</div>
        <p className="text-muted" style={{ fontSize: 13, margin: "0 0 16px" }}>
          Try a different search, or clear the filters to see every drive.
        </p>
        <Link
          href={driveDashboardHref(query, {
            q: "",
            type: "all",
            driveFrom: null,
            driveTo: null,
            deadlineFrom: null,
            deadlineTo: null,
            applicants: "any",
            minPackage: null,
            page: 1,
          })}
          className="btn btn-outline btn-sm"
        >
          Clear Filters
        </Link>
      </div>
    );
  }

  const copy = EMPTY_TAB_COPY[query.tab];
  if (copy) {
    return (
      <div className="drv-empty">
        <div className="drv-empty-title">{copy.title}</div>
        <p className="text-muted" style={{ fontSize: 13, margin: 0 }}>
          {copy.body}
        </p>
      </div>
    );
  }

  return (
    <div className="drv-empty">
      <div className="drv-empty-title">No placement drives yet.</div>
      <p className="text-muted" style={{ fontSize: 13, margin: "0 0 16px" }}>
        Create a department drive to get started. Drives the Super Admin assigns to your department
        appear here too.
      </p>
      <Link href="/admin-dashboard/drives/new" className="btn btn-primary btn-sm">
        + Post Department Drive
      </Link>
    </div>
  );
}

function DrivePagination({
  query,
  page,
  pageSize,
  totalCount,
  first,
  last,
}: {
  query: DriveDashboardQuery;
  page: number;
  pageSize: number;
  totalCount: number;
  first: number;
  last: number;
}) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const numbers: (number | "gap")[] = [];
  for (let n = 1; n <= totalPages; n++) {
    if (n === 1 || n === totalPages || Math.abs(n - page) <= 1) numbers.push(n);
    else if (numbers[numbers.length - 1] !== "gap") numbers.push("gap");
  }

  return (
    <nav className="drv-pagination" aria-label="Drive list pages">
      <span>
        Showing {first}–{last} of {totalCount}
      </span>
      {totalPages > 1 && (
        <div className="drv-pages">
          <PageLink query={query} page={page - 1} disabled={page <= 1} label="Previous" />
          {numbers.map((n, index) =>
            n === "gap" ? (
              <span key={`gap-${index}`} aria-hidden style={{ padding: "0 4px" }}>
                …
              </span>
            ) : (
              <Link
                key={n}
                href={driveDashboardHref(query, { page: n })}
                className="drv-page"
                aria-current={n === page ? "page" : undefined}
                aria-label={`Page ${n}`}
              >
                {n}
              </Link>
            )
          )}
          <PageLink query={query} page={page + 1} disabled={page >= totalPages} label="Next" />
        </div>
      )}
    </nav>
  );
}

function PageLink({
  query,
  page,
  disabled,
  label,
}: {
  query: DriveDashboardQuery;
  page: number;
  disabled: boolean;
  label: string;
}) {
  if (disabled) {
    return (
      <span className="drv-page" aria-disabled="true">
        {label}
      </span>
    );
  }
  return (
    <Link href={driveDashboardHref(query, { page })} className="drv-page">
      {label}
    </Link>
  );
}
