import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * Removes an integration-test department and everything the tests hung off it.
 *
 * Some history is permanent by design: offer-rejection bans, their ledgers and
 * package confirmations refuse deletion at the database (triggers), and their
 * foreign keys pin the student, placement, drive and department they point at.
 * A department pinned that way cannot be deleted, so it is deactivated instead:
 * inactive departments drop out of every department picker and filter.
 *
 * Deletion runs in one transaction, children before parents (the schema
 * protects history with RESTRICT / NO ACTION keys). Any failure rolls it back
 * and the department is deactivated, so cleanup never leaves a visible
 * half-deleted fixture behind.
 *
 * Takes the client as a parameter so scripts can pass their own connection.
 */
export type PurgeOutcome = "deleted" | "deactivated";

const DRY_RUN = "__purge_dry_run__";

export async function purgeTestDepartment(
  client: PrismaClient,
  departmentId: string,
  options: { extraDriveIds?: string[]; dryRun?: boolean } = {}
): Promise<PurgeOutcome> {
  const scope = await scopeOf(client, departmentId, options.extraDriveIds ?? []);

  if (await isPinnedByHistory(client, departmentId, scope)) {
    if (!options.dryRun) await deactivate(client, departmentId);
    return "deactivated";
  }

  try {
    await client.$transaction(
      async (tx) => {
        await deleteAll(tx, departmentId, scope);
        if (options.dryRun) throw new Error(DRY_RUN);
      },
      { timeout: 60_000, maxWait: 20_000 }
    );
    return "deleted";
  } catch (error) {
    if (error instanceof Error && error.message === DRY_RUN) return "deleted";
    if (!options.dryRun) await deactivate(client, departmentId);
    return "deactivated";
  }
}

interface Scope {
  studentIds: string[];
  driveIds: string[];
  applicationIds: string[];
  placementIds: string[];
}

async function scopeOf(client: PrismaClient, departmentId: string, extraDriveIds: string[]): Promise<Scope> {
  const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

  const studentIds = ids(await client.student.findMany({ where: { departmentId }, select: { id: true } }));
  const driveIds = ids(
    await client.drive.findMany({
      where: { OR: [{ departmentId }, { id: { in: extraDriveIds } }] },
      select: { id: true },
    })
  );
  const applicationIds = ids(
    await client.driveApplication.findMany({
      where: { OR: [{ studentId: { in: studentIds } }, { driveId: { in: driveIds } }] },
      select: { id: true },
    })
  );
  const placementIds = ids(
    await client.studentPlacement.findMany({
      where: {
        OR: [
          { studentId: { in: studentIds } },
          { driveId: { in: driveIds } },
          { applicationId: { in: applicationIds } },
        ],
      },
      select: { id: true },
    })
  );
  return { studentIds, driveIds, applicationIds, placementIds };
}

/** Rows the database refuses to delete, which therefore pin this department. */
async function isPinnedByHistory(client: PrismaClient, departmentId: string, scope: Scope): Promise<boolean> {
  const bans = await client.studentDriveBan.count({
    where: {
      OR: [
        { issuedDepartmentId: departmentId },
        { studentId: { in: scope.studentIds } },
        { sourcePlacementId: { in: scope.placementIds } },
      ],
    },
  });
  const opportunities = await client.studentDriveBanOpportunity.count({
    where: { masterDriveId: { in: scope.driveIds } },
  });
  const confirmations = await client.packageConfirmation.count({
    where: { OR: [{ driveId: { in: scope.driveIds } }, { placementId: { in: scope.placementIds } }] },
  });
  return bans + opportunities + confirmations > 0;
}

async function deleteAll(tx: Prisma.TransactionClient, departmentId: string, scope: Scope) {
  const byStudent = { studentId: { in: scope.studentIds } };

  await tx.storedFile.deleteMany({ where: byStudent });
  await tx.studentDrop.deleteMany({ where: byStudent });
  await tx.studentPlacement.deleteMany({ where: { id: { in: scope.placementIds } } });
  // Snapshots and stage events cascade with their application.
  await tx.driveApplication.deleteMany({ where: { id: { in: scope.applicationIds } } });
  // Department drives, pipelines, stages, rules and form fields cascade.
  await tx.drive.deleteMany({ where: { id: { in: scope.driveIds } } });
  // Academics, skills, projects and preferences cascade.
  await tx.student.deleteMany({ where: { id: { in: scope.studentIds } } });
  await tx.studentAccessRequest.deleteMany({ where: { departmentId } });
  await tx.adminInvitation.deleteMany({ where: { departmentId } });
  await tx.announcement.deleteMany({ where: { departmentId } });
  // Admin links, settings and drive configs cascade.
  await tx.department.delete({ where: { id: departmentId } });
}

async function deactivate(client: PrismaClient, departmentId: string) {
  await client.department.updateMany({ where: { id: departmentId }, data: { isActive: false } });
}
