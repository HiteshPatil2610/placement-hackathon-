import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import Pagination from '../pagination';

const css = readFileSync(join(__dirname, '../../../app/globals.css'), 'utf8');

function token(name: string): string {
  const start = css.indexOf(`${name}:`);
  const match = start >= 0 ? /#[0-9A-Fa-f]{6}/.exec(css.slice(start, start + 60)) : null;
  if (!match) throw new Error(`${name} not found`);
  return match[0];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// UI audit F12: secondary / hint text is informative, so it must reach the
// 4.5:1 normal-text minimum on every page surface it sits on.
describe('readable text tokens', () => {
  const surfaces = ['--surface-0', '--surface-1', '--surface-2'].map(token);

  it.each(['--text-muted', '--text-secondary', '--text-primary'])('%s meets 4.5:1 on all surfaces', (name) => {
    for (const surface of surfaces) {
      expect(contrast(token(name), surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('defines the selected-filter surface used by the drive filters', () => {
    expect(css).toMatch(/--accent-surface:\s*var\(--accent-light\)/);
  });
});

// UI audit F14: page controls are named and the current page is announced.
describe('Pagination markup', () => {
  const html = renderToStaticMarkup(
    <Pagination page={2} pageSize={25} totalCount={120} onPageChange={() => {}} onPageSizeChange={() => {}} />
  );

  it('is a labelled navigation region with a labelled page-size select', () => {
    expect(html).toContain('<nav aria-label="Pagination"');
    const id = html.match(/<select id="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`for="${id}"`);
  });

  it('announces the range and page, and marks the current page', () => {
    expect(html).toContain('aria-live="polite"');
    expect(html.replace(/<!-- -->/g, "")).toMatch(/page\s*2\s*of\s*5/);
    expect(html).toContain('aria-current="page"');
  });

  it('disables Next when filtering left the page past the last one', () => {
    const past = renderToStaticMarkup(
      <Pagination page={4} pageSize={25} totalCount={30} onPageChange={() => {}} />
    );
    expect(past).toMatch(/disabled=""[^>]*aria-label="Next page"/);
  });
});
