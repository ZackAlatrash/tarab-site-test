/** YouTube link or bare 11-character ID → the ID. Same rules as scripts/fetch-posters.mjs `parseId`. */
const ID = /^[\w-]{11}$/;
const IN_URL = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})(?![\w-])/;

export function parseYouTubeId(input: string): string {
  const s = String(input ?? '').trim();
  if (ID.test(s)) return s;
  const m = s.match(IN_URL);
  if (m) return m[1];
  throw new Error(`Not a YouTube link: ${s}. Paste the link from the YouTube address bar, e.g. https://www.youtube.com/watch?v=IahgjImYUpw`);
}

export function isYouTube(input: string): boolean {
  try {
    parseYouTubeId(input);
    return true;
  } catch {
    return false;
  }
}
