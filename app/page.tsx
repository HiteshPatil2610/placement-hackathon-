import { resolveCurrentAccount } from '@/lib/auth';
import LandingPage from '@/components/landing/landing-page';
import { dashboardDestination } from '@/features/dashboard/domain/dashboard-destination';

export const dynamic = 'force-dynamic';

export default async function Home() {
  // A failed lookup must not take the public page down: treat it as
  // signed out, and the dashboards themselves re-check on the way in.
  const account = await resolveCurrentAccount().catch(() => ({
    state: 'unavailable' as const,
  }));

  // "Go to dashboard" follows the role stored on the CampusHire account
  // (student, department admin or super admin), not Clerk's metadata.
  const destination = dashboardDestination(account);

  // The landing page is the immediate default for everyone (UI review, item
  // 13): the 32-second intro no longer stands in front of it. It stays
  // available from "Watch introduction" in the hero, navbar and menu.
  const showIntro = false;

  return (
    <LandingPage
      isAuthenticated={destination.signedIn}
      dashboardHref={destination.href}
      showIntro={showIntro}
    />
  );
}
