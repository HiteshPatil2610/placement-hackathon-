'use client';

import { useEffect, type RefObject } from 'react';
import { STATIC_MOTION_QUERY } from './use-landing-motion';

const SCROLL_KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);

/**
 * Plays a one-shot arrival sequence on `stageRef` and holds the page still
 * until it has finished: once the stage is mostly in view the page glides to
 * centre it, adds `.is-in` (which starts the CSS animation) and swallows
 * wheel / touch / scroll-key input for `durationMs`. Reduced-motion and phone
 * layouts skip the hold and just show the finished state.
 */
export function useSequenceHold(
  stageRef: RefObject<HTMLElement | null>,
  durationMs: number,
  /** What to bring into view (default: the stage). A frame taller than the
   *  window, or one given explicitly, is aligned to the top, not centred. */
  frameRef?: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const staticQuery = window.matchMedia(STATIC_MOTION_QUERY);
    if (staticQuery.matches || !('IntersectionObserver' in window)) {
      stage.classList.add('is-in');
      return;
    }

    const block = (event: Event) => event.preventDefault();
    const blockKeys = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) event.preventDefault();
    };
    let timer = 0;
    const release = () => {
      window.removeEventListener('wheel', block);
      window.removeEventListener('touchmove', block);
      window.removeEventListener('keydown', blockKeys);
    };

    // On a short window the stage may never be 60% visible; ask for less then.
    const needed = Math.min(0.6, (window.innerHeight * 0.85) / Math.max(stage.offsetHeight, 1));

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry.isIntersecting || entry.intersectionRatio < needed - 0.01) return;
        observer.disconnect();
        if (staticQuery.matches) {
          stage.classList.add('is-in');
          return;
        }
        // A menu / footer jump is scrolling past: play, but do not stop it.
        if (document.documentElement.dataset.lpJumping) {
          stage.classList.add('is-in');
          return;
        }
        window.addEventListener('wheel', block, { passive: false });
        window.addEventListener('touchmove', block, { passive: false });
        window.addEventListener('keydown', blockKeys);
        const frame = frameRef?.current ?? stage;
        const rect = frame.getBoundingClientRect();
        const topAligned = frame !== stage || rect.height > window.innerHeight;
        window.scrollTo({
          top: topAligned
            ? window.scrollY + rect.top
            : window.scrollY + rect.top + rect.height / 2 - window.innerHeight / 2,
          behavior: 'smooth',
        });
        stage.classList.add('is-in');
        timer = window.setTimeout(release, durationMs);
      },
      { threshold: [needed] }
    );
    observer.observe(stage);
    const onModeChange = () => {
      if (!staticQuery.matches) return;
      observer.disconnect();
      window.clearTimeout(timer);
      release();
      stage.classList.add('is-in');
    };
    staticQuery.addEventListener('change', onModeChange);

    return () => {
      observer.disconnect();
      staticQuery.removeEventListener('change', onModeChange);
      window.clearTimeout(timer);
      release();
    };
  }, [stageRef, durationMs, frameRef]);
}
