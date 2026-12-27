/**
 * Lighthouse-style checks on the production build (spec §9): axe 0 serious/critical, phone first load
 * ≤ 2 MB transferred, CLS ≤ 0.05, 0 console errors, nothing from other hosts before a press, and a
 * normal build (no PUBLIC_NOINDEX) is indexable. The build is served with gzip, as a static host does.
 * Measured numbers go to test-results/quality-metrics.json (and to the test's annotations).
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { serveStatic, type Served } from './helpers/static-server';
import { ANBI_ON, SITE } from './helpers/variants';

const DIST = path.join(SITE, 'dist');
const METRICS = path.join(SITE, 'test-results', 'quality-metrics.json');
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
/** A real phone: 390×844 CSS px at DPR 2 or 3, mobile viewport, touch (so srcset picks 2–3× files). */
const phone = (browser: Browser, dpr: number) =>
  browser.newContext({ viewport: PHONE, deviceScaleFactor: dpr, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
const MB2 = 2_000_000; // 2 MB, decimal (the stricter reading)

let site: Served;
test.use({ reducedMotion: 'no-preference' });
test.describe.configure({ timeout: 120_000 });
test.beforeAll(async () => {
  expect(existsSync(path.join(DIST, 'index.html')), 'dist/ is built').toBe(true);
  site = await serveStatic(DIST, { gzip: true });
});
test.afterAll(async () => { await site?.close(); });

function record(key: string, value: unknown) {
  mkdirSync(path.dirname(METRICS), { recursive: true });
  const all = existsSync(METRICS) ? JSON.parse(readFileSync(METRICS, 'utf8')) : {};
  all[key] = value;
  writeFileSync(METRICS, JSON.stringify(all, null, 2));
  test.info().annotations.push({ type: key, description: JSON.stringify(value) });
}

async function stepScroll(page: Page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= h; y += 300) {
    await page.evaluate((t) => window.scrollTo(0, t), y);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(1200);
}

for (const p of ['/', '/nl/', '/privacy/', ...(ANBI_ON ? ['/anbi/'] : []), '/gallery/']) {
  for (const vp of [DESKTOP, PHONE]) {
    test(`axe: ${p} at ${vp.width} has no serious or critical violations`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto(site.url + p, { waitUntil: 'load' });
      await stepScroll(page); // reveal everything first: axe judges what a reader sees
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(600);
      const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
      const bad = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      record(`axe ${p} ${vp.width}`, { serious: bad.length, all: res.violations.map((v) => `${v.id} (${v.impact}, ${v.nodes.length})`) });
      expect(bad.map((v) => `${v.id}: ${v.help} — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    });
  }
}

for (const p of ['/', '/nl/']) {
  for (const dpr of [2, 3]) {
    test(`weight: phone (DPR ${dpr}) first load of ${p} is at most 2 MB transferred`, async ({ browser }) => {
      const context = await phone(browser, dpr);
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      const reqs = new Map<string, { url: string; type: string; encoded: number; decoded: number }>();
      cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url, type: e.type ?? '', encoded: 0, decoded: 0 }));
      cdp.on('Network.dataReceived', (e) => { const r = reqs.get(e.requestId); if (r) { r.decoded += e.dataLength; r.encoded += e.encodedDataLength; } });
      cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) r.encoded = Math.max(r.encoded, e.encodedDataLength); });
      const errors: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));

      await page.goto(site.url + p, { waitUntil: 'networkidle' });
      await page.waitForTimeout(2500); // the hero clip starts 700 ms after load; let it settle
      await page.waitForLoadState('networkidle');
      await context.close();

      const list = [...reqs.values()];
      const compressed = list.reduce((s, r) => s + r.encoded, 0);
      const uncompressed = list.reduce((s, r) => s + r.decoded, 0);
      const byType: Record<string, number> = {};
      for (const r of list) byType[r.type] = (byType[r.type] ?? 0) + r.encoded;
      const top = list.sort((a, b) => b.encoded - a.encoded).slice(0, 10).map((r) => `${(r.encoded / 1024).toFixed(0)} KB ${new URL(r.url).pathname}`);
      record(`weight ${p} 390 dpr${dpr}`, { compressed, uncompressed, requests: list.length, byType, top });
      expect(errors).toEqual([]);
      expect(compressed, `compressed ${compressed} B; largest: ${top.join(', ')}`).toBeLessThanOrEqual(MB2);
    });
  }
}

/** Cumulative layout shift (session-free sum of shifts without recent input), from page start. */
async function cls(page: Page) {
  return page.evaluate(() => new Promise<number>((done) => {
    let total = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) total += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
    setTimeout(() => done(total), 300);
  }));
}

for (const p of ['/', '/nl/']) {
  for (const vp of [PHONE, DESKTOP]) {
    test(`CLS: ${p} at ${vp.width}${vp === PHONE ? ' (phone, DPR 3)' : ''} stays at or under 0.05`, async ({ browser }) => {
      const context = vp === PHONE ? await phone(browser, 3) : await browser.newContext({ viewport: vp, reducedMotion: 'no-preference' });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(site.url + p, { waitUntil: 'load' });
      await page.waitForTimeout(3000);
      const load = await cls(page);
      await stepScroll(page);
      const scrolled = await cls(page);
      await context.close();
      record(`cls ${p} ${vp.width}${vp === PHONE ? ' dpr3' : ''}`, { load: +load.toFixed(4), afterScroll: +scrolled.toFixed(4) });
      expect(load, 'CLS during load').toBeLessThanOrEqual(0.05);
      expect(scrolled, 'CLS through a full scroll').toBeLessThanOrEqual(0.05);
      expect(errors).toEqual([]);
    });
  }
}

test('privacy: nothing is requested from another host (fonts, YouTube) before a press', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (r) => { const h = new URL(r.url()).hostname; if (!['127.0.0.1', 'localhost'].includes(h) && !r.url().startsWith('data:')) outside.push(r.url()); });
  for (const vp of [DESKTOP, PHONE]) {
    await page.setViewportSize(vp);
    for (const p of ['/', '/nl/', '/gallery/', '/privacy/']) {
      await page.goto(site.url + p, { waitUntil: 'load' });
      await stepScroll(page);
    }
  }
  expect(outside).toEqual([]);
});

test('a normal build (no PUBLIC_NOINDEX) can be indexed', async ({ page, request }) => {
  for (const p of ['/', '/nl/', '/privacy/', ...(ANBI_ON ? ['/anbi/'] : []), '/gallery/', '/nl/gallery/']) {
    await page.goto(site.url + p);
    const robots = page.locator('meta[name="robots"]');
    if (await robots.count()) await expect(robots).not.toHaveAttribute('content', /noindex/);
  }
  const txt = await (await request.get(site.url + '/robots.txt')).text();
  expect(txt).not.toMatch(/^Disallow:\s*\/\s*$/m);
  expect(txt).toMatch(/Sitemap:/);
  expect((await request.get(site.url + '/sitemap-index.xml')).status()).toBe(200);
});
