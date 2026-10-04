import type { Metadata } from 'next';
import { env } from '@/lib/env';
import { ContactLine, LegalPage, LegalSection } from '@/components/shared/legal-page';

export const metadata: Metadata = { title: 'Privacy Policy · CampusHire' };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="3 October 2026">
      <p>
        CampusHire is the campus placement portal used by the college placement office to run recruitment drives
        for its students. This policy explains what information CampusHire holds, why, and who can see it.
      </p>

      <LegalSection heading="Information we collect">
        <ul>
          <li>
            <strong>Account details</strong>: your name and email address, and your Google profile name and picture
            if you sign in with Google. Passwords and sign-in sessions are handled by our authentication provider,
            Clerk; CampusHire never sees your password.
          </li>
          <li>
            <strong>Student profile</strong>: details you or the placement office enter, such as your department,
            enrolment number, contact details, academic records, skills and the documents and photo you upload.
          </li>
          <li>
            <strong>Placement activity</strong>: the drives you apply to, your application status and stage
            history, offers and related notifications.
          </li>
          <li>
            <strong>Technical records</strong>: security logs such as sign-in events, IP addresses used for abuse
            protection, and an audit trail of administrative changes.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="How we use it">
        <p>
          Only to run campus placements: checking eligibility, managing applications and drives, informing you of
          updates, producing placement reports for the college, and keeping the service secure. We do not sell
          your information or use it for advertising.
        </p>
      </LegalSection>

      <LegalSection heading="Who can see it">
        <ul>
          <li>You can see your own profile, documents and applications.</li>
          <li>Placement administrators of your department, and the college&apos;s super administrators.</li>
          <li>
            Recruiting companies receive the application details the placement office shares with them for a drive
            you applied to.
          </li>
          <li>
            Service providers that host CampusHire on our behalf: Vercel (application and file storage), Neon
            (database) and Clerk (sign-in). Data is stored in their Singapore region.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="Keeping it safe and how long we keep it">
        <p>
          Uploaded documents are private and can only be opened by signed-in users allowed to see them. Records
          are kept for as long as the college needs them for placement and reporting purposes, and backups are
          retained for a limited period.
        </p>
      </LegalSection>

      <LegalSection heading="Your choices">
        <p>
          You can review and update your profile in CampusHire. To ask for a copy, a correction or the deletion of
          your information, contact <ContactLine email={env.SUPPORT_CONTACT_EMAIL} />.
        </p>
      </LegalSection>

      <LegalSection heading="Changes">
        <p>If this policy changes, the date at the top of this page will be updated.</p>
      </LegalSection>
    </LegalPage>
  );
}
