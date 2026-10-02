'use client';

import { useCallback, useRef, useState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { CONTACT } from './landing-content';
import { useLandingMotion } from './use-landing-motion';
import IntroOverlay, { type IntroPhase } from './intro-overlay';
import LandingBackground from './landing-background';
import LandingNav from './sections/landing-nav';
import HeroSection from './sections/hero-section';
import ProblemScene from './sections/problem-scene';
import ProfileScene from './sections/profile-scene';
import DrivesScene from './sections/drives-scene';
import ApplySection from './sections/apply-section';
import RoundsScene from './sections/rounds-scene';
import UpdatesSection from './sections/updates-section';
import PerspectiveScene from './sections/perspective-scene';
import CommandCenter from './sections/command-center';
import LifecycleScene from './sections/lifecycle-scene';
import ConnectedSection from './sections/connected-section';
import EcosystemSection from './sections/ecosystem-section';
import RoleSelect from './sections/role-select';
import FinalCta from './sections/final-cta';
import LandingFooter from './sections/landing-footer';
import './landing.css';

interface LandingPageProps {
  isAuthenticated: boolean;
  dashboardHref: string;
  /** First visit, signed out: the promo video opens the page. */
  showIntro: boolean;
}

/**
 * The public landing page as a guided tour of the product: intro video →
 * what CampusHire is → the problem → the student's journey → the placement
 * cell's → how both connect → choose your role → act. Section order and
 * behaviour: `docs/design/landing-page.md`.
 */
export default function LandingPage({
  isAuthenticated,
  dashboardHref,
  showIntro,
}: LandingPageProps) {
  const { toast } = useToast();
  const rootRef = useRef<HTMLDivElement>(null);
  const [introMode, setIntroMode] = useState<'auto' | 'replay' | null>(
    showIntro ? 'auto' : null
  );
  const [phase, setPhase] = useState<IntroPhase>(showIntro ? 'playing' : 'closed');
  const jumpTimer = useRef(0);
  useLandingMotion(rootRef);

  const onPhaseChange = useCallback((next: IntroPhase) => {
    setPhase(next);
    if (next === 'closed') {
      setIntroMode(null);
      // Hand focus to the page the intro turned into.
      document.getElementById('hero-title')?.focus({ preventScroll: true });
    }
  }, []);

  const watchIntro = useCallback(() => {
    setIntroMode('replay');
    setPhase('playing');
  }, []);

  const jump = useCallback((id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Tell the scroll-hold sequences a jump is passing through, so they do not
    // stop it halfway (see use-sequence-hold.ts).
    const html = document.documentElement;
    html.dataset.lpJumping = '1';
    window.clearTimeout(jumpTimer.current);
    jumpTimer.current = window.setTimeout(
      () => delete html.dataset.lpJumping,
      reduce ? 200 : 1600
    );

    // Chapters start flush under the sticky navbar (CSS `scroll-margin-top`).
    const startY = window.scrollY;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    // Smooth scrolling never starts when the browser is not painting (a
    // background tab, an embedded or automated view): the link must still work.
    window.setTimeout(() => {
      const stuck = Math.abs(window.scrollY - startY) < 2;
      if (stuck && Math.abs(target.getBoundingClientRect().top) > 2) {
        target.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    }, 450);
    if (window.location.hash !== `#${id}`) window.history.pushState(null, '', `#${id}`);
    // Move keyboard / screen-reader focus to the section's heading.
    const heading = target.querySelector<HTMLElement>('h1, h2');
    if (heading) {
      if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, []);

  const contact = useCallback(() => {
    toast({ title: CONTACT.title, description: CONTACT.description });
  }, [toast]);

  return (
    <div ref={rootRef} className="lp" data-intro={phase} data-chapter="product">
      <LandingBackground />
      <a className="lp-skip-link" href="#main">
        Skip to content
      </a>
      <div className="lp-progress" aria-hidden />

      {introMode && <IntroOverlay mode={introMode} onPhaseChange={onPhaseChange} />}

      <LandingNav
        isAuthenticated={isAuthenticated}
        dashboardHref={dashboardHref}
        onWatchIntro={watchIntro}
        onJump={jump}
      />

      <main id="main" className="lp-main">
        <div id="product" data-chapter="product" className="lp-chapter">
          <HeroSection
            isAuthenticated={isAuthenticated}
            dashboardHref={dashboardHref}
            onExplore={() => jump('students')}
            onWatchIntro={watchIntro}
          />
          <ProblemScene />
        </div>

        <div id="students" data-chapter="students" className="lp-chapter">
          <ProfileScene />
          <DrivesScene />
          <ApplySection />
          <RoundsScene />
          <UpdatesSection />
        </div>

        <div id="placement-cell" data-chapter="placement-cell" className="lp-chapter">
          <PerspectiveScene />
          <CommandCenter />
        </div>

        <div id="how-it-works" data-chapter="how-it-works" className="lp-chapter">
          <LifecycleScene />
          <ConnectedSection />
          <EcosystemSection />
        </div>

        <div id="get-started" data-chapter="get-started" className="lp-chapter">
          <RoleSelect isAuthenticated={isAuthenticated} dashboardHref={dashboardHref} />
          <FinalCta isAuthenticated={isAuthenticated} dashboardHref={dashboardHref} />
        </div>
      </main>

      <LandingFooter onJump={jump} onContact={contact} />
    </div>
  );
}
