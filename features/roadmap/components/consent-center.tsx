"use client";

import { useState } from "react";
import {
  effectiveConsents,
  toggleConsent,
  type ConsentEvent,
  type ConsentPurpose,
} from "../domain/consent-ledger";
import { DATA_REQUEST_LABELS, type DataRequestType, type DataRightsRequest } from "../data/part2-sample";
import { formatIst } from "./preview-page";

/** Roadmap 2.2, student side: consent per purpose, its history, and data-rights requests. */

const STATUS_BADGE: Record<DataRightsRequest["status"], string> = {
  SUBMITTED: "badge-gray",
  IN_PROGRESS: "badge-amber",
  COMPLETED: "badge-green",
  REJECTED: "badge-red",
};

export function ConsentCenter({
  purposes,
  initialEvents,
  initialRequests,
}: {
  purposes: ConsentPurpose[];
  initialEvents: ConsentEvent[];
  initialRequests: DataRightsRequest[];
}) {
  const [events, setEvents] = useState(initialEvents);
  const [requests, setRequests] = useState(initialRequests);
  const [requestType, setRequestType] = useState<DataRequestType>("EXPORT");
  const [detail, setDetail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const consents = effectiveConsents(purposes, events);
  const history = [...events].sort((a, b) => b.at.getTime() - a.at.getTime());
  const labelOf = (id: string) => purposes.find((purpose) => purpose.id === id)?.label ?? id;

  function toggle(purposeId: string) {
    const consent = consents.find((item) => item.purpose.id === purposeId)!;
    // Built before setState: a refusal must surface here, not inside React's updater.
    let next: ConsentEvent;
    try {
      next = toggleConsent(consent.purpose, consent, "You");
    } catch (problem) {
      setError((problem as Error).message);
      return;
    }
    setEvents((current) => [...current, next]);
    setError(null);
  }

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 460px), 1fr))", alignItems: "start" }}>
      <section className="card">
        <h2 className="section-title" style={{ marginTop: 0 }}>How your data is used</h2>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 0 }}>
          Each use needs its own permission. Switching one off stops new collection for that use straight away.
        </p>
        {error && (
          <div role="alert" style={{ fontSize: 12, color: "var(--red)", marginBottom: 8 }}>{error}</div>
        )}
        {consents.map((consent) => {
          const on = consent.status === "GRANTED";
          return (
            <div key={consent.purpose.id} className="pref-row" style={{ gap: 16, alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 500, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                  {consent.purpose.label}
                  {consent.purpose.required && <span className="badge badge-gray" style={{ fontSize: 10 }}>Required</span>}
                  {consent.needsReconsent && <span className="badge badge-amber" style={{ fontSize: 10 }}>Notice updated · review</span>}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>{consent.purpose.description}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>
                  {consent.status === "NEVER_ASKED"
                    ? `Not given · notice ${consent.purpose.noticeVersion}`
                    : `${on ? "Given" : "Withdrawn"} ${formatIst(consent.since!)} · under notice ${consent.noticeVersion}` +
                      (consent.needsReconsent ? ` (current: ${consent.purpose.noticeVersion})` : "")}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`${consent.purpose.label}: ${on ? "on" : "off"}`}
                className={`toggle-switch${on ? " on" : ""}`}
                onClick={() => toggle(consent.purpose.id)}
                style={{ flexShrink: 0, border: 0 }}
              >
                <span className="knob" />
              </button>
            </div>
          );
        })}
      </section>

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Consent history</h2>
          <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 0 }}>Every change is kept. Nothing here can be edited or deleted.</p>
          {history.map((event, index) => (
            <div key={`${event.purposeId}-${event.at.getTime()}-${index}`} className="activity-item">
              <span className="activity-dot" />
              <div style={{ flex: 1 }}>
                <strong>{event.action === "GRANTED" ? "Gave" : "Withdrew"}</strong> {labelOf(event.purposeId)}
                <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
                  {formatIst(event.at, true)} · by {event.by} · notice {event.noticeVersion}
                </div>
              </div>
            </div>
          ))}
        </section>

        <section className="card">
          <h2 className="section-title" style={{ marginTop: 0 }}>Your data rights</h2>
          <form
            style={{ display: "grid", gap: 8, marginBottom: 12 }}
            onSubmit={(event) => {
              event.preventDefault();
              const now = new Date();
              setRequests((current) => [
                {
                  id: `new-${now.getTime()}`, studentName: "You", department: "", type: requestType,
                  detail: detail.trim() || DATA_REQUEST_LABELS[requestType], submittedAt: now,
                  dueAt: new Date(now.getTime() + 30 * 86_400_000), owner: null, status: "SUBMITTED",
                },
                ...current,
              ]);
              setDetail("");
            }}
          >
            <select className="input" value={requestType} onChange={(event) => setRequestType(event.target.value as DataRequestType)} aria-label="Request type">
              {Object.entries(DATA_REQUEST_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <input className="input" placeholder="Details (optional)" value={detail} onChange={(event) => setDetail(event.target.value)} aria-label="Request details" />
            <button type="submit" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }}>Submit request</button>
          </form>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Request</th><th>Submitted</th><th>Due</th><th>Status</th></tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                    <tr key={request.id}>
                      <td>
                        {DATA_REQUEST_LABELS[request.type]}
                        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{request.detail}</div>
                      </td>
                      <td>{formatIst(request.submittedAt)}</td>
                      <td>{formatIst(request.dueAt)}</td>
                      <td><span className={`badge ${STATUS_BADGE[request.status]}`}>{request.status.replace("_", " ").toLowerCase()}</span></td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
