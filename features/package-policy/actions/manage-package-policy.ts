'use server';

import { revalidatePath } from 'next/cache';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireSuperAdmin, requireAuth, requireDepartmentAdmin, AuthorizationError } from '@/lib/auth';
import { createAuditLogInTransaction, AuditAction, AuditEntityType } from '@/lib/audit';
import { logSafeError, safeClientError } from '@/lib/security/safe-errors';
import { limitAction, RateLimitError } from '@/lib/security/rate-limit';
import { lockStudent } from '@/features/student-bans/domain/locks';
import { lockPackagePolicy } from '../queries/package-decisions';
import { confirmPackageSchema, savePackagePolicySchema } from '../schemas/policy';
import { processPackageReconciliationBatch } from '../domain/reconcile-policy';

function refresh() {
  for (const path of ['/super-admin-dashboard/settings','/super-admin-dashboard/drives','/admin-dashboard/settings',
    '/admin-dashboard/students','/student-dashboard','/student-dashboard/drives']) revalidatePath(path);
}
function failure(error: unknown) {
  if (error instanceof AuthorizationError || error instanceof RateLimitError) return { success: false as const, error: safeClientError(error).message };
  logSafeError('Package policy mutation failed', error);
  return { success: false as const, error: 'Could not save the change. Please try again.' };
}

export async function savePackagePolicy(input: unknown) {
  try {
    const actor = await requireSuperAdmin();
    await limitAction('packagePolicyWrite', actor.id);
    const parsed = savePackagePolicySchema.safeParse(input);
    if (!parsed.success) return { success: false as const, error: parsed.error.issues[0].message };
    const data = parsed.data;
    const result = await prisma.$transaction(async tx => {
      // A fresh install may not have the singleton yet; create it with the
      // migration defaults (disabled, X = 1.50, version 1) so it can be locked.
      await tx.institutionSettings.upsert({ where: { id: 'institution' }, create: { id: 'institution' }, update: {} });
      await tx.$queryRaw`SELECT id FROM "InstitutionSettings" WHERE id = 'institution' FOR UPDATE`;
      const before = await tx.institutionSettings.findUnique({ where: { id: 'institution' } });
      if (!before || before.packagePolicyVersion !== data.expectedVersion)
        return { success: false as const, error: 'The policy changed. Reload and review it before saving.' };
      if (before.placedStudentUpgradeEnabled === data.enabled && before.placedStudentPackageMultiplier.eq(data.multiplier))
        return { success: true as const, message: 'No changes.' };
      const after = await tx.institutionSettings.update({ where: { id: 'institution' }, data: {
        placedStudentUpgradeEnabled: data.enabled, placedStudentPackageMultiplier: new Prisma.Decimal(data.multiplier),
        packagePolicyVersion: { increment: 1 }, packagePolicyUpdatedAt: new Date(), packagePolicyUpdatedById: actor.id,
      } });
      await tx.packageReconciliationJob.create({ data: { key: `policy:${after.packagePolicyVersion}` } });
      await createAuditLogInTransaction(tx, { action: AuditAction.UPDATE, entityType: AuditEntityType.INSTITUTION_SETTINGS,
        entityId: 'institution', metadata: { packagePolicy: true, reason: data.reason,
          before: { enabled: before.placedStudentUpgradeEnabled, multiplier: String(before.placedStudentPackageMultiplier) },
          after: { enabled: data.enabled, multiplier: data.multiplier }, version: after.packagePolicyVersion } }, actor.id);
      return { success: true as const, message: 'Policy saved. Open-drive notifications are queued for reconciliation. Submitted applications are preserved.' };
    });
    if (result.success) refresh();
    return result;
  } catch(error) { return failure(error); }
}

export async function confirmPackage(input: unknown) {
  try {
    const actor = await requireAuth();
    await limitAction('packagePolicyWrite', actor.id);
    const parsed = confirmPackageSchema.safeParse(input);
    if (!parsed.success) return { success: false as const, error: parsed.error.issues[0].message };
    const data = parsed.data;
    if (data.kind === 'DRIVE' && actor.role !== 'SUPER_ADMIN') throw new AuthorizationError('Access denied');
    const department = actor.role === 'DEPT_ADMIN' ? (await requireDepartmentAdmin()).department : null;
    if (data.kind === 'PLACEMENT' && !department) throw new AuthorizationError('Only the student’s department admin can confirm this placement.');
    const result = await prisma.$transaction(async tx => {
      await lockPackagePolicy(tx);
      if (data.kind === 'PLACEMENT') {
        const owner = await tx.studentPlacement.findUnique({ where: { id: data.id }, select: { studentId: true } });
        if (!owner) return { success: false as const, error: 'Placement not found.' };
        await lockStudent(tx, owner.studentId);
        const placement = await tx.studentPlacement.findFirst({ where: { id: data.id,
          student: { departmentId: department!.id }, revokedAt: null } });
        if (!placement) return { success: false as const, error: 'Placement not found.' };
        const confirmation = await tx.packageConfirmation.create({ data: {
          placementId: placement.id, amount: data.amount, sourceAmount: placement.packageOffered,
          sourceDisplay: placement.packageDisplay, basis: data.basis, confirmedById: actor.id,
        } });
        await tx.packageReconciliationJob.create({ data: { key: `confirmation:${confirmation.id}` } });
        await createAuditLogInTransaction(tx, { action: AuditAction.UPDATE, entityType: AuditEntityType.STUDENT_PLACEMENT,
          entityId: placement.id, metadata: { confirmationId: confirmation.id, annualInrCtcLpa: data.amount, basis: data.basis } }, actor.id);
      } else {
        await tx.$queryRaw`SELECT id FROM "Drive" WHERE id = ${data.id} FOR UPDATE`;
        const drive = await tx.drive.findUnique({ where: { id: data.id } });
        if (!drive) return { success: false as const, error: 'Drive not found.' };
        const confirmation = await tx.packageConfirmation.create({ data: { driveId: drive.id, amount: data.amount,
          sourceAmount: drive.packageOffered, sourceDisplay: drive.packageDisplay, basis: data.basis, confirmedById: actor.id } });
        await tx.packageReconciliationJob.create({ data: { key: `confirmation:${confirmation.id}` } });
        await createAuditLogInTransaction(tx, { action: AuditAction.UPDATE, entityType: AuditEntityType.DRIVE,
          entityId: drive.id, metadata: { confirmationId: confirmation.id, annualInrCtcLpa: data.amount, basis: data.basis } }, actor.id);
      }
      return { success: true as const, message: 'Annual INR CTC confirmed. Eligibility uses this amount; original placement history is preserved.' };
    });
    if (result.success) refresh();
    return result;
  } catch(error) { return failure(error); }
}

/** Operator-controlled continuation for large queues; cron and visits retry too. */
export async function processPendingPackageNotifications() {
  try {
    const actor = await requireSuperAdmin();
    await limitAction('packagePolicyWrite', actor.id);
    const result = await processPackageReconciliationBatch();
    const remaining = await prisma.packageReconciliationJob.count({ where: { completedAt: null } });
    return { success: true as const, message: `Checked ${result.processed} students. ${remaining} reconciliation job${remaining === 1 ? '' : 's'} remain. Continue processing to check the next batch.` };
  } catch(error) { return failure(error); }
}
