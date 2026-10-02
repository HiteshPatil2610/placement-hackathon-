'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Scroll motion for the landing page, all driven from one rAF-throttled
 * scroll listener that only writes CSS custom properties, attributes and
 * classes — the styles in `landing.css` turn them into movement:
 *
 * - `--progress` on the root: 0–1 page progress (gold top line).
 * - `.is-scrolled` on the root once the page leaves the top (navbar).
 * - `.is-in` on each `[data-reveal]` element when it enters the viewport
 *   (once). Sequenced scenes hang their own delays off it.
 * - `--py` on each `[data-parallax]` element: distance from the viewport
 *   centre × its speed.
 * - `--p` (0–1) and `data-step` on each `[data-scene]`: how far the pinned
 *   scene has been scrolled through, and which of its `data-steps` states is
 *   showing. The scene's sticky child stays put while these change.
 * - `.is-active` on the `[data-chapter-link]` whose `[data-chapter]` section
 *   holds the middle of the viewport, and `data-chapter` on the root (the
 *   background layer reads it).
 *
 * Static mode — `prefers-reduced-motion` or a narrow screen — shows every
 * scene in its final state and never writes parallax: the story is told by
 * the content, stacked, not by the scroll position.
 *
 * Pass mode — a `[data-scene]` with `data-scene-pass="<selector>"` whose
 * sticky stage is not pinned at the current width (the layout stacked it).
 * Its steps then follow that element passing into view instead (see
 * `passProgress`), so the scene still plays on small screens. Only reduced
 * motion stops it.
 */
export const STATIC_MOTION_QUERY =
  '(prefers-reduced-motion: reduce), (max-width: 980px), (max-height: 600px)';

export function useLandingMotion(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const staticQuery = window.matchMedia(STATIC_MOTION_QUERY);
    const reducedMotionQuery = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    );

    const revealables = Array.from(
      root.querySelectorAll<HTMLElement>('[data-reveal]')
    );
    let observer: IntersectionObserver | null = null;

    if (reducedMotionQuery.matches || !('IntersectionObserver' in window)) {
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
        { threshold: 0.18, rootMargin: '0px 0px -8% 0px' }
      );
      revealables.forEach((el) => observer?.observe(el));
    }

    const parallaxItems = Array.from(
      root.querySelectorAll<HTMLElement>('[data-parallax]')
    );
    const scenes = Array.from(
      root.querySelectorAll<HTMLElement>('[data-scene]')
    );
    const chapters = Array.from(
      root.querySelectorAll<HTMLElement>('[data-chapter]')
    );
    const navCovers = Array.from(
      root.querySelectorAll<HTMLElement>('[data-hide-nav]')
    );
    const chapterLinks = Array.from(
      root.querySelectorAll<HTMLElement>('[data-chapter-link]')
    );

    const stepsOf = (scene: HTMLElement) =>
      Math.max(1, Number(scene.dataset.steps) || 1);

    function setScene(scene: HTMLElement, progress: number) {
      const steps = stepsOf(scene);
      const step = String(Math.min(steps - 1, Math.floor(progress * steps)));
      const p = progress.toFixed(3);
      if (scene.style.getPropertyValue('--p') !== p) {
        scene.style.setProperty('--p', p);
      }
      if (scene.dataset.step !== step) scene.dataset.step = step;
    }

    function settleStatic() {
      scenes.forEach((scene) => setScene(scene, 1));
      parallaxItems.forEach((el) => el.style.removeProperty('--py'));
    }

    // Which scenes are pinned right now depends on the layout at this width,
    // so it is read on load and resize, never per scroll frame.
    const pinned = new Map<HTMLElement, boolean>();
    function readPinned() {
      for (const scene of scenes) {
        const stage = scene.querySelector<HTMLElement>('.lp-sticky');
        pinned.set(scene, !!stage && getComputedStyle(stage).position === 'sticky');
      }
    }

    /** The element driving a scene in pass mode, or null when it pins. */
    function passAnchor(scene: HTMLElement): HTMLElement | null {
      const selector = scene.dataset.scenePass;
      if (!selector || pinned.get(scene)) return null;
      return scene.querySelector<HTMLElement>(selector);
    }

    /**
     * 0 as the anchor's top rises past 85% of the window, 1 once its bottom
     * has too — so a card finishes as it comes fully into view, and a long
     * list steps as it is read. Short anchors get at least half a window of
     * travel, so their steps do not flash by.
     */
    function passProgress(anchor: HTMLElement, viewport: number) {
      const rect = anchor.getBoundingClientRect();
      const line = viewport * 0.85;
      const travel = Math.max(rect.height, viewport * 0.5);
      return Math.min(Math.max((line - rect.top) / travel, 0), 1);
    }

    let activeChapter = '';
    let frame = 0;

    function update() {
      frame = 0;
      const y = window.scrollY;
      const viewport = window.innerHeight;
      const max = document.documentElement.scrollHeight - viewport;

      root!.style.setProperty(
        '--progress',
        String(max > 0 ? Math.min(y / max, 1) : 0)
      );
      root!.classList.toggle('is-scrolled', y > 8);

      // Sections marked `data-hide-nav` take the whole top of the screen: the
      // navbar slides away while one covers it and returns once it has passed.
      const navBottom = root!.querySelector<HTMLElement>('.lp-nav')?.offsetHeight ?? 0;
      let navHidden = false;
      for (const section of navCovers) {
        const rect = section.getBoundingClientRect();
        if (rect.top <= navBottom && rect.bottom > navBottom) navHidden = true;
      }
      root!.classList.toggle('nav-hidden', navHidden);

      const middle = viewport / 2;
      let current = '';
      for (const section of chapters) {
        const rect = section.getBoundingClientRect();
        if (rect.top <= middle && rect.bottom > middle) {
          current = section.dataset.chapter ?? '';
        }
      }
      if (current !== activeChapter) {
        activeChapter = current;
        // The background's colour washes move with the story.
        root!.dataset.chapter = current || 'product';
        for (const link of chapterLinks) {
          link.classList.toggle(
            'is-active',
            link.dataset.chapterLink === current
          );
        }
      }

      if (reducedMotionQuery.matches) return;
      const isStatic = staticQuery.matches;

      for (const scene of scenes) {
        const rect = scene.getBoundingClientRect();
        // Only scenes near the viewport can be seen changing.
        if (rect.bottom < -viewport || rect.top > viewport * 2) continue;
        const anchor = passAnchor(scene);
        if (anchor) {
          setScene(scene, passProgress(anchor, viewport));
          continue;
        }
        if (isStatic) continue;
        const travel = rect.height - viewport;
        const progress =
          travel > 0 ? Math.min(Math.max(-rect.top / travel, 0), 1) : 1;
        setScene(scene, progress);
      }

      if (isStatic) return;

      for (const el of parallaxItems) {
        const speed = Number(el.dataset.parallax) || 0;
        const rect = el.getBoundingClientRect();
        if (rect.bottom < -viewport || rect.top > viewport * 2) continue;
        const fromCentre = rect.top + rect.height / 2 - viewport / 2;
        el.style.setProperty('--py', (fromCentre * speed).toFixed(1));
      }
    }

    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function onResize() {
      readPinned();
      onScroll();
    }

    function onModeChange() {
      readPinned();
      if (staticQuery.matches) settleStatic();
      if (reducedMotionQuery.matches) {
        revealables.forEach((el) => el.classList.add('is-in'));
      }
      onScroll();
    }

    readPinned();
    if (staticQuery.matches) settleStatic();
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    staticQuery.addEventListener('change', onModeChange);
    reducedMotionQuery.addEventListener('change', onModeChange);

    return () => {
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      staticQuery.removeEventListener('change', onModeChange);
      reducedMotionQuery.removeEventListener('change', onModeChange);
    };
  }, [rootRef]);
}
