import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchPosters } from './fetch-posters.mjs';
import { subsetArabic } from './subset-arabic.mjs';
import { hasJson } from './lib/collect.mjs';

const contentDir = resolve(dirname(fileURLToPath(import.meta.url)), '../src/content');

await fetchPosters();
if (hasJson(contentDir)) {
  const r = await subsetArabic({ contentDir });
  console.log(`[prebuild] Arabic subset ${r.bytes} bytes`);
} else {
  console.warn('[prebuild] WARNING: no content JSON found; keeping the committed Arabic subset');
}
