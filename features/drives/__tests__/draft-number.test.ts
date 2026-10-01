import { describe, expect, it } from 'vitest';
import { draftNumber } from '../utils/draft-number';

// UI audit F15: a half-filled drive form must never preview NaN or Infinity.
describe('draftNumber', () => {
  it('returns null for empty, blank or missing input', () => {
    expect(draftNumber('')).toBeNull();
    expect(draftNumber('   ')).toBeNull();
    expect(draftNumber(null)).toBeNull();
    expect(draftNumber(undefined)).toBeNull();
  });

  it('returns null for text that is not a finite number', () => {
    expect(draftNumber('abc')).toBeNull();
    expect(draftNumber('.')).toBeNull();
    expect(draftNumber('1e999')).toBeNull();
    expect(draftNumber('-Infinity')).toBeNull();
  });

  it('parses valid and partial numeric input', () => {
    expect(draftNumber('7.5')).toBe(7.5);
    expect(draftNumber(' 6 ')).toBe(6);
    expect(draftNumber('0')).toBe(0);
    expect(draftNumber('7.')).toBe(7);
  });
});
