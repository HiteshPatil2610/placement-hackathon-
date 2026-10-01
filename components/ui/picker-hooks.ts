'use client';

import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';

/**
 * Behaviour shared by the design-system pickers (DatePicker, TimePicker,
 * DateTimePicker): how the panel closes, which way it opens, and whether the
 * value is owned by the caller or by the picker.
 */

/** Close on an outside click or Escape. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') close();
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, close]);
}

/** Open the panel leftwards when it would run past the right edge of the window. */
export function useAlignRight(panelRef: RefObject<HTMLElement | null>, open: boolean): boolean {
  const [alignRight, setAlignRight] = useState(false);
  useLayoutEffect(() => {
    if (!open) {
      setAlignRight(false);
      return;
    }
    const panel = panelRef.current;
    if (panel && panel.getBoundingClientRect().right > window.innerWidth - 8) setAlignRight(true);
  }, [panelRef, open]);
  return alignRight;
}

/**
 * A picker's value: the caller's (`value` + `onChange`), or its own, started
 * from `defaultValue` — for a plain `<form>` that reads it through `name`.
 */
export function useControllableValue(
  value: string | undefined,
  defaultValue: string | undefined,
  onChange: ((value: string) => void) | undefined
): [string, (value: string) => void] {
  const [own, setOwn] = useState(defaultValue ?? '');
  const controlled = value !== undefined;
  return [
    controlled ? value : own,
    (next: string) => {
      if (!controlled) setOwn(next);
      onChange?.(next);
    },
  ];
}
