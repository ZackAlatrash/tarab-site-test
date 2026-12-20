import { fetchPosters } from './fetch-posters.mjs';
import { subsetArabic } from './subset-arabic.mjs';

await fetchPosters();
const r = await subsetArabic();
console.log(`[prebuild] Arabic subset ${r.bytes} bytes`);
