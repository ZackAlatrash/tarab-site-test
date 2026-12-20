import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { schemaFields } from '../../src/lib/schemas';
// @ts-expect-error plain .mjs helper without types
import { compare } from '../../scripts/check-cms-config.mjs';

const root = process.cwd();
const load = (p: string) => parse(readFileSync(join(root, p), 'utf8'));
const cms = load('.pages.yml');

type Field = Record<string, any>;
const allFields: Field[] = [];
const entries: Field[] = [];
const walkFields = (fields: Field[] = []) => {
  for (const f of fields) {
    allFields.push(f);
    walkFields(f.fields);
  }
};
const walkEntries = (items: Field[]) => {
  for (const e of items) {
    entries.push(e);
    if (e.type === 'group') walkEntries(e.items);
    else walkFields(e.fields);
  }
};
walkEntries(cms.content);

const BANNED = /\b(json|slug|commit|repo|repository|schema|boolean|yaml|markdown)\b/i;

describe('.pages.yml', () => {
  it('matches the content model (no field in the CMS missing from the schema, no required field missing from the CMS)', () => {
    expect(compare(cms, schemaFields)).toEqual([]);
  });

  it('gives every field a label', () => {
    const bad = allFields.filter((f) => !(typeof f.label === 'string' && f.label.trim()));
    expect(bad.map((f) => f.name)).toEqual([]);
  });

  it('puts the hint of a translatable pair right under the English box, not twice', () => {
    const pairs = allFields.filter((f) => f.type === 'object' && f.fields?.length === 2 && f.fields[0].name === 'en' && f.fields[1].name === 'nl');
    for (const p of pairs) {
      expect(p.description, p.label).toBeUndefined();
      expect(p.fields[1].description).toBe('Optional. If empty, Dutch visitors see the English text.');
    }
    expect(allFields.filter((f) => /^English text\./.test(f.description ?? '')).map((f) => f.name)).toEqual([]);
  });

  it('never offers to delete a whole screen, and folds long lists into named rows', () => {
    for (const e of entries) {
      if (e.type === 'file') expect(e.operations, e.name).toEqual({ delete: false });
    }
    const lists = allFields.filter((f) => f.type === 'object' && f.list);
    expect(lists.length).toBeGreaterThan(8);
    for (const l of lists) expect(l.list.collapsible?.collapsed, l.name).toBe(true);
  });

  it('uses plain English: no technical words in labels or descriptions', () => {
    const bad = [...allFields, ...entries].filter((f) => BANNED.test(`${f.label ?? ''} ${f.description ?? ''}`));
    expect(bad.map((f) => f.name)).toEqual([]);
  });

  it('configures the media library for the uploads folder', () => {
    expect(cms.media).toEqual({
      input: 'src/assets/uploads',
      output: 'uploads',
      rename: 'safe',
      maxsize: 15728640,
      extensions: ['jpg', 'jpeg', 'png', 'webp'],
    });
  });

  it('orders the sidebar for the editor, with Buttons and labels last', () => {
    expect(cms.content.map((e: Field) => e.label)).toEqual([
      'Concerts', 'Videos', 'Photos', 'Partners', 'Quotes', 'Homepage', 'Pages', 'Settings', 'Buttons and labels',
    ]);
    const home = cms.content.find((e: Field) => e.label === 'Homepage');
    expect(home.items[0].label).toBe('Show or hide sections');
    expect(home.items.map((i: Field) => i.path)).toContain('src/content/home/hero.json');
    expect(cms.content.find((e: Field) => e.label === 'Pages').items.map((i: Field) => i.path)).toEqual([
      'src/content/pages/anbi.json', 'src/content/pages/privacy.json',
    ]);
  });

  it('lists concerts newest first', () => {
    const c = cms.content[0];
    expect(c).toMatchObject({ type: 'collection', path: 'src/content/concerts', format: 'json' });
    expect(c.view.fields).toEqual(['date', 'title.en', 'city']);
    // List columns are headed by the field's own label, so the concert name is labelled for that.
    expect(c.fields.find((f: Field) => f.name === 'title').fields[0].label).toBe('Concert name');
    expect(c.view.default).toEqual({ sort: 'date', order: 'desc' });
  });

  it('keeps the screen-reader strings out of the editor (developer-only a11y.json)', () => {
    const ui = entries.find((e) => e.path === 'src/content/ui.json')!;
    expect(ui.fields.map((f: Field) => f.name)).not.toContain('screenReader');
    expect(entries.map((e) => e.path)).not.toContain('src/content/a11y.json');
  });

  it('labels every translatable pair English / Nederlands', () => {
    const pairs = allFields.filter((f) => f.type === 'object' && f.fields?.length === 2 && f.fields[0].name === 'en' && f.fields[1].name === 'nl');
    expect(pairs.length).toBeGreaterThan(50);
    const concertTitle = cms.content[0].fields.find((f: Field) => f.name === 'title');
    for (const p of pairs) expect([p.fields[0].label, p.fields[1].label]).toEqual([p === concertTitle ? 'Concert name' : 'English', 'Nederlands']);
  });
});

describe('compare()', () => {
  const schemas = { 'x.json': [{ path: 'a', required: true }, { path: 'b', required: false }] };
  const yml = (fields: Field[]) => ({ content: [{ name: 'x', type: 'file', path: 'src/content/x.json', fields }] });

  it('passes when the CMS covers the required fields', () => {
    expect(compare(yml([{ name: 'a', type: 'string', required: true }]), schemas)).toEqual([]);
  });
  it('reports a field the schema does not know', () => {
    expect(compare(yml([{ name: 'a', type: 'string' }, { name: 'zzz', type: 'string' }]), schemas).join('\n')).toMatch(/zzz/);
  });
  it('reports a required schema field missing from the CMS', () => {
    expect(compare(yml([{ name: 'b', type: 'string' }]), schemas).join('\n')).toMatch(/a/);
  });
  it('catches a dropped required flag on a required leaf', () => {
    const out = compare(yml([{ name: 'a', type: 'string' }]), { 'x.json': [{ path: 'a', required: true }] }).join('\n');
    expect(out).toMatch(/"a" must be marked required/);
  });
  it('catches a required flag on a field the schema treats as optional', () => {
    const out = compare(yml([{ name: 'a', type: 'string', required: true }, { name: 'b', type: 'string', required: true }]), schemas).join('\n');
    expect(out).toMatch(/"b" is marked required/);
  });
  it('exempts leaves inside an optional object, and requires them in list items', () => {
    const s = { 'x.json': [
      { path: 'img', required: false }, { path: 'img.src', required: true },
      { path: 'items', required: false }, { path: 'items[].name', required: true },
    ] };
    const ok = yml([
      { name: 'img', type: 'object', fields: [{ name: 'src', type: 'image' }] },
      { name: 'items', type: 'object', list: true, fields: [{ name: 'name', type: 'string', required: true }] },
    ]);
    expect(compare(ok, s)).toEqual([]);
    const bad = yml([
      { name: 'img', type: 'object', fields: [{ name: 'src', type: 'image', required: true }] },
      { name: 'items', type: 'object', list: true, fields: [{ name: 'name', type: 'string' }] },
    ]);
    expect(compare(bad, s).join('\n')).toMatch(/img\.src.*optional[\s\S]*items\[\]\.name.*must be marked required/);
  });
  it('reports a content file the CMS does not edit', () => {
    expect(compare({ content: [] }, schemas).join('\n')).toMatch(/x\.json/);
  });
});
