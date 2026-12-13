import { BadRequestError } from './errors';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a UTC ISO datetime or YYYY-MM-DD date string into a valid UTC Date.
 */
export function parseUtcDateTime(value: string): Date {
  const trimmed = value.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const date = new Date(`${trimmed}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== trimmed) {
      throw new BadRequestError(`Invalid date: ${value}`);
    }
    return date;
  }

  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestError(`Invalid date/time: ${value}`);
  }
  return date;
}

/**
 * Parses a date or datetime filter bound, expanding YYYY-MM-DD to the start or end of that UTC day.
 */
export function parseUtcRangeBound(value: string, bound: 'start' | 'end'): Date {
  const trimmed = value.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const suffix = bound === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z';
    const date = new Date(`${trimmed}${suffix}`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== trimmed) {
      throw new BadRequestError(`Invalid date: ${value}`);
    }
    return date;
  }

  return parseUtcDateTime(trimmed);
}
