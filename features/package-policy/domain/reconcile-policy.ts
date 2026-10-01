import { prisma } from '@/lib/prisma';
import { deliverNotification } from '@/lib/notifications';
import { logSafeError } from '@/lib/security/safe-errors';
import { notifyNewlyEligibleDrives } from '@/features/notifications/domain/newly-eligible-drives';
import { readPackagePolicy } from '../queries/policy';
import type { Prisma } from '@prisma/client';

/** Only institution policy changes need a wide scan; offer changes are local. */
async function affectedStudents(key: string): Promise<Prisma.StudentWhereInput> {
  const [kind, id] = key.split(':');
  // The multiplier decides nothing for an unplaced student (their decision is
  // always UNPLACED), so a policy change concerns placed students only — and
  // only they get the policy notice.
  if (kind === 'policy') return { placements: { some: { revokedAt: null } } };
  if (kind === 'confirmation') {
    const proof = await prisma.packageConfirmation.findUnique({ where: { id }, select: {
      placement: { select: { studentId: true } },
      drive: { select: { departmentConfigs: { where: { status: 'PUBLISHED' }, select: { departmentId: true } } } },
    } });
    if (proof?.placement) return { id: proof.placement.studentId };
    return { departmentId: { in: proof?.drive?.departmentConfigs.map(d => d.departmentId) ?? [] },
      placements: { some: { revokedAt: null } } };
  }
  if (['selection','placement','revocation'].includes(kind)) {
    const placement = await prisma.studentPlacement.findUnique({ where: { id }, select: { studentId: true } });
    return { id: { in: placement ? [placement.studentId] : [] } };
  }
  throw new Error('Unknown package reconciliation job');
}

/** Bounded durable work. A failed page retries from the last committed cursor. */
export async function processPackageReconciliationBatch() {
  const job = await prisma.packageReconciliationJob.findFirst({ where: { completedAt: null,
    OR: [{ claimedAt: null }, { claimedAt: { lt: new Date(Date.now() - 10 * 60_000) } }] },
    orderBy: { createdAt: 'asc' } });
  if (!job) return { processed: 0 };
  const now = new Date();
  const claim = await prisma.packageReconciliationJob.updateMany({ where: { id: job.id, claimedAt: job.claimedAt, completedAt: null },
    data: { claimedAt: now, attempts: { increment: 1 } } });
  if (claim.count !== 1) return { processed: 0 };
  try {
    const policy = await readPackagePolicy();
    if (!policy) throw new Error('Package policy unavailable');
    const scope = await affectedStudents(job.key);
    const students = await prisma.student.findMany({ where: { AND: [scope, { isPending: false, optedIn: true,
      user: { disabledAt: null }, ...(job.cursor ? { id: { gt: job.cursor } } : {}) },
    ], },
      select: { id: true, userId: true }, orderBy: { id: 'asc' }, take: 25 });
    for (const student of students) {
      if (job.key.startsWith('policy:') && student.userId) await deliverNotification(prisma, {
        event: 'PACKAGE_POLICY_CHANGED', role: 'STUDENT', recipients: [{ userId: student.userId }],
        content: { title: 'Higher-package application policy updated',
          message: policy.enabled ? `Placed students may apply to eligible drives strictly above their highest confirmed active package × ${policy.multiplier}. Submitted applications are preserved.`
            : 'New applications by placed students are disabled. Submitted applications are preserved.',
          actionUrl: '/student-dashboard/drives' }, dedupeKey: `package-policy:${policy.version}`,
        resourceType: 'InstitutionSettings', resourceId: 'institution',
      });
      await notifyNewlyEligibleDrives(student.id);
    }
    await prisma.packageReconciliationJob.update({ where: { id: job.id }, data: {
      cursor: students.at(-1)?.id ?? job.cursor, completedAt: students.length < 25 ? new Date() : null,
      claimedAt: null, lastError: null,
    } });
    return { processed: students.length };
  } catch (error) {
    await prisma.packageReconciliationJob.updateMany({ where: { id: job.id, claimedAt: now },
      data: { claimedAt: null, lastError: 'Reconciliation failed; retry required' } });
    logSafeError('Package reconciliation failed', error);
    throw error;
  }
}
