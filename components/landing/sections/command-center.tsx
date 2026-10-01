import type { CSSProperties } from 'react';
import CountUp from '../count-up';
import ProductShot from '../product-shot';
import { DEPARTMENT_BARS, SCREENS } from '../landing-content';
import { Aurora, ChapterMark } from '../chapter-art';

const KPIS = [
  { label: 'Students', value: '1240', display: '1,240' },
  { label: 'Placed', value: '862', display: '862' },
  { label: 'Companies', value: '64', display: '64' },
  { label: 'Average package', value: '₹7.8 LPA', display: '₹7.8 LPA' },
];

const LIVE_DRIVES = [
  { company: 'Northwind Labs', status: 'Open', tone: 'green' },
  { company: 'Bluepeak Analytics', status: 'Shortlisting', tone: 'amber' },
  { company: 'Stratus Systems', status: 'Interviews', tone: 'purple' },
  { company: 'Kite Fintech', status: 'Open', tone: 'green' },
];

/**
 * Section 11 — builds in order, never all at once: the dashboard enters,
 * KPI tiles populate, the department chart draws, live drives arrive.
 * The real overview screen anchors it; the figures around it are labelled
 * illustrative.
 */
export default function CommandCenter() {
  return (
    <section className="lp-block lp-command lp-art-host" aria-labelledby="command-title">
      <Aurora tone="navy" />
      <ChapterMark number="03" label="Placement cell" />
      <div className="lp-block-head" data-reveal>
        <p className="lp-eyebrow">For the placement cell</p>
        <h2 id="command-title" className="lp-h2">
          One view of the entire
          <br />
          placement operation.
        </h2>
        <p className="lp-lede">
          Every department, every drive and every applicant — with the list of
          what needs attention worked out fresh each time you open it.
        </p>
      </div>

      <div className="lp-command-stage" data-reveal>
        <ProductShot screen={SCREENS.superAdminDashboard} className="lp-command-shot" sizes="(max-width: 760px) 100vw, 1100px" />

        <div className="lp-command-kpis">
          {KPIS.map((kpi, index) => (
            <div key={kpi.label} className="lp-kpi" style={{ '--i': index } as CSSProperties}>
              <span className="lp-kpi-value">
                {/^\d+$/.test(kpi.value) ? <CountUp value={kpi.value} /> : kpi.display}
              </span>
              <span className="lp-kpi-label">{kpi.label}</span>
            </div>
          ))}
        </div>

        <div className="lp-command-chart">
          <span className="lp-panel-kicker">Placed students by department</span>
          <div className="lp-bars" aria-hidden>
            {DEPARTMENT_BARS.map((bar, index) => (
              <span key={bar.dept} className="lp-bar" style={{ '--h': bar.placed, '--i': index } as CSSProperties}>
                <span className="lp-bar-fill" />
                <span className="lp-bar-label">{bar.dept}</span>
              </span>
            ))}
          </div>
          <table className="sr-only">
            <caption>Placed students by department (illustrative)</caption>
            <tbody>
              {DEPARTMENT_BARS.map((bar) => (
                <tr key={bar.dept}>
                  <th scope="row">{bar.dept}</th>
                  <td>{bar.placed}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lp-command-live">
          <span className="lp-panel-kicker">Live drives</span>
          {LIVE_DRIVES.map((drive, index) => (
            <div key={drive.company} className="lp-live-row" style={{ '--i': index } as CSSProperties}>
              <span className="lp-drive-logo">{drive.company[0]}</span>
              <span>{drive.company}</span>
              <span className={`lp-chip lp-chip-${drive.tone}`}>{drive.status}</span>
            </div>
          ))}
        </div>

        <span className="lp-illustrative">Illustrative figures</span>
      </div>

      <div className="lp-command-more">
        <figure data-reveal>
          <ProductShot screen={SCREENS.cellReports} sizes="(max-width: 760px) 100vw, 540px" />
          <figcaption>
            <strong>Every department, side by side.</strong> Eligible, applied
            and placed students per department, on one scale.
          </figcaption>
        </figure>
        <figure data-reveal>
          <ProductShot screen={SCREENS.cellDrives} sizes="(max-width: 760px) 100vw, 540px" />
          <figcaption>
            <strong>Every drive in one workspace.</strong> Which departments
            have configured and published it, and how many have applied.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
