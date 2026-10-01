import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { PackageDecision } from '../domain/package-policy';

export type PolicyDb = Prisma.TransactionClient;
export type PackageContext = { packageDecisions?: Record<string, PackageDecision> };

/** Internal only: IDs must already be scoped by the authenticated caller. */
export async function loadPackageDecisions(studentIds: string[], driveIds: string[], db: PolicyDb = prisma) {
  if (!studentIds.length) return [];
  return db.$queryRaw<PackageDecision[]>(Prisma.sql`
    SELECT * FROM package_upgrade_decisions(
      ARRAY[${Prisma.join(studentIds)}]::text[], ARRAY[${driveIds.length ? Prisma.join(driveIds) : Prisma.empty}]::text[]
    )
  `);
}

/** Batch, never one monetary query per student/drive. Unplaced rows need no exception. */
export async function attachPackageDecisions<T extends { id: string; placements: { revokedAt: Date | null }[] }>(
  students: T[], driveIds: string[], db: PolicyDb = prisma
): Promise<(T & PackageContext)[]> {
  const placed = students.filter(s => s.placements.some(p => !p.revokedAt));
  const rows = await loadPackageDecisions(placed.map(s => s.id), driveIds, db);
  const byStudent = new Map<string, Record<string, PackageDecision>>();
  for (const row of rows) {
    const entries = byStudent.get(row.studentId) ?? {};
    entries[row.driveId] = row;
    byStudent.set(row.studentId, entries);
  }
  return students.map(s => ({ ...s, packageDecisions: byStudent.get(s.id) ?? {} }));
}

/** Lock order: policy, student, drive/instance, confirmation. Shared with ban issuance. */
export async function lockPackagePolicy(tx: PolicyDb) {
  await tx.$queryRaw`SELECT "id" FROM "InstitutionSettings" WHERE "id" = 'institution' FOR SHARE`;
}
