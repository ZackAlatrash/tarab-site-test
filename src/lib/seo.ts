/**
 * Search and sharing data: absolute URLs, the MusicGroup and Event structured data, and the
 * Amsterdam clock offset used for event start times. Pure functions, no Astro imports (tested in
 * tests/unit/seo.test.ts); the share image is made in lib/og.ts.
 */
import { t, localePath, type Locale } from './i18n';
import type { Settings } from './schemas';
import { dialNumber } from './phone';
import type { Concert } from './concerts';

export const SITE = 'https://tarabarts.com';

/** A path ('/nl/') or full URL as an absolute URL. */
export function absoluteUrl(pathOrUrl: string): string {
  return /^https?:\/\//i.test(pathOrUrl) ? pathOrUrl : SITE + (pathOrUrl.startsWith('/') ? '' : '/') + pathOrUrl;
}

export const OG_LOCALE: Record<Locale, string> = { en: 'en_GB', nl: 'nl_NL' };

const web = (u: string | undefined) => !!u && /^https?:\/\/\S+$/i.test(u.trim());

/** The Amsterdam UTC offset ('+01:00' / '+02:00') at a local day and time. */
export function amsterdamOffset(day: string, time = '12:00'): string {
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', timeZoneName: 'longOffset' });
  const at = (ms: number) => {
    const name = fmt.formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT+01:00';
    const m = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
    return m ? { text: `${m[1]}${m[2]}:${m[3]}`, ms: (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) * 60000 } : { text: '+00:00', ms: 0 };
  };
  const wall = Date.parse(`${day}T${time}:00Z`); // the local wall clock read as UTC
  const first = at(wall - 3600000); // a guess for the offset, refined once so the clock change itself is right
  return at(wall - first.ms).text;
}

const clean = (list: (string | undefined)[]) => [...new Set(list.map((u) => (u ?? '').trim()).filter(web))];

export function musicGroupLd(settings: Settings, locale: Locale): Record<string, unknown> {
  const sameAs = clean([...settings.socials.map((s) => s.url), settings.youtubeChannel, ...settings.otherProfiles]);
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'MusicGroup',
    name: settings.orgName,
    legalName: settings.legalName,
    url: absoluteUrl(localePath(locale, '/')),
    logo: absoluteUrl('/logo-480.webp'),
    description: t(settings.seo.description, locale),
    email: settings.email,
    telephone: dialNumber(settings.phone.display),
    location: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: settings.city, addressCountry: settings.country } },
    founder: { '@type': 'Person', name: settings.founder.name, ...(settings.founder.jobTitle ? { jobTitle: settings.founder.jobTitle } : {}) },
  };
  if (settings.foundingYear) ld.foundingDate = String(settings.foundingYear);
  if (settings.genres.length) ld.genre = settings.genres;
  if (sameAs.length) ld.sameAs = sameAs;
  return ld;
}

const STATUS = {
  scheduled: 'https://schema.org/EventScheduled',
  cancelled: 'https://schema.org/EventCancelled',
  postponed: 'https://schema.org/EventPostponed',
} as const;

/** One Event per real concert: visible and with a full calendar date. Year-only and undated ones are skipped. */
export function eventsLd(
  concerts: { upcoming: Concert[]; past: Concert[] },
  settings: Settings,
  locale: Locale,
): Record<string, unknown>[] {
  const isReal = (c: Concert) => c.visible !== false && c.datePrecision === 'day' && !!c.date && /^\d{4}-\d{2}-\d{2}$/.test(c.date);
  const real = [...concerts.upcoming.map((c) => ({ c, upcoming: true })), ...concerts.past.map((c) => ({ c, upcoming: false }))].filter((x) => isReal(x.c));
  return real.map(({ c, upcoming }) => {
    const day = c.date as string;
    const startDate = c.time ? `${day}T${c.time}:00${amsterdamOffset(day, c.time)}` : day;
    const venue = t(c.venue, locale);
    const ld: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: t(c.title, locale),
      startDate,
      eventStatus: STATUS[c.status ?? 'scheduled'],
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      performer: { '@type': 'MusicGroup', name: settings.orgName },
      organizer: { '@type': 'Organization', name: settings.legalName, url: absoluteUrl(localePath(locale, '/')) },
    };
    const note = t(c.note, locale);
    if (note) ld.description = note;
    if (venue || c.city || c.address) {
      ld.location = {
        '@type': 'Place',
        name: venue || c.city || c.address,
        ...(c.address || c.city
          ? {
              address: {
                '@type': 'PostalAddress',
                ...(c.address ? { streetAddress: c.address } : {}),
                ...(c.city ? { addressLocality: c.city } : {}),
                addressCountry: settings.country,
              },
            }
          : {}),
      };
    }
    if (upcoming && web(c.ticketUrl)) ld.offers = { '@type': 'Offer', url: (c.ticketUrl as string).trim(), availability: 'https://schema.org/InStock' };
    return ld;
  });
}

/** Several items as one `@graph` with a single `@context`. */
export function graphLd(items: Record<string, unknown>[]): Record<string, unknown> {
  return { '@context': 'https://schema.org', '@graph': items.map(({ '@context': _c, ...rest }) => rest) };
}

/** JSON for a `<script type="application/ld+json">`: `<` is escaped so no text can close the tag. */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/** A meta description for a simple page: its title and who it belongs to, e.g. "Privacy: TARAB Arts, Rotterdam." */
export function pageDescription(title: string, settings: Settings): string {
  return `${title}: ${settings.orgName}, ${settings.city}.`;
}
