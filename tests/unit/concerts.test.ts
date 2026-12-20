import { describe, it, expect } from 'vitest';
import { amsterdamDay, splitConcerts, groupPast, type Concert } from '../../src/lib/concerts';

const base = (over: Partial<Concert>): Concert => ({
  title: { en: 'x', nl: '' },
  datePrecision: 'day',
  status: 'scheduled',
  visible: true,
  ...over,
} as Concert);

// 23:30 UTC on 20 Dec = 00:30 on 21 Dec in Amsterdam (CET, +01:00)
const NOW = new Date('2026-12-20T23:30:00Z');

describe('amsterdamDay', () => {
  it('uses the Amsterdam calendar day', () => {
    expect(amsterdamDay(NOW)).toBe('2026-12-21');
  });
  it('handles summer time', () => {
    expect(amsterdamDay(new Date('2027-07-01T22:30:00Z'))).toBe('2027-07-02');
    expect(amsterdamDay(new Date('2027-07-01T21:30:00Z'))).toBe('2027-07-01');
  });
});

describe('splitConcerts', () => {
  const list = [
    base({ id: 'yesterday', date: '2026-12-20' }),
    base({ id: 'today', date: '2026-12-21' }),
    base({ id: 'later', date: '2027-03-13', time: '20:00' }),
    base({ id: 'hidden', date: '2027-01-10', visible: false }),
    base({ id: 'year', date: '2024', datePrecision: 'year' }),
    base({ id: 'unknown', datePrecision: 'unknown' }),
    base({ id: 'old', date: '2024-10-13' }),
  ];
  const { upcoming, past } = splitConcerts(list, NOW);
  const ids = (l: Concert[]) => l.map((c) => c.id);

  it('treats a concert dated before today (Amsterdam) as past', () => {
    expect(ids(past)).toContain('yesterday');
    expect(ids(upcoming)).not.toContain('yesterday');
  });
  it('treats today and later as upcoming, ascending', () => {
    expect(ids(upcoming)).toEqual(['today', 'later']);
  });
  it('drops hidden concerts', () => {
    expect([...ids(upcoming), ...ids(past)]).not.toContain('hidden');
  });
  it('puts year-only concerts in past, newest first, unknown last', () => {
    expect(ids(past)).toEqual(['yesterday', 'old', 'year', 'unknown']);
  });
  it('treats a concert without a date as "Date not known", whatever its date setting', () => {
    const r = splitConcerts([base({ id: 'nodate' }), base({ id: 'noyear', datePrecision: 'year' }), base({ id: 'later', date: '2027-03-13' })], NOW);
    expect(ids(r.upcoming)).toEqual(['later']);
    expect(ids(r.past)).toEqual(['nodate', 'noyear']);
    expect(r.past.map((c) => c.datePrecision)).toEqual(['unknown', 'unknown']);
    expect(groupPast(r.past).map((g) => g.year)).toEqual([null]);
  });
});

describe('groupPast', () => {
  it('groups by year with unknown dates in a final group', () => {
    const { past } = splitConcerts(
      [
        base({ id: 'a', date: '2025-06-01' }),
        base({ id: 'b', date: '2024-10-13' }),
        base({ id: 'c', date: '2024', datePrecision: 'year' }),
        base({ id: 'd', datePrecision: 'unknown' }),
      ],
      NOW,
    );
    const g = groupPast(past);
    expect(g.map((x) => x.year)).toEqual(['2025', '2024', null]);
    expect(g[1].items.map((c) => c.id)).toEqual(['b', 'c']);
  });
});
