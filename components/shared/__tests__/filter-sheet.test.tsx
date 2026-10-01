import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FilterSheet, countActiveFilters, toggleMultiValue } from '../filter-sheet';

describe('countActiveFilters', () => {
  const defaults = { status: 'all', years: '', restriction: '' };

  it('counts only filters that differ from their defaults', () => {
    expect(countActiveFilters({ status: 'all', years: '', restriction: '' }, defaults)).toBe(0);
    expect(countActiveFilters({ status: 'placed', years: 'FINAL', restriction: '' }, defaults)).toBe(2);
  });

  it('treats a missing value as empty', () => {
    expect(countActiveFilters({ status: 'all' }, defaults)).toBe(0);
  });
});

describe('toggleMultiValue', () => {
  it('adds and removes one value of a comma-separated list', () => {
    expect(toggleMultiValue('', 'FINAL')).toBe('FINAL');
    expect(toggleMultiValue('FINAL', 'THIRD')).toBe('FINAL,THIRD');
    expect(toggleMultiValue('FINAL,THIRD', 'FINAL')).toBe('THIRD');
  });
});

describe('FilterSheet trigger', () => {
  it('shows how many filters are active, announced to screen readers', () => {
    const html = renderToStaticMarkup(
      <FilterSheet
        values={{ status: 'placed', backlogs: '1' }}
        defaults={{ status: 'all', backlogs: '' }}
        onApply={() => {}}
        fields={[]}
      />
    );
    expect(html).toContain('filter-sheet-trigger');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toMatch(/2<span class="sr-only"> active<\/span>/);
  });
});
