'use client';

import { useCallback, useRef, useState } from 'react';
import { CalendarClock, ChevronLeft, ChevronRight } from 'lucide-react';
import { TimeColumns, formatHHMM } from './time-picker';
import { useAlignRight, useControllableValue, useDismiss } from './picker-hooks';

/**
 * DateTimePicker — a day and a time together, in the Oxford design language
 * (ui-context.md §8.1a): the DatePicker's calendar on the left, the
 * TimePicker's columns on the right (stacked on a phone).
 *
 * The value is a `datetime-local` string ("2026-10-06T15:00", or "") — the
 * same thing `<input type="datetime-local">` gives, so it drops in for one.
 * It is a wall-clock value with no timezone; the caller decides what zone it
 * means (the drive forms read it as India time).
 *
 * Picking a day keeps the chosen time; the first time a day is picked with no
 * time yet, it starts at `defaultTime`.
 */

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number) => String(n).padStart(2, '0');

interface Parts {
  year: number;
  month: number; // 0-11
  day: number;
  time: string; // "HH:MM"
}

function parse(value: string): Parts | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})$/);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]), time: match[4] };
}

function compose(year: number, month: number, day: number, time: string): string {
  return `${year}-${pad(month + 1)}-${pad(day)}T${time}`;
}

/** Weekday of a calendar date, independent of the browser's timezone. */
const weekday = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day)).getUTCDay();

function display(parts: Parts): string {
  const date = `${WEEKDAYS[weekday(parts.year, parts.month, parts.day)]}, ${parts.day} ${MONTHS[parts.month].slice(0, 3)} ${parts.year}`;
  return `${date} · ${formatHHMM(parts.time)}`;
}

export interface DateTimePickerProps {
  id?: string;
  /** "YYYY-MM-DDTHH:MM" or "". Omit to let the picker own it (see `defaultValue`). */
  value?: string;
  onChange?: (value: string) => void;
  /** Starting value when `value` is not given. */
  defaultValue?: string;
  /** Submits the value with a plain `<form>`. */
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  /** The time a newly picked day starts at. */
  defaultTime?: string;
  timePresets?: string[];
  'aria-label'?: string;
  /** "sm" for filter bars and dense editors. */
  size?: 'md' | 'sm';
}

export default function DateTimePicker({
  id,
  value: valueProp,
  onChange: onChangeProp,
  defaultValue,
  name,
  placeholder = 'Select date & time',
  disabled = false,
  defaultTime = '10:00',
  timePresets = ['10:00', '11:00', '14:00', '15:00', '16:00'],
  'aria-label': ariaLabel,
  size = 'md',
}: DateTimePickerProps) {
  const [value, onChange] = useControllableValue(valueProp, defaultValue, onChangeProp);
  const parts = parse(value);
  const today = new Date();
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parts?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parts?.month ?? today.getMonth());
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(wrapRef, open, close);
  const alignRight = useAlignRight(panelRef, open);

  function toggle() {
    if (disabled) return;
    if (!open && parts) {
      setViewYear(parts.year);
      setViewMonth(parts.month);
    }
    setOpen((o) => !o);
  }

  function changeMonth(delta: number) {
    const index = viewYear * 12 + viewMonth + delta;
    setViewYear(Math.floor(index / 12));
    setViewMonth(((index % 12) + 12) % 12);
  }

  function pickDay(day: number) {
    onChange(compose(viewYear, viewMonth, day, parts?.time ?? defaultTime));
  }

  function pickTime(time: string) {
    if (time === '') return;
    if (parts) onChange(compose(parts.year, parts.month, parts.day, time));
    else onChange(compose(today.getFullYear(), today.getMonth(), today.getDate(), time));
  }

  // Leading blanks, then the month's days.
  const startOffset = weekday(viewYear, viewMonth, 1);
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const isToday = (day: number) =>
    viewYear === today.getFullYear() && viewMonth === today.getMonth() && day === today.getDate();
  const isSelected = (day: number) =>
    parts !== null && parts.year === viewYear && parts.month === viewMonth && parts.day === day;

  return (
    <div className="dp-wrap" ref={wrapRef}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        id={id}
        type="button"
        className={`dp-trigger${open ? ' open' : ''}${parts ? '' : ' placeholder'}${size === 'sm' ? ' dp-trigger-sm' : ''}`}
        onClick={toggle}
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}: ${parts ? display(parts) : placeholder}` : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span>{parts ? display(parts) : placeholder}</span>
        <CalendarClock size={size === 'sm' ? 14 : 16} className="dp-trigger-icon" />
      </button>

      {open && (
        <div
          ref={panelRef}
          className={`dp-panel dtp-panel${alignRight ? ' dp-align-right' : ''}`}
          role="dialog"
          aria-label="Pick a date and time"
        >
          <div className="dtp-body">
            <div className="dtp-calendar">
              <div className="dp-header">
                <button type="button" className="dp-nav-btn" onClick={() => changeMonth(-1)} aria-label="Previous month">
                  <ChevronLeft size={15} />
                </button>
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }} aria-live="polite">
                  {MONTHS[viewMonth]} {viewYear}
                </div>
                <button type="button" className="dp-nav-btn" onClick={() => changeMonth(1)} aria-label="Next month">
                  <ChevronRight size={15} />
                </button>
              </div>
              <div className="dp-dow-row">
                {DOW.map((d, i) => (
                  <div className="dp-dow" key={i}>
                    {d}
                  </div>
                ))}
              </div>
              <div className="dp-days">
                {cells.map((day, i) =>
                  day === null ? (
                    <span key={`blank-${i}`} />
                  ) : (
                    <button
                      key={day}
                      type="button"
                      className={['dp-day', isToday(day) ? 'dp-day-today' : '', isSelected(day) ? 'dp-day-selected' : '']
                        .filter(Boolean)
                        .join(' ')}
                      aria-pressed={isSelected(day)}
                      aria-label={`${day} ${MONTHS[viewMonth]} ${viewYear}`}
                      onClick={() => pickDay(day)}
                    >
                      {day}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="dtp-time">
              <div className="tp-heading">Time</div>
              <TimeColumns value={parts?.time ?? ''} onChange={pickTime} presets={timePresets} fallback={defaultTime} />
            </div>
          </div>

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
            <div className="dp-footer-end">
              <button
                type="button"
                className="dp-today-btn"
                onClick={() => {
                  setViewYear(today.getFullYear());
                  setViewMonth(today.getMonth());
                  onChange(compose(today.getFullYear(), today.getMonth(), today.getDate(), parts?.time ?? defaultTime));
                }}
              >
                Today
              </button>
              <button type="button" className="dp-done-btn" onClick={close}>
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
