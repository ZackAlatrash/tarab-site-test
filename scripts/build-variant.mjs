#!/usr/bin/env node
/**
 * Builds the site with some content changed, without touching the real content.
 *
 *   node scripts/build-variant.mjs <name> <overrides.json>
 *
 * Copies the site (src, public, scripts, fonts-src, config) to .variants/<name>/work, applies the
 * overrides and runs the normal build (prebuild + astro build); the result ends up in
 * .variants/<name>/dist. The process's environment is passed on (e.g. TARAB_NOW, PUBLIC_NOINDEX).
 * Exits with the build's exit code; the build's output goes to stdout/stderr as usual.
 *
 * overrides.json maps a content file path (relative to src/content, "src/content/" prefix allowed)
 * to a value that is deep-merged into that file: objects merge key by key, arrays and plain values
 * replace. A file that does not exist yet is created with the value; `null` deletes the file.
 *   { "home/sections.json": { "media": false }, "concerts/2027-03-13-sample-concert.json": { "visible": true } }
 * The special key "$copy" maps a new file under src/assets/uploads to an existing site file to copy
 * there (e.g. a photo in a media library folder):
 *   { "$copy": { "src/assets/uploads/2027/x.jpg": "src/assets/uploads/hero-choir-stage.jpg" } }
 *
 * node_modules is shared through per-package links, except node_modules/.astro (Astro's cache), which
 * is a private copy so variants never share a content data store; the image cache is cloned so the
 * build stays fast.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COPY = ['src', 'public', 'scripts', 'fonts-src', 'astro.config.mjs', 'package.json', 'tsconfig.json'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export function deepMerge(base, over) {
  if (!isObj(base) || !isObj(over)) return over;
  const out = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = k in base ? deepMerge(base[k], v) : v;
  return out;
}

export function applyOverrides(contentDir, overrides) {
  for (const [rel, value] of Object.entries(overrides)) {
    const file = resolve(contentDir, rel.replace(/^\/?(src\/content\/)?/, ''));
    if (!file.startsWith(contentDir + '/')) throw new Error(`Override path is outside src/content: ${rel}`);
    if (value === null) { rmSync(file, { force: true }); continue; }
    const base = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(base === undefined ? value : deepMerge(base, value), null, 2) + '\n');
  }
}

/** Copies site files into the work copy's uploads folder ("$copy" in the overrides). */
export function applyCopies(work, copies = {}) {
  const uploads = join(work, 'src', 'assets', 'uploads');
  for (const [to, from] of Object.entries(copies)) {
    const dst = resolve(work, to);
    const src = resolve(site, from);
    if (!dst.startsWith(uploads + '/')) throw new Error(`$copy target must be inside src/assets/uploads: ${to}`);
    if (!src.startsWith(site + '/') || !existsSync(src)) throw new Error(`$copy source not found in the site: ${from}`);
    mkdirSync(dirname(dst), { recursive: true });
    cpSync(src, dst);
  }
}

function linkNodeModules(work) {
  const src = join(site, 'node_modules');
  const dst = join(work, 'node_modules');
  mkdirSync(dst, { recursive: true });
  for (const entry of readdirSync(src)) {
    if (entry === '.astro' || entry === '.vite') continue;
    symlinkSync(join(src, entry), join(dst, entry));
  }
  const assets = join(src, '.astro', 'assets');
  if (existsSync(assets)) cpSync(assets, join(dst, '.astro', 'assets'), { recursive: true }); // image cache only
}

function main() {
  const [name, overridesFile] = process.argv.slice(2);
  if (!name || !/^[\w-]+$/.test(name) || !overridesFile) {
    console.error('Usage: node scripts/build-variant.mjs <name> <overrides.json>');
    process.exit(2);
  }
  const { $copy, ...overrides } = JSON.parse(readFileSync(resolve(overridesFile), 'utf8'));
  const root = join(site, '.variants', name);
  const work = join(root, 'work');
  rmSync(root, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  for (const p of COPY) if (existsSync(join(site, p))) cpSync(join(site, p), join(work, p), { recursive: true });
  linkNodeModules(work);
  applyCopies(work, $copy);
  applyOverrides(join(work, 'src', 'content'), overrides);

  const r = spawnSync('npm', ['run', 'build'], { cwd: work, stdio: 'inherit', env: process.env });
  if (r.status !== 0) process.exit(r.status ?? 1);
  renameSync(join(work, 'dist'), join(root, 'dist'));
  console.log(`[variant] ${name} -> ${join(root, 'dist')}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
