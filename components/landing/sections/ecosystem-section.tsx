import type { CSSProperties } from 'react';
import { ECOSYSTEM } from '../landing-content';

const TOP = { x: 500, y: 56 };
const BRANCH_Y = 150;
const STUDENTS_X = 250;
const CELL_X = 690;
const leafY = (index: number) => 222 + index * 58;
const BOTTOM = { x: 500, y: 560 };

/**
 * Section 14 — the final mental model, drawn progressively: CampusHire at
 * the top, the students' and the placement cell's branches, each capability
 * lighting in turn, both converging on one campus placement ecosystem.
 * On small screens the same content renders as two plain lists.
 */
export default function EcosystemSection() {
  const lastLeaf = leafY(ECOSYSTEM.students.length - 1);

  return (
    <section className="lp-block lp-ecosystem" aria-labelledby="ecosystem-title">
      <div className="lp-block-head" data-reveal>
        <p className="lp-eyebrow">The CampusHire ecosystem</p>
        <h2 id="ecosystem-title" className="lp-h2">
          Everything a placement season needs,
          <br />
          in one connected system.
        </h2>
      </div>

      <div className="lp-eco" data-reveal>
        <svg className="lp-eco-svg" viewBox="0 0 1000 600" aria-hidden>
          <g className="lp-eco-lines">
            <path style={{ '--o': 0 } as CSSProperties} pathLength={1}
              d={`M${TOP.x} ${TOP.y + 22} C ${TOP.x} ${BRANCH_Y - 30}, ${STUDENTS_X} ${BRANCH_Y - 50}, ${STUDENTS_X} ${BRANCH_Y - 18}`} />
            <path style={{ '--o': 0 } as CSSProperties} pathLength={1}
              d={`M${TOP.x} ${TOP.y + 22} C ${TOP.x} ${BRANCH_Y - 30}, ${CELL_X} ${BRANCH_Y - 50}, ${CELL_X} ${BRANCH_Y - 18}`} />
            <path style={{ '--o': 1 } as CSSProperties} pathLength={1}
              d={`M${STUDENTS_X} ${BRANCH_Y + 18} L ${STUDENTS_X} ${lastLeaf}`} />
            <path style={{ '--o': 1 } as CSSProperties} pathLength={1}
              d={`M${CELL_X} ${BRANCH_Y + 18} L ${CELL_X} ${lastLeaf}`} />
            {ECOSYSTEM.students.map((_, i) => (
              <path key={`s${i}`} style={{ '--o': 1.4 + i * 0.25 } as CSSProperties} pathLength={1}
                d={`M${STUDENTS_X} ${leafY(i)} L ${STUDENTS_X + 34} ${leafY(i)}`} />
            ))}
            {ECOSYSTEM.cell.map((_, i) => (
              <path key={`c${i}`} style={{ '--o': 1.4 + i * 0.25 } as CSSProperties} pathLength={1}
                d={`M${CELL_X} ${leafY(i)} L ${CELL_X + 34} ${leafY(i)}`} />
            ))}
            <path style={{ '--o': 3 } as CSSProperties} pathLength={1}
              d={`M${STUDENTS_X} ${lastLeaf} C ${STUDENTS_X} ${BOTTOM.y - 10}, ${BOTTOM.x - 80} ${BOTTOM.y}, ${BOTTOM.x - 120} ${BOTTOM.y}`} />
            <path style={{ '--o': 3 } as CSSProperties} pathLength={1}
              d={`M${CELL_X} ${lastLeaf} C ${CELL_X} ${BOTTOM.y - 10}, ${BOTTOM.x + 80} ${BOTTOM.y}, ${BOTTOM.x + 120} ${BOTTOM.y}`} />
          </g>

          <g className="lp-eco-node lp-eco-root" style={{ '--o': 0 } as CSSProperties}>
            <rect x={TOP.x - 96} y={TOP.y - 22} width={192} height={44} rx={22} />
            <text x={TOP.x} y={TOP.y + 6}>CampusHire</text>
          </g>
          <g className="lp-eco-node lp-eco-branch" style={{ '--o': 0.8 } as CSSProperties}>
            <rect x={STUDENTS_X - 70} y={BRANCH_Y - 18} width={140} height={36} rx={18} />
            <text x={STUDENTS_X} y={BRANCH_Y + 5}>Students</text>
          </g>
          <g className="lp-eco-node lp-eco-branch" style={{ '--o': 0.8 } as CSSProperties}>
            <rect x={CELL_X - 84} y={BRANCH_Y - 18} width={168} height={36} rx={18} />
            <text x={CELL_X} y={BRANCH_Y + 5}>Placement cell</text>
          </g>
          {ECOSYSTEM.students.map((leaf, i) => (
            <g key={leaf} className="lp-eco-leaf" style={{ '--o': 1.6 + i * 0.25 } as CSSProperties}>
              <circle cx={STUDENTS_X + 42} cy={leafY(i)} r={4} />
              <text x={STUDENTS_X + 56} y={leafY(i) + 5}>{leaf}</text>
            </g>
          ))}
          {ECOSYSTEM.cell.map((leaf, i) => (
            <g key={leaf} className="lp-eco-leaf" style={{ '--o': 1.6 + i * 0.25 } as CSSProperties}>
              <circle cx={CELL_X + 42} cy={leafY(i)} r={4} />
              <text x={CELL_X + 56} y={leafY(i) + 5}>{leaf}</text>
            </g>
          ))}
          <g className="lp-eco-node lp-eco-base" style={{ '--o': 3.3 } as CSSProperties}>
            <rect x={BOTTOM.x - 120} y={BOTTOM.y - 20} width={240} height={40} rx={20} />
            <text x={BOTTOM.x} y={BOTTOM.y + 5}>Campus placement ecosystem</text>
          </g>
        </svg>

        <div className="lp-eco-lists">
          <div>
            <h3>Students</h3>
            <ul>
              {ECOSYSTEM.students.map((leaf) => (
                <li key={leaf}>{leaf}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Placement cell</h3>
            <ul>
              {ECOSYSTEM.cell.map((leaf) => (
                <li key={leaf}>{leaf}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
