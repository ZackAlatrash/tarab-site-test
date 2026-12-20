import { describe, it, expect } from 'vitest';
import { galleryLayout, gridSizes, BENTO_SLOTS } from '../../src/lib/gallery';

describe('galleryLayout', () => {
  it('uses D’s bento with seven or more photos (first seven shown)', () => {
    expect(galleryLayout(7)).toBe('bento');
    expect(galleryLayout(12)).toBe('bento');
    expect(BENTO_SLOTS).toBe(7);
  });
  it('falls back to a simple grid with one to six photos, so no bento cell stays empty', () => {
    for (const n of [1, 2, 3, 4, 5, 6]) expect(galleryLayout(n)).toBe('grid');
  });
  it('hides the section with no photos', () => {
    expect(galleryLayout(0)).toBe('none');
  });
});

describe('gridSizes (the fallback grid’s `sizes`, matching its columns)', () => {
  it('one photo spans the full width', () => {
    expect(gridSizes(1, 0)).toBe('100vw');
  });
  it('two or four photos sit in two columns on every screen', () => {
    for (const n of [2, 4]) for (let i = 0; i < n; i++) expect(gridSizes(n, i)).toBe('50vw');
  });
  it('three or six photos: two columns on phones, three wider up; an odd first photo spans the phone row', () => {
    expect(gridSizes(3, 0)).toBe('(max-width: 700px) 100vw, 33vw');
    expect(gridSizes(3, 1)).toBe('(max-width: 700px) 50vw, 33vw');
    for (let i = 0; i < 6; i++) expect(gridSizes(6, i)).toBe('(max-width: 700px) 50vw, 33vw');
  });
  it('five photos: the first spans two of three columns (and the phone row)', () => {
    expect(gridSizes(5, 0)).toBe('(max-width: 700px) 100vw, 67vw');
    expect(gridSizes(5, 4)).toBe('(max-width: 700px) 50vw, 33vw');
  });
});
