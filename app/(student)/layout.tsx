import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import AppShell from '@/components/shared/app-shell';
import StudentAccessGateScreen from '@/components/students/StudentAccessGateScreen';
import { redirectIfAccountUnavailable } from '@/features/admin-accounts/domain/access-state';
import { getStudentAccessGate } from '@/features/students/queries/get-student-access-gate';
import { getOrCreateUser } from '@/lib/auth';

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

  // Until the student has a Student record (roster match or admin approval),
  // every student URL shows only the registration / approval screen — no
  // sidebar and no page content. Actions and APIs refuse them on their own.
  const user = await getOrCreateUser();
  if (!user) redirect('/sign-in');
  const gate = await getStudentAccessGate(user.id);
  if (gate.kind !== 'open') return <StudentAccessGateScreen gate={gate} />;

  return <AppShell role="student">{children}</AppShell>;
}
