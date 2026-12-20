// Parity capture: design D (?upcoming=0) vs the Astro build, motion on, after a full stepped scroll.
// Usage: node tests/parity/task5/capture.mjs <D base url> <site base url> [out dir]
// e.g.   node tests/parity/task5/capture.mjs http://127.0.0.1:4610/designs/option-d/index.html?upcoming=0 http://localhost:4321/
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [dUrl, siteUrl, outArg] = process.argv.slice(2);
const out = resolve(outArg || dirname(fileURLToPath(import.meta.url)));
const VPS = [{ name: '1440', width: 1440, height: 900 }, { name: '390', width: 390, height: 844 }];
const TARGETS = [{ name: 'd', url: dUrl }, { name: 'site', url: siteUrl }];

const browser = await chromium.launch();
const report = {};
for (const vp of VPS) {
  for (const tg of TARGETS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(tg.url, { waitUntil: 'load' });
    await page.waitForTimeout(800);
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= h; y += 300) { await page.evaluate((t) => window.scrollTo(0, t), y); await page.waitForTimeout(150); }
    await page.waitForTimeout(1500);
    const metrics = await page.evaluate(() => {
      const els = [...document.querySelectorAll('main > section, body > footer')];
      return {
        scrollHeight: document.documentElement.scrollHeight,
        overflowX: document.documentElement.scrollWidth - innerWidth,
        sections: els.map((el) => ({ key: el.id || el.classList[0], top: Math.round(el.getBoundingClientRect().top + scrollY), h: Math.round(el.getBoundingClientRect().height) })),
      };
    });
    report[`${tg.name}-${vp.name}`] = { ...metrics, errors };
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/${tg.name}-${vp.name}-full.jpg`, fullPage: true, type: 'jpeg', quality: 55 });
    await ctx.close();
  }
}
await browser.close();
writeFileSync(`${out}/metrics.json`, JSON.stringify(report, null, 2));
for (const vp of VPS) {
  const d = report[`d-${vp.name}`], s = report[`site-${vp.name}`];
  console.log(`\n== ${vp.name}: page height D ${d.scrollHeight} / site ${s.scrollHeight}; overflowX ${d.overflowX}/${s.overflowX}; errors ${d.errors.length}/${s.errors.length}`);
  for (const sec of d.sections) {
    const m = s.sections.find((x) => x.key === sec.key);
    console.log(`${sec.key.padEnd(10)} D top ${String(sec.top).padStart(6)} h ${String(sec.h).padStart(5)} | site ${m ? `top ${String(m.top).padStart(6)} h ${String(m.h).padStart(5)}  Δh ${m.h - sec.h}` : 'missing'}`);
  }
}
