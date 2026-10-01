'use server';

import { prisma } from '@/lib/prisma';
import { requireAuth, getActiveDepartmentAdmin } from '@/lib/auth';
import { confirmPackageSchema } from '../schemas/policy';

/** Same scope as confirmation writes; never accepts a student-supplied owner. */
export async function getPackageConfirmationStatus(input: { kind: 'DRIVE' | 'PLACEMENT'; id: string }) {
  try {
    const parsed = confirmPackageSchema.pick({ kind: true, id: true }).safeParse(input);
    if (!parsed.success) return null;
    const actor = await requireAuth();
    const { kind, id } = parsed.data;
    let source: { packageOffered: import('@prisma/client').Prisma.Decimal | null; packageDisplay: string | null } | null;
    if (kind === 'DRIVE') {
      if (actor.role !== 'SUPER_ADMIN') return null;
      source = await prisma.drive.findUnique({ where: { id }, select: { packageOffered: true, packageDisplay: true } });
    } else {
      if (actor.role !== 'DEPT_ADMIN') return null;
      const admin = await getActiveDepartmentAdmin(actor.id);
      if (!admin) return null;
      source = await prisma.studentPlacement.findFirst({ where: { id, student: { departmentId: admin.departmentId }, revokedAt: null },
        select: { packageOffered: true, packageDisplay: true } });
    }
    if (!source) return null;
    const row = await prisma.packageConfirmation.findFirst({ where: {
      ...(kind === 'DRIVE' ? { driveId: id } : { placementId: id }),
      sourceAmount: source.packageOffered, sourceDisplay: source.packageDisplay,
    }, orderBy: { sequence: 'desc' }, include: { confirmedBy: { select: { name: true, email: true } } } });
    return row ? { amount: row.amount.toString(), basis: row.basis, at: row.confirmedAt.toISOString(),
      by: row.confirmedBy.name ?? row.confirmedBy.email } : null;
  } catch { return null; }
}
