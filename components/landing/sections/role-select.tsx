import Link from 'next/link';
import { ArrowRight, GraduationCap, Building2 } from 'lucide-react';
import ProductShot from '../product-shot';
import { SCREENS } from '../landing-content';
import { Aurora, ChapterMark } from '../chapter-art';

interface RoleSelectProps {
  isAuthenticated: boolean;
  dashboardHref: string;
}

/**
 * Section 15 — the conversion decision. Hovering or focusing a side brings
 * its world forward (its real dashboard) and quiets the other.
 */
export default function RoleSelect({ isAuthenticated, dashboardHref }: RoleSelectProps) {
  return (
    <section className="lp-block lp-roles lp-art-host" aria-labelledby="roles-title">
      <Aurora tone="finale" />
      <ChapterMark number="05" label="Get started" />
      <div className="lp-block-head" data-reveal>
        <p className="lp-eyebrow">Choose your role</p>
        <h2 id="roles-title" className="lp-h2">
          Where do you fit into CampusHire?
        </h2>
        {isAuthenticated && (
          <Link href={dashboardHref} className="btn btn-primary lp-btn-lg" style={{ marginTop: 'calc(20 * var(--u))' }}>
            Go to your dashboard <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </div>

      <div className="lp-role-grid" data-reveal>
        <article className="lp-role">
          <div className="lp-role-copy">
            <span className="icon-tile accent">
              <GraduationCap size={17} aria-hidden />
            </span>
            <h3>I’m a Student</h3>
            <p>
              Build your verified profile, see only the drives you qualify
              for, apply once and follow every round.
            </p>
            <div className="lp-role-actions">
              <Link href="/sign-up" className="btn btn-primary">
                Create student account <ArrowRight size={15} aria-hidden />
              </Link>
              <Link href="/sign-in" className="btn btn-ghost">
                Student login
              </Link>
            </div>
          </div>
          <div className="lp-role-visual" aria-hidden>
            <ProductShot screen={SCREENS.studentDashboard} sizes="(max-width: 760px) 100vw, 520px" />
          </div>
        </article>

        <article className="lp-role">
          <div className="lp-role-copy">
            <span className="icon-tile teal">
              <Building2 size={17} aria-hidden />
            </span>
            <h3>I’m a Placement Administrator</h3>
            <p>
              Onboard your students, configure and publish drives, run the
              rounds and report across departments.
            </p>
            <div className="lp-role-actions">
              <Link href="/sign-in" className="btn btn-primary">
                Admin login <ArrowRight size={15} aria-hidden />
              </Link>
            </div>
          </div>
          <div className="lp-role-visual" aria-hidden>
            <ProductShot screen={SCREENS.superAdminDashboard} sizes="(max-width: 760px) 100vw, 520px" />
          </div>
        </article>
      </div>
      <p className="lp-caption lp-roles-note">
        After signing in you come back here, and “Go to dashboard” opens the
        dashboard your account is linked to. Administrator accounts are created
        by invitation — there is no public admin sign-up.
      </p>
    </section>
  );
}
