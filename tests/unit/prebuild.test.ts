import { describe, it, expect } from 'vitest';
import { mkdtempSync, statSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as fontkit from 'fontkit';
// @ts-ignore - plain .mjs modules
import { collectArabic, hasJson } from '../../scripts/lib/collect.mjs';
// @ts-ignore
import { subsetArabic } from '../../scripts/subset-arabic.mjs';
// @ts-ignore
import { parseId, posterPath, shouldFetch } from '../../scripts/fetch-posters.mjs';

const fixtures = join(__dirname, '../fixtures/content');

describe('collectArabic', () => {
  it('collects Arabic chars from JSON plus the brand word', () => {
    const s = collectArabic(fixtures);
    expect(s.has('ع')).toBe(true);
    expect(s.has('ط')).toBe(true);
    expect(s.has('a')).toBe(false);
  });
  it('tolerates a missing dir', () => {
    const s = collectArabic(join(fixtures, 'nope'));
    expect([...s].sort().join('')).toBe([...'طرب'].sort().join(''));
  });
});

describe('subsetArabic', () => {
  it('writes a woff2 whose cmap contains U+0639', async () => {
    const out = join(mkdtempSync(join(tmpdir(), 'sub-')), 'f.woff2');
    await subsetArabic({ contentDir: fixtures, out });
    expect(statSync(out).size).toBeGreaterThan(1024);
    const font: any = fontkit.create(readFileSync(out));
    expect(font.hasGlyphForCodePoint(0x0639)).toBe(true);
  });
});

describe('posters', () => {
  it('parses ids and builds paths', () => {
    expect(parseId('https://youtu.be/IahgjImYUpw?t=3')).toBe('IahgjImYUpw');
    expect(parseId('https://www.youtube.com/watch?v=WRfPQa6yBBQ&x=1')).toBe('WRfPQa6yBBQ');
    expect(parseId('j0_yxGInchw')).toBe('j0_yxGInchw');
    expect(parseId('https://www.youtube.com/live/IahgjImYUpw?si=x')).toBe('IahgjImYUpw');
    expect(parseId('bad')).toBe(null);
    expect(posterPath('abc')).toMatch(/src\/assets\/video-posters\/abc\.jpg$/);
  });
});

describe('guards', () => {
  it('hasJson detects presence of content JSON', () => {
    expect(hasJson(fixtures)).toBe(true);
    expect(hasJson(join(fixtures, 'nope'))).toBe(false);
    expect(hasJson(mkdtempSync(join(tmpdir(), 'empty-')))).toBe(false);
  });
  it('shouldFetch re-fetches missing or small posters only', () => {
    expect(shouldFetch(null)).toBe(true);
    expect(shouldFetch(960)).toBe(true);
    expect(shouldFetch(1280)).toBe(false);
    expect(shouldFetch(1920)).toBe(false);
  });
});
