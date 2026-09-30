import type { CSSProperties } from 'react';
import { Check } from 'lucide-react';
import ProductShot from '../product-shot';
import { LIFECYCLE, SCREENS } from '../landing-content';
import { ChapterMark } from '../chapter-art';

/** Each screen once, with the stages it illustrates (`s0 s1 …`). */
const STAGE_SCREENS = Array.from(new Set(LIFECYCLE.map((stage) => stage.screen))).map((key) => ({
  key,
  on: LIFECYCLE.flatMap((stage, index) => (stage.screen === key ? [`s${index}`] : [])).join(' '),
}));

/** What each screen shows, for the phone gallery. */
const SHOT_NOTES: Partial<Record<string, [string, string]>> = {
  cellPostDrive: ['Post once.', 'The placement cell enters the drive a single time.'],
  cellDriveApplications: ['Track applicants.', 'Every applicant, stage and status in one table.'],
  cellReports: ['See the outcome.', 'Placements by department, as they are recorded.'],
};

/**
 * Section 12 — pinned. The whole lifecycle stays in view; the active stage
 * expands with its explanation and the real screen it happens on, earlier
 * stages stay ticked, later ones wait subdued, and the connector advances.
 */
export default function LifecycleScene() {
  return (
    <section
      className="lp-scene lp-lifecycle"
      data-scene
      data-steps={LIFECYCLE.length}
      aria-labelledby="lifecycle-title"
    >
      <div className="lp-sticky lp-art-host">
        <ChapterMark number="04" label="How it works" />
        <div className="lp-scene-head">
          <p className="lp-eyebrow">Drive management</p>
          <h2 id="lifecycle-title" className="lp-h2">
            Every drive, from first notice to final offer.
          </h2>
        </div>

        <div className="lp-rail-steps">
          <span className="lp-rail-line" aria-hidden>
            <span className="lp-rail-fill" />
          </span>
          <ol>
          {LIFECYCLE.map((stage, index) => (
            <li key={stage.title} className="lp-stage" data-stage={index} style={{ '--i': index } as CSSProperties}>
              <span className="lp-stage-dot" aria-hidden>
                <Check size={11} className="lp-stage-tick" />
                <span className="lp-stage-num">{index + 1}</span>
              </span>
              <span className="lp-stage-title">{stage.title}</span>
              <span className="lp-stage-who">{stage.who}</span>
            </li>
          ))}
          </ol>
        </div>

        <div className="lp-lifecycle-body">
          <div className="lp-lifecycle-text">
            {LIFECYCLE.map((stage, index) => (
              <div key={stage.title} className="lp-stage-copy" data-at={index}>
                <span className="lp-stage-count">
                  {String(index + 1).padStart(2, '0')} / {String(LIFECYCLE.length).padStart(2, '0')} · {stage.who}
                </span>
                <h3>{stage.title}</h3>
                <p>{stage.body}</p>
              </div>
            ))}
          </div>

          <div className="lp-lifecycle-shots">
            {STAGE_SCREENS.map((item) => (
              <div
                key={item.key}
                className="lp-lifecycle-shot"
                data-on={item.on}
                // Screens already pictured earlier on the page are skipped on phones.
                data-dup={SHOT_NOTES[item.key] ? undefined : ''}
              >
                <ProductShot screen={SCREENS[item.key]} sizes="(max-width: 760px) 100vw, 720px" />
                {SHOT_NOTES[item.key] && (
                  <p className="lp-shot-note">
                    <strong>{SHOT_NOTES[item.key]![0]}</strong> {SHOT_NOTES[item.key]![1]}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
