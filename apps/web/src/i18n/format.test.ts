import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatNumber, formatTime } from './format';

const UTC = { timeZone: 'UTC' };
const at = new Date('2026-03-07T14:05:00.000Z');

describe('pt-BR formatting', () => {
  it('formats dates as day/month/year', () => {
    expect(formatDate(at, UTC)).toBe('07/03/2026');
    expect(formatDate('2026-12-31T23:59:00.000Z', UTC)).toBe('31/12/2026');
  });

  it('formats date and time with a 24-hour clock', () => {
    expect(formatDateTime(at, UTC)).toBe('07/03/2026, 14:05');
    expect(formatTime(at, UTC)).toBe('14:05');
  });

  it('converts to the given time zone', () => {
    expect(formatDateTime(at, { timeZone: 'America/Sao_Paulo' })).toBe('07/03/2026, 11:05');
  });

  it('formats numbers with pt-BR separators', () => {
    expect(formatNumber(1234.5)).toBe('1.234,5');
    expect(formatNumber(1234567)).toBe('1.234.567');
    expect(formatNumber(0.125, 1)).toBe('0,1');
  });

  it('rejects invalid dates instead of printing "Invalid Date"', () => {
    expect(() => formatDate('not a date')).toThrow(RangeError);
  });
});
