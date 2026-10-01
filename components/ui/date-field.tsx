'use client';

import DatePicker from './date-picker';
import { useControllableValue } from './picker-hooks';

/**
 * DateField — the design-system DatePicker with the value an
 * `<input type="date">` has: a calendar day as "YYYY-MM-DD", or "". Use it
 * wherever a form or filter holds a day as text (ui-context.md §8.1a).
 *
 * The day is read and written through local date parts, never
 * `toISOString()`, which would turn a picked day into the previous one in
 * India.
 */

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n: number) => String(n).padStart(2, '0');

function toDate(day: string | undefined): Date | undefined {
  const match = (day ?? '').match(DAY);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : undefined;
}

function toDay(date: Date | null): string {
  return date ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : '';
}

export interface DateFieldProps {
  id?: string;
  /** "YYYY-MM-DD" or "". Omit to let the field own it (see `defaultValue`). */
  value?: string;
  onChange?: (value: string) => void;
  /** Starting value when `value` is not given. */
  defaultValue?: string;
  /** Submits the value with a plain `<form>`. */
  name?: string;
  /** Earliest / latest pickable day, "YYYY-MM-DD". */
  min?: string;
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  'aria-label'?: string;
  /** "sm" for filter bars and dense editors. */
  size?: 'md' | 'sm';
}

export default function DateField({
  id,
  value: valueProp,
  onChange: onChangeProp,
  defaultValue,
  name,
  min,
  max,
  placeholder = 'Select date',
  disabled,
  'aria-label': ariaLabel,
  size,
}: DateFieldProps) {
  const [value, onChange] = useControllableValue(valueProp, defaultValue, onChangeProp);
  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <DatePicker
        id={id}
        value={toDate(value) ?? null}
        onChange={(date) => onChange(toDay(date))}
        minDate={toDate(min)}
        maxDate={toDate(max)}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        size={size}
      />
    </>
  );
}
