import { z } from "zod";
import type { RecruitmentStageType } from "@prisma/client";
import { isSafeHttpUrl } from "@/lib/security/safe-url";
import { isFileRef } from "@/lib/files/file-ref";

/**
 * Promoting applicants to the next stage of their drive's recruitment
 * pipeline, with details for the students who move.
 *
 * Which stage is "next" is decided here, from the drive's active pipeline and
 * where the application is now — never from a stage the client names. The
 * move itself is `moveApplication`'s, with every check a single move gets;
 * this module only adds the choice of target and the details.
 *
 * Pure: no database, no session.
 */

export interface PromotionStage {
  id: string;
  name: string;
  sortOrder: number;
  stageType: RecruitmentStageType;
  isEnabled: boolean;
}

export interface CurrentStage {
  id: string;
  sortOrder: number;
  stageType: RecruitmentStageType;
}

export type NextStageResult =
  | { ok: true; stage: PromotionStage }
  | { ok: false; reason: string };

/**
 * The next enabled stage after the one the application is in.
 *
 * `stages` is the drive's active pipeline for this department. An application
 * still sitting in a stage of an earlier pipeline version moves to the first
 * active stage that comes after its position; one with no stage yet starts at
 * the first. The Offer stage is the end of the line: selecting there is its
 * own, confirmed step, never a promotion.
 */
export function nextStageFor(current: CurrentStage | null, stages: PromotionStage[]): NextStageResult {
  const enabled = stages.filter((stage) => stage.isEnabled).sort((a, b) => a.sortOrder - b.sortOrder);
  if (enabled.length === 0) {
    return { ok: false, reason: "This drive's recruitment pipeline has no active stages." };
  }
  if (current?.stageType === "OFFER") {
    return {
      ok: false,
      reason: "Already at the Offer stage — select or reject the student there instead.",
    };
  }
  const next = current ? enabled.find((stage) => stage.sortOrder > current.sortOrder) : enabled[0];
  return next
    ? { ok: true, stage: next }
    : { ok: false, reason: "Already at the last stage of this drive's pipeline." };
}

// ---------------------------------------------------------------------------
// Rounds
// ---------------------------------------------------------------------------

/**
 * Promotion happens in rounds, one stage at a time: the admin promotes the
 * in-progress applicants *at* a stage to the next one, and everyone at that
 * stage who is not promoted is marked not selected. At the Offer stage the
 * round is the final selection.
 */

/** How many applications one round request moves; the card sends batches. */
export const ROUND_BATCH_SIZE = 20;

/**
 * Which active stage an application is at, for rounds. No stage yet counts as
 * the first stage; a stage of an earlier pipeline version counts as the
 * active stage at or before its position.
 */
export function roundStageFor(
  current: { id: string; sortOrder: number } | null,
  stages: PromotionStage[]
): PromotionStage | null {
  const ordered = [...stages].sort((a, b) => a.sortOrder - b.sortOrder);
  if (ordered.length === 0) return null;
  if (!current) return ordered[0];
  const exact = ordered.find((stage) => stage.id === current.id);
  if (exact) return exact;
  let match: PromotionStage | null = null;
  for (const stage of ordered) if (stage.sortOrder <= current.sortOrder) match = stage;
  return match ?? ordered[0];
}

/** The round to open by default: the most advanced stage with anyone in it. */
export function defaultRoundStage(
  counts: Map<string, number>,
  stages: PromotionStage[]
): PromotionStage | null {
  const occupied = stages.filter((stage) => (counts.get(stage.id) ?? 0) > 0);
  return occupied.sort((a, b) => b.sortOrder - a.sortOrder)[0] ?? null;
}

export type RoundTarget =
  | { ok: true; final: false; stage: PromotionStage }
  | { ok: true; final: true; stage: PromotionStage }
  | { ok: false; reason: string };

/** Where a round from `from` sends the promoted: the next stage, or — at Offer — selection. */
export function roundTarget(from: PromotionStage, stages: PromotionStage[]): RoundTarget {
  if (from.stageType === "OFFER") return { ok: true, final: true, stage: from };
  const next = nextStageFor({ id: from.id, sortOrder: from.sortOrder, stageType: from.stageType }, stages);
  return next.ok ? { ok: true, final: false, stage: next.stage } : { ok: false, reason: next.reason };
}

// ---------------------------------------------------------------------------
// Details
// ---------------------------------------------------------------------------

/** "YYYY-MM-DDTHH:mm" from a datetime-local input, read as India time. */
const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const promotionDetailsSchema = z
  .object({
    message: z.preprocess(
      blankToUndefined,
      z.string().trim().max(2000, "Keep the message under 2000 characters").optional()
    ),
    scheduledAt: z.preprocess(
      blankToUndefined,
      z
        .string()
        .regex(LOCAL_DATETIME, "Enter a valid date and time")
        .refine((value) => !Number.isNaN(indiaDateTime(value).getTime()), "Enter a valid date and time")
        .optional()
    ),
    venue: z.preprocess(
      blankToUndefined,
      z.string().trim().max(200, "Keep the venue under 200 characters").optional()
    ),
    meetingLink: z.preprocess(
      blankToUndefined,
      z
        .string()
        .trim()
        .max(500, "That link is too long")
        .refine(isSafeHttpUrl, "Enter a full link starting with http:// or https://")
        .optional()
    ),
    attachmentUrl: z.preprocess(
      blankToUndefined,
      z.string().refine(isFileRef, "That attachment was not uploaded here.").optional()
    ),
    attachmentName: z.preprocess(blankToUndefined, z.string().trim().max(120).optional()),
  })
  .strict()
  .refine((value) => Boolean(value.attachmentUrl) === Boolean(value.attachmentName), {
    message: "An attachment needs both a file and a name.",
    path: ["attachmentUrl"],
  });

export type PromotionDetailsInput = z.input<typeof promotionDetailsSchema>;
export type PromotionDetails = z.output<typeof promotionDetailsSchema>;

/** A datetime-local value as the instant it means in India. */
export function indiaDateTime(local: string): Date {
  return new Date(`${local}:00+05:30`);
}

export function hasPromotionDetails(details: PromotionDetails): boolean {
  return Boolean(
    details.message || details.scheduledAt || details.venue || details.meetingLink || details.attachmentUrl
  );
}

export function formatPromotionTime(date: Date): string {
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * The one-line summary a promoted student's notification carries: when and
 * where, and a pointer to the rest. Null when there are no details.
 */
export function promotionSummary(details: {
  scheduledAt?: Date | null;
  venue?: string | null;
  message?: string | null;
  meetingLink?: string | null;
  attachmentUrl?: string | null;
}): string | null {
  const parts: string[] = [];
  if (details.scheduledAt) parts.push(`When: ${formatPromotionTime(details.scheduledAt)}`);
  if (details.venue) parts.push(`Where: ${details.venue}`);
  const more = Boolean(details.message || details.meetingLink || details.attachmentUrl);
  if (parts.length === 0 && !more) return null;
  return [...parts, "See the details in My Applications."].join(" · ");
}
