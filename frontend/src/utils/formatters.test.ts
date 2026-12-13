import { describe, expect, it } from 'vitest';
import { formatPaiseAsInr, rupeesToPaise } from './currency';
import {
  formatLocalDateTime,
  hasEventStarted,
  localDateTimeInputToUtcIso,
  localDateToUtcEndIso,
  localDateToUtcStartIso
} from './dateTime';

describe('currency helpers', () => {
  it('formats integer paise as INR rupees', () => {
    expect(formatPaiseAsInr(0)).toBe('₹0.00');
    expect(formatPaiseAsInr(199900)).toBe('₹1,999.00');
    expect(formatPaiseAsInr(249950)).toBe('₹2,499.50');
  });

  it('converts rupee strings or numbers into integer paise', () => {
    expect(rupeesToPaise('1999')).toBe(199900);
    expect(rupeesToPaise('49.99')).toBe(4999);
    expect(rupeesToPaise(0)).toBe(0);
    expect(() => rupeesToPaise('-10')).toThrow();
    expect(() => rupeesToPaise('abc')).toThrow();
  });
});

describe('dateTime helpers', () => {
  it('converts YYYY-MM-DD local date into UTC start and end ISO strings of the user local day', () => {
    const startIso = localDateToUtcStartIso('2026-12-20');
    const endIso = localDateToUtcEndIso('2026-12-20');

    const expectedStart = new Date(2026, 11, 20, 0, 0, 0, 0).toISOString();
    const expectedEnd = new Date(2026, 11, 20, 23, 59, 59, 999).toISOString();

    expect(startIso).toBe(expectedStart);
    expect(endIso).toBe(expectedEnd);
    expect(new Date(startIso).getTime()).toBeLessThan(new Date(endIso).getTime());
  });

  it('converts local datetime-local input to UTC ISO string', () => {
    const iso = localDateTimeInputToUtcIso('2026-12-20T19:30');
    const expected = new Date(2026, 11, 20, 19, 30, 0, 0).toISOString();
    expect(iso).toBe(expected);
  });

  it('formats UTC ISO timestamp for local display and detects started events', () => {
    const formatted = formatLocalDateTime('2026-12-20T14:00:00.000Z');
    expect(formatted.length).toBeGreaterThan(5);

    const now = new Date('2026-12-20T14:00:00.000Z');
    expect(hasEventStarted('2026-12-20T14:00:00.000Z', now)).toBe(true);
    expect(hasEventStarted('2026-12-20T13:59:59.000Z', now)).toBe(true);
    expect(hasEventStarted('2026-12-20T14:00:01.000Z', now)).toBe(false);
  });
});
