import type { CSSProperties } from 'react';
import ProductShot from '../product-shot';
import { DRIVES, ELIGIBILITY_RULES, SCREENS } from '../landing-content';

const COUNTS = [
  { value: DRIVES.length, label: 'drives' },
  { value: DRIVES.filter((d) => d.fit > 0).length, label: 'eligible' },
  { value: DRIVES.filter((d) => d.fit === 2).length, label: 'relevant' },
];

/**
 * Section 06 — pinned. Twelve drives, then the eligibility engine: the ones
 * the student cannot apply to fall away, the relevant ones come forward, and
 * the scene resolves into the real drives page.
 */
export default function DrivesScene() {
  return (
    <section
      className="lp-scene lp-drives"
      data-scene
      data-steps="4"
      data-scene-pass=".lp-drive-grid"
      aria-labelledby="drives-title"
    >
      <div className="lp-sticky">
        <div className="lp-scene-head lp-drives-head">
          <div>
            <p className="lp-eyebrow">Smart discovery</p>
            <h2 id="drives-title" className="lp-h2">
              The right opportunities,
              <br />
              without the noise.
            </h2>
          </div>
          <p className="lp-funnel" aria-label="12 drives, 5 eligible, 3 relevant">
            {COUNTS.map((count, index) => (
              <span key={count.label} className="lp-funnel-step" data-from={index}>
                <strong>{count.value}</strong> {count.label}
              </span>
            ))}
          </p>
        </div>

        <div className="lp-drives-stage">
          <div className="lp-drive-grid" aria-hidden>
            {DRIVES.map((drive, index) => (
              <div
                key={`${drive.company}-${drive.role}`}
                className="lp-drive"
                data-fit={drive.fit}
                style={{ '--i': index } as CSSProperties}
              >
                <span className="lp-drive-logo">{drive.company[0]}</span>
                <span className="lp-drive-body">
                  <strong>{drive.role}</strong>
                  <span>
                    {drive.company} · {drive.pkg}
                  </span>
                </span>
                <span className="lp-drive-tag">{drive.fit === 2 ? 'Relevant' : 'Eligible'}</span>
              </div>
            ))}
          </div>

          <div className="lp-engine">
            <span className="lp-panel-kicker">Eligibility engine</span>
            <ul>
              {ELIGIBILITY_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <span className="lp-engine-note">One rule set decides what you see and whether you may apply.</span>
          </div>

          <div className="lp-drives-real">
            <ProductShot screen={SCREENS.studentDrives} eager />
          </div>
        </div>

        <p className="lp-caption">Drive cards are illustrative; the page behind them is the real drives list.</p>
      </div>
    </section>
  );
}
