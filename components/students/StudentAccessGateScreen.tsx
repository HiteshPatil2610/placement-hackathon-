import Link from 'next/link';
import { AppSignOutButton } from '@/components/auth/app-session';
import { ArrowLeft } from 'lucide-react';
import { RegistrationForm } from '@/components/students/RegistrationForm';
import AwaitingApproval from '@/components/students/AwaitingApproval';
import type { StudentAccessGate } from '@/features/students/domain/student-access-gate';

/**
 * Everything a student without access sees, on every student page: no
 * sidebar, no dashboard links — only the way back to the landing page,
 * sign-out, and the registration form or the approval status.
 */
export default function StudentAccessGateScreen({
  gate,
}: {
  gate: Exclude<StudentAccessGate, { kind: 'open' }>;
}) {
  return (
    <main style={{ minHeight: '100vh', background: 'var(--surface-0)' }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '12px 16px',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <Link href="/" className="btn btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ArrowLeft size={16} aria-hidden />
          Back to home
        </Link>
        <AppSignOutButton redirectUrl="/">
          <button type="button" className="btn btn-ghost">
            Sign out
          </button>
        </AppSignOutButton>
      </header>

      {gate.kind === 'register' ? (
        <RegistrationForm />
      ) : (
        <AwaitingApproval
          email={gate.email}
          departmentName={gate.departmentName}
          submittedAt={gate.submittedAt}
          rejectedReason={gate.rejectedReason}
        />
      )}
    </main>
  );
}
