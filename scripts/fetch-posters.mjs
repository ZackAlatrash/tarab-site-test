import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const posterPath = (id) => resolve(root, 'src/assets/video-posters', `${id}.jpg`);

/** Full YouTube URL or bare 11-char ID -> ID, else null. */
export function parseId(input) {
  const s = String(input ?? '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/);
  return m ? m[1] : null;
}

/** Re-fetch when there is no poster yet, or the existing one is narrower than a maxres image. */
export const shouldFetch = (existingWidth) => existingWidth == null || existingWidth < 1280;

/** Returns { buf } on success, { buf: null } on HTTP failure, { network: true } if the network is unreachable. */
async function download(id) {
  for (const name of ['maxresdefault', 'hqdefault']) {
    try {
      const res = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`, { signal: AbortSignal.timeout(15000) });
      if (res.ok) return { buf: Buffer.from(await res.arrayBuffer()) };
    } catch {
      return { buf: null, network: true };
    }
  }
  return { buf: null };
}

/** Centre-crop to 16:9 and write JPEG q88. */
export async function crop169(buf) {
  const { width, height } = await sharp(buf).metadata();
  let w = width, h = height;
  if (w / h > 16 / 9) w = Math.round((h * 16) / 9); else h = Math.round((w * 9) / 16);
  return sharp(buf)
    .extract({ left: Math.floor((width - w) / 2), top: Math.floor((height - h) / 2), width: w, height: h })
    .jpeg({ quality: 88 })
    .toBuffer();
}

/** Crop black letterbox bars, then force 16:9. */
async function toPoster(buf) {
  const trimmed = await sharp(buf).trim({ background: '#000', threshold: 20 }).toBuffer();
  return crop169(trimmed);
}

export async function fetchPosters(videosFile = resolve(root, 'src/content/videos.json')) {
  if (!existsSync(videosFile)) return;
  let data;
  try { data = JSON.parse(readFileSync(videosFile, 'utf8')); }
  catch (e) { console.warn(`[posters] cannot read ${videosFile}: ${e.message}`); return; }
  const ids = new Set();
  for (const list of Object.values(data)) {
    if (!Array.isArray(list)) continue;
    for (const v of list) { const id = parseId(v?.youtube); if (id) ids.add(id); }
  }
  mkdirSync(dirname(posterPath('x')), { recursive: true });
  for (const id of ids) {
    const file = posterPath(id);
    const existing = existsSync(file) ? (await sharp(file).metadata()).width : null;
    if (!shouldFetch(existing)) continue;
    try {
      const { buf, network } = await download(id);
      if (network) { console.warn('[posters] WARNING: network unreachable; keeping existing posters'); return; }
      if (!buf) { console.warn(`[posters] WARNING: could not download poster for ${id}; continuing`); continue; }
      const poster = await toPoster(buf);
      const width = (await sharp(poster).metadata()).width;
      if (existing != null && width <= existing) continue;
      writeFileSync(file, poster);
      console.log(`[posters] fetched ${id}`);
    } catch (e) {
      console.warn(`[posters] WARNING: ${id} failed (${e.message}); continuing`);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await fetchPosters();
