import { describe, it, expect } from 'vitest';
import { parseYouTubeId } from '../../src/lib/youtube';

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
