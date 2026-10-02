'use client';

import { useEffect, useRef, useState } from 'react';
import { STATIC_MOTION_QUERY } from './use-landing-motion';

/**
 * Counts a statistic up from zero the first time it scrolls into view.
 * `value` is the final text ("92%", "04", "1240"): leading digits animate,
 * zero-padding, thousands grouping and any suffix are kept, and the server render (and any
 * reduced-motion visitor) simply sees the final text.
 */
export default function CountUp({
  value,
  duration = 1400,
}: {
  value: string;
  duration?: number;
}) {
  const match = /^(\d+)(.*)$/.exec(value);
  const target = match ? Number(match[1]) : 0;
  const width = match ? match[1].length : 0;
  const suffix = match ? match[2] : '';
  // "04" keeps its zero-padding; "1240" is grouped as "1,240".
  const padded = match ? match[1].startsWith('0') && match[1].length > 1 : false;
  const format = (n: number) =>
    (padded ? String(n).padStart(width, '0') : n.toLocaleString('en-IN')) + suffix;
  const finalText = match ? format(target) : value;

  const [shown, setShown] = useState(finalText);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !match) return;
    const staticQuery = window.matchMedia(STATIC_MOTION_QUERY);
    if (staticQuery.matches || !('IntersectionObserver' in window)) {
      return;
    }

    setShown(format(0));

    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min((now - start) / duration, 1);
          // Ease-out expo: quick start, long quiet settle.
          const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
          setShown(format(Math.round(target * eased)));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.35 }
    );
    observer.observe(el);
    const onModeChange = () => {
      if (!staticQuery.matches) return;
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      setShown(finalText);
    };
    staticQuery.addEventListener('change', onModeChange);

    return () => {
      observer.disconnect();
      staticQuery.removeEventListener('change', onModeChange);
      if (frame) cancelAnimationFrame(frame);
    };
    // The value is a fixed literal per stat; re-running on change is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration]);

  return (
    <span ref={ref} aria-label={finalText} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {shown}
    </span>
  );
}
