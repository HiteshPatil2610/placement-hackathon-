'use client';

import { useRef, type CSSProperties } from 'react';
import { Bell } from 'lucide-react';
import ProductShot from '../product-shot';
import { NOTIFICATIONS, SCREENS } from '../landing-content';
import { useSequenceHold } from '../use-sequence-hold';

/** Last animation: the fold card pops in at 5.1s and takes 0.6s, plus a beat. */
const SEQUENCE_MS = 5900;

/**
 * Section 09 — plays once on arrival. Notifications arrive like real ones:
 * each slides in and settles, the stack shifts up, the newest takes focus,
 * then the stack folds into CampusHire itself.
 */
export default function UpdatesSection() {
  const stageRef = useRef<HTMLDivElement>(null);
  useSequenceHold(stageRef, SEQUENCE_MS);

  return (
    <section className="lp-block lp-updates" aria-labelledby="updates-title">
      <div className="lp-split lp-split-reverse">
        <div className="lp-split-copy" data-reveal>
          <p className="lp-eyebrow">Never miss an update</p>
          <h2 id="updates-title" className="lp-h2">
            The next step finds you.
          </h2>
          <p className="lp-lede">
            New eligible drives, closing deadlines, shortlists and interview
            slots arrive in-app — to exactly the students they concern, ranked
            by what needs you first.
          </p>
          <ul className="sr-only">
            {NOTIFICATIONS.map((note) => (
              <li key={note.title}>
                {note.title} — {note.meta}
              </li>
            ))}
          </ul>
        </div>

        <div className="lp-updates-stage" ref={stageRef}>
          <ProductShot screen={SCREENS.studentNotifications} className="lp-updates-shot" />

          <div className="lp-stack" aria-hidden>
            {NOTIFICATIONS.map((note, index) => (
              <div key={note.title} className="lp-note" style={{ '--i': index } as CSSProperties}>
                <span className="lp-note-icon">
                  <Bell size={13} />
                </span>
                <span>
                  <strong>{note.title}</strong>
                  <span className="lp-panel-meta">{note.meta}</span>
                </span>
                <span className="lp-note-dot" />
              </div>
            ))}
          </div>

          <div className="lp-stack-fold" aria-hidden>
            <span className="brand-dot" />
            <span>
              <strong>CampusHire</strong>
              <span className="lp-panel-meta">Your placement command center.</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
