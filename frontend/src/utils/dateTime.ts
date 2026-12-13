/**
 * Converts a local YYYY-MM-DD date string to the UTC ISO instant at the start of that local day.
 */
export function localDateToUtcStartIso(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day, 0, 0, 0, 0).toISOString();
}

/**
 * Converts a local YYYY-MM-DD date string to the UTC ISO instant at the end of that local day.
 */
export function localDateToUtcEndIso(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day, 23, 59, 59, 999).toISOString();
}

/**
 * Converts an HTML datetime-local input value (YYYY-MM-DDTHH:mm) into a UTC ISO string.
 */
export function localDateTimeInputToUtcIso(localDateTime: string): string {
  const [datePart, timePart] = localDateTime.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
}

/**
 * Formats a UTC ISO timestamp as YYYY-MM-DDTHH:mm in the user's local timezone for datetime-local inputs.
 */
export function utcIsoToLocalDateTimeInput(utcIso: string): string {
  const date = new Date(utcIso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/**
 * Formats a UTC ISO timestamp for readable display in the user's local timezone.
 */
export function formatLocalDateTime(utcIso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(utcIso));
}

/**
 * Checks whether an event's start instant has already passed.
 */
export function hasEventStarted(utcIso: string, now = new Date()): boolean {
  return new Date(utcIso).getTime() <= now.getTime();
}
