import type { PreDriveSessionMode } from "@prisma/client";

/**
 * The pre-placement talk — "Before the drive" on the Drive Day Logistics card.
 *
 * An admin first says whether there is a talk at all, then how it is held:
 *
 *   NONE     no talk
 *   ONLINE   a meeting link, and when to join
 *   OFFLINE  a venue, and when to be there
 *
 * Stored as `pptMode`, `pptLink`, `pptVenue`, `pptAt` on a department's own
 * drive and on a department's instance of a central drive. A NULL mode is "not
 * answered" — every drive saved before this existed, and a central master
 * drive, where the Super Admin may only give a link. An unanswered drive with
 * a link reads as an online talk, which is what that link always meant.
 *
 * Pure and client-safe: the card, the write paths and every display use it.
 */

export type { PreDriveSessionMode };

export const PRE_DRIVE_SESSION_MODES = ["NONE", "ONLINE", "OFFLINE"] as const satisfies readonly PreDriveSessionMode[];

export interface PreDriveSessionColumns {
  pptMode: PreDriveSessionMode | null;
  pptLink: string | null;
  pptVenue: string | null;
  pptAt: Date | null;
}

const orNull = (value: string | null | undefined) => {
  const text = (value ?? "").trim();
  return text === "" ? null : text;
};

/**
 * The one writer of the four columns. Whatever the form still holds for the
 * mode not chosen (a link typed before switching to offline, say) is cleared,
 * so a student can never be shown a talk that is both online and offline.
 */
export function preDriveSessionColumns(input: {
  mode: PreDriveSessionMode | null | undefined;
  link?: string | null;
  venue?: string | null;
  at?: Date | null;
}): PreDriveSessionColumns {
  const at = input.at ?? null;
  switch (input.mode) {
    case "NONE":
      return { pptMode: "NONE", pptLink: null, pptVenue: null, pptAt: null };
    case "ONLINE":
      return { pptMode: "ONLINE", pptLink: orNull(input.link), pptVenue: null, pptAt: at };
    case "OFFLINE":
      return { pptMode: "OFFLINE", pptLink: null, pptVenue: orNull(input.venue), pptAt: at };
    default:
      // Not answered: only the link a master drive (or an older drive) has.
      return { pptMode: null, pptLink: orNull(input.link), pptVenue: null, pptAt: null };
  }
}

type SessionSource = {
  pptMode?: PreDriveSessionMode | null;
  pptLink?: string | null;
  pptVenue?: string | null;
  pptAt?: Date | string | null;
};

/**
 * Which mode the card starts on for a stored drive: the saved answer, or
 * "online" for an older drive that only has a link. Null when unanswered.
 */
export function preDriveSessionModeOf(drive: SessionSource): PreDriveSessionMode | null {
  if (drive.pptMode) return drive.pptMode;
  return orNull(drive.pptLink) ? "ONLINE" : null;
}

export type PreDriveSession =
  | { mode: "ONLINE"; link: string | null; at: Date | null }
  | { mode: "OFFLINE"; venue: string | null; at: Date | null };

/** What a student is told about the talk, or null when there is none to tell. */
export function describePreDriveSession(drive: SessionSource): PreDriveSession | null {
  const mode = preDriveSessionModeOf(drive);
  const at = drive.pptMode && drive.pptAt ? new Date(drive.pptAt) : null;
  const when = at && !Number.isNaN(at.getTime()) ? at : null;

  if (mode === "ONLINE") return { mode, link: orNull(drive.pptLink), at: when };
  if (mode === "OFFLINE") return { mode, venue: orNull(drive.pptVenue), at: when };
  return null;
}

/**
 * One line for the admin previews: "Online · Tue, 7 Oct 2026, 4:00 pm ·
 * https://meet…" or "In person at Seminar Hall · …".
 */
export function preDriveSessionLine(session: PreDriveSession): string {
  const parts =
    session.mode === "ONLINE"
      ? ["Online"]
      : [session.venue ? `In person at ${session.venue}` : "In person"];
  if (session.at) parts.push(formatPreDriveSessionTime(session.at));
  if (session.mode === "ONLINE") parts.push(session.link ?? "link not added yet");
  return parts.join(" · ");
}

/** "Tue, 7 Oct 2026, 4:00 pm", in India time. */
export function formatPreDriveSessionTime(at: Date): string {
  return at.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
