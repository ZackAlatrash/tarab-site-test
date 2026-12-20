import { describe, it, expect } from 'vitest';
import { staleConcerts } from '../../src/lib/prune';
import { amsterdamDay } from '../../src/lib/concerts';

const rows = [{ date: '2027-01-14' }, { date: '2027-01-15' }, { date: '2027-01-16' }];

describe('staleConcerts (client safety net for an old page)', () => {
  it('returns the rows dated before today', () => {
    expect(staleConcerts(rows, '2027-01-15')).toEqual([{ date: '2027-01-14' }]);
  });
  it('keeps a concert on its own day', () => {
    expect(staleConcerts(rows, '2027-01-14')).toEqual([]);
  });
  it('treats every row as stale once all dates have passed', () => {
    expect(staleConcerts(rows, '2027-02-01')).toEqual(rows);
  });
  it('ignores rows without a date', () => {
    expect(staleConcerts([{ date: '' }, { date: '2020-01-01' }], '2027-01-01')).toEqual([{ date: '2020-01-01' }]);
  });
  it('uses the Amsterdam day: 23:30 UTC on the 14th is already the 15th in Amsterdam', () => {
    const today = amsterdamDay(new Date('2027-01-14T23:30:00Z'));
    expect(today).toBe('2027-01-15');
    expect(staleConcerts(rows, today)).toEqual([{ date: '2027-01-14' }]);
  });
  it('one minute earlier (22:59 UTC) it is still the 14th in Amsterdam', () => {
    expect(staleConcerts(rows, amsterdamDay(new Date('2027-01-14T22:59:00Z')))).toEqual([]);
  });
});
