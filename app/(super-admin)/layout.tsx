import { getAuthUserId } from '@/lib/auth';
import { redirect } from 'next/navigation';
import AppShell from '@/components/shared/app-shell';
import { redirectIfAccountUnavailable } from '@/features/admin-accounts/domain/access-state';

export default async function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const userId = await getAuthUserId();
  if (!userId) redirect('/sign-in');

  // A deactivated or refused account sees the Account Unavailable page. Every
  // page, action and API refuses it on its own too (lib/auth.ts).
  await redirectIfAccountUnavailable();

  return <AppShell role="superadmin">{children}</AppShell>;
}

