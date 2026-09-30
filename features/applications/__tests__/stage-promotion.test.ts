import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Promotion rounds: which stage is next (decided on the server), which round
 * an applicant is in, what details are accepted, what the student's
 * notification says, and the round actions' scope, rejection of the
 * unticked, final selection and attachment ownership. The move itself is `moveApplication`'s and has its
 * own tests; here it is mocked so what the action asks of it can be checked.
 */

vi.mock("@/lib/auth", () => {
  class AuthorizationError extends Error {}
  return { requireDepartmentAdmin: vi.fn(), AuthorizationError };
});

vi.mock("@/lib/prisma", () => ({
  prisma: {
    driveDepartmentConfig: { findUnique: vi.fn() },
    driveApplication: { findMany: vi.fn() },
    stagePromotion: { create: vi.fn(), findUnique: vi.fn() },
    storedFile: { findUnique: vi.fn() },
  },
}));

vi.mock("@/lib/audit", () => ({
  createAuditLog: vi.fn(),
  AuditAction: { TRANSITION: "TRANSITION" },
  AuditEntityType: { DRIVE: "DRIVE" },
}));

vi.mock("@/lib/files/read-upload", () => ({ readUploadFromForm: vi.fn() }));
vi.mock("@/lib/files/stored-files", async () => {
  const ref = await import("@/lib/files/file-ref");
  return {
    ...ref,
    FileRejectedError: class FileRejectedError extends Error {},
    markAttached: vi.fn(),
    storePrivateUpload: vi.fn(),
  };
});

vi.mock("../domain/move-application", () => ({
  moveApplication: vi.fn(),
  revalidateApplicationViews: vi.fn(),
}));

import { prisma } from "@/lib/prisma";
import { requireDepartmentAdmin } from "@/lib/auth";
import { markAttached } from "@/lib/files/stored-files";
import { moveApplication } from "../domain/move-application";
import {
  nextStageFor,
  promotionDetailsSchema,
  promotionSummary,
  hasPromotionDetails,
  indiaDateTime,
  type PromotionStage,
} from "../domain/stage-promotion";
import { getPromotionRound, runPromotionRound } from "../actions/promote-applications";
import { roundStageFor, defaultRoundStage, roundTarget } from "../domain/stage-promotion";

const DEPT = { id: "dept-cse", code: "CSE" };
const FILE_ID = "clfileaaaaaaaaaaaaaaaaaaa";

const stage = (id: string, sortOrder: number, stageType: PromotionStage["stageType"], isEnabled = true): PromotionStage => ({
  id,
  name: id,
  sortOrder,
  stageType,
  isEnabled,
});

const PIPELINE: PromotionStage[] = [
  stage("Applied", 0, "APPLICATION"),
  stage("Aptitude", 1, "APTITUDE"),
  stage("GD", 2, "GROUP_DISCUSSION", false),
  stage("Technical", 3, "TECHNICAL_INTERVIEW"),
  stage("Offer", 4, "OFFER"),
];

// ---------------------------------------------------------------------------
// Next stage
// ---------------------------------------------------------------------------

describe("next stage", () => {
  const at = (name: string) => {
    const found = PIPELINE.find((entry) => entry.id === name)!;
    return { id: found.id, sortOrder: found.sortOrder, stageType: found.stageType };
  };

  it("is the next enabled stage, skipping disabled ones", () => {
    expect(nextStageFor(at("Applied"), PIPELINE)).toMatchObject({ ok: true, stage: { id: "Aptitude" } });
    expect(nextStageFor(at("Aptitude"), PIPELINE)).toMatchObject({ ok: true, stage: { id: "Technical" } });
    expect(nextStageFor(at("Technical"), PIPELINE)).toMatchObject({ ok: true, stage: { id: "Offer" } });
  });

  it("stops at the Offer stage — selecting is its own step", () => {
    const result = nextStageFor(at("Offer"), PIPELINE);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toMatch(/Offer stage/);
  });

  it("starts an application with no stage at the first", () => {
    expect(nextStageFor(null, PIPELINE)).toMatchObject({ ok: true, stage: { id: "Applied" } });
  });

  it("places an application from an earlier pipeline by its position", () => {
    const old = { id: "old-v1-stage", sortOrder: 2, stageType: "CUSTOM" as const };
    expect(nextStageFor(old, PIPELINE)).toMatchObject({ ok: true, stage: { id: "Technical" } });
  });

  it("refuses when nothing comes after", () => {
    const noOffer = PIPELINE.filter((entry) => entry.stageType !== "OFFER");
    expect(nextStageFor(at("Technical"), noOffer).ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Details
// ---------------------------------------------------------------------------

describe("promotion details", () => {
  it("accepts nothing at all — details are optional", () => {
    const parsed = promotionDetailsSchema.parse({ message: "", venue: "  ", scheduledAt: "" });
    expect(hasPromotionDetails(parsed)).toBe(false);
  });

  it("refuses a link that is not http(s)", () => {
    for (const meetingLink of ["javascript:alert(1)", "data:text/html,x", "ftp://x"]) {
      expect(promotionDetailsSchema.safeParse({ meetingLink }).success).toBe(false);
    }
    expect(promotionDetailsSchema.safeParse({ meetingLink: "https://meet.example.com/x" }).success).toBe(true);
  });

  it("refuses an attachment that is not a private file reference, or has no name", () => {
    expect(
      promotionDetailsSchema.safeParse({ attachmentUrl: "https://evil.example.com/x.pdf", attachmentName: "x" }).success
    ).toBe(false);
    expect(promotionDetailsSchema.safeParse({ attachmentUrl: `/api/files/${FILE_ID}` }).success).toBe(false);
    expect(
      promotionDetailsSchema.safeParse({ attachmentUrl: `/api/files/${FILE_ID}`, attachmentName: "Schedule.pdf" }).success
    ).toBe(true);
  });

  it("refuses unknown keys, so nothing else can be smuggled in", () => {
    expect(promotionDetailsSchema.safeParse({ venue: "Hall", toStageId: "x" }).success).toBe(false);
  });

  it("reads a date and time as India time", () => {
    expect(indiaDateTime("2026-10-12T10:00").toISOString()).toBe("2026-10-12T04:30:00.000Z");
    expect(promotionDetailsSchema.safeParse({ scheduledAt: "12/10/2026" }).success).toBe(false);
  });

  it("summarises when and where for the notification", () => {
    expect(
      promotionSummary({ scheduledAt: indiaDateTime("2026-10-12T10:00"), venue: "Seminar Hall B" })
    ).toMatch(/^When: .*12 Oct,? 2026.*10:00.* · Where: Seminar Hall B · See the details in My Applications\.$/);
    expect(promotionSummary({ message: "Bring your ID" })).toBe("See the details in My Applications.");
    expect(promotionSummary({})).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Rounds (pure)
// ---------------------------------------------------------------------------

describe("rounds", () => {
  it("counts an application with no stage as at the first stage", () => {
    expect(roundStageFor(null, PIPELINE)?.id).toBe("Applied");
  });

  it("places an earlier pipeline's stage at the active stage at or before it", () => {
    expect(roundStageFor({ id: "old", sortOrder: 2 }, PIPELINE)?.id).toBe("GD");
    expect(roundStageFor({ id: "Technical", sortOrder: 3 }, PIPELINE)?.id).toBe("Technical");
  });

  it("opens the most advanced stage anyone is at", () => {
    const counts = new Map([
      ["Applied", 3],
      ["Aptitude", 10],
    ]);
    expect(defaultRoundStage(counts, PIPELINE)?.id).toBe("Aptitude");
    expect(defaultRoundStage(new Map(), PIPELINE)).toBeNull();
  });

  it("leads to the next enabled stage, and at Offer to the final selection", () => {
    expect(roundTarget(PIPELINE[1], PIPELINE)).toMatchObject({ ok: true, final: false, stage: { id: "Technical" } });
    expect(roundTarget(PIPELINE[4], PIPELINE)).toMatchObject({ ok: true, final: true, stage: { id: "Offer" } });
  });
});

// ---------------------------------------------------------------------------
// The round actions
// ---------------------------------------------------------------------------

const activeStages = PIPELINE.map(({ id, name, sortOrder, stageType, isEnabled }) => ({
  id,
  name,
  sortOrder,
  stageType,
  isEnabled,
}));

function application(id: string, currentStage: string | null, status = "IN_PROGRESS") {
  const found = PIPELINE.find((entry) => entry.id === currentStage);
  return {
    id,
    status,
    snapshotCgpa: 8,
    transitionVersion: 0,
    student: { name: `Student ${id}`, rollNumber: `R-${id}`, expectedPassoutYear: 2027 },
    currentStage: found ? { id: found.id, sortOrder: found.sortOrder } : null,
  };
}

// a1–a3 reached Aptitude, s1 was left at Applied, o1/o2 reached Offer.
const ROSTER = [
  application("a1", "Aptitude"),
  application("a2", "Aptitude"),
  application("a3", "Aptitude"),
  application("s1", "Applied"),
  application("o1", "Offer"),
  application("o2", "Offer"),
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireDepartmentAdmin).mockResolvedValue({ department: DEPT, user: { id: "admin-1" } } as never);
  vi.mocked(prisma.driveDepartmentConfig.findUnique).mockResolvedValue({
    id: "instance-1",
    status: "PUBLISHED",
    pipelineVersions: [{ stages: activeStages }],
  } as never);
  vi.mocked(prisma.driveApplication.findMany).mockImplementation((async (args: {
    where: { id?: { in: string[] } };
  }) => {
    const ids = args.where.id?.in;
    return ids ? ROSTER.filter((row) => ids.includes(row.id)) : ROSTER;
  }) as never);
  vi.mocked(moveApplication).mockResolvedValue({ success: true });
  vi.mocked(prisma.stagePromotion.create).mockResolvedValue({ id: "promo-1" } as never);
});

// What the card sends back: the version each application had when it loaded.
const VERSIONS: Record<string, number> = Object.fromEntries(ROSTER.map((row) => [row.id, row.transitionVersion]));

describe("loading a round", () => {
  it("lists only the in-progress applicants at the round's stage", async () => {
    const round = await getPromotionRound({ driveId: "drive-1", fromStageId: "Aptitude" });
    if (!round.success) throw new Error(round.error);
    expect(round.from?.id).toBe("Aptitude");
    expect(round.to?.id).toBe("Technical");
    expect(round.final).toBe(false);
    expect(round.candidates.map((c) => c.applicationId)).toEqual(["a1", "a2", "a3"]);
    expect(round.others).toEqual([]);
    expect(round.stages.find((stage) => stage.id === "Applied")?.inProgress).toBe(1);
  });

  it("only ever reads in-progress applications of the session's department and this drive", async () => {
    await getPromotionRound({ driveId: "drive-1" });
    const where = vi.mocked(prisma.driveApplication.findMany).mock.calls[0][0]!.where;
    expect(where).toEqual({ driveId: "drive-1", status: "IN_PROGRESS", student: { departmentId: DEPT.id } });
  });

  it("opens the most advanced stage by default — here the final selection", async () => {
    const round = await getPromotionRound({ driveId: "drive-1" });
    if (!round.success) throw new Error(round.error);
    expect(round.final).toBe(true);
    expect(round.candidates.map((c) => c.applicationId)).toEqual(["o1", "o2"]);
    // Everyone else still in progress is shown as going to be marked not selected.
    expect(round.others.map((c) => c.applicationId).sort()).toEqual(["a1", "a2", "a3", "s1"]);
  });
});

describe("running a round", () => {
  const moves = () =>
    vi.mocked(moveApplication).mock.calls.map((call) => [call[1].applicationId, call[1].stageId, call[1].status]);

  it("promotes the ticked to the next stage and marks the unticked not selected where they are", async () => {
    const result = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: ["a1", "a2"],
      rejectIds: ["a3"],
      details: { venue: "Seminar Hall B", scheduledAt: "2026-10-12T10:00" },
    });
    expect(result).toMatchObject({ success: true, promotionId: "promo-1" });
    expect(moves()).toEqual([
      ["a1", "Technical", "IN_PROGRESS"],
      ["a2", "Technical", "IN_PROGRESS"],
      ["a3", "Aptitude", "REJECTED"],
    ]);
    const calls = vi.mocked(moveApplication).mock.calls;
    expect(calls[0][1].promotion).toMatchObject({ id: "promo-1", toStageId: "Technical" });
    // The not selected get no promotion details.
    expect(calls[2][1].promotion).toBeUndefined();
    expect(vi.mocked(prisma.stagePromotion.create).mock.calls[0][0].data).toMatchObject({
      driveDepartmentConfigId: "instance-1",
      toStageId: "Technical",
      venue: "Seminar Hall B",
    });
  });

  it("refuses to promote or reject someone who is not at the round's stage", async () => {
    const result = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: ["s1"],
      rejectIds: ["o1"],
    });
    if (!result.success) throw new Error(result.error);
    expect(result.outcomes.every((outcome) => !outcome.ok)).toBe(true);
    expect(result.outcomes[0].error).toMatch(/not at this round's stage/);
    expect(moveApplication).not.toHaveBeenCalled();
  });

  it("reuses the round's promotion row across batches, and only its own", async () => {
    vi.mocked(prisma.stagePromotion.findUnique).mockResolvedValue({
      id: "promo-1",
      driveDepartmentConfigId: "instance-1",
      toStageId: "Technical",
      createdById: "admin-1",
      scheduledAt: null,
      venue: "Hall",
      message: null,
      meetingLink: null,
      attachmentUrl: null,
    } as never);
    const ok = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: ["a3"],
      rejectIds: [],
      promotionId: "promo-1",
    });
    expect(ok.success).toBe(true);
    expect(prisma.stagePromotion.create).not.toHaveBeenCalled();
    expect(vi.mocked(moveApplication).mock.calls[0][1].promotion?.id).toBe("promo-1");

    vi.mocked(prisma.stagePromotion.findUnique).mockResolvedValue({
      id: "promo-x",
      driveDepartmentConfigId: "instance-OTHER",
      toStageId: "Technical",
      createdById: "admin-1",
    } as never);
    const refused = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: ["a3"],
      rejectIds: [],
      promotionId: "promo-x",
    });
    expect(refused.success).toBe(false);
  });

  it("refuses the final selection without the admin's confirmation", async () => {
    const result = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Offer",
      final: true,
      promoteIds: ["o1"],
      rejectIds: [],
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error).toMatch(/permanently/);
    expect(moveApplication).not.toHaveBeenCalled();
  });

  it("selects at the final round and marks everyone else still in progress not selected", async () => {
    const result = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Offer",
      final: true,
      confirmFinal: true,
      promoteIds: ["o1"],
      rejectIds: ["o2", "a1", "s1"],
    });
    expect(result.success).toBe(true);
    expect(moves()).toEqual([
      ["o1", "Offer", "SELECTED"],
      ["o2", "Offer", "REJECTED"],
      ["a1", "Aptitude", "REJECTED"],
      ["s1", "Applied", "REJECTED"],
    ]);
  });

  it("refuses a round whose kind changed under the card", async () => {
    const result = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Offer",
      final: false,
      promoteIds: ["o1"],
      rejectIds: [],
    });
    expect(result.success).toBe(false);
  });

  it("refuses an applicant in both lists, and too many at once", async () => {
    const both = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: ["a1"],
      rejectIds: ["a1"],
    });
    expect(both.success).toBe(false);
    const many = Array.from({ length: 21 }, (_, index) => `x${index}`);
    const tooMany = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: many,
      rejectIds: [],
    });
    expect(tooMany.success).toBe(false);
    expect(moveApplication).not.toHaveBeenCalled();
  });

  it("refuses an attachment another admin uploaded, before anything moves", async () => {
    vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({
      kind: "STAGE_ATTACHMENT",
      uploadedById: "someone-else",
      deletedAt: null,
    } as never);
    const result = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: ["a1"],
      rejectIds: [],
      details: { attachmentUrl: `/api/files/${FILE_ID}`, attachmentName: "Schedule.pdf" },
    });
    expect(result.success).toBe(false);
    expect(moveApplication).not.toHaveBeenCalled();
    expect(prisma.stagePromotion.create).not.toHaveBeenCalled();
  });

  it("keeps the admin's own attachment once someone has received it", async () => {
    vi.mocked(prisma.storedFile.findUnique).mockResolvedValue({
      kind: "STAGE_ATTACHMENT",
      uploadedById: "admin-1",
      deletedAt: null,
    } as never);
    const result = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: ["a1"],
      rejectIds: [],
      details: { attachmentUrl: `/api/files/${FILE_ID}`, attachmentName: "Schedule.pdf" },
    });
    expect(result.success).toBe(true);
    expect(markAttached).toHaveBeenCalledWith([FILE_ID]);
  });

  it("returns field errors for bad details and moves nobody", async () => {
    const result = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: ["a1"],
      rejectIds: [],
      details: { meetingLink: "javascript:alert(1)" },
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.fieldErrors?.meetingLink).toMatch(/http/);
    expect(moveApplication).not.toHaveBeenCalled();
  });

  it("reports a move that fails at the last moment, and carries on", async () => {
    vi.mocked(moveApplication).mockImplementation(async (_actor, input) =>
      input.applicationId === "a2" ? { success: false, error: "This drive has been cancelled." } : { success: true }
    );
    const result = await runPromotionRound({
      driveId: "drive-1",
      expectedVersions: VERSIONS,
      fromStageId: "Aptitude",
      final: false,
      promoteIds: ["a1", "a2"],
      rejectIds: ["a3"],
    });
    if (!result.success) throw new Error(result.error);
    expect(result.outcomes.map((outcome) => outcome.ok)).toEqual([true, false, true]);
  });
});
