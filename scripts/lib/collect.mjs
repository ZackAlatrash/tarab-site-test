import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

function* jsonFiles(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* jsonFiles(p);
    else if (name.endsWith('.json')) yield p;
  }
}

/** True when at least one JSON file exists under `dir`. */
export function hasJson(dir) {
  for (const _ of jsonFiles(dir)) return true;
  return false;
}

/** Every Arabic-block character found in any JSON under `dir`, plus the brand word. */
export function collectArabic(dir) {
  const chars = new Set([...'طرب']);
  for (const file of jsonFiles(dir)) {
    for (const ch of readFileSync(file, 'utf8')) if (ARABIC.test(ch)) chars.add(ch);
  }
  return chars;
}
