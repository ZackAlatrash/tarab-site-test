/**
 * Visual parity with design D (designs/option-d, served statically, ?upcoming=0 because the seed's only
 * upcoming concert, the sample, is hidden). For 1440×900 and 390×844, EN and NL, motion on, after a
 * full stepped scroll: same section order, every section's height within ±8% of D's, no horizontal
 * overflow, no console errors. Each section is saved side by side (D left, site right) in
 * <artefacts>/sections/, and <artefacts>/REPORT.md lists every section with its difference. Artefacts go
 * to test-results/parity; `UPDATE_PARITY=1 npm run e2e` refreshes the committed baseline in tests/parity.
 * REPORT.md is written only when all four runs come from the same test run.
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { serveStatic, type Served } from './helpers/static-server';
import { ARTEFACTS, RUN_ID, SITE } from './helpers/variants';

const OUT = ARTEFACTS; // test-results/parity, or the committed tests/parity with UPDATE_PARITY=1
const SHOTS = path.join(OUT, 'sections');
const RUNS = path.join(OUT, 'runs');
const LIMIT = 8; // % allowed
const FLAG = 3; // % listed in the report
/** Differences that are known and accepted, with the reason (shown in the report). */
const EXPECTED: Record<string, string> = {
  choir: 'expected: “Meet the singers” link is hidden by the spec (§3 Non-goals: no Members page yet), so the choir section is shorter than D’s',
};

type Sec = { key: string; top: number; h: number };
type Capture = { sections: Sec[]; overflowX: number; errors: string[]; shot: Buffer; scrollHeight: number };

let d: Served;
test.use({ reducedMotion: 'no-preference', deviceScaleFactor: 1 });
test.describe.configure({ timeout: 240_000 });
test.beforeAll(async () => { d = await serveStatic(path.resolve(SITE, '..')); });
test.afterAll(async () => { await d?.close(); writeReport(); });

async function stepScroll(page: Page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= h; y += 300) {
    await page.evaluate((t) => window.scrollTo(0, t), y);
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(1500);
}

async function capture(browser: Browser, url: string, vp: { width: number; height: number }): Promise<Capture> {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  await stepScroll(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);
  const m = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    overflowX: document.documentElement.scrollWidth - innerWidth,
    sections: [...document.querySelectorAll<HTMLElement>('main > section, body > footer')].map((el) => {
      const r = el.getBoundingClientRect();
      return { key: el.id || el.classList[0], top: Math.round(r.top + scrollY), h: Math.round(r.height) };
    }),
  }));
  const shot = await page.screenshot({ fullPage: true, type: 'png' });
  await ctx.close();
  return { ...m, errors, shot };
}

async function crop(png: Buffer, s: Sec, width: number) {
  const meta = await sharp(png).metadata();
  const top = Math.min(Math.max(0, s.top), meta.height! - 1);
  const height = Math.max(1, Math.min(s.h, meta.height! - top));
  return { buf: await sharp(png).extract({ left: 0, top, width, height }).png().toBuffer(), height };
}

/** D left, site right, 24 px apart; 1440-wide pairs are halved to keep the files small. */
async function sideBySide(file: string, dShot: Buffer, sShot: Buffer, ds: Sec, ss: Sec, width: number) {
  const [a, b] = await Promise.all([crop(dShot, ds, width), crop(sShot, ss, width)]);
  const gap = 24;
  const H = Math.max(a.height, b.height);
  let img = sharp({ create: { width: width * 2 + gap, height: H, channels: 3, background: '#ff00ff' } })
    .composite([{ input: a.buf, left: 0, top: 0 }, { input: b.buf, left: width + gap, top: 0 }]);
  const scale = width > 800 ? 0.5 : 1;
  const buf = await img.png().toBuffer();
  img = sharp(buf);
  if (scale !== 1) img = img.resize(Math.round((width * 2 + gap) * scale));
  await img.jpeg({ quality: 60, mozjpeg: true }).toFile(file);
}

const VPS = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
for (const vp of VPS) {
  for (const lang of ['en', 'nl'] as const) {
    test(`parity with D at ${vp.width}×${vp.height}, ${lang.toUpperCase()}`, async ({ browser, baseURL }) => {
      const dUrl = `${d.url}/designs/option-d/index.html?upcoming=0${lang === 'nl' ? '&lang=nl' : ''}`;
      const sUrl = `${baseURL}${lang === 'nl' ? '/nl/' : '/'}`;
      const D = await capture(browser, dUrl, vp);
      const S = await capture(browser, sUrl, vp);

      const tag = `${vp.width}-${lang}`;
      mkdirSync(SHOTS, { recursive: true });
      mkdirSync(RUNS, { recursive: true });
      const rows = D.sections.map((ds, i) => {
        const ss = S.sections.find((x) => x.key === ds.key);
        return { i, key: ds.key, d: ds.h, s: ss?.h ?? null, pct: ss ? ((ss.h - ds.h) / ds.h) * 100 : null };
      });
      for (const r of rows) {
        const ds = D.sections[r.i];
        const ss = S.sections.find((x) => x.key === r.key);
        if (ss) await sideBySide(path.join(SHOTS, `${tag}-${String(r.i + 1).padStart(2, '0')}-${r.key}.jpg`), D.shot, S.shot, ds, ss, vp.width);
      }
      writeFileSync(path.join(RUNS, `${tag}.json`), JSON.stringify({
        run: RUN_ID, vp, lang, page: { d: D.scrollHeight, s: S.scrollHeight }, overflowX: { d: D.overflowX, s: S.overflowX },
        errors: { d: D.errors, s: S.errors }, order: { d: D.sections.map((x) => x.key), s: S.sections.map((x) => x.key) }, rows,
      }, null, 2));

      expect(S.sections.map((x) => x.key), 'section order').toEqual(D.sections.map((x) => x.key));
      for (const r of rows) expect(Math.abs(r.pct ?? 100), `${r.key}: D ${r.d}px, site ${r.s}px`).toBeLessThanOrEqual(LIMIT);
      expect(S.overflowX, 'horizontal overflow').toBeLessThanOrEqual(0);
      expect(S.errors, 'console errors on the site').toEqual([]);
    });
  }
}

/** REPORT.md from every run file present (one per viewport × language). */
function writeReport() {
  if (!existsSync(RUNS)) return;
  const runs = readdirSync(RUNS).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(path.join(RUNS, f), 'utf8')))
    .filter((r) => r.run === RUN_ID)
    .sort((a, b) => b.vp.width - a.vp.width || a.lang.localeCompare(b.lang));
  if (runs.length !== VPS.length * 2) return; // a partial run: keep the last complete report
  const fmt = (n: number | null) => (n == null ? 'missing' : `${n > 0 ? '+' : ''}${n.toFixed(1)}%`);
  const lines: string[] = [
    '# Parity report: site vs design D',
    '',
    `Generated by \`tests/e2e/parity.spec.ts\`. D = \`designs/option-d/index.html?upcoming=0\` (\`&lang=nl\` for NL), served statically; site = the production build. Motion on, after a full stepped scroll (300 px / 150 ms). Heights are each section's laid-out height in CSS px.`,
    '',
    `Limit: every section within ±${LIMIT}% (test fails beyond). Sections beyond ±${FLAG}% are listed under "Over ±${FLAG}%". Side-by-side crops (D left, site right) are in \`sections/\`, named \`<width>-<lang>-<nn>-<section>.jpg\`; 1440 pairs are scaled to 50%.`,
    '',
  ];
  const over: string[] = [];
  for (const r of runs) {
    const same = JSON.stringify(r.order.d) === JSON.stringify(r.order.s);
    lines.push(`## ${r.vp.width}×${r.vp.height}, ${r.lang.toUpperCase()}`, '');
    lines.push(`Page height: D ${r.page.d} px, site ${r.page.s} px (${fmt(((r.page.s - r.page.d) / r.page.d) * 100)}). Section order identical: ${same ? 'yes' : `**no** (D: ${r.order.d.join(', ')}; site: ${r.order.s.join(', ')})`}. Horizontal overflow: D ${r.overflowX.d}, site ${r.overflowX.s}. Console errors: D ${r.errors.d.length}, site ${r.errors.s.length}.`, '');
    lines.push('| # | Section | D (px) | Site (px) | Δ |', '|---|---|---:|---:|---:|');
    for (const row of r.rows) {
      const flag = row.pct == null || Math.abs(row.pct) > FLAG;
      lines.push(`| ${row.i + 1} | ${row.key} | ${row.d} | ${row.s ?? '–'} | ${flag ? '**' : ''}${fmt(row.pct)}${flag ? '**' : ''} |`);
      if (flag) over.push(`- ${r.vp.width} ${r.lang.toUpperCase()} · **${row.key}** ${fmt(row.pct)} (D ${row.d} px, site ${row.s ?? '–'} px)${EXPECTED[row.key] ? ` · ${EXPECTED[row.key]}` : ''}`);
    }
    lines.push('');
  }
  lines.push(`## Over ±${FLAG}%`, '', ...(over.length ? over : ['None.']), '');
  writeFileSync(path.join(OUT, 'REPORT.md'), lines.join('\n'));
}
