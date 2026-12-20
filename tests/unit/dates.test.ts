import { describe, it, expect } from 'vitest';
import { dateParts } from '../../src/lib/dates';

describe('dateParts (D’s date formats)', () => {
  it('formats a day in English', () => {
    expect(dateParts('2027-03-13', 'en')).toEqual({
      iso: '2027-03-13', day: 13, month: 'March', year: '2027', weekday: 'Saturday', dm: '13 March', full: '13 March 2027',
    });
  });
  it('formats a day in Dutch', () => {
    const p = dateParts('2027-03-13', 'nl');
    expect(p.month).toBe('maart');
    expect(p.weekday).toBe('zaterdag');
    expect(p.dm).toBe('13 maart');
    expect(p.full).toBe('13 maart 2027');
  });
  it('keeps the calendar day whatever the time zone', () => {
    expect(dateParts('2024-01-01', 'en').day).toBe(1);
    expect(dateParts('2024-12-31', 'en').year).toBe('2024');
  });
});
