import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { collectArabic } from './lib/collect.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Latin basics so digits/punctuation next to Arabic text render in the same face.
const BASIC = ' 0123456789.,:;!?-–—()«»"\'/&%+\u200C\u200D\u200F';

export async function subsetArabic({
  contentDir = resolve(root, 'src/content'),
  src = resolve(root, 'fonts-src/Amiri-Regular.ttf'),
  out = resolve(root, 'public/fonts/amiri-arabic-subset.woff2'),
} = {}) {
  const text = [...collectArabic(contentDir)].join('') + BASIC;
  const buf = await subsetFont(readFileSync(src), text, { targetFormat: 'woff2' });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, buf);
  return { out, bytes: buf.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  subsetArabic()
    .then((r) => console.log(`[subset-arabic] ${r.bytes} bytes -> ${r.out}`))
    .catch((e) => { console.error(`[subset-arabic] failed: ${e.message}`); process.exit(1); });
}
