import { redirect } from 'next/navigation';
import AppShell from '@/components/shared/app-shell';
import { getAuthUserId, getOrCreateUser } from '@/lib/auth';
import {
  redirectIfAccessRevoked,
  redirectIfAccountUnavailable,
} from '@/features/admin-accounts/domain/access-state';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const userId = await getAuthUserId();
  if (!userId) redirect('/sign-in');

  // A deactivated or refused account first (it has no usable account at all).
  await redirectIfAccountUnavailable();

  // An admin whose access was revoked sees the Access Revoked page instead of
  // any admin page. Every page, action and API refuses them on its own too.
  await redirectIfAccessRevoked(await getOrCreateUser());

  return <AppShell role="admin">{children}</AppShell>;
}
