import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Recruitment progress for a page of drives: batched counts, scoped to the
 * department it is asked for, and the furthest in-progress stage per drive.
 */

vi.mock("@/lib/prisma", () => ({
  prisma: {
    driveApplication: { groupBy: vi.fn() },
    recruitmentStage: { findMany: vi.fn() },
  },
}));

import { prisma } from "@/lib/prisma";
import { getRecruitmentProgress } from "../queries/recruitment-progress";

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(prisma.driveApplication.groupBy).mockImplementation((async (args: { by: string[] }) =>
    args.by.includes("status")
      ? [
          { driveId: "d1", status: "IN_PROGRESS", _count: { _all: 4 } },
          { driveId: "d1", status: "REJECTED", _count: { _all: 6 } },
          { driveId: "d2", status: "SELECTED", _count: { _all: 2 } },
          { driveId: "d2", status: "REJECTED", _count: { _all: 8 } },
        ]
      : [
          { driveId: "d1", currentStageId: "s-apt", _count: { _all: 3 } },
          { driveId: "d1", currentStageId: "s-tech", _count: { _all: 1 } },
        ]) as never);
  vi.mocked(prisma.recruitmentStage.findMany).mockResolvedValue([
    { id: "s-apt", name: "Aptitude", sortOrder: 1, stageType: "APTITUDE" },
    { id: "s-tech", name: "Technical", sortOrder: 3, stageType: "TECHNICAL_INTERVIEW" },
  ] as never);
});

describe("recruitment progress", () => {
  it("counts per drive and picks the furthest in-progress stage", async () => {
    const result = await getRecruitmentProgress("dept-cse", ["d1", "d2"]);
    expect(result.d1).toEqual({
      applicants: 10,
      inProgress: 4,
      selected: 0,
      frontier: { name: "Technical", sortOrder: 3, stageType: "TECHNICAL_INTERVIEW" },
    });
    expect(result.d2).toMatchObject({ applicants: 10, inProgress: 0, selected: 2, frontier: null });
  });

  it("counts only the given department's students, in one batch for all drives", async () => {
    await getRecruitmentProgress("dept-cse", ["d1", "d2"]);
    expect(prisma.driveApplication.groupBy).toHaveBeenCalledTimes(2);
    for (const call of vi.mocked(prisma.driveApplication.groupBy).mock.calls) {
      expect((call[0] as { where: object }).where).toMatchObject({
        driveId: { in: ["d1", "d2"] },
        student: { departmentId: "dept-cse" },
      });
    }
    expect(prisma.recruitmentStage.findMany).toHaveBeenCalledTimes(1);
  });

  it("asks nothing for no drives", async () => {
    expect(await getRecruitmentProgress("dept-cse", [])).toEqual({});
    expect(prisma.driveApplication.groupBy).not.toHaveBeenCalled();
  });
});
