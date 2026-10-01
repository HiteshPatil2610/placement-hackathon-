import type { CSSProperties } from 'react';
import ProductShot from '../product-shot';
import { DEPARTMENT_BARS, SCREENS } from '../landing-content';

const PER_DEPARTMENT = 21;
const COLUMNS = 3;

interface Dot {
  key: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  delay: number;
  placed: boolean;
}

/** A small deterministic jitter, so server and client draw the same field. */
function jitter(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5;
}

function buildDots(): Dot[] {
  const dots: Dot[] = [];
  const total = DEPARTMENT_BARS.length * PER_DEPARTMENT;
  const gridCols = 14;
  const gridRows = Math.ceil(total / gridCols);

  DEPARTMENT_BARS.forEach((department, d) => {
    const placedCount = Math.round((department.placed / 100) * PER_DEPARTMENT);
    for (let i = 0; i < PER_DEPARTMENT; i++) {
      const n = d * PER_DEPARTMENT + i;
      // Scattered: the campus, one dot per student.
      const col = n % gridCols;
      const row = Math.floor(n / gridCols);
      const x0 = 6 + col * (88 / (gridCols - 1)) + jitter(n + 1) * 4;
      const y0 = 10 + row * (74 / (gridRows - 1)) + jitter(n + 7) * 5;
      // Grouped: one column per department, placed students at the base.
      const x1 = 12 + d * 15.2 + (i % COLUMNS) * 2.6;
      const y1 = 80 - Math.floor(i / COLUMNS) * 7;
      dots.push({
        key: `${department.dept}-${i}`,
        x0,
        y0,
        x1,
        y1,
        delay: (jitter(n + 3) + 0.5) * 0.18,
        placed: i < placedCount,
      });
    }
  });
  return dots;
}

const DOTS = buildDots();

/**
 * Section 10 — pinned, the page's one perspective shift. The camera pulls
 * back from one student's dashboard: it shrinks to a single point among the
 * whole campus, and the campus regroups by department — the placement
 * cell's view.
 */
export default function PerspectiveScene() {
  return (
    <section
      className="lp-scene lp-perspective"
      data-scene
      data-steps="3"
      data-scene-pass=".lp-campus-bars"
      aria-labelledby="perspective-title"
    >
      <div className="lp-sticky">
        <div className="lp-scene-head lp-perspective-head">
          <p className="lp-eyebrow lp-eyebrow-inverse">Student → Placement cell</p>
          <h2 id="perspective-title" className="lp-h2 lp-h2-inverse">
            Students use it one at a time.
            <br />
            The placement cell sees everyone.
          </h2>
          <div className="lp-steps-text lp-perspective-steps">
            <p data-at="0">One student’s dashboard…</p>
            <p data-at="1">…is one of every student on campus…</p>
            <p data-at="2">…and the placement cell sees them by department.</p>
          </div>
        </div>

        <div className="lp-campus" aria-hidden>
          <div className="lp-campus-shot">
            <ProductShot screen={SCREENS.studentDashboard} sizes="(max-width: 760px) 100vw, 900px" />
          </div>
          {DOTS.map((dot) => (
            <span
              key={dot.key}
              className="lp-dot"
              data-placed={dot.placed || undefined}
              style={
                {
                  '--x0': dot.x0.toFixed(2),
                  '--y0': dot.y0.toFixed(2),
                  '--x1': dot.x1.toFixed(2),
                  '--y1': dot.y1.toFixed(2),
                  '--d': dot.delay.toFixed(3),
                } as CSSProperties
              }
            />
          ))}
          {DEPARTMENT_BARS.map((department, d) => (
            <span
              key={department.dept}
              className="lp-campus-label"
              style={{ '--x': (12 + d * 15.2 + 2.6).toFixed(2) } as CSSProperties}
            >
              <b>{department.dept}</b>
              <small>
                {department.placed}%<span> placed</span>
              </small>
            </span>
          ))}
          <span className="lp-campus-title">Placement cell · Institutional view</span>
        </div>

        {/* Phones: the same figures as a ranked bar chart (the dot field is
            too fine to read at that width). */}
        <ul className="lp-campus-bars" aria-label="Students placed by department (illustrative)">
          <li className="lp-campus-bars-title" aria-hidden>
            Placement cell · Institutional view
          </li>
          {DEPARTMENT_BARS.map((department) => (
            <li key={department.dept}>
              <b>{department.dept}</b>
              <i aria-hidden style={{ '--w': department.placed } as CSSProperties} />
              <span>{department.placed}%</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
