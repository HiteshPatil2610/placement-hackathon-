'use client';

import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Clock } from 'lucide-react';
import { useAlignRight, useControllableValue, useDismiss } from './picker-hooks';

/**
 * TimePicker — a time of day in the Oxford design language (ui-context.md
 * §8.1a), built on the DatePicker's trigger and panel.
 *
 * The value is a 24-hour "HH:MM" string (or "" for none) — the same thing a
 * native `<input type="time">` gives, so it drops in for one. The panel shows
 * the 12-hour clock people actually say: hour, minute (5-minute steps; an
 * off-step saved minute is kept in the list) and AM / PM, plus a few common
 * times as one-click presets.
 *
 * `TimeColumns` is shared with DateTimePicker; the popover behaviour lives
 * in `picker-hooks.ts`, shared by all three pickers.
 */

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTE_STEP = 5;

const pad = (n: number) => String(n).padStart(2, '0');

export function parseHHMM(value: string | null | undefined): { hour: number; minute: number } | null {
  const match = (value ?? '').match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

/** "08:30" → "8:30 AM". */
export function formatHHMM(value: string | null | undefined): string | null {
  const parsed = parseHHMM(value);
  if (!parsed) return null;
  const hour12 = parsed.hour % 12 === 0 ? 12 : parsed.hour % 12;
  return `${hour12}:${pad(parsed.minute)} ${parsed.hour < 12 ? 'AM' : 'PM'}`;
}

function toHHMM(hour12: number, minute: number, pm: boolean): string {
  return `${pad((hour12 % 12) + (pm ? 12 : 0))}:${pad(minute)}`;
}

/** Scroll each column so its selected cell is in view (no animation). */
function useCentreSelected(rootRef: RefObject<HTMLElement | null>, deps: unknown[]) {
  useLayoutEffect(() => {
    rootRef.current?.querySelectorAll<HTMLElement>('.tp-col').forEach((col) => {
      const cell = col.querySelector<HTMLElement>('.tp-cell.selected');
      if (cell) col.scrollTop = cell.offsetTop - col.clientHeight / 2 + cell.clientHeight / 2;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export const DEFAULT_TIME_PRESETS = ['08:00', '08:30', '09:00', '09:30', '10:00'];

export function TimeColumns({
  value,
  onChange,
  presets = DEFAULT_TIME_PRESETS,
  fallback = '09:00',
}: {
  value: string;
  onChange: (value: string) => void;
  presets?: string[];
  /** What the first click starts from when nothing is picked yet. */
  fallback?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const current = parseHHMM(value);
  const base = current ?? parseHHMM(fallback) ?? { hour: 9, minute: 0 };
  const hour12 = base.hour % 12 === 0 ? 12 : base.hour % 12;
  const pm = base.hour >= 12;

  const minutes: number[] = [];
  for (let m = 0; m < 60; m += MINUTE_STEP) minutes.push(m);
  if (current && !minutes.includes(current.minute)) {
    minutes.push(current.minute);
    minutes.sort((a, b) => a - b);
  }

  useCentreSelected(rootRef, [value]);

  const cell = (label: string, selected: boolean, onPick: () => void, ariaLabel: string) => (
    <button
      key={label}
      type="button"
      className={`tp-cell${selected ? ' selected' : ''}`}
      aria-pressed={selected}
      aria-label={ariaLabel}
      onClick={onPick}
    >
      {label}
    </button>
  );

  return (
    <div ref={rootRef}>
      <div className="tp-columns">
        <div>
          <div className="tp-col-label">Hour</div>
          <div className="tp-col" style={{ position: 'relative' }}>
            {HOURS_12.map((h) =>
              cell(String(h), current !== null && h === hour12, () => onChange(toHHMM(h, base.minute, pm)), `${h} o'clock`)
            )}
          </div>
        </div>
        <div>
          <div className="tp-col-label">Min</div>
          <div className="tp-col" style={{ position: 'relative' }}>
            {minutes.map((m) =>
              cell(pad(m), current !== null && m === current.minute, () => onChange(toHHMM(hour12, m, pm)), `${m} minutes`)
            )}
          </div>
        </div>
        <div>
          <div className="tp-col-label">&nbsp;</div>
          <div className="tp-meridiem">
            {cell('AM', current !== null && !pm, () => onChange(toHHMM(hour12, base.minute, false)), 'AM')}
            {cell('PM', current !== null && pm, () => onChange(toHHMM(hour12, base.minute, true)), 'PM')}
          </div>
        </div>
      </div>

      {presets.length > 0 && (
        <div className="tp-presets" aria-label="Common times">
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`tp-preset${preset === value ? ' selected' : ''}`}
              onClick={() => onChange(preset)}
            >
              {formatHHMM(preset)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export interface TimePickerProps {
  id?: string;
  /** "HH:MM" (24-hour) or "". Omit to let the picker own it (see `defaultValue`). */
  value?: string;
  onChange?: (value: string) => void;
  /** Starting value when `value` is not given. */
  defaultValue?: string;
  /** Submits the value with a plain `<form>`. */
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  presets?: string[];
  'aria-label'?: string;
  /** "sm" for filter bars and dense editors. */
  size?: 'md' | 'sm';
}

export default function TimePicker({
  id,
  value: valueProp,
  onChange: onChangeProp,
  defaultValue,
  name,
  placeholder = 'Select time',
  disabled = false,
  presets,
  'aria-label': ariaLabel,
  size = 'md',
}: TimePickerProps) {
  const [value, onChange] = useControllableValue(valueProp, defaultValue, onChangeProp);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(wrapRef, open, close);
  const alignRight = useAlignRight(panelRef, open);

  const display = formatHHMM(value);

  return (
    <div className="dp-wrap" ref={wrapRef}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        id={id}
        type="button"
        className={`dp-trigger${open ? ' open' : ''}${display ? '' : ' placeholder'}${size === 'sm' ? ' dp-trigger-sm' : ''}`}
        onClick={() => !disabled && setOpen((o) => !o)}
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}: ${display ?? placeholder}` : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span>{display ?? placeholder}</span>
        <Clock size={size === 'sm' ? 14 : 16} className="dp-trigger-icon" />
      </button>

      {open && (
        <div
          ref={panelRef}
          className={`dp-panel tp-panel${alignRight ? ' dp-align-right' : ''}`}
          role="dialog"
          aria-label="Pick a time"
        >
          <TimeColumns value={value} onChange={onChange} presets={presets} />
          <div className="dp-footer">
            <button
              type="button"
              className="dp-clear"
              onClick={() => {
                onChange('');
                close();
              }}
            >
              Clear
            </button>
            <button type="button" className="dp-done-btn" onClick={close}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
