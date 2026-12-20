import { describe, it, expect } from 'vitest';
import { pageDescription, eventsLd, musicGroupLd, graphLd, jsonLdScript, absoluteUrl, amsterdamOffset, SITE } from '../../src/lib/seo';
import { sanitizeHtml, withUploadImages } from '../../src/lib/sanitize';
import { SettingsSchema } from '../../src/lib/schemas';
import settingsJson from '../../src/content/settings.json';
import type { Concert } from '../../src/lib/concerts';

const settings = SettingsSchema.parse(settingsJson);
const concert = (over: Partial<Concert>): Concert =>
  ({ title: { en: 'Spring concert', nl: 'Lenteconcert' }, datePrecision: 'day', status: 'scheduled', visible: true, ...over }) as Concert;
const ev = (c: Concert, locale: 'en' | 'nl' = 'en') => eventsLd({ upcoming: [c], past: [] }, settings, locale)[0] as any;

describe('eventsLd', () => {
  it('writes startDate with the Amsterdam summer offset', () => {
    expect(ev(concert({ date: '2027-07-01', time: '20:00' })).startDate).toBe('2027-07-01T20:00:00+02:00');
  });
  it('writes startDate with the Amsterdam winter offset', () => {
    expect(ev(concert({ date: '2027-03-13', time: '20:00' })).startDate).toBe('2027-03-13T20:00:00+01:00');
  });
  it('uses the date alone when there is no time', () => {
    expect(ev(concert({ date: '2027-03-13' })).startDate).toBe('2027-03-13');
  });
  it('maps status to the schema.org event status', () => {
    expect(ev(concert({ date: '2027-07-01', status: 'cancelled' })).eventStatus).toBe('https://schema.org/EventCancelled');
    expect(ev(concert({ date: '2027-07-01', status: 'postponed' })).eventStatus).toBe('https://schema.org/EventPostponed');
    expect(ev(concert({ date: '2027-07-01' })).eventStatus).toBe('https://schema.org/EventScheduled');
  });
  it('has no offers without a ticket link, and none for a non-web link', () => {
    expect(ev(concert({ date: '2027-07-01', ticketUrl: '' })).offers).toBeUndefined();
    expect(ev(concert({ date: '2027-07-01', ticketUrl: '#' })).offers).toBeUndefined();
    expect(ev(concert({ date: '2027-07-01', ticketUrl: 'https://tickets.example/x' })).offers.url).toBe('https://tickets.example/x');
  });
  it('adds the address when given', () => {
    const e = ev(concert({ date: '2027-07-01', venue: { en: 'Hall', nl: '' }, address: 'Street 1', city: 'Haarlem' }));
    expect(e.location.name).toBe('Hall');
    expect(e.location.address.streetAddress).toBe('Street 1');
    expect(e.location.address.addressLocality).toBe('Haarlem');
  });
  it('skips hidden, year-only and undated concerts', () => {
    const list = [
      concert({ date: '2027-07-01', visible: false }),
      concert({ date: '2024', datePrecision: 'year' }),
      concert({ datePrecision: 'unknown' }),
      concert({ date: '2027-07-02' }),
    ];
    expect(eventsLd({ upcoming: list.slice(0, 1), past: list.slice(1) }, settings, 'en')).toHaveLength(1);
  });
  it('offers tickets only on upcoming concerts', () => {
    const c = concert({ date: '2027-07-01', ticketUrl: 'https://tickets.example/x' });
    expect((eventsLd({ upcoming: [], past: [c] }, settings, 'en')[0] as any).offers).toBeUndefined();
  });
  it('uses the Dutch title on the Dutch page, falling back to English', () => {
    expect(ev(concert({ date: '2027-07-01' }), 'nl').name).toBe('Lenteconcert');
    expect(ev(concert({ date: '2027-07-01', title: { en: 'A', nl: '' } }), 'nl').name).toBe('A');
  });
});

describe('amsterdamOffset', () => {
  it('switches at the clock change', () => {
    expect(amsterdamOffset('2027-03-27', '12:00')).toBe('+01:00');
    expect(amsterdamOffset('2027-03-28', '12:00')).toBe('+02:00');
    expect(amsterdamOffset('2027-10-31', '12:00')).toBe('+01:00');
  });
});

describe('musicGroupLd', () => {
  it('describes the group from settings and skips empty sameAs lines', () => {
    const s = { ...settings, otherProfiles: ['', 'https://www.youtube.com/@tarab6560', '  '] };
    const g = musicGroupLd(s, 'nl') as any;
    expect(g['@type']).toBe('MusicGroup');
    expect(g.url).toBe(`${SITE}/nl/`);
    expect(g.sameAs).toContain('https://www.youtube.com/@tarab6560');
    expect(g.sameAs.every((u: string) => /^https?:\/\//.test(u))).toBe(true);
    expect(new Set(g.sameAs).size).toBe(g.sameAs.length);
  });
});

describe('json-ld output', () => {
  it('escapes < so the script cannot be closed early', () => {
    expect(jsonLdScript(graphLd([{ '@type': 'Thing', name: '</script><b>' }]))).not.toContain('<');
  });
  it('wraps items in one graph and drops repeated contexts', () => {
    const g = graphLd([{ '@context': 'https://schema.org', '@type': 'A' }, { '@context': 'https://schema.org', '@type': 'B' }]) as any;
    expect(g['@context']).toBe('https://schema.org');
    expect(g['@graph']).toEqual([{ '@type': 'A' }, { '@type': 'B' }]);
  });
  it('makes absolute URLs', () => {
    expect(absoluteUrl('/nl/')).toBe('https://tarabarts.com/nl/');
    expect(absoluteUrl('https://x.test/a.jpg')).toBe('https://x.test/a.jpg');
  });
});

describe('sanitizeHtml', () => {
  it('strips script tags and inline handlers', () => {
    const out = sanitizeHtml('<p onclick="x()">Hi</p><script>alert(1)</script><img src="/uploads/a.jpg" alt="a" onerror="alert(1)">');
    expect(out).not.toMatch(/script|alert|onerror|onclick/i);
    expect(out).toContain('<p>Hi</p>');
  });
  it('removes javascript: hrefs but keeps http, mailto and tel', () => {
    const out = sanitizeHtml('<a href="javascript:alert(1)">a</a><a href=" JaVaScRiPt:alert(1)">b</a><a href="https://x.test/">c</a><a href="mailto:a@b.nl">d</a><a href="tel:+31600000000">e</a><a href="/relative">f</a>');
    expect(out).not.toMatch(/javascript/i);
    expect(out).toContain('href="https://x.test/"');
    expect(out).toContain('href="mailto:a@b.nl"');
    expect(out).toContain('href="tel:+31600000000"');
    expect(out).not.toContain('/relative');
  });
  it('keeps the editor tags and drops others', () => {
    const out = sanitizeHtml('<h1>x</h1><h2>H</h2><h3>h</h3><p><strong>b</strong><em>i</em><br></p><ul><li>1</li></ul><ol><li>2</li></ol><iframe src="https://x"></iframe><style>p{}</style><div class="c">d</div>');
    expect(out).toContain('<h2>H</h2>');
    expect(out).toContain('<strong>b</strong>');
    expect(out).toContain('<ol><li>2</li></ol>');
    expect(out).not.toMatch(/iframe|style|<div|<h1/);
  });
  it('only keeps images from uploads', () => {
    const out = sanitizeHtml('<img src="/uploads/a.jpg" alt="ok"><img src="https://evil.test/x.jpg" alt="no"><img src="data:image/png;base64,AA" alt="no">');
    expect(out).toContain('src="/uploads/a.jpg"');
    expect(out).not.toMatch(/evil|data:/);
  });
  it('rejects upload paths with ..', () => {
    expect(sanitizeHtml('<img src="uploads/../secret.jpg" alt="x"><img src="/uploads/a/../../b.jpg" alt="y">')).toBe('');
  });
  it('keeps rel=noopener on web links', () => {
    expect(sanitizeHtml('<a href="https://x.test/">c</a>')).toContain('rel="noopener"');
  });
});

describe('withUploadImages', () => {
  const fake = async (src: string) => (src === 'uploads/a.jpg' ? { src: '/_astro/a.hash.jpg', width: 800, height: 600 } : null);
  it('points upload images at the built file with size and lazy loading', async () => {
    const out = await withUploadImages(sanitizeHtml('<p>x</p><img src="uploads/a.jpg" alt="Hall">'), fake);
    expect(out).toContain('src="/_astro/a.hash.jpg"');
    expect(out).toContain('alt="Hall"');
    expect(out).toContain('width="800" height="600"');
    expect(out).toContain('loading="lazy"');
    expect(out).not.toContain('uploads/');
  });
  it('drops an image that cannot be found', async () => {
    expect(await withUploadImages('<img src="uploads/missing.jpg" alt="x">', fake)).toBe('');
  });
});

describe('pageDescription', () => {
  it('names the page and the organisation, without dashes', () => {
    const d = pageDescription('Privacy', settings);
    expect(d).toBe('Privacy: TARAB Arts, Rotterdam.');
    expect(d).not.toMatch(/[\u2013\u2014]/);
  });
});
