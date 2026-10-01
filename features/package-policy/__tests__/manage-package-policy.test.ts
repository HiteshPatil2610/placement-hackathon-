import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';

vi.mock('@/lib/prisma', () => ({ prisma: {
  $queryRaw: vi.fn(async () => []), $transaction: vi.fn(),
  institutionSettings: { findUnique: vi.fn(), update: vi.fn(), upsert: vi.fn() },
  packageReconciliationJob: { create: vi.fn() },
  packageConfirmation: { create: vi.fn() },
  studentPlacement: { findUnique: vi.fn(), findFirst: vi.fn() },
  drive: { findUnique: vi.fn() },
} }));
vi.mock('@/lib/auth', () => ({
  requireSuperAdmin: vi.fn(), requireAuth: vi.fn(), requireDepartmentAdmin: vi.fn(),
  AuthorizationError: class AuthorizationError extends Error {},
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/audit', () => ({
  createAuditLogInTransaction: vi.fn(), AuditAction: { UPDATE: 'UPDATE' },
  AuditEntityType: { INSTITUTION_SETTINGS: 'InstitutionSettings', DRIVE: 'Drive', STUDENT_PLACEMENT: 'StudentPlacement' },
}));
import { prisma } from '@/lib/prisma';
import { requireAuth, requireSuperAdmin, requireDepartmentAdmin, AuthorizationError } from '@/lib/auth';
import { createAuditLogInTransaction } from '@/lib/audit';
import { savePackagePolicy, confirmPackage } from '../actions/manage-package-policy';

const policy = { enabled: true, multiplier: '1.50', expectedVersion: 1, reason: 'Institution policy' };
const proof = { kind: 'PLACEMENT', id: 'clzzzzzzzzzzzzzzzzzzzzzzz', amount: '5.00', basis: 'Offer letter annual CTC', annualInrCtc: true };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(prisma.$queryRaw).mockResolvedValue([]);
  vi.mocked(prisma.$transaction).mockImplementation((async (fn: any) => fn(prisma)) as any);
  vi.mocked(requireSuperAdmin).mockResolvedValue({ id: 'super' } as any);
  vi.mocked(prisma.institutionSettings.findUnique).mockResolvedValue({ packagePolicyVersion: 1,
    placedStudentUpgradeEnabled: false, placedStudentPackageMultiplier: new Prisma.Decimal('1.50') } as any);
  vi.mocked(prisma.institutionSettings.update).mockResolvedValue({ packagePolicyVersion: 2 } as any);
});

describe('server-owned package policy', () => {
  it('refuses a non-super-admin before any policy write', async () => {
    vi.mocked(requireSuperAdmin).mockRejectedValue(new AuthorizationError('denied'));
    expect((await savePackagePolicy(policy)).success).toBe(false);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('refuses an outdated editor without overwriting a newer policy', async () => {
    expect((await savePackagePolicy({ ...policy, expectedVersion: 2 })).success).toBe(false);
    expect(prisma.institutionSettings.update).not.toHaveBeenCalled();
  });
  it('audits and queues the new policy in the same transaction', async () => {
    expect((await savePackagePolicy(policy)).success).toBe(true);
    expect(prisma.packageReconciliationJob.create).toHaveBeenCalledWith({ data: { key: 'policy:2' } });
    expect(createAuditLogInTransaction).toHaveBeenCalledWith(prisma, expect.objectContaining({
      metadata: expect.objectContaining({ before: { enabled: false, multiplier: '1.5' },
        after: { enabled: true, multiplier: '1.50' }, version: 2 }),
    }), 'super');
  });
  it('creates the settings singleton with migration defaults before locking it', async () => {
    expect((await savePackagePolicy(policy)).success).toBe(true);
    expect(prisma.institutionSettings.upsert).toHaveBeenCalledWith({
      where: { id: 'institution' }, create: { id: 'institution' }, update: {},
    });
  });
  it('rejects invalid decimals even if the client bypasses UI validation', async () => {
    expect((await savePackagePolicy({ ...policy, multiplier: '1.501' })).success).toBe(false);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('confirmation ownership', () => {
  it('never lets a student attest their own offer amount', async () => {
    vi.mocked(requireAuth).mockResolvedValue({ id: 'student', role: 'STUDENT' } as any);
    expect((await confirmPackage(proof)).success).toBe(false);
    expect(prisma.packageConfirmation.create).not.toHaveBeenCalled();
  });
  it('refuses a department admin who targets another department’s placement', async () => {
    vi.mocked(requireAuth).mockResolvedValue({ id: 'admin', role: 'DEPT_ADMIN' } as any);
    vi.mocked(requireDepartmentAdmin).mockResolvedValue({ department: { id: 'own' } } as any);
    vi.mocked(prisma.studentPlacement.findUnique).mockResolvedValue({ studentId: 's' } as any);
    vi.mocked(prisma.studentPlacement.findFirst).mockResolvedValue(null);
    expect((await confirmPackage(proof)).success).toBe(false);
    expect(prisma.studentPlacement.findFirst).toHaveBeenCalledWith({ where: {
      id: proof.id, student: { departmentId: 'own' }, revokedAt: null,
    } });
    expect(prisma.packageConfirmation.create).not.toHaveBeenCalled();
  });
  it('only lets Super Admin confirm a drive comparison amount', async () => {
    vi.mocked(requireAuth).mockResolvedValue({ id: 'admin', role: 'DEPT_ADMIN' } as any);
    expect((await confirmPackage({ ...proof, kind: 'DRIVE' })).success).toBe(false);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
