'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireSuperAdmin } from '@/lib/auth';
import { limitAction } from '@/lib/security/rate-limit';

const inputSchema = z.object({ page: z.number().int().min(1).default(1), search: z.string().trim().max(200).default('') });

/** Both central and department-origin drives; confirmation authority is Super Admin. */
export async function getDrivesForPackageReview(input: { page?: number; search?: string } = {}) {
  const actor = await requireSuperAdmin();
  await limitAction('expensiveQuery', actor.id);
  const { page, search } = inputSchema.parse(input);
  const where = search ? { OR: [{ companyName: { contains: search, mode: 'insensitive' as const } },
    { roleName: { contains: search, mode: 'insensitive' as const } }] } : {};
  const [data, totalCount] = await Promise.all([
    prisma.drive.findMany({ where, select: { id: true, companyName: true, roleName: true, packageDisplay: true,
      isCentralDrive: true, department: { select: { code: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 25, take: 25 }),
    prisma.drive.count({ where }),
  ]);
  return { data, totalCount, page, pageSize: 25 };
}
