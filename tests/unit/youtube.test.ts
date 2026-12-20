import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { parseYouTubeId, isYouTube } from '../../src/lib/youtube';
import { CMS_PATTERN } from '../../src/lib/youtube-id.mjs';
// @ts-expect-error plain .mjs script without types
import { parseId } from '../../scripts/fetch-posters.mjs';

describe('parseYouTubeId', () => {
  it.each([
    'https://www.youtube.com/watch?v=IahgjImYUpw&t=30s',
    'https://youtu.be/IahgjImYUpw?si=x',
    'https://www.youtube.com/shorts/IahgjImYUpw',
    'IahgjImYUpw',
    '  https://m.youtube.com/watch?feature=share&v=IahgjImYUpw  ',
    'https://www.youtube-nocookie.com/embed/IahgjImYUpw',
    'https://www.youtube.com/embed/IahgjImYUpw?start=10',
    'youtu.be/IahgjImYUpw',
    'https://youtube.com/shorts/IahgjImYUpw?feature=share',
    'https://www.youtube.com/live/IahgjImYUpw?si=abc',
    'https://youtube.com/live/IahgjImYUpw',
  ])('extracts the id from %s', (input) => {
    expect(parseYouTubeId(input)).toBe('IahgjImYUpw');
  });
  it('keeps ids with - and _', () => {
    expect(parseYouTubeId('https://youtu.be/j0_yxGInchw')).toBe('j0_yxGInchw');
  });
  it('throws a readable error on garbage', () => {
    expect(() => parseYouTubeId('hello')).toThrow('Not a YouTube link: hello');
  });
  it('throws on an empty value', () => {
    expect(() => parseYouTubeId('')).toThrow(/Not a YouTube link/);
  });
});

/** Every form the editor might paste, valid and not. */
const CORPUS = [
  'IahgjImYUpw', '  IahgjImYUpw ', 'j0_yxGInchw',
  'https://www.youtube.com/watch?v=IahgjImYUpw', 'https://www.youtube.com/watch?v=IahgjImYUpw&t=30s',
  'https://m.youtube.com/watch?feature=share&v=IahgjImYUpw', 'https://youtu.be/IahgjImYUpw?si=x', 'youtu.be/IahgjImYUpw',
  'https://www.youtube-nocookie.com/embed/IahgjImYUpw', 'https://www.youtube.com/shorts/IahgjImYUpw',
  'https://www.youtube.com/live/IahgjImYUpw?si=abc', ' https://youtube.com/live/IahgjImYUpw ',
  '', ' ', 'hello', 'IahgjImYUp', 'IahgjImYUpwX', 'https://www.youtube.com/watch?v=IahgjImYUpwX',
  'https://www.youtube.com/@majedsaraydeen7241', 'https://vimeo.com/123456789', 'https://www.youtube.com/live/short',
  'https://youtu.be/', 'https://www.youtube.com/playlist?list=PL1234567890',
];

describe('one rule for YouTube links (build, cover download, CMS form)', () => {
  const cms = parse(readFileSync(join(process.cwd(), '.pages.yml'), 'utf8'));
  const videos = cms.content.find((e: { name: string }) => e.name === 'videos');
  const youtubeFields = ['films', 'performances', 'maestro'].map(
    (list) => videos.fields.find((f: { name: string }) => f.name === list).fields.find((f: { name: string }) => f.name === 'youtube'),
  );

  it('the cover download reads the same ID as the build, /live/ links included', () => {
    for (const s of CORPUS) expect(parseId(s), s).toBe(isYouTube(s) ? parseYouTubeId(s) : null);
    expect(parseId('https://www.youtube.com/live/IahgjImYUpw')).toBe('IahgjImYUpw');
  });

  it('every YouTube link field in the CMS uses the shared pattern with a plain message', () => {
    for (const f of youtubeFields) {
      expect(f.pattern.regex).toBe(CMS_PATTERN);
      expect(f.pattern.message).toMatch(/^This is not a YouTube link\./);
    }
  });

  it('the CMS form accepts exactly what the build accepts', () => {
    const re = new RegExp(CMS_PATTERN);
    const anchored = new RegExp(`^(?:${CMS_PATTERN})$`); // in case the form anchors the pattern itself
    for (const s of CORPUS) {
      expect(re.test(s), s).toBe(isYouTube(s));
      expect(anchored.test(s), s).toBe(isYouTube(s));
    }
  });
});
