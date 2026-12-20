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

async function download(id) {
  for (const name of ['maxresdefault', 'hqdefault']) {
    try {
      const res = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`, { signal: AbortSignal.timeout(15000) });
      if (res.ok) return Buffer.from(await res.arrayBuffer());
    } catch { /* try next */ }
  }
  return null;
}

/** Crop black letterbox bars, then force 16:9. */
async function toPoster(buf) {
  const trimmed = await sharp(buf).trim({ background: '#000', threshold: 20 }).toBuffer({ resolveWithObject: true });
  const { width, height } = trimmed.info;
  let w = width, h = height;
  if (w / h > 16 / 9) w = Math.round((h * 16) / 9); else h = Math.round((w * 9) / 16);
  return sharp(trimmed.data)
    .extract({ left: Math.floor((width - w) / 2), top: Math.floor((height - h) / 2), width: w, height: h })
    .jpeg({ quality: 88 })
    .toBuffer();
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
    if (existsSync(posterPath(id))) continue;
    try {
      const buf = await download(id);
      if (!buf) { console.warn(`[posters] WARNING: could not download poster for ${id}; continuing`); continue; }
      writeFileSync(posterPath(id), await toPoster(buf));
      console.log(`[posters] fetched ${id}`);
    } catch (e) {
      console.warn(`[posters] WARNING: ${id} failed (${e.message}); continuing`);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await fetchPosters();
