import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { z } from 'astro/zod';
import {
  ConcertSchema,
  PhotoSchema,
  VideosSchema,
  HeroSchema,
  contentFiles,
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
    for (const f of Object.keys(contentFiles)) {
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
    for (const f of refs) expect(existsSync(join(root, 'src/assets/uploads', f)), f).toBe(true);
  });

  it('keeps visible copy free of em and en dashes', () => {
    for (const p of jsonFiles(contentDir)) expect(readFileSync(p, 'utf8'), p).not.toMatch(/[\u2013\u2014]/);
  });
});

describe('bad content fails with the field name', () => {
  it('concert without a date', () => {
    const r = ConcertSchema.safeParse(read(join(fixtures, 'bad-concert-no-date.json')));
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
  it('rejects a gold word that is not in the headline', () => {
    const hero = read(join(contentDir, 'home/hero.json'));
    hero.title.accent.nl = 'niet-aanwezig';
    const r = HeroSchema.safeParse(hero);
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('accent');
  });
  it('falls back to English for an empty Dutch headline', () => {
    const hero = read(join(contentDir, 'home/hero.json'));
    hero.title.text.nl = '';
    hero.title.accent.nl = '';
    expect(messages(HeroSchema.safeParse(hero))).toBe('');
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
