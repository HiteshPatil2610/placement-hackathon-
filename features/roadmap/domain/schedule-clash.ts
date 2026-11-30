/**
 * Drive calendar clash check (roadmap 2.5).
 *
 * Two events clash when their times overlap (touching end-to-start does not)
 * and they share a room/resource or a department. The check runs on the
 * proposed event against every existing one — in the real build inside the
 * same server transaction as the save, so a calendar display is never
 * mistaken for conflict prevention.
 *
 * Pure.
 */

export type EventKind = "COMPANY_VISIT" | "PRE_PLACEMENT_TALK" | "ASSESSMENT" | "INTERVIEW" | "OFFER";

export interface ScheduleEvent {
  id: string;
  title: string;
  kind: EventKind;
  start: Date;
  end: Date;
  resourceIds: string[];
  departmentCodes: string[];
}

export interface Clash {
  event: ScheduleEvent;
  sharedResources: string[];
  sharedDepartments: string[];
}

export function overlaps(a: Pick<ScheduleEvent, "start" | "end">, b: Pick<ScheduleEvent, "start" | "end">): boolean {
  return a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime();
}

export function findClashes(proposed: ScheduleEvent, existing: ScheduleEvent[]): Clash[] {
  if (proposed.end.getTime() <= proposed.start.getTime()) return [];
  return existing
    .filter((event) => event.id !== proposed.id && overlaps(proposed, event))
    .map((event) => ({
      event,
      sharedResources: proposed.resourceIds.filter((id) => event.resourceIds.includes(id)),
      sharedDepartments: proposed.departmentCodes.filter((code) => event.departmentCodes.includes(code)),
    }))
    .filter((clash) => clash.sharedResources.length > 0 || clash.sharedDepartments.length > 0);
}

export function validateEvent(event: Pick<ScheduleEvent, "title" | "start" | "end">): string | null {
  if (!event.title.trim()) return "Give the event a title.";
  if (Number.isNaN(event.start.getTime()) || Number.isNaN(event.end.getTime())) return "Choose a start and end time.";
  if (event.end.getTime() <= event.start.getTime()) return "The event must end after it starts.";
  return null;
}

export const EVENT_KIND_LABELS: Record<EventKind, string> = {
  COMPANY_VISIT: "Company visit",
  PRE_PLACEMENT_TALK: "Pre-placement talk",
  ASSESSMENT: "Assessment",
  INTERVIEW: "Interviews",
  OFFER: "Offer rollout",
};
