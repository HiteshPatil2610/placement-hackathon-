import { redirect } from 'next/navigation';
import { AppSignOutButton } from '@/components/auth/app-session';
import { resolveCurrentAccount } from '@/lib/auth';
import { env } from '@/lib/env';
import { getInstitutionSettings } from '@/features/settings/queries/get-settings';

export const dynamic = 'force-dynamic';

/**
 * Where a signed-in identity with no usable CampusHire account lands (SEC-002):
 *  - the account was deactivated (its Clerk account was deleted, or a Super
 *    Admin deactivated it), or
 *  - the identity was refused because its email already belongs to another
 *    account, which is never handed to a new sign-in automatically, or
 *  - the identity's email is not verified at Clerk, so no account is opened.
 *
 * Shows only what the person needs: that the account can't be used, and who
 * to contact. It names no role, department, reason text or other account.
 * Anyone else is sent on (signed out → sign-in, active → home).
 */
export default async function AccountUnavailablePage() {
  const account = await resolveCurrentAccount();
  if (account.state === 'signed-out' || account.state === 'unavailable') redirect('/sign-in');
  if (account.state === 'active') redirect('/');

  const settings = await getInstitutionSettings().catch(() => null);
  const office = settings?.institutionName ? `${settings.institutionName} placement office` : 'placement office';
  const supportEmail = env.SUPPORT_CONTACT_EMAIL;

  const conflict = account.state === 'identity-conflict';
  const unverified = account.state === 'email-unverified';

  return (
    <main
      style={{
        minHeight: '100vh',
        background: 'var(--surface-0)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div className="card" style={{ maxWidth: 480, width: '100%', padding: 28, textAlign: 'center', overflowWrap: 'anywhere' }}>
        <div style={{ fontSize: 36, marginBottom: 8 }} aria-hidden>
          🔒
        </div>
        <h1 className="page-title" style={{ fontSize: 22, margin: '0 0 10px' }}>
          {unverified
            ? 'Verify your email first'
            : conflict
              ? 'This sign-in can’t be used yet'
              : 'Account deactivated'}
        </h1>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: '0 0 18px', lineHeight: 1.5 }}>
          {unverified
            ? 'CampusHire opens an account only for an email address you have verified. Sign out, sign in again and complete the email verification step.'
            : conflict
              ? 'Your email address is already linked to a CampusHire account under a different sign-in. For your security it is not moved to this sign-in automatically. The placement office can link it for you.'
              : 'This CampusHire account has been deactivated, so it can no longer be used to sign in. Your records have not been deleted.'}
        </p>

        <div
          style={{
            fontSize: 13,
            padding: '12px 14px',
            borderRadius: 8,
            background: 'var(--surface-1)',
            border: '1px solid var(--border)',
            marginBottom: 18,
            textAlign: 'left',
          }}
        >
          <strong>{conflict || unverified ? 'Need access?' : 'Think this is a mistake?'}</strong>
          <div style={{ marginTop: 4, color: 'var(--text-secondary)' }}>
            {supportEmail ? (
              <>
                Write to the {office} at{' '}
                <a
                  href={`mailto:${supportEmail}?subject=${encodeURIComponent('CampusHire account access')}`}
                  style={{ color: 'var(--accent)' }}
                >
                  {supportEmail}
                </a>
                .
              </>
            ) : (
              <>Contact the {office}.</>
            )}
          </div>
        </div>

        <AppSignOutButton redirectUrl="/">
          <button type="button" className="btn btn-primary">
            Sign out
          </button>
        </AppSignOutButton>
      </div>
    </main>
  );
}
