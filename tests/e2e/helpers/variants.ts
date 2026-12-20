/**
 * Builds content variants of the site with scripts/build-variant.mjs (in parallel) for the e2e checks.
 * A variant is built once per test run: if Playwright restarts its worker after a failure, the result
 * of the first build is reused (the stamp records the runner's pid, the overrides and the env).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { amsterdamDay } from '../../../src/lib/concerts';

export const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const VARIANTS = path.join(SITE, '.variants');

export type Variant = { name: string; overrides: Record<string, unknown>; env?: Record<string, string> };
export type Built = { name: string; code: number; stdout: string; stderr: string; dist: string };

/** The Amsterdam calendar day `days` from now, as YYYY-MM-DD. */
export const dayFromToday = (days: number) => amsterdamDay(new Date(Date.now() + days * 86_400_000));

function runBuild(v: Variant): Promise<Built> {
  mkdirSync(VARIANTS, { recursive: true });
  const dist = path.join(VARIANTS, v.name, 'dist');
  const stampFile = path.join(VARIANTS, `${v.name}.stamp.json`);
  const stamp = JSON.stringify({ run: process.ppid, overrides: v.overrides, env: v.env ?? {} });
  if (existsSync(stampFile)) {
    const prev = JSON.parse(readFileSync(stampFile, 'utf8'));
    if (prev.stamp === stamp) return Promise.resolve(prev.result as Built);
  }
  const overridesFile = path.join(VARIANTS, `${v.name}.overrides.json`);
  writeFileSync(overridesFile, JSON.stringify(v.overrides, null, 2));
  return new Promise((done) => {
    const child = spawn(process.execPath, ['scripts/build-variant.mjs', v.name, overridesFile], {
      cwd: SITE,
      env: { ...process.env, ...(v.env ?? {}) },
    });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => {
      const result: Built = { name: v.name, code: code ?? 1, stdout, stderr, dist };
      writeFileSync(stampFile, JSON.stringify({ stamp, result }));
      done(result);
    });
  });
}

/** Builds all variants, at most `parallel` at a time. */
export async function buildVariants(list: Variant[], parallel = 4): Promise<Record<string, Built>> {
  const out: Record<string, Built> = {};
  const queue = [...list];
  await Promise.all(Array.from({ length: Math.min(parallel, queue.length) }, async () => {
    for (let v = queue.shift(); v; v = queue.shift()) out[v.name] = await runBuild(v);
  }));
  return out;
}
