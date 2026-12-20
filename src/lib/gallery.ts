/**
 * The homepage gallery. D's bento has seven fixed slots (.b-a … .b-g); with fewer photos it would
 * leave empty cells, so one to six photos use a simple grid instead, and no photos hide the section.
 */
export const BENTO_SLOTS = 7;

export function galleryLayout(count: number): 'bento' | 'grid' | 'none' {
  if (count <= 0) return 'none';
  return count >= BENTO_SLOTS ? 'bento' : 'grid';
}

/**
 * `sizes` for photo `i` of `count` in the fallback grid (Gallery.astro's .gallery__grid): one photo is
 * full width; two or four sit in two columns everywhere; otherwise two columns up to 700 px (an odd
 * count's first photo spans the row there) and three above (five photos: the first spans two).
 */
export function gridSizes(count: number, i: number): string {
  if (count <= 1) return '100vw';
  if (count === 2 || count === 4) return '50vw';
  const phone = i === 0 && count % 2 === 1 ? '100vw' : '50vw';
  const wide = i === 0 && count === 5 ? '67vw' : '33vw';
  return `(max-width: 700px) ${phone}, ${wide}`;
}
