import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/prisma', () => ({ prisma: {
  packageReconciliationJob: { findFirst: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  packageConfirmation: { findUnique: vi.fn() },
  studentPlacement: { findUnique: vi.fn() }, student: { findMany: vi.fn() },
} }));
vi.mock('../queries/policy', () => ({ readPackagePolicy: vi.fn() }));
vi.mock('@/features/notifications/domain/newly-eligible-drives', () => ({ notifyNewlyEligibleDrives: vi.fn() }));
vi.mock('@/lib/notifications', () => ({ deliverNotification: vi.fn() }));
import { prisma } from '@/lib/prisma';
import { readPackagePolicy } from '../queries/policy';
import { notifyNewlyEligibleDrives } from '@/features/notifications/domain/newly-eligible-drives';
import { processPackageReconciliationBatch } from '../domain/reconcile-policy';

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(prisma.packageReconciliationJob.findFirst).mockResolvedValue({ id: 'job', key: 'policy:3',
    claimedAt: null, cursor: 'last-student' } as any);
  vi.mocked(prisma.packageReconciliationJob.updateMany).mockResolvedValue({ count: 1 });
  vi.mocked(prisma.student.findMany).mockResolvedValue([{ id: 'student', userId: 'user' }] as any);
  vi.mocked(readPackagePolicy).mockResolvedValue({ enabled: true, multiplier: '1.5', version: 3, updatedAt: null, updatedBy: null });
});

describe('durable package notification work', () => {
  it('only one worker can claim a page', async () => {
    vi.mocked(prisma.packageReconciliationJob.updateMany).mockResolvedValue({ count: 0 });
    expect(await processPackageReconciliationBatch()).toEqual({ processed: 0 });
    expect(prisma.student.findMany).not.toHaveBeenCalled();
    expect(notifyNewlyEligibleDrives).not.toHaveBeenCalled();
  });
  it('an offer confirmation checks only the affected student', async () => {
    vi.mocked(prisma.packageReconciliationJob.findFirst).mockResolvedValue({ id: 'job', key: 'confirmation:proof', claimedAt: null, cursor: null } as any);
    vi.mocked(prisma.packageConfirmation.findUnique).mockResolvedValue({ placement: { studentId: 'owner' }, drive: null } as any);
    expect(await processPackageReconciliationBatch()).toEqual({ processed: 1 });
    expect(prisma.student.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {
      AND: [{ id: 'owner' }, { isPending: false, optedIn: true, user: { disabledAt: null } }],
    }, take: 25 }));
    expect(notifyNewlyEligibleDrives).toHaveBeenCalledWith('student');
    expect(prisma.packageReconciliationJob.update).toHaveBeenCalledWith({ where: { id: 'job' }, data: expect.objectContaining({ cursor: 'student', completedAt: expect.any(Date), claimedAt: null }) });
  });
  it('a policy change scans and notifies placed students only', async () => {
    expect(await processPackageReconciliationBatch()).toEqual({ processed: 1 });
    expect(prisma.student.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {
      AND: [{ placements: { some: { revokedAt: null } } },
        { isPending: false, optedIn: true, user: { disabledAt: null }, id: { gt: 'last-student' } }],
    } }));
  });
  it('a failed page releases its claim and retains the last committed cursor for retry', async () => {
    vi.mocked(notifyNewlyEligibleDrives).mockRejectedValue(new Error('Transient delivery failure'));
    await expect(processPackageReconciliationBatch()).rejects.toThrow();
    expect(prisma.packageReconciliationJob.update).not.toHaveBeenCalled();
    expect(prisma.packageReconciliationJob.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'job', claimedAt: expect.any(Date) },
      data: { claimedAt: null, lastError: 'Reconciliation failed; retry required' },
    });
  });
});
