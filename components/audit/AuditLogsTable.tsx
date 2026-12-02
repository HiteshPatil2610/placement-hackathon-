"use client";

import { useState } from "react";
import { getAuditLogsAction } from "@/features/audit/actions/get-audit-logs-action";
import DatePicker from "@/components/ui/date-picker";
import StatusBadge from "@/components/ui/status-badge";
import type { StatusVariant } from "@/components/ui/status-badge";
import { DataTableFooter, initialsOf } from "@/components/shared/data-table";

interface AuditLog {
  id: string;
  userId: string;
  userEmail: string;
  userRole: string;
  action: string;
  result: string;
  entityType: string;
  entityId: string | null;
  metadata: any;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

interface AuditLogsTableProps {
  initialData?: {
    data: AuditLog[];
    page: number;
    pageSize: number;
    totalCount: number;
  };
}

const ACTIONS = [
  "CREATE", "UPDATE", "SECURITY_DENIED", "DELETE", "ACTIVATE", "DEACTIVATE", "ASSIGN",
  "UNASSIGN", "APPLY", "IMPORT", "ROLE_CHANGE", "DROP", "UNDO", "CUTOVER",
];

const ENTITY_TYPES = [
  "Department", "DepartmentAdmin", "User", "Drive", "DriveApplication", "Student",
  "BulkImport", "StudentDrop", "AcademicCycleCutover",
];

const PAGE_SIZE = 25;

interface AuditFilters {
  action: string;
  entityType: string;
  from: Date | null;
  to: Date | null;
}

const NO_FILTERS: AuditFilters = { action: "", entityType: "", from: null, to: null };

/** "SECURITY_DENIED" → "Security denied". */
const humanize = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, " ");

/**
 * The audit log (Super Admin): a data-table card (dt-*). Every filter applies
 * as soon as it changes, and Clear reloads the unfiltered log; the server
 * action re-checks the role on every call.
 */
export function AuditLogsTable({ initialData }: AuditLogsTableProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState(initialData);
  const [filters, setFilters] = useState<AuditFilters>(NO_FILTERS);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function load(next: AuditFilters, page: number) {
    setLoading(true);
    setError(null);
    const result = await getAuditLogsAction({
      page,
      pageSize: PAGE_SIZE,
      action: next.action || undefined,
      entityType: next.entityType || undefined,
      startDate: next.from ? next.from.toISOString() : undefined,
      endDate: next.to ? next.to.toISOString() : undefined,
    });
    if (result.success && result.data) setData(result.data);
    else setError(result.error || "Failed to load audit logs");
    setLoading(false);
  }

  /** A filter applies straight away, from page 1. */
  function applyFilter(patch: Partial<AuditFilters>) {
    const next = { ...filters, ...patch };
    setFilters(next);
    load(next, 1);
  }

  const filtersActive = Boolean(filters.action || filters.entityType || filters.from || filters.to);

  function toggleMetadata(id: string) {
    const next = new Set(expandedRows);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpandedRows(next);
  }

  function copyId(id: string) {
    navigator.clipboard.writeText(id).then(
      () => {
        setCopiedId(id);
        window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1500);
      },
      () => undefined
    );
  }

  if (!data) {
    return (
      <div style={{ padding: 40, textAlign: "center" }} className="text-muted">
        Loading audit logs...
      </div>
    );
  }

  return (
    <section className="card dt-card" aria-busy={loading}>
      <div className="dt-toolbar">
        <select
          className="select"
          value={filters.action}
          onChange={(e) => applyFilter({ action: e.target.value })}
          aria-label="Action"
        >
          <option value="">All actions</option>
          {ACTIONS.map((action) => (
            <option key={action} value={action}>
              {humanize(action)}
            </option>
          ))}
        </select>

        <select
          className="select"
          value={filters.entityType}
          onChange={(e) => applyFilter({ entityType: e.target.value })}
          aria-label="Entity type"
        >
          <option value="">All entity types</option>
          {ENTITY_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        <span className="dt-dates dt-dates-wide">
          <DatePicker id="audit-from" value={filters.from} onChange={(date) => applyFilter({ from: date })} placeholder="From" />
          <span aria-hidden className="text-muted">–</span>
          <DatePicker id="audit-to" value={filters.to} onChange={(date) => applyFilter({ to: date })} placeholder="To" />
        </span>

        <span className="dt-toolbar-end">
          {loading && <span className="text-muted" style={{ fontSize: 12 }}>Loading…</span>}
          {filtersActive && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFilters(NO_FILTERS);
                load(NO_FILTERS, 1);
              }}
            >
              Clear filters
            </button>
          )}
        </span>
      </div>

      {error && (
        <div className="dt-error" role="alert">
          {error}
        </div>
      )}

      {data.data.length === 0 ? (
        <div className="dt-empty">
          <strong>{filtersActive ? "No activity matches these filters" : "No audit activity yet"}</strong>
          <span className="text-muted">
            {filtersActive ? "Clear a filter or widen the dates." : "Administrative actions are recorded here as they happen."}
          </span>
        </div>
      ) : (
        <div className="table-wrap dt-table-wrap">
          <table className="dt-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Result</th>
                <th>Entity</th>
                <th aria-label="Details" />
              </tr>
            </thead>
            <tbody>
              {data.data.map((log) => {
                const when = new Date(log.createdAt);
                const denied = /DENIED|FAIL/i.test(log.result);
                return (
                  <tr key={log.id}>
                    <td className="dt-nowrap">
                      <span className="dt-name">
                        {when.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </span>
                      <span className="dt-meta">
                        {when.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </td>
                    <td>
                      <span className="dt-person">
                        <span className="dt-avatar" aria-hidden>
                          {initialsOf(log.userEmail.split("@")[0].replace(/[._-]+/g, " "))}
                        </span>
                        <span className="dt-person-text">
                          <span className="dt-name">{log.userEmail}</span>
                          <span className="dt-meta">{humanize(log.userRole)}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <StatusBadge variant={getActionBadgeVariant(log.action)}>{humanize(log.action)}</StatusBadge>
                    </td>
                    <td>
                      <span className={`dt-result ${denied ? "is-denied" : "is-ok"}`}>{humanize(log.result)}</span>
                    </td>
                    <td>
                      <span className="dt-name">{log.entityType}</span>
                      {log.entityId ? (
                        <button
                          type="button"
                          className="dt-copy dt-mono"
                          onClick={() => copyId(log.entityId!)}
                          title="Copy the full ID"
                          aria-label={`Copy ID ${log.entityId}`}
                        >
                          {copiedId === log.entityId ? "Copied" : `${log.entityId.substring(0, 8)}…`}
                        </button>
                      ) : (
                        <span className="dt-meta">No ID</span>
                      )}
                    </td>
                    <td className="dt-actions">
                      {log.metadata ? (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-expanded={expandedRows.has(log.id)}
                          onClick={() => toggleMetadata(log.id)}
                        >
                          {expandedRows.has(log.id) ? "Hide details" : "Details"}
                        </button>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                      {expandedRows.has(log.id) && (
                        <pre className="dt-pre">{JSON.stringify(log.metadata, null, 2)}</pre>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <DataTableFooter
        page={data.page}
        pageSize={data.pageSize}
        totalCount={data.totalCount}
        onPageChange={(page) => load(filters, page)}
        noun="entries"
      />
    </section>
  );
}

function getActionBadgeVariant(action: string): StatusVariant {
  switch (action) {
    case 'CREATE':
      return 'green';
    case 'ACTIVATE':
      return 'green';
    case 'APPLY':
      return 'green';
    case 'UPDATE':
      return 'amber';
    case 'DEACTIVATE':
      return 'amber';
    case 'UNASSIGN':
      return 'amber';
    case 'ROLE_CHANGE':
      return 'amber';
    case 'DELETE':
      return 'red';
    case 'ASSIGN':
      return 'purple';
    case 'IMPORT':
      return 'purple';
    default:
      return 'gray';
  }
}
