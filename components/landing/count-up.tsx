'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Counts a statistic up from zero the first time it scrolls into view.
 * `value` is the final text ("92%", "04", "78"): leading digits animate,
 * zero-padding and any suffix are kept, and the server render (and any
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

  const [shown, setShown] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !match) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window)
    ) {
      return;
    }

    const format = (n: number) => String(n).padStart(width, '0') + suffix;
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

    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
    // The value is a fixed literal per stat; re-running on change is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration]);

  return (
    <span ref={ref} aria-label={value} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {shown}
    </span>
  );
}
