import type { Metadata } from 'next';
import Link from 'next/link';
import { env } from '@/lib/env';
import { ContactLine, LegalPage, LegalSection } from '@/components/shared/legal-page';

export const metadata: Metadata = { title: 'Terms of Use · CampusHire' };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use" updated="3 October 2026">
      <p>
        CampusHire is provided for the college&apos;s students and placement staff to manage campus recruitment. By
        signing in, you agree to these terms.
      </p>

      <LegalSection heading="Your account">
        <ul>
          <li>Use your own account and keep your sign-in details private.</li>
          <li>Information you enter, including academic records and documents, must be true and your own.</li>
          <li>Administrators must only access student information needed for their placement duties.</li>
        </ul>
      </LegalSection>

      <LegalSection heading="Acceptable use">
        <p>
          Do not attempt to access other users&apos; data, bypass permissions or limits, upload harmful files, or
          disrupt the service. Misuse may lead to access being suspended and to action under college rules.
        </p>
      </LegalSection>

      <LegalSection heading="Placement decisions">
        <p>
          Eligibility, shortlisting and offers are decided by the placement office and recruiting companies.
          CampusHire records these decisions; it does not guarantee any placement or outcome.
        </p>
      </LegalSection>

      <LegalSection heading="Availability">
        <p>
          We aim to keep CampusHire available, especially near deadlines, but it may occasionally be unavailable
          for maintenance or due to issues outside our control.
        </p>
      </LegalSection>

      <LegalSection heading="Privacy and contact">
        <p>
          How your information is handled is described in the{' '}
          <Link href="/privacy" style={{ color: 'var(--accent)' }}>
            Privacy Policy
          </Link>
          . Questions about these terms: <ContactLine email={env.SUPPORT_CONTACT_EMAIL} />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
