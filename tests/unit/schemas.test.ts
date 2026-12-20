import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { z } from 'astro/zod';
import {
  ConcertSchema,
  PhotoSchema,
  VideosSchema,
  HeroSchema,
  GallerySchema,
  UiSchema,
  contentFiles,
  developerFiles,
  schemaFields,
  schemaForFile,
} from '../../src/lib/schemas';

const root = process.cwd();
const contentDir = join(root, 'src/content');
const fixtures = join(root, 'tests/fixtures/content');
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));

function* jsonFiles(dir: string): Generator<string> {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* jsonFiles(p);
    else if (e.name.endsWith('.json')) yield p;
  }
}

const messages = (r: { success: boolean; error?: z.ZodError }) =>
  r.success ? '' : z.prettifyError(r.error!);

describe('seed content', () => {
  const files = [...jsonFiles(contentDir)].map((p) => relative(contentDir, p));

  it('has every declared file', () => {
    for (const f of [...Object.keys(contentFiles), ...Object.keys(developerFiles)]) {
      if (f.includes('*')) continue;
      expect(existsSync(join(contentDir, f)), f).toBe(true);
    }
    expect(files.filter((f) => f.startsWith('concerts/')).length).toBeGreaterThanOrEqual(9);
  });

  it.each([...jsonFiles(contentDir)].map((p) => [relative(contentDir, p)]))('%s parses', (f) => {
    const schema = schemaForFile(f);
    expect(schema, `no schema for ${f}`).toBeTruthy();
    const r = schema!.safeParse(read(join(contentDir, f)));
    expect(messages(r)).toBe('');
  });

  it('seeds the sample concert hidden', () => {
    const sample = files.find((f) => f.includes('sample'))!;
    expect(read(join(contentDir, sample)).visible).toBe(false);
  });

  it('only references upload files that exist', () => {
    const all = [...jsonFiles(contentDir)].map((p) => readFileSync(p, 'utf8')).join('\n');
    const refs = [...all.matchAll(/"uploads\/([^"]+)"/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThan(30);
    const seed = readFileSync(join(root, 'src/assets/uploads/SEED.md'), 'utf8');
    for (const f of refs) {
      expect(existsSync(join(root, 'src/assets/uploads', f)), f).toBe(true);
      expect(seed, `${f} is not listed in SEED.md`).toContain(`\`uploads/${f}\``);
    }
  });

  it('keeps visible copy free of em and en dashes', () => {
    for (const p of jsonFiles(contentDir)) expect(readFileSync(p, 'utf8'), p).not.toMatch(/[\u2013\u2014]/);
  });
});

describe('forgiving content: a normal edit never stops the build', () => {
  it('accepts a concert without a date (it is listed as "Date not known")', () => {
    const c = read(join(fixtures, 'concert-no-date.json'));
    expect(c.datePrecision).toBe('day');
    expect(messages(ConcertSchema.safeParse(c))).toBe('');
    expect(messages(ConcertSchema.safeParse({ ...c, date: '' }))).toBe('');
    expect(messages(ConcertSchema.safeParse({ ...c, datePrecision: 'year' }))).toBe('');
  });
});

describe('bad content fails with the field name', () => {
  it('an impossible concert date', () => {
    const r = ConcertSchema.safeParse({ ...read(join(fixtures, 'concert-no-date.json')), date: '2027-02-30' });
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('date');
  });
  it('photo without alt text', () => {
    const r = PhotoSchema.safeParse(read(join(fixtures, 'bad-photo-no-alt.json')));
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('alt');
  });
  it('rejects a video that is not a YouTube link', () => {
    const r = VideosSchema.safeParse({
      films: [{ youtube: 'hello', title: { en: 'x', nl: '' }, home: true }],
      performances: [],
      maestro: [],
    });
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('youtube');
  });
  it('accepts an English gold word that is not in the English headline (shown without gold, build warns)', () => {
    const hero = read(join(contentDir, 'home/hero.json'));
    hero.title.accent.en = 'missing';
    expect(messages(HeroSchema.safeParse(hero))).toBe('');
  });
  it('accepts an emptied gold word (a CMS save drops the whole gold word)', () => {
    const hero = read(join(contentDir, 'home/hero.json'));
    delete hero.title.accent;
    const r = HeroSchema.safeParse(hero);
    expect(messages(r)).toBe('');
    expect(r.data!.title.accent).toEqual({ en: '', nl: '' });
  });
  it('accepts a Dutch gold word that is not in the Dutch headline (shown without gold)', () => {
    const hero = read(join(contentDir, 'home/hero.json'));
    hero.title.accent.nl = 'niet-aanwezig';
    expect(messages(HeroSchema.safeParse(hero))).toBe('');
  });
  it('accepts an empty Dutch gold word', () => {
    const hero = read(join(contentDir, 'home/hero.json'));
    hero.title.accent.nl = '';
    expect(messages(HeroSchema.safeParse(hero))).toBe('');
  });
  it('falls back to English for an empty Dutch headline', () => {
    const hero = read(join(contentDir, 'home/hero.json'));
    hero.title.text.nl = '';
    hero.title.accent.nl = '';
    expect(messages(HeroSchema.safeParse(hero))).toBe('');
  });
});

describe('unknown keys (typos) fail with the key name', () => {
  it('top-level typo in a concert file', () => {
    const r = ConcertSchema.safeParse(read(join(fixtures, 'bad-concert-typo-key.json')));
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('visibel');
  });
  it('typo inside a translatable text', () => {
    const r = ConcertSchema.safeParse({ date: '2027-05-01', title: { en: 'x', nl: '', eng: 'y' } });
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('eng');
  });
  it('typo inside a photo in a list', () => {
    const r = GallerySchema.safeParse({ photos: [{ src: 'uploads/hero-choir-stage.jpg', alt: { en: 'a', nl: '' }, captoin: { en: 'c', nl: '' } }] });
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('captoin');
  });
  it('typo in a homepage section file', () => {
    const hero = read(join(contentDir, 'home/hero.json'));
    hero.tilte = hero.title;
    expect(messages(HeroSchema.safeParse(hero))).toContain('tilte');
  });
  it('every object in every schema rejects unknown keys', () => {
    const loose: string[] = [];
    const walk = (s: any, path: string): void => {
      const d = s._zod.def;
      if (['optional', 'default', 'prefault', 'nullable'].includes(d.type)) return walk(d.innerType, path);
      if (d.type === 'pipe') return walk(d.out, path);
      if (d.type === 'array') return walk(d.element, `${path}[]`);
      if (d.type === 'object') {
        if (d.catchall?._zod.def.type !== 'never') loose.push(path || '(root)');
        for (const [k, v] of Object.entries(d.shape)) walk(v, path ? `${path}.${k}` : k);
      }
    };
    for (const [f, schema] of Object.entries({ ...contentFiles, ...developerFiles })) walk(schema, f);
    expect(loose).toEqual([]);
  });
  it('the screen-reader strings live in their own developer-only file, not in the labels', () => {
    expect(Object.keys(developerFiles)).toEqual(['a11y.json']);
    expect(Object.keys(contentFiles)).not.toContain('a11y.json');
    expect(read(join(contentDir, 'ui.json')).screenReader).toBeUndefined();
    expect(UiSchema.safeParse({ ...read(join(contentDir, 'ui.json')), screenReader: read(join(contentDir, 'a11y.json')) }).success).toBe(false);
  });
  it('typo in the interface labels file', () => {
    const ui = read(join(contentDir, 'ui.json'));
    ui.nav.abuot = { en: 'About', nl: '' };
    expect(messages(UiSchema.safeParse(ui))).toContain('abuot');
  });
});

describe('schemaFields', () => {
  it('lists dot paths with required flags', () => {
    const p = schemaFields['partners.json'];
    expect(p).toContainEqual({ path: 'partners', required: false }); // an empty list is allowed
    expect(p).toContainEqual({ path: 'partners[].role.en', required: true });
    expect(p).toContainEqual({ path: 'partners[].url', required: false });
    const c = schemaFields['concerts/*.json'];
    expect(c).toContainEqual({ path: 'title.en', required: true });
    expect(c).toContainEqual({ path: 'visible', required: false });
  });
  it('covers every content file', () => {
    expect(Object.keys(schemaFields).sort()).toEqual(Object.keys(contentFiles).sort());
  });
});

describe('photo paths', () => {
  const photo = (src: string) => PhotoSchema.safeParse({ src, alt: { en: 'a', nl: '' } }).success;
  it('accept photos in media library folders', () => {
    for (const src of ['uploads/x.jpg', '/uploads/x.JPG', 'uploads/2027/x.jpg', 'uploads/2027/spring-concert/x-1.webp', 'uploads/a.b/x.png'])
      expect(photo(src), src).toBe(true);
  });
  it('reject anything outside the uploads folder', () => {
    for (const src of ['uploads/../x.jpg', 'uploads/a/../../x.jpg', 'uploads/./x.jpg', '../uploads/x.jpg', 'x.jpg', 'uploads/', 'uploads/a/', 'uploads//x.jpg', 'https://x.org/uploads/x.jpg'])
      expect(photo(src), src).toBe(false);
  });
});

describe('links accept only http(s)', () => {
  const settings = () => read(join(contentDir, 'settings.json'));
  const bad = ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,<script>alert(1)</script>', 'ftp://example.org'];
  const S = contentFiles['settings.json'];
  const P = contentFiles['partners.json'];
  const C = contentFiles['concerts/*.json'];

  it('rejects javascript: and other schemes in every link field', () => {
    for (const url of bad) {
      expect(S.safeParse({ ...settings(), youtubeChannel: url }).success, `youtubeChannel ${url}`).toBe(false);
      expect(S.safeParse({ ...settings(), socials: [{ label: 'X', url }] }).success, `socials ${url}`).toBe(false);
      expect(S.safeParse({ ...settings(), otherProfiles: [url] }).success, `otherProfiles ${url}`).toBe(false);
      expect(P.safeParse({ partners: [{ name: 'X', role: { en: 'Y' }, url }] }).success, `partner ${url}`).toBe(false);
      expect(C.safeParse({ date: '2027-01-01', title: { en: 'X' }, ticketUrl: url }).success, `ticket ${url}`).toBe(false);
    }
  });

  it('still accepts https links', () => {
    const r = S.safeParse({ ...settings(), youtubeChannel: 'https://www.youtube.com/@x', socials: [{ label: 'X', url: 'http://x.org' }] });
    expect(messages(r)).toBe('');
  });
});

describe('fix round 1 model changes', () => {
  it('partners have no logo field any more', () => {
    const r = contentFiles['partners.json'].safeParse({ partners: [{ name: 'X', role: { en: 'Y' }, logo: 'uploads/x.jpg' }] });
    expect(r.success).toBe(false);
  });
  it('the Maestro ney clip has its own video switch, on by default', () => {
    const m = read(join(contentDir, 'home/maestro.json'));
    delete m.play.loop;
    const r = contentFiles['home/maestro.json'].safeParse(m);
    expect(r.success && (r.data as { play: { loop: boolean } }).play.loop).toBe(true);
  });
  it('ui has the cancelled and postponed labels', () => {
    const ui = UiSchema.parse(read(join(contentDir, 'ui.json')));
    expect(ui.concerts.cancelled).toEqual({ en: 'Cancelled', nl: 'Geannuleerd' });
    expect(ui.concerts.postponed).toEqual({ en: 'Postponed', nl: 'Uitgesteld' });
  });
});
