"use client";

import { useMemo, useState } from "react";
import {
  EVENT_KIND_LABELS,
  findClashes,
  validateEvent,
  type EventKind,
  type ScheduleEvent,
} from "../domain/schedule-clash";
import DateTimePicker from "@/components/ui/date-time-picker";
import { formatIst } from "./preview-page";

/**
 * Roadmap 2.5: the shared drive calendar. Events are grouped by day (IST);
 * adding one runs the clash check against every existing event, and a clash
 * is refused unless the officer overrides it with a recorded reason.
 */

const KIND_BADGE: Record<EventKind, string> = {
  COMPANY_VISIT: "badge-purple",
  PRE_PLACEMENT_TALK: "badge-accent",
  ASSESSMENT: "badge-amber",
  INTERVIEW: "badge-teal",
  OFFER: "badge-green",
};

const istDayKey = (date: Date) => new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 10);
const istTime = (date: Date) => formatIst(date, true).split(", ")[1];

/** "2026-12-03T10:00" typed in IST -> a Date. */
const fromIstInput = (value: string) => new Date(`${value}:00+05:30`);

export function DriveCalendar({
  initial,
  resources,
  departments,
  officer,
}: {
  initial: ScheduleEvent[];
  resources: { id: string; label: string }[];
  departments: string[];
  officer: string;
}) {
  const [events, setEvents] = useState(initial);
  const [overrides, setOverrides] = useState<{ title: string; reason: string; by: string }[]>([]);
  const [draft, setDraft] = useState({
    title: "", kind: "INTERVIEW" as EventKind, start: "", end: "",
    resourceIds: [resources[0]?.id ?? ""], departmentCodes: [departments[0] ?? ""],
  });
  const [overrideReason, setOverrideReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const proposed: ScheduleEvent = {
    id: "draft", title: draft.title, kind: draft.kind,
    start: fromIstInput(draft.start), end: fromIstInput(draft.end),
    resourceIds: draft.resourceIds, departmentCodes: draft.departmentCodes,
  };
  const ready = Boolean(draft.start && draft.end);
  const clashes = ready ? findClashes(proposed, events) : [];

  const days = useMemo(() => {
    const groups = new Map<string, ScheduleEvent[]>();
    for (const event of [...events].sort((a, b) => a.start.getTime() - b.start.getTime())) {
      const key = istDayKey(event.start);
      groups.set(key, [...(groups.get(key) ?? []), event]);
    }
    return [...groups.entries()];
  }, [events]);

  const resourceLabel = (id: string) => resources.find((resource) => resource.id === id)?.label ?? id;

  function save() {
    const invalid = validateEvent(proposed);
    if (invalid) return setMessage(invalid);
    if (clashes.length > 0 && !overrideReason.trim()) {
      return setMessage("This clashes with another event. Change the time or room, or give a reason to override.");
    }
    if (clashes.length > 0) setOverrides((current) => [...current, { title: draft.title, reason: overrideReason.trim(), by: officer }]);
    setEvents((current) => [...current, { ...proposed, id: `ev-new-${current.length + 1}` }]);
    setDraft({ ...draft, title: "", start: "", end: "" });
    setOverrideReason("");
    setMessage(clashes.length > 0 ? "Saved with an override. The reason is kept in the audit log." : "Saved. No clashes.");
  }

  const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

  return (
    <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
      <section className="card" style={{ display: "grid", gap: 12 }}>
        <h2 className="section-title" style={{ margin: 0 }}>Upcoming events</h2>
        {days.map(([day, list]) => (
          <div key={day}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text-muted)", marginBottom: 6 }}>
              {formatIst(new Date(`${day}T06:30:00Z`))}
            </div>
            <div style={{ display: "grid", gap: 6 }}>
              {list.map((event) => {
                const conflicting = findClashes(event, events).length > 0;
                return (
                  <div key={event.id} className="attn-item" style={{ alignItems: "flex-start", borderColor: conflicting ? "var(--red)" : undefined }}>
                    <div style={{ minWidth: 92, fontSize: 12, color: "var(--text-secondary)" }}>
                      {istTime(event.start)}–{istTime(event.end)}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>
                        {event.title} <span className={`badge ${KIND_BADGE[event.kind]}`} style={{ fontSize: 11 }}>{EVENT_KIND_LABELS[event.kind]}</span>
                        {conflicting && <span className="badge badge-red" style={{ fontSize: 11, marginLeft: 4 }}>Clash</span>}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {event.resourceIds.map(resourceLabel).join(", ")} · {event.departmentCodes.join(", ")}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      <section className="card" style={{ display: "grid", gap: 10 }}>
        <h2 className="section-title" style={{ margin: 0 }}>Schedule an event</h2>
        <input className="input" placeholder="Title, e.g. Helix Health — technical interviews" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} aria-label="Title" />
        <select className="input" value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value as EventKind })} aria-label="Event type">
          {Object.entries(EVENT_KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "1fr 1fr" }}>
          <label style={{ fontSize: 12 }} htmlFor="event-start">Starts (IST)
            <DateTimePicker id="event-start" aria-label="Starts" value={draft.start} onChange={(value) => setDraft({ ...draft, start: value })} />
          </label>
          <label style={{ fontSize: 12 }} htmlFor="event-end">Ends (IST)
            <DateTimePicker id="event-end" aria-label="Ends" value={draft.end} onChange={(value) => setDraft({ ...draft, end: value })} />
          </label>
        </div>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 12, marginBottom: 4 }}>Rooms and resources</legend>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {resources.map((resource) => (
              <label key={resource.id} className={`badge ${draft.resourceIds.includes(resource.id) ? "badge-accent" : "badge-gray"}`} style={{ cursor: "pointer" }}>
                <input type="checkbox" className="sr-only" checked={draft.resourceIds.includes(resource.id)} onChange={() => setDraft({ ...draft, resourceIds: toggle(draft.resourceIds, resource.id) })} />
                {resource.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ fontSize: 12, marginBottom: 4 }}>Departments taking part</legend>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {departments.map((code) => (
              <label key={code} className={`badge ${draft.departmentCodes.includes(code) ? "badge-accent" : "badge-gray"}`} style={{ cursor: "pointer" }}>
                <input type="checkbox" className="sr-only" checked={draft.departmentCodes.includes(code)} onChange={() => setDraft({ ...draft, departmentCodes: toggle(draft.departmentCodes, code) })} />
                {code}
              </label>
            ))}
          </div>
        </fieldset>

        {ready && clashes.length > 0 && (
          <div role="alert" style={{ fontSize: 12, padding: "8px 10px", borderRadius: 8, background: "var(--red-light)", color: "var(--red)" }}>
            <strong>Clashes with {clashes.length} event{clashes.length === 1 ? "" : "s"}:</strong>
            <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>
              {clashes.map((clash) => (
                <li key={clash.event.id}>
                  {clash.event.title} ({istTime(clash.event.start)}–{istTime(clash.event.end)})
                  {clash.sharedResources.length > 0 && ` · same room: ${clash.sharedResources.map(resourceLabel).join(", ")}`}
                  {clash.sharedDepartments.length > 0 && ` · same students: ${clash.sharedDepartments.join(", ")}`}
                </li>
              ))}
            </ul>
            <input className="input" style={{ marginTop: 6 }} placeholder="Reason to override (kept in the audit log)" value={overrideReason} onChange={(event) => setOverrideReason(event.target.value)} aria-label="Override reason" />
          </div>
        )}
        {ready && clashes.length === 0 && draft.title.trim() && (
          <div style={{ fontSize: 12, color: "var(--teal)" }}>✓ No clashes with existing events.</div>
        )}
        <button type="button" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }} onClick={save}>
          {clashes.length > 0 ? "Save with override" : "Save event"}
        </button>
        {message && <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{message}</div>}
        {overrides.length > 0 && (
          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            <strong>Overrides recorded:</strong>
            {overrides.map((item, index) => (
              <div key={index}>{item.title}: “{item.reason}” — {item.by}</div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
