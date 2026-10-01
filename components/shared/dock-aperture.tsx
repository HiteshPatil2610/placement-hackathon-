'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CAPSULE_LEFT,
  CAPSULE_SPRING,
  DOCK,
  HIDE_GRACE_MS,
  capsuleFits,
  capsuleWidthFor,
  capsuleTopFor,
  centreInside,
  trackOffset,
} from './dock-geometry';
import { createSpringDriver, type SpringDriver } from './spring-driver';

/**
 * The collapsed rail's single floating label capsule (ui-context.md §1.4a).
 *
 * One rigid capsule (fixed width, height and radius for every label) glides
 * vertically on a spring between dock triggers. Inside it, a clipped track
 * holds every label at its own trigger's row and moves by the exact negative
 * of the capsule's live top — one spring value, two writes — so the text
 * stands still while the window passes over it.
 *
 * Purely decorative: `aria-hidden`, no pointer capture. Every trigger keeps
 * its own accessible name. Spring frames write styles directly; React state
 * changes only on discrete events (measure, show, hide).
 */

export interface DockItem {
  /** Stable identity: the href, or an explicit endpoint id. */
  id: string;
  label: string;
}

interface Row extends DockItem {
  top: number;
}

interface Options {
  items: DockItem[];
  /** Off while expanded, while the account menu is open, or before mount. */
  enabled: boolean;
  /** The scrollable middle of the rail; rows outside it are never revealed. */
  scrollerRef: React.RefObject<HTMLElement | null>;
  /** Extra live gate, e.g. "the rail has finished collapsing". */
  canShow?: () => boolean;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useDockAperture({ items, enabled, scrollerRef, canShow }: Options) {
  const triggers = useRef(new Map<string, HTMLElement>());
  const capsuleRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const spring = useRef<SpringDriver | null>(null);
  const hoverId = useRef<string | null>(null);
  const focusId = useRef<string | null>(null);
  const shownId = useRef<string | null>(null);
  const visible = useRef(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frame = useRef(0);
  const enabledRef = useRef(enabled);
  // This role's fixed width, measured from its own labels (see below).
  const widthRef = useRef<number>(DOCK.capsuleWidth);
  const [rows, setRows] = useState<Row[]>([]);
  const [mounted, setMounted] = useState(false);

  const labels = useMemo(() => new Map(items.map((item) => [item.id, item.label])), [items]);

  /**
   * Fix the capsule's width for this role: its longest label in the real font
   * (13px / 500, the row style) plus padding and border. Measured once per
   * label set, and again when web fonts finish loading — never per hover, so
   * every label in this role's dock shares one rigid shape.
   */
  useEffect(() => {
    if (!mounted) return;
    const capsule = capsuleRef.current;
    if (!capsule) return;
    let cancelled = false;
    const fix = () => {
      if (cancelled || !capsuleRef.current) return;
      const context = document.createElement('canvas').getContext('2d');
      if (!context) return;
      context.font = `500 13px ${getComputedStyle(capsuleRef.current).fontFamily}`;
      const width = capsuleWidthFor([...labels.values()].map((label) => context.measureText(label).width));
      widthRef.current = width;
      capsuleRef.current.style.width = `${width}px`;
    };
    fix();
    document.fonts?.ready.then(fix).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mounted, labels]);

  useEffect(() => {
    setMounted(true);
    spring.current = createSpringDriver(
      CAPSULE_SPRING,
      0,
      (top) => {
        // The aperture invariant: one value, the track moves by its negative.
        if (capsuleRef.current) capsuleRef.current.style.top = `${top}px`;
        if (trackRef.current) trackRef.current.style.transform = `translate3d(0, ${trackOffset(top)}px, 0)`;
      },
      prefersReducedMotion
    );
    return () => {
      spring.current?.stop();
      if (hideTimer.current) clearTimeout(hideTimer.current);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  /** Measure every registered trigger once; returns the rows by id. */
  const measure = useCallback((): Map<string, Row> => {
    const scroller = scrollerRef.current?.getBoundingClientRect();
    const next: Row[] = [];
    for (const [id, el] of triggers.current) {
      const label = labels.get(id);
      if (!label || !el.isConnected) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height === 0) continue;
      // A middle row whose trigger has scrolled out is omitted, so it can
      // never appear while the capsule passes near an endpoint.
      if (scroller && scrollerRef.current?.contains(el) && !centreInside(rect, scroller)) continue;
      next.push({ id, label, top: capsuleTopFor(rect) });
    }
    setRows((previous) =>
      previous.length === next.length &&
      previous.every((row, i) => row.id === next[i].id && Math.abs(row.top - next[i].top) < 0.25)
        ? previous
        : next
    );
    return new Map(next.map((row) => [row.id, row]));
  }, [labels, scrollerRef]);

  const setVisible = (on: boolean) => {
    visible.current = on;
    if (capsuleRef.current) capsuleRef.current.dataset.visible = on ? 'true' : 'false';
  };

  const hideNow = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
    shownId.current = null;
    setVisible(false);
  }, []);

  /** Show the label for `id`: jump on first reveal, glide when already shown. */
  const showFor = useCallback(
    (id: string) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = null;
      if (!enabledRef.current || !capsuleFits(window.innerWidth, widthRef.current) || (canShow && !canShow())) return hideNow();
      const target = measure().get(id);
      if (!target) return hideNow();
      if (!visible.current) spring.current?.jump(target.top);
      else spring.current?.set(target.top);
      shownId.current = id;
      setVisible(true);
    },
    [canShow, hideNow, measure]
  );

  /** Keyboard focus owns visibility over incidental hover. */
  const update = useCallback(() => {
    const id = focusId.current ?? hoverId.current;
    if (id) return showFor(id);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    // A short grace so crossing a group separator doesn't flicker it off.
    hideTimer.current = setTimeout(hideNow, HIDE_GRACE_MS);
  }, [hideNow, showFor]);

  const reset = useCallback(() => {
    hoverId.current = null;
    focusId.current = null;
    hideNow();
  }, [hideNow]);

  useEffect(() => {
    enabledRef.current = enabled;
    if (!enabled) reset();
  }, [enabled, reset]);

  /** Scroll, resize, font load: re-anchor the shown label directly (no chase). */
  const reanchor = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (!visible.current || !shownId.current) return;
      if (!capsuleFits(window.innerWidth, widthRef.current)) return hideNow();
      const target = measure().get(shownId.current);
      if (!target) return hideNow();
      spring.current?.jump(target.top);
    });
  }, [hideNow, measure]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    scroller?.addEventListener('scroll', reanchor, { passive: true });
    window.addEventListener('resize', reanchor);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(reanchor) : null;
    if (scroller) observer?.observe(scroller);
    document.fonts?.ready.then(reanchor).catch(() => {});
    return () => {
      scroller?.removeEventListener('scroll', reanchor);
      window.removeEventListener('resize', reanchor);
      observer?.disconnect();
    };
  }, [reanchor, scrollerRef]);

  /** Props for one collapsed trigger: registration plus hover/focus wiring. */
  const triggerProps = useCallback(
    (id: string) => ({
      ref: (el: HTMLElement | null) => {
        if (el) triggers.current.set(id, el);
        else triggers.current.delete(id);
      },
      onPointerEnter: (e: React.PointerEvent) => {
        // Touch and pen never depend on hover; a tap just navigates.
        if (e.pointerType !== 'mouse') return;
        hoverId.current = id;
        update();
      },
      onPointerLeave: (e: React.PointerEvent) => {
        if (e.pointerType !== 'mouse') return;
        if (hoverId.current === id) hoverId.current = null;
        update();
      },
      onFocus: (e: React.FocusEvent<HTMLElement>) => {
        // Only keyboard focus: a mouse click must not pin the label open.
        if (!e.currentTarget.matches(':focus-visible')) return;
        focusId.current = id;
        update();
      },
      onBlur: () => {
        if (focusId.current === id) focusId.current = null;
        update();
      },
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') reset();
      },
    }),
    [reset, update]
  );

  const aperture =
    mounted &&
    createPortal(
      <div
        ref={capsuleRef}
        className="dock-capsule"
        data-visible="false"
        aria-hidden="true"
        style={{ left: CAPSULE_LEFT }}
      >
        <div ref={trackRef} className="dock-capsule__track">
          {rows.map((row) => (
            <div key={row.id} className="dock-capsule__row" style={{ top: row.top }}>
              {row.label}
            </div>
          ))}
        </div>
      </div>,
      document.body
    );

  return { triggerProps, aperture, reset };
}
