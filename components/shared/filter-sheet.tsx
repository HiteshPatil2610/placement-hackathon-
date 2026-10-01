'use client';

import { useEffect, useId, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { SlidersHorizontal, X } from 'lucide-react';
import DateField from '@/components/ui/date-field';

/**
 * Filters on phones (owner's request, 2026-10-01; UI audit F04): below 640px
 * a table's inline filter bar is replaced by a "Filters" button. It slides the
 * table aside and opens a panel where the filters are chosen as a draft —
 * nothing changes until Apply, which sets them all at once, closes the panel
 * and shows the filtered table. Close (or Escape) discards the draft.
 *
 * Wider screens keep the screen's own inline filters (wrap them in
 * `.filters-inline`); this component renders nothing visible there.
 */

export interface FilterOption {
  value: string;
  label: string;
}

export type FilterField =
  | { key: string; label: string; type: 'choice' | 'select'; options: FilterOption[] }
  /** Several values, stored comma-separated. */
  | { key: string; label: string; type: 'multi'; options: FilterOption[]; allLabel?: string }
  | { key: string; label: string; type: 'toggle' }
  | { key: string; label: string; type: 'date' }
  | { key: string; label: string; type: 'number'; min?: number; step?: number };

export type FilterValues = Record<string, string>;

export interface FilterFieldConfig {
  field: FilterField;
  /** Hidden for this draft (e.g. batch until a department is chosen). */
  hidden?: (draft: FilterValues) => boolean;
  /** Keys reset to their default when this field changes. */
  resets?: string[];
}

/** How many filters differ from their defaults (shown on the button). */
export function countActiveFilters(values: FilterValues, defaults: FilterValues): number {
  return Object.keys(defaults).filter((key) => (values[key] ?? '') !== (defaults[key] ?? '')).length;
}

/** Adds or removes one value of a comma-separated multi filter. */
export function toggleMultiValue(current: string, value: string): string {
  const set = current.split(',').filter(Boolean);
  const next = set.includes(value) ? set.filter((item) => item !== value) : [...set, value];
  return next.join(',');
}

interface FilterSheetProps {
  title?: string;
  fields: FilterFieldConfig[];
  /** The filters currently applied to the table. */
  values: FilterValues;
  /** What "Reset" returns to (no filtering). */
  defaults: FilterValues;
  /** Sets every filter at once; called by Apply. */
  onApply: (values: FilterValues) => void;
}

export function FilterSheet({ title = 'Filters', fields, values, defaults, onApply }: FilterSheetProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterValues>(values);
  const baseId = useId();
  const active = countActiveFilters(values, defaults);

  // The table slides aside while the panel is open (see globals.css).
  useEffect(() => {
    if (!open) return;
    document.documentElement.dataset.filterSheet = 'open';
    return () => {
      delete document.documentElement.dataset.filterSheet;
    };
  }, [open]);

  function openSheet(next: boolean) {
    if (next) setDraft(values);
    setOpen(next);
  }

  /** `value` may be a function of the field's latest draft value (multi). */
  function update(config: FilterFieldConfig, value: string | ((current: string) => string)) {
    setDraft((previous) => {
      const key = config.field.key;
      const resolved = typeof value === 'function' ? value(previous[key] ?? '') : value;
      const next = { ...previous, [key]: resolved };
      for (const key of config.resets ?? []) next[key] = defaults[key] ?? '';
      return next;
    });
  }

  function renderField(config: FilterFieldConfig) {
    const { field } = config;
    const id = `${baseId}-${field.key}`;
    const value = draft[field.key] ?? '';

    if (field.type === 'choice' || field.type === 'multi') {
      const chosen = field.type === 'multi' ? value.split(',').filter(Boolean) : [value];
      return (
        <fieldset key={field.key} className="filter-sheet-group">
          <legend>{field.label}</legend>
          <div className="filter-sheet-pills">
            {field.type === 'multi' && (
              <button
                type="button"
                className={`filter-pill ${chosen.length === 0 ? 'active' : ''}`}
                aria-pressed={chosen.length === 0}
                onClick={() => update(config, '')}
              >
                {field.allLabel ?? 'All'}
              </button>
            )}
            {field.options.map((option) => {
              const on = chosen.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  className={`filter-pill ${on ? 'active' : ''}`}
                  aria-pressed={on}
                  onClick={() =>
                    update(
                      config,
                      field.type === 'multi'
                        ? (current) => toggleMultiValue(current, option.value)
                        : option.value
                    )
                  }
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      );
    }

    if (field.type === 'toggle') {
      return (
        <label key={field.key} className="filter-sheet-toggle" htmlFor={id}>
          <input
            id={id}
            type="checkbox"
            checked={value === '1'}
            onChange={(event) => update(config, event.target.checked ? '1' : '')}
          />
          {field.label}
        </label>
      );
    }

    return (
      <div key={field.key} className="field">
        <label htmlFor={id}>{field.label}</label>
        {field.type === 'select' && (
          <select id={id} value={value} onChange={(event) => update(config, event.target.value)}>
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
        {field.type === 'date' && (
          <DateField id={id} value={value} onChange={(next) => update(config, next)} />
        )}
        {field.type === 'number' && (
          <input
            id={id}
            type="number"
            inputMode="decimal"
            min={field.min}
            step={field.step}
            value={value}
            onChange={(event) => update(config, event.target.value)}
          />
        )}
      </div>
    );
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={openSheet}>
      <DialogPrimitive.Trigger asChild>
        <button type="button" className="btn btn-outline filter-sheet-trigger">
          <SlidersHorizontal size={15} aria-hidden="true" />
          {title}
          {active > 0 && (
            <span className="filter-sheet-count">
              {active}
              <span className="sr-only"> active</span>
            </span>
          )}
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="filter-sheet-overlay" />
        <DialogPrimitive.Content className="filter-sheet" aria-describedby={undefined}>
          <div className="filter-sheet-head">
            <DialogPrimitive.Title className="section-title" style={{ margin: 0 }}>
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close className="filter-sheet-close" aria-label="Close filters without applying">
              <X size={18} aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>
          <div className="filter-sheet-body">
            {fields.filter((config) => !config.hidden?.(draft)).map(renderField)}
          </div>
          <div className="filter-sheet-foot">
            <button type="button" className="btn btn-ghost" onClick={() => setDraft(defaults)}>
              Reset
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onApply(draft);
                setOpen(false);
              }}
            >
              Apply filters
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
