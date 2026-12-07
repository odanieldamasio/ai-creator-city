/**
 * pt-BR formatting of dates and numbers with `Intl` (spec FR-042). Times are shown in the
 * browser's time zone unless one is given (tests pass `UTC` for stable results).
 */

export const LOCALE = 'pt-BR';

export interface FormatOptions {
  readonly timeZone?: string;
}

type DateInput = Date | string | number;

function toDate(value: DateInput): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid date: ${String(value)}`);
  return date;
}

/** `06/12/2026` */
export function formatDate(value: DateInput, options: FormatOptions = {}): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: options.timeZone,
  }).format(toDate(value));
}

/** `06/12/2026, 14:05` */
export function formatDateTime(value: DateInput, options: FormatOptions = {}): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: options.timeZone,
  }).format(toDate(value));
}

/** `14:05` */
export function formatTime(value: DateInput, options: FormatOptions = {}): string {
  return new Intl.DateTimeFormat(LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: options.timeZone,
  }).format(toDate(value));
}

/** `1.234,5` */
export function formatNumber(value: number, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits }).format(value);
}
