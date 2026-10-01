import { prisma } from '@/lib/prisma';
import { logSafeError } from '@/lib/security/safe-errors';

/** Internal server reader; rendered only by already-authorized pages. */
export async function readPackagePolicy() {
  try {
    const row = await prisma.institutionSettings.findUnique({ where: { id: 'institution' },
      select: { placedStudentUpgradeEnabled: true, placedStudentPackageMultiplier: true,
        packagePolicyVersion: true, packagePolicyUpdatedAt: true,
        packagePolicyUpdatedBy: { select: { name: true, email: true } } } });
    return row ? { enabled: row.placedStudentUpgradeEnabled,
      multiplier: String(row.placedStudentPackageMultiplier), version: row.packagePolicyVersion,
      updatedAt: row.packagePolicyUpdatedAt,
      updatedBy: row.packagePolicyUpdatedBy?.name ?? row.packagePolicyUpdatedBy?.email ?? null } : null;
  } catch(error) { logSafeError('Package policy read failed', error); return null; }
}
