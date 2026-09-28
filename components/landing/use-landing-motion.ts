'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Scroll motion for the landing page, all driven from one rAF-throttled
 * scroll listener that only writes CSS custom properties — the styles in
 * `app/globals.css` (`.landing-page-wrapper`) turn them into movement:
 *
 * - `--sy` on the root: page scroll in px (hero parallax).
 * - `--progress` on the root: 0–1 scroll progress (gold top line).
 * - `--py` on each `[data-parallax]` element: its distance from the
 *   viewport centre × the element's speed (e.g. `data-parallax="0.15"`).
 * - `.is-scrolled` on the root once the page leaves the top (navbar).
 * - `.is-in` on each `[data-reveal]` element when it enters the viewport.
 *
 * Under `prefers-reduced-motion` nothing moves: reveals show at once and
 * the parallax properties are never written.
 */
export function useLandingMotion(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const revealables = Array.from(
      root.querySelectorAll<HTMLElement>('[data-reveal]')
    );
    let observer: IntersectionObserver | null = null;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      revealables.forEach((el) => el.classList.add('is-in'));
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-in');
              observer?.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
      );
      revealables.forEach((el) => observer?.observe(el));
    }

    const parallaxItems = Array.from(
      root.querySelectorAll<HTMLElement>('[data-parallax]')
    );

    let frame = 0;

    function update() {
      frame = 0;
      const y = window.scrollY;
      const viewport = window.innerHeight;
      const max = document.documentElement.scrollHeight - viewport;

      root!.style.setProperty('--progress', String(max > 0 ? Math.min(y / max, 1) : 0));
      root!.classList.toggle('is-scrolled', y > 8);

      if (reduceMotion) return;

      root!.style.setProperty('--sy', String(y));
      for (const el of parallaxItems) {
        const speed = Number(el.dataset.parallax) || 0;
        const rect = el.getBoundingClientRect();
        // Skip elements well off screen — they cannot be seen moving.
        if (rect.bottom < -viewport || rect.top > viewport * 2) continue;
        const fromCentre = rect.top + rect.height / 2 - viewport / 2;
        el.style.setProperty('--py', (fromCentre * speed).toFixed(1));
      }
    }

    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [rootRef]);
}
