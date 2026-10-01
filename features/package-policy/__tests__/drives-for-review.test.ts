import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/prisma', () => ({ prisma: { drive: { findMany: vi.fn(), count: vi.fn() } } }));
vi.mock('@/lib/auth', () => ({ requireSuperAdmin: vi.fn() }));
import { prisma } from '@/lib/prisma';
import { requireSuperAdmin } from '@/lib/auth';
import { getDrivesForPackageReview } from '../queries/drives-for-review';

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireSuperAdmin).mockResolvedValue({ id: 'super' } as never);
  vi.mocked(prisma.drive.findMany).mockResolvedValue([]);
  vi.mocked(prisma.drive.count).mockResolvedValue(51);
});
describe('all-origin package review', () => {
  it('requires Super Admin before returning drive records', async () => {
    vi.mocked(requireSuperAdmin).mockRejectedValue(new Error('Access denied'));
    await expect(getDrivesForPackageReview()).rejects.toThrow();
    expect(prisma.drive.findMany).not.toHaveBeenCalled();
  });
  it('paginates central and department drives without an origin exclusion', async () => {
    expect(await getDrivesForPackageReview({ page: 2 })).toMatchObject({ page: 2, pageSize: 25, totalCount: 51 });
    expect(prisma.drive.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {}, skip: 25, take: 25 }));
  });
  it('rejects invalid paging before querying the database', async () => {
    await expect(getDrivesForPackageReview({ page: -1 })).rejects.toThrow();
    expect(prisma.drive.findMany).not.toHaveBeenCalled();
  });
});
