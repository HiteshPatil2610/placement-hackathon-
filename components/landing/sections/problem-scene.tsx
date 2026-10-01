import type { CSSProperties } from 'react';
import { SCATTERED_TOOLS } from '../landing-content';

const ORGANISED = [
  ['Students', 'One verified roster per department'],
  ['Drives', 'Every company drive in one place'],
  ['Eligibility', 'Checked automatically, on the server'],
  ['Applications', 'One per drive, tracked round by round'],
  ['Updates', 'In-app, to exactly the right students'],
];

/**
 * Section 03 — pinned. The scattered tools of a manual placement season
 * drift in, converge on the centre, and resolve into one organised
 * CampusHire panel. The animation carries it; the words stay short.
 */
export default function ProblemScene() {
  return (
    <section
      className="lp-scene lp-problem"
      data-scene
      data-steps="3"
      data-scene-pass=".lp-organised"
      aria-labelledby="problem-title"
    >
      <div className="lp-sticky">
        <div className="lp-scene-head">
          <p className="lp-eyebrow">The problem</p>
          <h2 id="problem-title" className="lp-h2">
            Placements shouldn’t live in 10 different places.
          </h2>
          <div className="lp-steps-text lp-problem-steps">
            <p data-at="0">Sheets, groups, threads, PDFs and forms — none of them talk to each other.</p>
            <p data-at="1">CampusHire pulls them together…</p>
            <p data-at="2">…into one connected system.</p>
          </div>
        </div>

        <div className="lp-problem-field" aria-hidden>
          {SCATTERED_TOOLS.map((tool) => (
            <span
              key={tool.label}
              className="lp-tool"
              style={
                {
                  '--x': tool.x,
                  '--y': tool.y,
                  '--r': tool.r,
                } as CSSProperties
              }
            >
              {tool.label}
            </span>
          ))}

          <div className="lp-organised">
            <div className="lp-organised-head">
              <span className="brand-dot" />
              CampusHire
            </div>
            {ORGANISED.map(([name, note]) => (
              <div key={name} className="lp-organised-row">
                <span>{name}</span>
                <span>{note}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
