import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AppShell from '@/components/shared/app-shell';
import { redirectIfAccountUnavailable } from '@/features/admin-accounts/domain/access-state';

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  // A deactivated or refused account sees the Account Unavailable page. Every
  // page, action and API refuses it on its own too (lib/auth.ts).
  await redirectIfAccountUnavailable();

  return <AppShell role="student">{children}</AppShell>;
}

