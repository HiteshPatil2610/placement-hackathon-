'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown } from 'lucide-react';
import { LIFECYCLE } from '../landing-content';
import StageArt from '../stage-art';
import { STATIC_MOTION_QUERY } from '../use-landing-motion';

const COUNT = LIFECYCLE.length;
const two = (n: number) => String(n).padStart(2, '0');

/**
 * Section 12 — Chapter 04 as a horizontal story. On desktop the section pins
 * and ordinary downward scrolling carries the seven stage cards from right to
 * left (the motion hook writes `--p`; the track follows it continuously, so
 * nothing locks the wheel). Previous / Next and the progress steps jump
 * straight to a stage. Phones and reduced motion get a vertical numbered
 * timeline; tapping a stage opens its screenshot and detail.
 *
 * One stage, one message, one visual: each card carries an illustration of
 * the product drawn for that stage (`stage-art.tsx`).
 */
export default function LifecycleScene() {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [isStatic, setIsStatic] = useState(false);
  const [open, setOpen] = useState<number | null>(0);
  /** Which control to focus once a button-driven move has landed. */
  const focusAfter = useRef<'prev' | 'next' | null>(null);

  // The motion hook owns `data-step`; mirror it into React for the counter,
  // `aria-current`, and which card is interactive.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const read = () => setActive(Math.min(COUNT - 1, Number(section.dataset.step) || 0));
    read();
    const observer = new MutationObserver(read);
    observer.observe(section, { attributes: true, attributeFilter: ['data-step'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const query = window.matchMedia(STATIC_MOTION_QUERY);
    const sync = () => setIsStatic(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  // Off-stage cards are out of the tab order on desktop (React 18 has no
  // `inert` prop). A button press hands focus to the card it moved to.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    section.querySelectorAll<HTMLElement>('[data-card]').forEach((card, index) => {
      card.inert = !isStatic && index !== active;
    });
    const want = focusAfter.current;
    if (want && !isStatic) {
      focusAfter.current = null;
      const card = section.querySelector<HTMLElement>(`[data-card="${active}"]`);
      const button =
        card?.querySelector<HTMLElement>(`[data-go="${want}"]:not(:disabled)`) ??
        card?.querySelector<HTMLElement>('[data-go]:not(:disabled)');
      button?.focus({ preventScroll: true });
    }
  }, [active, isStatic]);

  /** Scroll the page to the point where stage `index` is the centred card. */
  const goTo = useCallback((index: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const travel = section.offsetHeight - window.innerHeight;
    const top = window.scrollY + section.getBoundingClientRect().top + travel * ((index + 0.5) / COUNT);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startY = window.scrollY;
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    // Same safety net as the chapter links: never leave a button doing nothing.
    window.setTimeout(() => {
      if (Math.abs(window.scrollY - startY) < 2 && Math.abs(top - startY) > 2) {
        window.scrollTo({ top, behavior: 'auto' });
      }
    }, 450);
  }, []);

  const step = (direction: 'prev' | 'next') => {
    focusAfter.current = direction;
    goTo(active + (direction === 'next' ? 1 : -1));
  };

  const onward = () => {
    const next = document.getElementById('connected');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!next) return;
    const startY = window.scrollY;
    next.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => {
      if (Math.abs(window.scrollY - startY) < 2) next.scrollIntoView({ behavior: 'auto', block: 'start' });
    }, 450);
    next.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  };

  return (
    <section
      ref={sectionRef}
      className="lp-scene lp-lifecycle lc"
      data-scene
      data-steps={COUNT}
      data-scene-pass=".lc-track"
      aria-labelledby="lifecycle-title"
    >
      <div className="lp-sticky lc-sticky">
        <div className="lc-head">
          <p className="lc-chapter">
            <span className="lc-chapter-num" aria-hidden>
              04
            </span>
            <span>How it works</span>
          </p>
          <p className="lc-counter" aria-live="polite">
            <span className="sr-only">Stage </span>
            <strong>{two(active + 1)}</strong> / {two(COUNT)}
          </p>
          <h2 id="lifecycle-title" className="lp-h2">
            Every drive, from first notice to final offer.
          </h2>
        </div>

        {/* Progress: every stage is a button; done = tick, current = navy. */}
        <ol className="lc-steps" style={{ '--n': COUNT } as CSSProperties}>
          {LIFECYCLE.map((stage, index) => (
            <li
              key={stage.title}
              className="lc-step"
              data-state={index < active ? 'done' : index === active ? 'current' : 'todo'}
            >
              <button
                type="button"
                onClick={() => goTo(index)}
                aria-current={index === active ? 'step' : undefined}
                aria-label={`Stage ${index + 1} of ${COUNT}: ${stage.title}`}
              >
                <span className="lc-step-dot" aria-hidden>
                  {index < active ? <Check size={13} /> : index + 1}
                </span>
                <span className="lc-step-name">{stage.title}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="lc-viewport">
          <ol className="lc-track">
            {LIFECYCLE.map((stage, index) => {
              const last = index === COUNT - 1;
              const expanded = open === index;
              return (
                <li
                  key={stage.title}
                  className="lc-card"
                  data-card={index}
                  data-active={index === active || undefined}
                  data-open={expanded || undefined}
                >
                  <div className="lc-copy">
                    <p className="lc-kicker">
                      <span className="lc-num">{two(index + 1)}</span>
                      <span className="lc-who">{stage.who}</span>
                    </p>
                    <h3>{stage.title}</h3>
                    <p className="lc-message">{stage.message}</p>
                    <p className="lc-detail">{stage.body}</p>

                    {/* Phones: open the screenshot and the detail. */}
                    <button
                      type="button"
                      className="lc-toggle"
                      aria-expanded={expanded}
                      aria-controls={`lc-more-${index}`}
                      onClick={() => setOpen(expanded ? null : index)}
                    >
                      {expanded ? 'Hide the picture' : 'See how it looks'}
                      <ChevronDown size={16} aria-hidden />
                    </button>

                    <div className="lc-nav">
                      <button
                        type="button"
                        className="lc-btn"
                        data-go="prev"
                        disabled={index === 0}
                        onClick={() => step('prev')}
                      >
                        <ArrowLeft size={16} aria-hidden /> Previous
                      </button>
                      {last ? (
                        <button type="button" className="lc-btn lc-btn-primary" data-go="next" onClick={onward}>
                          See how it all connects <ArrowRight size={16} aria-hidden />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="lc-btn lc-btn-primary"
                          data-go="next"
                          onClick={() => step('next')}
                        >
                          Next <ArrowRight size={16} aria-hidden />
                        </button>
                      )}
                    </div>
                  </div>

                  <figure className="lc-visual" id={`lc-more-${index}`}>
                    <StageArt index={index} />
                    <figcaption>{stage.visual} · illustrative</figcaption>
                  </figure>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
