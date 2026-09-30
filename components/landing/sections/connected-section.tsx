'use client';

import { useRef, useState, type CSSProperties } from 'react';
import { CELL_SIDE, CONNECTIONS, STUDENT_SIDE } from '../landing-content';
import { useSequenceHold } from '../use-sequence-hold';

/** Last connection finishes drawing at ~0.8s + 4 x 0.38s + 0.9s, plus a beat. */
const SEQUENCE_MS = 3700;

const W = 1000;
const H = 520;
const CENTRE = { x: 500, y: 260 };
const LEFT_X = 150;
const RIGHT_X = 850;
const rowY = (index: number) => 70 + index * 95;

const pct = (value: number, of: number) => `${(value / of) * 100}%`;

/**
 * Section 13 — the climax: the student's world on one side, the placement
 * cell's on the other, CampusHire between. Connections draw one by one; the
 * list below names each, and hovering or focusing one lights its path.
 */
export default function ConnectedSection() {
  const [active, setActive] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // The page holds still while the five connections draw in.
  // The whole section is framed from its top, so the heading stays on screen.
  const sectionRef = useRef<HTMLElement>(null);
  useSequenceHold(stageRef, SEQUENCE_MS, sectionRef);

  return (
    <section ref={sectionRef} id="connected" className="lp-block lp-connected" data-hide-nav aria-labelledby="connected-title">
      <div className="lp-block-head" data-reveal>
        <p className="lp-eyebrow lp-eyebrow-inverse">Everything connected</p>
        <h2 id="connected-title" className="lp-h2 lp-h2-inverse" tabIndex={-1}>
          Two sides of placement.
          <br />
          One source of truth.
        </h2>
      </div>

      <div className="lp-connect" ref={stageRef} data-has-active={active !== null || undefined}>
        <svg className="lp-connect-svg" viewBox={`0 0 ${W} ${H}`} aria-hidden>
          {CONNECTIONS.map((connection, k) => {
            const y1 = rowY(connection.from);
            const y2 = rowY(connection.to);
            return (
              <g
                key={connection.label}
                className={`lp-conn${active === k ? ' is-hl' : ''}`}
                style={{ '--k': k } as CSSProperties}
              >
                <path
                  d={`M${LEFT_X + 80} ${y1} C ${LEFT_X + 200} ${y1}, ${CENTRE.x - 150} ${CENTRE.y}, ${CENTRE.x - 70} ${CENTRE.y}`}
                  pathLength={1}
                />
                <path
                  d={`M${CENTRE.x + 70} ${CENTRE.y} C ${CENTRE.x + 150} ${CENTRE.y}, ${RIGHT_X - 200} ${y2}, ${RIGHT_X - 80} ${y2}`}
                  pathLength={1}
                />
              </g>
            );
          })}
        </svg>

        <span className="lp-connect-side lp-connect-side-left" aria-hidden>Student</span>
        <span className="lp-connect-side lp-connect-side-right" aria-hidden>Placement cell</span>

        {STUDENT_SIDE.map((item, index) => (
          <span
            key={item}
            className={`lp-connect-node${active !== null && CONNECTIONS[active].from === index ? ' is-hl' : ''}`}
            style={{ left: pct(LEFT_X, W), top: pct(rowY(index), H), '--i': index } as CSSProperties}
          >
            {item}
          </span>
        ))}

        <span className="lp-connect-hub" style={{ left: '50%', top: '50%' }}>
          <span className="brand-dot" />
          CampusHire
        </span>

        {CELL_SIDE.map((item, index) => (
          <span
            key={item}
            className={`lp-connect-node lp-connect-node-right${active !== null && CONNECTIONS[active].to === index ? ' is-hl' : ''}`}
            style={{ left: pct(RIGHT_X, W), top: pct(rowY(index), H), '--i': index } as CSSProperties}
          >
            {item}
          </span>
        ))}
      </div>

      {/* A plain list: the rows describe the connections, they are not
          controls. Pointing at one lights its path in the drawing above. */}
      <ul className="lp-connect-list" data-reveal>
        {CONNECTIONS.map((connection, k) => (
          <li
            key={connection.label}
            className={active === k ? 'is-hl' : undefined}
            onMouseEnter={() => setActive(k)}
            onMouseLeave={() => setActive(null)}
          >
            <i aria-hidden />
            {connection.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
