import { timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { processPackageReconciliationBatch } from '@/features/package-policy/domain/reconcile-policy';
import { logSafeError } from '@/lib/security/safe-errors';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const actual = request.headers.get('authorization') ?? '';
  const expected = env.CRON_SECRET ? `Bearer ${env.CRON_SECRET}` : '';
  if (!expected || Buffer.byteLength(actual) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  try { return Response.json(await processPackageReconciliationBatch()); }
  catch(error) { logSafeError('Package policy job failed', error); return Response.json({ error: 'Reconciliation failed' }, { status: 500 }); }
}
