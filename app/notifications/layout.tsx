import { requireAuth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import AppShell from '@/components/shared/app-shell';
import {
  redirectIfAccessRevoked,
  redirectIfAccountUnavailable,
} from '@/features/admin-accounts/domain/access-state';
import { getStudentAccessGate } from '@/features/students/queries/get-student-access-gate';

/**
 * Notifications layout
 * 
 * Universal notifications page accessible to all authenticated users
 * Shows the appropriate sidebar based on user's role
 */
export default async function NotificationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // A deactivated or refused account sees the Account Unavailable page, not
  // a sign-in page it is already past.
  await redirectIfAccountUnavailable();

  let user;

  try {
    user = await requireAuth();
  } catch {
    redirect('/sign-in');
  }

  // A revoked admin's notifications belong to the access they no longer have.
  await redirectIfAccessRevoked(user);

  // A student without access yet (no Student record) only ever sees the
  // registration / approval gate, which the student layout renders.
  if (user.role === 'STUDENT' && (await getStudentAccessGate(user.id)).kind !== 'open') {
    redirect('/student-dashboard');
  }

  // Map database role to sidebar role
  let sidebarRole: 'student' | 'admin' | 'superadmin' = 'student';
  
  if (user.role === 'SUPER_ADMIN') {
    sidebarRole = 'superadmin';
  } else if (user.role === 'DEPT_ADMIN') {
    sidebarRole = 'admin';
  }

  return <AppShell role={sidebarRole}>{children}</AppShell>;
}
