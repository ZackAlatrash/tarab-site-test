import { describe, it, expect } from 'vitest';
import { galleryLayout, BENTO_SLOTS } from '../../src/lib/gallery';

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
