/** YouTube link or bare 11-character ID → the ID. The rule itself lives in youtube-id.mjs (shared with fetch-posters and the CMS form). */
import { youTubeIdOrNull } from './youtube-id.mjs';

export function parseYouTubeId(input: string): string {
  const id = youTubeIdOrNull(input);
  if (id) return id;
  const s = String(input ?? '').trim();
  throw new Error(`Not a YouTube link: ${s}. Paste the link from the YouTube address bar, e.g. https://www.youtube.com/watch?v=IahgjImYUpw`);
}

export function isYouTube(input: string): boolean {
  return youTubeIdOrNull(input) !== null;
}
