"use client";

import { useState } from "react";
import { DATA_REQUEST_LABELS, type DataRightsRequest } from "../data/part2-sample";
import { formatIst } from "./preview-page";

/**
 * Roadmap 2.2, administrator side: data-rights requests, each with an owner,
 * a due date and a status, plus the retention policy they are judged against.
 */

const STATUS_BADGE: Record<DataRightsRequest["status"], string> = {
  SUBMITTED: "badge-gray",
  IN_PROGRESS: "badge-amber",
  COMPLETED: "badge-green",
  REJECTED: "badge-red",
};

export function DataRequestsQueue({
  initial,
  owners,
  retention,
  now,
}: {
  initial: DataRightsRequest[];
  owners: string[];
  retention: { data: string; keep: string; basis: string }[];
  now: Date;
}) {
  const [requests, setRequests] = useState(initial);
  const update = (id: string, patch: Partial<DataRightsRequest>) =>
    setRequests((current) => current.map((request) => (request.id === id ? { ...request, ...patch } : request)));

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Student</th><th>Request</th><th>Submitted</th><th>Due</th><th>Owner</th><th>Status</th></tr>
          </thead>
          <tbody>
            {requests.map((request) => {
              const daysLeft = Math.ceil((request.dueAt.getTime() - now.getTime()) / 86_400_000);
              const open = request.status === "SUBMITTED" || request.status === "IN_PROGRESS";
              return (
                <tr key={request.id}>
                  <td>
                    {request.studentName}
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{request.department}</div>
                  </td>
                  <td>
                    {DATA_REQUEST_LABELS[request.type]}
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{request.detail}</div>
                  </td>
                  <td>{formatIst(request.submittedAt)}</td>
                  <td>
                    {formatIst(request.dueAt)}
                    {open && <div style={{ fontSize: 11, color: daysLeft <= 7 ? "var(--red)" : "var(--text-muted)" }}>{daysLeft} days left</div>}
                  </td>
                  <td>
                    {open ? (
                      <select className="input" style={{ width: "auto" }} value={request.owner ?? ""} onChange={(event) => update(request.id, { owner: event.target.value || null, status: event.target.value ? "IN_PROGRESS" : request.status })} aria-label="Owner">
                        <option value="">Unassigned</option>
                        {owners.map((owner) => <option key={owner}>{owner}</option>)}
                      </select>
                    ) : (
                      request.owner
                    )}
                  </td>
                  <td>
                    <span className={`badge ${STATUS_BADGE[request.status]}`}>{request.status.replace("_", " ").toLowerCase()}</span>
                    {open && request.owner && (
                      <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => update(request.id, { status: "COMPLETED" })}>Complete</button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => update(request.id, { status: "REJECTED" })}>Refuse</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>Retention policy (draft, pending legal review)</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Data</th><th>Kept for</th><th>Basis</th></tr></thead>
            <tbody>
              {retention.map((row) => (
                <tr key={row.data}><td>{row.data}</td><td>{row.keep}</td><td>{row.basis}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
