/**
 * What a Pages CMS save does to a file, and whether the build still accepts the result.
 *
 * Pages CMS (hosted, merge off) writes back only the keys its form describes in `.pages.yml`
 * (recursively, list items included) and then drops empty values: "", null, [] and {}. A key the
 * build needs but the form does not show is therefore wiped on the first save, and every later build
 * fails. This test runs that save over every content file and collection the CMS edits.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'astro/zod';
import { schemaForFile, contentFiles, SettingsSchema, PhotoSchema } from '../../src/lib/schemas';
import { t } from '../../src/lib/i18n';

const root = process.cwd();
const cms = parse(readFileSync(join(root, '.pages.yml'), 'utf8'));
const CONTENT_ROOT = 'src/content/';

type Field = { name: string; type: string; list?: boolean | { min?: number }; required?: boolean; fields?: Field[] };
type Entry = { name: string; type: 'file' | 'collection'; path: string; fields: Field[] };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Keep only the keys the form describes (recursively; list items too). */
function keepDescribed(fields: Field[], data: unknown): unknown {
  if (Array.isArray(data)) return data.map((d) => keepDescribed(fields, d));
  if (!isObj(data)) return data;
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if (!(f.name in data)) continue;
    out[f.name] = f.type === 'object' ? keepDescribed(f.fields ?? [], data[f.name]) : data[f.name];
  }
  return out;
}

/** Drop "", null, [] and {} (after cleaning their contents). */
function dropEmpty(v: unknown): unknown {
  if (v === null || v === '') return undefined;
  if (Array.isArray(v)) {
    const a = v.map(dropEmpty).filter((x) => x !== undefined);
    return a.length ? a : undefined;
  }
  if (isObj(v)) {
    const o: Record<string, unknown> = {};
    for (const [k, c] of Object.entries(v)) {
      const s = dropEmpty(c);
      if (s !== undefined) o[k] = s;
    }
    return Object.keys(o).length ? o : undefined;
  }
  return v;
}

const cmsSave = (fields: Field[], data: unknown) => dropEmpty(keepDescribed(fields, data)) ?? {};

/** The editor empties every field the form lets them empty (switches stay; list items stay, their optional fields emptied). */
function clearOptional(fields: Field[], data: unknown): unknown {
  if (Array.isArray(data)) return data.map((d) => clearOptional(fields, d));
  if (!isObj(data)) return data;
  const out: Record<string, unknown> = { ...data };
  for (const f of fields) {
    if (!(f.name in data) || f.type === 'boolean' || f.required) continue;
    if (f.type === 'object') out[f.name] = clearOptional(f.fields ?? [], data[f.name]);
    else out[f.name] = f.list ? [] : '';
  }
  return out;
}

/** The editor removes every item from every list that has no minimum. */
function emptyLists(fields: Field[], data: unknown): unknown {
  if (Array.isArray(data)) return data.map((d) => emptyLists(fields, d));
  if (!isObj(data)) return data;
  const out: Record<string, unknown> = { ...data };
  for (const f of fields) {
    if (!(f.name in data)) continue;
    const min = typeof f.list === 'object' ? f.list.min ?? 0 : 0;
    if (f.list && !min && !f.required) out[f.name] = [];
    else if (f.type === 'object') out[f.name] = emptyLists(f.fields ?? [], data[f.name]);
  }
  return out;
}

const entries: Entry[] = [];
const walk = (items: any[]) => {
  for (const e of items) {
    if (e.type === 'group') walk(e.items);
    else entries.push(e);
  }
};
walk(cms.content);

/** [content file relative to src/content/, its CMS entry] for every file the CMS edits. */
const files: [string, Entry][] = entries.flatMap((e) => {
  const rel = e.path.slice(CONTENT_ROOT.length);
  if (e.type !== 'collection') return [[rel, e] as [string, Entry]];
  return readdirSync(join(root, e.path))
    .filter((f) => f.endsWith('.json'))
    .map((f) => [`${rel}/${f}`, e] as [string, Entry]);
});

const problems = (schema: z.ZodType, data: unknown) => {
  const r = schema.safeParse(data);
  return r.success ? '' : z.prettifyError(r.error);
};

describe('a CMS save of the content', () => {
  it('covers every content file the CMS edits', () => {
    expect(entries.every((e) => e.path.startsWith(CONTENT_ROOT))).toBe(true);
    const covered = new Set(entries.map((e) => (e.type === 'collection' ? `${e.path.slice(CONTENT_ROOT.length)}/*.json` : e.path.slice(CONTENT_ROOT.length))));
    expect([...covered].sort()).toEqual(Object.keys(contentFiles).sort());
    expect(files.filter(([f]) => f.startsWith('concerts/')).length).toBeGreaterThanOrEqual(9);
  });

  it.each(files)('%s still builds after a save', (file, entry) => {
    const schema = schemaForFile(file);
    expect(schema, `no schema for ${file}`).toBeTruthy();
    const saved = cmsSave(entry.fields, JSON.parse(readFileSync(join(root, CONTENT_ROOT, file), 'utf8')));
    expect(problems(schema!, saved)).toBe('');
  });

  it.each(files)('%s still builds after the editor empties every optional field', (file, entry) => {
    const data = JSON.parse(readFileSync(join(root, CONTENT_ROOT, file), 'utf8'));
    expect(problems(schemaForFile(file)!, cmsSave(entry.fields, clearOptional(entry.fields, data)))).toBe('');
  });

  it.each(files)('%s still builds after the editor empties every list', (file, entry) => {
    const data = JSON.parse(readFileSync(join(root, CONTENT_ROOT, file), 'utf8'));
    expect(problems(schemaForFile(file)!, cmsSave(entry.fields, emptyLists(entry.fields, data)))).toBe('');
  });

  it('a brand-new concert with only a title still builds (no date: listed under "Also")', () => {
    const concerts = entries.find((e) => e.name === 'concerts')!;
    const fresh = { visible: true, title: { en: 'Spring concert', nl: '' }, date: '', time: '', datePrecision: 'day', venue: { en: '', nl: '' }, image: { src: '', alt: { en: '', nl: '' } } };
    expect(problems(contentFiles['concerts/*.json'], cmsSave(concerts.fields, fresh))).toBe('');
  });
});

describe('a concert photo without a description', () => {
  const concerts = () => entries.find((e) => e.name === 'concerts')!;
  const parse = (image: unknown) => {
    const saved = cmsSave(concerts().fields, { visible: true, title: { en: 'Spring concert', nl: 'Lenteconcert' }, datePrecision: 'day', image });
    return contentFiles['concerts/*.json'].safeParse(saved);
  };
  it.each([
    ['alt emptied', { src: 'uploads/a.jpg', alt: { en: '', nl: '' } }],
    ['alt missing', { src: 'uploads/a.jpg' }],
  ])('builds and is described by the concert title (%s)', (_n, image) => {
    const r = parse(image);
    expect(r.success).toBe(true);
    const photo = (r.data as any).image;
    expect(photo.src).toBe('uploads/a.jpg');
    expect(t(photo.alt, 'en')).toBe('Spring concert');
    expect(t(photo.alt, 'nl')).toBe('Spring concert'); // NL description empty: falls back as usual
  });
  it('keeps a written description', () => {
    expect(((parse({ src: 'uploads/a.jpg', alt: { en: 'Choir on stage' } })).data as any).image.alt.en).toBe('Choir on stage');
  });
  it('other photo slots stay strict', () => {
    expect(PhotoSchema.safeParse({ src: 'uploads/a.jpg', alt: {} }).success).toBe(false);
  });
});

describe('the email rule', () => {
  const find = (fs: any[]): any => { for (const f of fs) { if (f.name === 'email' && f.pattern) return f; const r = f.fields && find(f.fields); if (r) return r; } };
  const pattern = new RegExp(find(entries.flatMap((e) => e.fields)).pattern.regex);
  const emails = ['info@tarabarts.com', 'a@b.c', 'a@b', 'a b@c.com', 'a@b.co m', '@x.com', 'x@.com', 'a..b@x.com', 'a@x..com', "o'neil+tag@mail.example.org", 'a@-x.com', '.a@x.com'];
  it.each(emails)('the CMS form and the build agree on %s', (e) => {
    const build = SettingsSchema.shape.email.safeParse(e).success;
    expect(pattern.test(e), e).toBe(build);
  });
});

describe('the save simulation', () => {
  const fields: Field[] = [
    { name: 'a', type: 'string' },
    { name: 'o', type: 'object', fields: [{ name: 'en', type: 'string' }] },
    { name: 'l', type: 'object', list: true, fields: [{ name: 'x', type: 'string' }] },
  ];
  it('drops keys the form does not describe, also inside objects and list items', () => {
    expect(cmsSave(fields, { a: '1', hidden: 'h', o: { en: 'e', nl: 'n' }, l: [{ x: '1', y: '2' }] })).toEqual({ a: '1', o: { en: 'e' }, l: [{ x: '1' }] });
  });
  it('drops "", null, [] and {}', () => {
    expect(cmsSave(fields, { a: '', o: { en: null }, l: [] })).toEqual({});
    expect(cmsSave(fields, { a: 'k', l: [{ x: '' }, { x: 'y' }] })).toEqual({ a: 'k', l: [{ x: 'y' }] });
  });
  it('would have caught a required group that is not in the form', () => {
    const schema = z.strictObject({ a: z.string(), hidden: z.strictObject({ en: z.string() }) });
    expect(problems(schema, cmsSave(fields, { a: '1', hidden: { en: 'x' } }))).toContain('hidden');
  });
});
