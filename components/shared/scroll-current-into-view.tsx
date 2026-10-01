'use client';

import { useEffect, useRef } from 'react';

/**
 * Keeps the current link (`aria-current`) of a horizontally scrolling strip
 * in view — on a phone the active section of a long strip can otherwise sit
 * off to the right where nobody sees it. Renders an invisible marker inside
 * the strip and scrolls only that strip, never the page.
 */
export default function ScrollCurrentIntoView() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const strip = marker.current?.parentElement;
    const current = strip?.querySelector<HTMLElement>('[aria-current]');
    if (!strip || !current || strip.scrollWidth <= strip.clientWidth) return;
    const stripBox = strip.getBoundingClientRect();
    const linkBox = current.getBoundingClientRect();
    const offset = linkBox.left - stripBox.left + strip.scrollLeft;
    strip.scrollLeft = Math.max(0, offset - (strip.clientWidth - linkBox.width) / 2);
  });

  return <span ref={marker} hidden />;
}
