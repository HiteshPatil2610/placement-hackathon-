import Link from 'next/link';
import { ArrowRight, Check, PlayCircle } from 'lucide-react';
import ProductShot from '../product-shot';
import { SCREENS } from '../landing-content';
import { Aurora } from '../chapter-art';

interface HeroSectionProps {
  isAuthenticated: boolean;
  dashboardHref: string;
  onExplore: () => void;
  onWatchIntro: () => void;
}

/**
 * Section 02 — what CampusHire is. The visual is the real student dashboard
 * with the journey assembling around it, panel by panel (profile → eligible
 * drive → application → rounds → placed), joined by drawn connectors.
 */
export default function HeroSection({
  isAuthenticated,
  dashboardHref,
  onExplore,
  onWatchIntro,
}: HeroSectionProps) {
  return (
    <section className="lp-hero lp-art-host" aria-labelledby="hero-title">
      <Aurora tone="hero" />
      <div className="lp-hero-copy">
        <p className="lp-eyebrow lp-hero-in">CampusHire</p>
        <h1 id="hero-title" className="lp-hero-title lp-hero-in" tabIndex={-1}>
          One platform.
          <br />
          The entire placement journey.
        </h1>
        <p className="lp-hero-lede lp-hero-in">
          From verified student profiles to applications, interviews and
          placement tracking — CampusHire connects the entire campus placement
          journey.
        </p>
        <div className="lp-hero-actions lp-hero-in">
          <button type="button" className="btn btn-primary lp-btn-lg glow-border glow-border--spin" onClick={onExplore}>
            Explore CampusHire <ArrowRight size={16} aria-hidden />
          </button>
          {isAuthenticated ? (
            <Link href={dashboardHref} className="btn btn-outline lp-btn-lg glow-border glow-border--comet glow-border--spin">
              Go to dashboard
            </Link>
          ) : (
            <Link href="/sign-in" className="btn btn-outline lp-btn-lg glow-border glow-border--comet glow-border--spin">
              Student login
            </Link>
          )}
          <button type="button" className="btn btn-ghost lp-btn-lg" onClick={onWatchIntro}>
            <PlayCircle size={16} aria-hidden /> Watch introduction
          </button>
        </div>
      </div>

      <div className="lp-hero-stage">
        <div className="lp-hero-shot">
          <ProductShot
            screen={SCREENS.studentDashboard}
            priority
            sizes="(max-width: 760px) 100vw, 900px"
          />
        </div>

        {/* The journey, assembling. Decorative: the headline says it. */}
        <div className="lp-hero-panels" aria-hidden>
          <svg className="lp-hero-links" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path className="lp-link lp-link-1" d="M16 22 C 30 10, 62 8, 84 16" pathLength={1} />
            <path className="lp-link lp-link-2" d="M86 26 C 92 34, 92 40, 86 46" pathLength={1} />
            <path className="lp-link lp-link-3" d="M82 58 C 70 78, 40 84, 28 80" pathLength={1} />
            <path className="lp-link lp-link-4" d="M16 78 C 8 70, 8 60, 12 52" pathLength={1} />
          </svg>

          <div className="lp-panel lp-panel-profile">
            <span className="lp-avatar">AS</span>
            <div>
              <strong>Aditi Sharma</strong>
              <span className="lp-panel-meta">COMP · Batch 2023-27</span>
              <span className="lp-meter">
                <span className="lp-meter-fill" />
              </span>
              <span className="lp-panel-meta">Profile verified · 100%</span>
            </div>
          </div>

          <div className="lp-panel lp-panel-drive">
            <span className="lp-panel-kicker">Eligible drive</span>
            <strong>Software Engineer</strong>
            <span className="lp-panel-meta">Northwind Labs · ₹12 LPA</span>
            <span className="lp-chip lp-chip-green">Eligible</span>
          </div>

          <div className="lp-panel lp-panel-apply">
            <span className="lp-tick">
              <Check size={12} />
            </span>
            <div>
              <strong>Application submitted</strong>
              <span className="lp-panel-meta">Snapshot saved</span>
            </div>
          </div>

          <div className="lp-panel lp-panel-rounds">
            <span className="lp-panel-kicker">Interview progress</span>
            <span className="lp-mini-rounds">
              {['Applied', 'Shortlisted', 'Technical', 'HR', 'Selected'].map((round) => (
                <span key={round} className="lp-mini-round">
                  <i />
                  {round}
                </span>
              ))}
            </span>
          </div>

          <div className="lp-panel lp-panel-placed">
            <span className="lp-chip lp-chip-gold">Placed</span>
            <span className="lp-panel-meta">Northwind Labs</span>
          </div>
        </div>

        <p className="lp-caption">
          The real student dashboard. The panels trace one student’s journey
          (illustrative).
        </p>
      </div>
    </section>
  );
}
