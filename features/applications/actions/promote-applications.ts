"use server";

import { z } from "zod";
import type { Department, User } from "@prisma/client";
import { requireDepartmentAdmin, AuthorizationError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createAuditLog, AuditAction, AuditEntityType } from "@/lib/audit";
import { logSafeError, safeClientError } from "@/lib/security/safe-errors";
import { readUploadFromForm } from "@/lib/files/read-upload";
import {
  FileRejectedError,
  fileRef,
  markAttached,
  parseFileRef,
  storePrivateUpload,
} from "@/lib/files/stored-files";
import { moveApplication, revalidateApplicationViews } from "../domain/move-application";
import {
  ROUND_BATCH_SIZE,
  defaultRoundStage,
  hasPromotionDetails,
  indiaDateTime,
  promotionDetailsSchema,
  promotionSummary,
  roundStageFor,
  roundTarget,
  type PromotionDetailsInput,
  type PromotionStage,
} from "../domain/stage-promotion";

/**
 * Promotion rounds on a department drive — the only way an admin moves
 * applicants through the recruitment pipeline from the Applications tab.
 *
 * A round is one stage: the admin opens the card, sees every applicant still
 * in progress AT that stage (nobody from an earlier stage, nobody already
 * rejected), ticks who goes through, optionally adds details for them, and
 * confirms. Then:
 *
 *   ticked      → the next stage, still in progress, with the details
 *   not ticked  → not selected (REJECTED at the stage they were in)
 *
 * At the Offer stage the round is the **final selection**: ticked applicants
 * are SELECTED — which records each one's placement, permanently — after an
 * explicit confirmation; everyone else still in progress in the drive, at any
 * stage, is marked not selected.
 *
 * Every single change goes through `moveApplication`, with every check a
 * move gets (scope, cancelled drive, pipeline, transition), its history row,
 * its notification and, on selection, its placement. The card sends a round
 * in batches (`ROUND_BATCH_SIZE`) so a large drive reports progress instead of
 * timing out; each batch re-checks every application on the server.
 *
 * Authorization: DEPT_ADMIN. The department comes from the session; every
 * application must be one of this department's students' and this drive's.
 */

type Actor = { user: Pick<User, "id">; department: Pick<Department, "id" | "code"> };

export interface RoundCandidate {
  applicationId: string;
  name: string;
  rollNumber: string | null;
  expectedPassoutYear: number | null;
  cgpa: number | null;
  /** The version the admin decided on; a round refuses an application that moved since. */
  transitionVersion: number;
}

export type PromotionRoundResult =
  | {
      success: true;
      stages: { id: string; name: string; inProgress: number }[];
      from: { id: string; name: string } | null;
      /** Where the ticked go; null when there is no round to run. */
      to: { id: string; name: string } | null;
      final: boolean;
      /** In progress at the round's stage — the list the admin ticks from. */
      candidates: RoundCandidate[];
      /** Final round only: still in progress at earlier stages; marked not selected too. */
      others: RoundCandidate[];
    }
  | { success: false; error: string };

export interface RoundOutcome {
  applicationId: string;
  studentName: string;
  rollNumber: string | null;
  action: "PROMOTE" | "SELECT" | "REJECT";
  ok: boolean;
  error?: string;
}

export type RunRoundResult =
  | { success: true; outcomes: RoundOutcome[]; promotionId: string | null }
  | { success: false; error: string; fieldErrors?: Record<string, string> };

function refuse(error: unknown, fallback: string): { success: false; error: string } {
  if (error instanceof AuthorizationError) return { success: false, error: safeClientError(error).message };
  logSafeError(fallback, error);
  return { success: false, error: `${fallback} Please try again.` };
}

/** This department's instance of the drive and its active pipeline. */
async function loadPipeline(actor: Actor, driveId: string) {
  const instance = await prisma.driveDepartmentConfig.findUnique({
    where: { driveId_departmentId: { driveId, departmentId: actor.department.id } },
    select: {
      id: true,
      status: true,
      pipelineVersions: {
        where: { status: "ACTIVE" },
        select: {
          stages: {
            select: { id: true, name: true, sortOrder: true, stageType: true, isEnabled: true },
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
  });
  const stages: PromotionStage[] | undefined = instance?.pipelineVersions[0]?.stages;
  return instance && stages && stages.length > 0 ? { instanceId: instance.id, stages } : null;
}

const toCandidate = (row: {
  id: string;
  snapshotCgpa: number | null;
  transitionVersion: number;
  student: { name: string; rollNumber: string | null; expectedPassoutYear: number | null };
}): RoundCandidate => ({
  applicationId: row.id,
  name: row.student.name,
  rollNumber: row.student.rollNumber,
  expectedPassoutYear: row.student.expectedPassoutYear,
  cgpa: row.snapshotCgpa,
  transitionVersion: row.transitionVersion,
});

// ---------------------------------------------------------------------------
// The card's data
// ---------------------------------------------------------------------------

const roundSchema = z.object({
  driveId: z.string().min(1).max(64),
  fromStageId: z.string().min(1).max(64).optional(),
});

/**
 * A round, ready for the card: the stages with how many are in progress at
 * each, the stage the round starts from (the one asked for, else the most
 * advanced with anyone in it), where it leads, and who can be ticked.
 */
export async function getPromotionRound(input: z.input<typeof roundSchema>): Promise<PromotionRoundResult> {
  try {
    const actor = await requireDepartmentAdmin();
    const validated = roundSchema.safeParse(input);
    if (!validated.success) return { success: false, error: "Invalid request" };
    const { driveId, fromStageId } = validated.data;

    const pipeline = await loadPipeline(actor, driveId);
    if (!pipeline) return { success: false, error: "This drive has no recruitment pipeline for your department." };

    const rows = await prisma.driveApplication.findMany({
      where: { driveId, status: "IN_PROGRESS", student: { departmentId: actor.department.id } },
      select: {
        id: true,
        snapshotCgpa: true,
        transitionVersion: true,
        student: { select: { name: true, rollNumber: true, expectedPassoutYear: true } },
        currentStage: { select: { id: true, sortOrder: true } },
      },
      orderBy: [{ student: { name: "asc" } }, { id: "asc" }],
    });

    const atStage = new Map<string, typeof rows>();
    for (const row of rows) {
      const stage = roundStageFor(row.currentStage, pipeline.stages);
      if (!stage) continue;
      atStage.set(stage.id, [...(atStage.get(stage.id) ?? []), row]);
    }
    const counts = new Map([...atStage].map(([id, list]) => [id, list.length]));
    const stages = pipeline.stages.map((stage) => ({
      id: stage.id,
      name: stage.name,
      inProgress: counts.get(stage.id) ?? 0,
    }));

    const requested = pipeline.stages.find((stage) => stage.id === fromStageId && (counts.get(stage.id) ?? 0) > 0);
    const from = requested ?? defaultRoundStage(counts, pipeline.stages);
    if (!from) {
      return { success: true, stages, from: null, to: null, final: false, candidates: [], others: [] };
    }
    const target = roundTarget(from, pipeline.stages);
    if (!target.ok) return { success: false, error: target.reason };

    return {
      success: true,
      stages,
      from: { id: from.id, name: from.name },
      to: { id: target.stage.id, name: target.stage.name },
      final: target.final,
      candidates: (atStage.get(from.id) ?? []).map(toCandidate),
      others: target.final
        ? rows.filter((row) => !(atStage.get(from.id) ?? []).includes(row)).map(toCandidate)
        : [],
    };
  } catch (error) {
    return refuse(error, "Failed to load the promotion round.");
  }
}

// ---------------------------------------------------------------------------
// Running a round (one batch)
// ---------------------------------------------------------------------------

const ids = z.array(z.string().min(1).max(64)).max(ROUND_BATCH_SIZE);

const runSchema = z
  .object({
    driveId: z.string().min(1).max(64),
    fromStageId: z.string().min(1).max(64),
    /** The card's understanding; refused if the server's differs. */
    final: z.boolean(),
    /** Required for the final round: the admin confirmed permanent placement. */
    confirmFinal: z.boolean().optional(),
    promoteIds: ids,
    rejectIds: ids,
    /** Each application's `transitionVersion` as the card loaded it. */
    expectedVersions: z.record(z.number().int().min(0)),
    /** Details, sent with the round's first batch. */
    details: promotionDetailsSchema.optional(),
    /** The round's promotion row, from the first batch's answer. */
    promotionId: z.string().min(1).max(64).optional(),
    note: z.string().trim().max(500, "Note too long").optional(),
  })
  .strict()
  .refine((value) => value.promoteIds.length + value.rejectIds.length > 0, "Nothing to do")
  .refine((value) => value.promoteIds.length + value.rejectIds.length <= ROUND_BATCH_SIZE, "Too many at once")
  .refine(
    (value) => !value.promoteIds.some((id) => value.rejectIds.includes(id)),
    "An applicant cannot be promoted and rejected at once"
  );

export type RunPromotionRoundInput = Omit<z.input<typeof runSchema>, "details"> & {
  details?: PromotionDetailsInput;
};

export async function runPromotionRound(input: RunPromotionRoundInput): Promise<RunRoundResult> {
  try {
    const actor = await requireDepartmentAdmin();
    const validated = runSchema.safeParse(input);
    if (!validated.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of validated.error.issues) {
        const key = issue.path[issue.path.length - 1];
        if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return { success: false, error: validated.error.issues[0]?.message ?? "Invalid request", fieldErrors };
    }
    const { driveId, fromStageId, note, details, expectedVersions } = validated.data;
    const promoteIds = [...new Set(validated.data.promoteIds)];
    const rejectIds = [...new Set(validated.data.rejectIds)];

    const pipeline = await loadPipeline(actor, driveId);
    if (!pipeline) return { success: false, error: "This drive has no recruitment pipeline for your department." };
    const from = pipeline.stages.find((stage) => stage.id === fromStageId);
    if (!from) return { success: false, error: "That stage is not part of this drive's current pipeline." };
    const target = roundTarget(from, pipeline.stages);
    if (!target.ok) return { success: false, error: target.reason };
    if (target.final !== validated.data.final) {
      return { success: false, error: "This round has changed. Close the card and open it again." };
    }
    if (target.final && promoteIds.length > 0 && !validated.data.confirmFinal) {
      return { success: false, error: "Confirm the final selection first — it places the students permanently." };
    }

    // The round's promotion row: the one the first batch wrote, or a new one
    // when this batch brings details for students being promoted.
    let promotionId: string | null = null;
    let attachmentId: string | null = null;
    let summary: string | null = null;
    if (validated.data.promotionId) {
      const existing = await prisma.stagePromotion.findUnique({
        where: { id: validated.data.promotionId },
        select: {
          id: true,
          driveDepartmentConfigId: true,
          toStageId: true,
          createdById: true,
          scheduledAt: true,
          venue: true,
          message: true,
          meetingLink: true,
          attachmentUrl: true,
        },
      });
      if (
        !existing ||
        existing.driveDepartmentConfigId !== pipeline.instanceId ||
        existing.toStageId !== target.stage.id ||
        existing.createdById !== actor.user.id
      ) {
        return { success: false, error: "Those promotion details were not found for this round." };
      }
      promotionId = existing.id;
      summary = promotionSummary(existing);
    } else if (details && promoteIds.length > 0 && hasPromotionDetails(details)) {
      // SEC-003: only a live stage attachment THIS admin uploaded.
      if (details.attachmentUrl) {
        attachmentId = parseFileRef(details.attachmentUrl);
        const file = attachmentId
          ? await prisma.storedFile.findUnique({
              where: { id: attachmentId },
              select: { kind: true, uploadedById: true, deletedAt: true },
            })
          : null;
        if (!file || file.kind !== "STAGE_ATTACHMENT" || file.uploadedById !== actor.user.id || file.deletedAt) {
          return { success: false, error: "That attachment was not uploaded here. Please attach it again." };
        }
      }
      const scheduledAt = details.scheduledAt ? indiaDateTime(details.scheduledAt) : null;
      const created = await prisma.stagePromotion.create({
        data: {
          driveDepartmentConfigId: pipeline.instanceId,
          toStageId: target.stage.id,
          createdById: actor.user.id,
          message: details.message ?? null,
          scheduledAt,
          venue: details.venue ?? null,
          meetingLink: details.meetingLink ?? null,
          attachmentUrl: details.attachmentUrl ?? null,
          attachmentName: details.attachmentName ?? null,
        },
        select: { id: true },
      });
      promotionId = created.id;
      summary = promotionSummary({ ...details, scheduledAt });
    }

    const rows = await prisma.driveApplication.findMany({
      where: {
        id: { in: [...promoteIds, ...rejectIds] },
        driveId,
        student: { departmentId: actor.department.id },
      },
      select: {
        id: true,
        status: true,
        student: { select: { name: true, rollNumber: true } },
        currentStage: { select: { id: true, sortOrder: true } },
      },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const firstStage = pipeline.stages[0];

    const outcomes: RoundOutcome[] = [];
    const run = async (
      applicationId: string,
      action: RoundOutcome["action"],
      decide: (row: (typeof rows)[number]) => string | null
    ) => {
      const row = byId.get(applicationId);
      const base = {
        applicationId,
        studentName: row?.student.name ?? "Unknown application",
        rollNumber: row?.student.rollNumber ?? null,
        action,
      };
      if (!row) return outcomes.push({ ...base, ok: false, error: "Application not found." });
      if (row.status !== "IN_PROGRESS") {
        return outcomes.push({ ...base, ok: false, error: "This application is no longer in progress." });
      }
      const refusal = decide(row);
      if (refusal) return outcomes.push({ ...base, ok: false, error: refusal });
      if (!Object.prototype.hasOwnProperty.call(expectedVersions, applicationId)) {
        return outcomes.push({ ...base, ok: false, error: "Application changed. Reload before updating." });
      }
      const expectedVersion = expectedVersions[applicationId];

      let result;
      try {
        result = await moveApplication(
          actor,
          action === "REJECT"
            ? {
                applicationId,
                expectedVersion,
                // Rejected where they are.
                stageId: row.currentStage?.id ?? firstStage.id,
                status: "REJECTED",
                note,
              }
            : {
                applicationId,
                expectedVersion,
                stageId: target.stage.id,
                status: action === "SELECT" ? "SELECTED" : "IN_PROGRESS",
                note,
                promotion: promotionId ? { id: promotionId, toStageId: target.stage.id, summary } : undefined,
              },
          { revalidate: false }
        );
      } catch (error) {
        if (!(error instanceof AuthorizationError)) logSafeError("promotion round move error:", error);
        result = {
          success: false as const,
          error:
            error instanceof AuthorizationError
              ? safeClientError(error).message
              : "Something went wrong with this application.",
        };
      }
      outcomes.push({ ...base, ok: result.success, error: result.success ? undefined : result.error });
    };

    const atRoundStage = (row: (typeof rows)[number]) =>
      roundStageFor(row.currentStage, pipeline.stages)?.id === from.id
        ? null
        : "This applicant is not at this round's stage.";

    for (const id of promoteIds) await run(id, target.final ? "SELECT" : "PROMOTE", atRoundStage);
    // The final round rejects everyone still in progress; earlier rounds only
    // those at the round's stage.
    for (const id of rejectIds) await run(id, "REJECT", target.final ? () => null : atRoundStage);

    const done = outcomes.filter((outcome) => outcome.ok);
    if (attachmentId && done.some((outcome) => outcome.action !== "REJECT")) await markAttached([attachmentId]);

    await createAuditLog({
      action: AuditAction.TRANSITION,
      entityType: AuditEntityType.DRIVE,
      entityId: driveId,
      metadata: {
        event: target.final ? "final-selection-round" : "promotion-round",
        operation: target.final ? "final-selection-round" : "promotion-round",
        departmentId: actor.department.id,
        departmentCode: actor.department.code,
        driveId,
        fromStage: from.name,
        toStage: target.stage.name,
        promotionId,
        promoted: done.filter((outcome) => outcome.action === "PROMOTE").length,
        selected: done.filter((outcome) => outcome.action === "SELECT").length,
        rejected: done.filter((outcome) => outcome.action === "REJECT").length,
        failed: outcomes.length - done.length,
        failures: outcomes
          .filter((outcome) => !outcome.ok)
          .slice(0, 20)
          .map((outcome) => `${outcome.rollNumber ?? outcome.studentName}: ${outcome.error}`),
      },
    });
    revalidateApplicationViews(driveId);

    return { success: true, outcomes, promotionId };
  } catch (error) {
    return refuse(error, "Failed to run the promotion round.");
  }
}

// ---------------------------------------------------------------------------
// Attachment
// ---------------------------------------------------------------------------

export type UploadStageAttachmentResult =
  | { success: true; url: string; name: string }
  | { success: false; error: string };

/**
 * Upload an attachment for a promotion being written. Private from the first
 * byte: readable by this admin now, and once sent, by the students it was
 * sent to and their department's admins. Unsent uploads are swept.
 */
export async function uploadStageAttachment(formData: FormData): Promise<UploadStageAttachmentResult> {
  try {
    const actor = await requireDepartmentAdmin();
    const upload = await readUploadFromForm(formData, "ANNOUNCEMENT_ATTACHMENT");
    if (!upload.ok) {
      return { success: false, error: upload.status === 400 ? "Choose a file to attach." : upload.error };
    }
    const stored = await storePrivateUpload({
      kind: "STAGE_ATTACHMENT",
      bytes: upload.bytes,
      originalName: upload.name,
      uploadedById: actor.user.id,
      studentId: null,
    });
    return { success: true, url: fileRef(stored.id), name: stored.originalName ?? "Attachment" };
  } catch (error) {
    if (error instanceof AuthorizationError || error instanceof FileRejectedError) {
      return { success: false, error: safeClientError(error).message };
    }
    logSafeError("uploadStageAttachment error:", error);
    return { success: false, error: "Failed to upload the attachment. Please try again." };
  }
}
