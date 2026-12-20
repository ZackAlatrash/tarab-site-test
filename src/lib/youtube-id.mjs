/**
 * The one rule for YouTube links, shared by the build (src/lib/youtube.ts), the cover download
 * (scripts/fetch-posters.mjs) and the CMS form (.pages.yml, the YouTube link `pattern`).
 * Accepted: a bare 11-character video ID, or a link containing watch?v=, youtu.be/, /embed/,
 * /shorts/ or /live/ followed by the ID. Plain JavaScript so the Node prebuild script can import it.
 */

/** A bare video ID, e.g. IahgjImYUpw. */
export const BARE_ID = /^[\w-]{11}$/;

/** The ID inside a YouTube link (capture group 1). */
export const ID_IN_URL = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})(?![\w-])/;

/**
 * The same rule as one regular expression for the CMS form field. It matches the whole value
 * (spaces around a bare ID allowed), so it works whether or not the form adds its own ^ and $.
 * tests/unit/youtube.test.ts checks that `.pages.yml` uses exactly this and accepts the same values.
 */
export const CMS_PATTERN = `^(?:\\s*[\\w-]{11}\\s*|[\\s\\S]*${ID_IN_URL.source}[\\s\\S]*)$`;

/**
 * YouTube link or bare ID -> the 11-character ID, or null when it is not a YouTube link.
 * @param {unknown} input
 * @returns {string | null}
 */
export function youTubeIdOrNull(input) {
  const s = String(input ?? '').trim();
  if (BARE_ID.test(s)) return s;
  const m = s.match(ID_IN_URL);
  return m ? m[1] : null;
}
