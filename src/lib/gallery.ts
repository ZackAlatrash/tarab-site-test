/**
 * The homepage gallery. D's bento has seven fixed slots (.b-a … .b-g); with fewer photos it would
 * leave empty cells, so one to six photos use a simple grid instead, and no photos hide the section.
 */
export const BENTO_SLOTS = 7;

export function galleryLayout(count: number): 'bento' | 'grid' | 'none' {
  if (count <= 0) return 'none';
  return count >= BENTO_SLOTS ? 'bento' : 'grid';
}
