import { prisma } from "@/lib/prisma";
import type { RecruitmentProgress } from "../domain/drive-dashboard-status";

/**
 * Where recruitment stands on each of a handful of drives, for one
 * department: applicants, in progress, selected, and the furthest stage an
 * in-progress applicant is at. Three batched queries whatever the number of
 * drives — never one per row — and only counts come back, never applications.
 *
 * Not a server action and does not authorize: the caller has already required
 * a department admin and passes that session's department. Only this
 * department's students are counted, so another department's recruitment on
 * the same Super Admin drive never shows.
 */
export async function getRecruitmentProgress(
  departmentId: string,
  driveIds: string[]
): Promise<Record<string, RecruitmentProgress>> {
  if (driveIds.length === 0) return {};
  const scope = { driveId: { in: driveIds }, student: { departmentId } };

  const [byStatus, byStage] = await Promise.all([
    prisma.driveApplication.groupBy({
      by: ["driveId", "status"],
      where: scope,
      _count: { _all: true },
    }),
    prisma.driveApplication.groupBy({
      by: ["driveId", "currentStageId"],
      where: { ...scope, status: "IN_PROGRESS", currentStageId: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const stageIds = [...new Set(byStage.map((row) => row.currentStageId).filter((id): id is string => Boolean(id)))];
  const stages =
    stageIds.length > 0
      ? await prisma.recruitmentStage.findMany({
          where: { id: { in: stageIds } },
          select: { id: true, name: true, sortOrder: true, stageType: true },
        })
      : [];
  const stageById = new Map(stages.map((stage) => [stage.id, stage]));

  const result: Record<string, RecruitmentProgress> = {};
  const entry = (driveId: string) =>
    (result[driveId] ??= { applicants: 0, inProgress: 0, selected: 0, frontier: null });

  for (const row of byStatus) {
    const progress = entry(row.driveId);
    progress.applicants += row._count._all;
    if (row.status === "IN_PROGRESS") progress.inProgress += row._count._all;
    if (row.status === "SELECTED") progress.selected += row._count._all;
  }
  for (const row of byStage) {
    const stage = row.currentStageId ? stageById.get(row.currentStageId) : undefined;
    if (!stage) continue;
    const progress = entry(row.driveId);
    if (!progress.frontier || stage.sortOrder > progress.frontier.sortOrder) {
      progress.frontier = { name: stage.name, sortOrder: stage.sortOrder, stageType: stage.stageType };
    }
  }
  return result;
}
