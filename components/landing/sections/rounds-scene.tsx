import type { CSSProperties } from 'react';
import { Check, PartyPopper } from 'lucide-react';
import ProductShot from '../product-shot';
import { ROUNDS, SCREENS } from '../landing-content';

/**
 * Section 08 — pinned. The connecting line advances with the scroll; each
 * round activates, grows slightly, shows its detail and stays completed.
 * "Selected" opens into the success state.
 */
export default function RoundsScene() {
  return (
    <section
      className="lp-scene lp-rounds"
      data-scene
      data-steps={ROUNDS.length}
      data-scene-pass=".lp-timeline"
      aria-labelledby="rounds-title"
    >
      <div className="lp-sticky lp-split">
        <div className="lp-split-copy">
          <p className="lp-eyebrow">Track every round</p>
          <h2 id="rounds-title" className="lp-h2">
            Know exactly where
            <br />
            every application stands.
          </h2>
          <div className="lp-steps-text lp-rounds-captions">
            {ROUNDS.map((round, index) => (
              <p key={round.label} data-at={index}>
                {round.caption}
              </p>
            ))}
          </div>
          {/* Shown when the scene is not scroll-driven (phones, reduced
              motion) and read by screen readers either way. */}
          <ul className="lp-benefits">
            <li>
              <strong>One timeline per application.</strong> Applied,
              shortlisted, each round, the offer.
            </li>
            <li>
              <strong>Every move is recorded.</strong> The placement cell
              advances a round and you see it at once.
            </li>
            <li>
              <strong>Nothing to chase.</strong> No spreadsheets, no asking
              which round you are in.
            </li>
          </ul>
        </div>

        <div className="lp-split-visual">
          <ProductShot screen={SCREENS.studentApplications} className="lp-rounds-shot" />

          <div className="lp-timeline" aria-hidden>
            <div className="lp-timeline-head">
              <span className="lp-drive-logo">N</span>
              <span>
                <strong>Northwind Labs · Software Engineer</strong>
                <span className="lp-panel-meta">Illustrative application</span>
              </span>
            </div>
            <div className="lp-timeline-track">
              <span className="lp-timeline-line">
                <span className="lp-timeline-fill" />
              </span>
              {ROUNDS.map((round, index) => (
                <span
                  key={round.label}
                  className="lp-node"
                  data-node={index}
                  style={{ '--i': index } as CSSProperties}
                >
                  <span className="lp-node-dot">
                    <Check size={11} />
                  </span>
                  <span className="lp-node-label">{round.label}</span>
                  <span className="lp-node-detail">{round.detail}</span>
                </span>
              ))}
            </div>
            <div className="lp-selected">
              <PartyPopper size={16} />
              <span>
                <strong>Selected — congratulations!</strong>
                <span className="lp-panel-meta">Your department records the placement.</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
