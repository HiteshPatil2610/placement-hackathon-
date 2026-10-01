import type { CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CONVERGE } from '../landing-content';

interface FinalCtaProps {
  isAuthenticated: boolean;
  dashboardHref: string;
}

/**
 * Section 16 — pinned briefly. The pieces of the story converge on the
 * centre, collapse, and CampusHire is what remains; the call to action is
 * the last thing standing.
 */
export default function FinalCta({ isAuthenticated, dashboardHref }: FinalCtaProps) {
  return (
    <section
      className="lp-scene lp-final"
      data-scene
      data-steps="2"
      aria-labelledby="final-title"
    >
      <div className="lp-sticky lp-final-inner">
        <div className="lp-converge" aria-hidden>
          {CONVERGE.map((item, index) => {
            const angle = (index / CONVERGE.length) * Math.PI * 2 - Math.PI / 2;
            return (
              <span
                key={item}
                className="lp-converge-chip"
                style={
                  {
                    '--cx': (Math.cos(angle) * 38).toFixed(2),
                    '--cy': (Math.sin(angle) * 30).toFixed(2),
                  } as CSSProperties
                }
              >
                {item}
              </span>
            );
          })}
          <span className="lp-converge-mark">
            <span className="brand-dot" />
            CampusHire
          </span>
        </div>

        <div className="lp-final-copy">
          <h2 id="final-title" className="lp-h2 lp-final-title">
            Your placement journey
            <br />
            starts here.
          </h2>
          <div className="lp-final-actions">
            {isAuthenticated ? (
              <Link href={dashboardHref} className="btn btn-primary lp-btn-lg glow-border glow-border--spin">
                Go to dashboard <ArrowRight size={16} aria-hidden />
              </Link>
            ) : (
              <>
                <Link href="/sign-up" className="btn btn-primary lp-btn-lg glow-border glow-border--spin">
                  Get started <ArrowRight size={16} aria-hidden />
                </Link>
                <Link href="/sign-in" className="btn btn-outline lp-btn-lg">
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
