'use client';

import { useRef } from 'react';
import { ArrowRight, Check, MousePointer2 } from 'lucide-react';
import ProductShot from '../product-shot';
import { SCREENS } from '../landing-content';
import { useSequenceHold } from '../use-sequence-hold';

/** Longest animation on the stage: snapshot delay 2.4s + 0.9s, plus a beat. */
const SEQUENCE_MS = 3500;

/**
 * Section 07 — plays once on arrival: the Apply button becomes available, a
 * cursor presses it, it turns into "Applied", and the application snapshot
 * is created and slides toward the timeline that follows.
 */
export default function ApplySection() {
  const stageRef = useRef<HTMLDivElement>(null);

  // The page holds still while the cursor clicks Apply and the snapshot lands.
  useSequenceHold(stageRef, SEQUENCE_MS);

  return (
    <section className="lp-block lp-apply" aria-labelledby="apply-title">
      <div className="lp-split">
        <div className="lp-split-copy" data-reveal>
          <p className="lp-eyebrow">One click application</p>
          <h2 id="apply-title" className="lp-h2">
            Apply once.
            <br />
            Keep your verified profile with you.
          </h2>
          <p className="lp-lede">
            No re-typing the same details for every company. The drive’s form
            is filled from your profile, and what you submit is saved as a
            snapshot. Applications are final — one per drive.
          </p>
        </div>

        <div className="lp-apply-stage" ref={stageRef}>
          <ProductShot screen={SCREENS.studentApplyReview} className="lp-apply-shot" />

          <div className="lp-apply-card" aria-hidden>
            <div className="lp-apply-top">
              <span className="lp-drive-logo">N</span>
              <span>
                <strong>Software Engineer</strong>
                <span className="lp-panel-meta">Northwind Labs · Bengaluru</span>
              </span>
              <span className="lp-chip lp-chip-green">Eligible</span>
            </div>
            <div className="lp-apply-facts">
              <span>
                <em>Package</em>₹12 LPA
              </span>
              <span>
                <em>Min CGPA</em>7.0
              </span>
              <span>
                <em>Closes</em>02 Oct
              </span>
            </div>
            <div className="lp-apply-flow">
              <span>Your verified profile</span>
              <ArrowRight size={12} />
              <span>Application snapshot</span>
            </div>
            <span className="lp-apply-button">
              <span className="lp-apply-idle">
                Apply now <ArrowRight size={13} />
              </span>
              <span className="lp-apply-done">
                <Check size={13} /> Applied
              </span>
            </span>
            <MousePointer2 className="lp-cursor" size={20} />
          </div>

          <div className="lp-snapshot" aria-hidden>
            <span className="lp-panel-kicker">Application snapshot</span>
            <strong>Northwind Labs · Software Engineer</strong>
            <span className="lp-panel-meta">Saved from your profile · final</span>
          </div>
        </div>
      </div>
    </section>
  );
}
