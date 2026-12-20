/**
 * D's date wording (app.js `dateParts`): en-GB / nl-NL month and weekday names, computed at build time.
 * Dates are calendar days, so they are formatted in UTC at noon and never shift with the build's time zone.
 */
import type { Locale } from './i18n';

export type DateParts = { iso: string; day: number; month: string; year: string; weekday: string; dm: string; full: string };

const tag = (l: Locale) => (l === 'nl' ? 'nl-NL' : 'en-GB');
const fmt = (d: Date, l: Locale, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(tag(l), { ...o, timeZone: 'UTC' }).format(d).replace('.', '');

/** 'YYYY-MM-DD' → the pieces D shows (day number, month, year, weekday, "13 March", "13 March 2027"). */
export function dateParts(iso: string, l: Locale): DateParts {
  const d = new Date(`${iso}T12:00:00Z`);
  return {
    iso,
    day: d.getUTCDate(),
    month: fmt(d, l, { month: 'long' }),
    year: String(d.getUTCFullYear()),
    weekday: fmt(d, l, { weekday: 'long' }),
    dm: fmt(d, l, { day: 'numeric', month: 'long' }),
    full: fmt(d, l, { day: 'numeric', month: 'long', year: 'numeric' }),
  };
}
