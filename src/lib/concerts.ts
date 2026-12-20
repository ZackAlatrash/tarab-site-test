/**
 * Upcoming vs past concerts. The split uses the calendar day in Amsterdam, so a concert stays
 * "upcoming" until midnight Amsterdam time on its day, whatever time zone the build runs in.
 */
import type { ConcertData } from './schemas';

/** A concert as the site uses it: the file's data plus its file name (without .json) as `id`. */
export type Concert = ConcertData & { id?: string };

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Amsterdam',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The Amsterdam calendar day of an instant, as 'YYYY-MM-DD'. */
export function amsterdamDay(d: Date): string {
  const p = Object.fromEntries(dayFormat.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Sort key: day dates as is, year-only as the 1st of January ("early in the year", as in D). */
const sortKey = (c: Concert) => {
  const d = c.date ?? '';
  return d.length === 4 ? `${d}-01-01` : d;
};

/**
 * Visible concerts only. Upcoming = full date on or after today (Amsterdam), soonest first.
 * Past = the rest, newest first; concerts with an unknown date come last (D's "Also" group).
 * A concert without a date (forgotten or cleared in the CMS) counts as "Date not known", whatever
 * its date setting says.
 */
export function splitConcerts(list: Concert[], now: Date): { upcoming: Concert[]; past: Concert[] } {
  const today = amsterdamDay(now);
  const shown = list
    .filter((c) => c.visible !== false)
    .map((c): Concert => (c.date ? c : { ...c, datePrecision: 'unknown' }));
  const isUpcoming = (c: Concert) => c.datePrecision === 'day' && !!c.date && c.date >= today;
  const upcoming = shown
    .filter(isUpcoming)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)) || (a.time ?? '').localeCompare(b.time ?? ''));
  const past = shown
    .filter((c) => !isUpcoming(c))
    .sort((a, b) => {
      const ua = a.datePrecision === 'unknown' || !a.date, ub = b.datePrecision === 'unknown' || !b.date;
      if (ua !== ub) return ua ? 1 : -1;
      return sortKey(b).localeCompare(sortKey(a)) || (b.time ?? '').localeCompare(a.time ?? '');
    });
  return { upcoming, past };
}

/**
 * D's programme grouping (app.js 86–92): consecutive concerts of the same year share a heading;
 * concerts with an unknown date go in a final group whose `year` is null (shown as "Also").
 */
export function groupPast(past: Concert[]): { year: string | null; items: Concert[] }[] {
  const groups: { year: string | null; items: Concert[] }[] = [];
  for (const c of past) {
    const year = c.datePrecision !== 'unknown' && c.date && /^\d{4}/.test(c.date) ? c.date.slice(0, 4) : null;
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.items.push(c);
    else groups.push({ year, items: [c] });
  }
  return groups;
}
