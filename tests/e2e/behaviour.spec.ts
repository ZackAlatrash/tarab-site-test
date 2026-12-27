/**
 * Behaviour under content changes an editor can make in the CMS. Each variant is the real site built
 * with a few content files changed (scripts/build-variant.mjs), served statically.
 */
import { test, expect, type Page } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { serveStatic, type Served } from './helpers/static-server';
import { ARTEFACTS, buildVariants, dayFromToday, SITE, type Built, type Variant } from './helpers/variants';

const SAMPLE = 'concerts/2027-03-13-sample-concert.json';
const FOUR = JSON.parse(readFileSync(path.join(SITE, 'src/content/gallery.json'), 'utf8')).photos.slice(0, 4);

const VARIANTS: Variant[] = [
  { name: 'upcoming', overrides: { [SAMPLE]: { visible: true, date: dayFromToday(30) } } },
  // built as if it were two days ago, when yesterday's concert was still to come
  { name: 'stale', overrides: { [SAMPLE]: { visible: true, date: dayFromToday(-1) } }, env: { TARAB_NOW: `${dayFromToday(-2)}T12:00:00Z` } },
  { name: 'no-media', overrides: { 'home/sections.json': { media: false } } },
  { name: 'anbi-off', overrides: { 'pages/anbi.json': { visible: false } } },
  { name: 'anbi-on', overrides: { 'pages/anbi.json': { visible: true } } },
  { name: 'empty-nl', overrides: { 'home/hero.json': { title: { text: { nl: '' }, accent: { nl: '' } } } } },
  { name: 'bad-date', overrides: { [SAMPLE]: { visible: true, date: '2027-02-30' } } },
  { name: 'body-image', overrides: { 'pages/privacy.json': { body: { en: '<p>Before.</p><img src="uploads/beam-haze-light.jpg" alt="x"><p>After.</p>' } } } },
  { name: 'few-photos', overrides: { 'gallery.json': { photos: FOUR } } },
  { name: 'cancelled', overrides: { [SAMPLE]: { visible: true, date: dayFromToday(30), status: 'cancelled' } } },
  // slips a non-technical editor can make in the CMS: none of them may stop the site
  {
    name: 'editor-slips',
    overrides: {
      'home/hero.json': { title: { accent: { en: 'Raptures' } } }, // gold word not in the headline
      [SAMPLE]: { visible: true, date: '' }, // exact day chosen, date forgotten
      'home/orchestra.json': { photos: [] },
      'partners.json': { partners: [] },
      'home/who.json': { photo: { src: 'uploads/2027/spring/who-photo.jpg' } }, // a photo in a media library folder
      $copy: { 'src/assets/uploads/2027/spring/who-photo.jpg': 'src/assets/uploads/who-singers-closeup.jpg' },
    },
  },
];

let built: Record<string, Built> = {};
const servers: Record<string, Served> = {};

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(600_000);
  built = await buildVariants(VARIANTS);
  for (const b of Object.values(built)) {
    if (b.code === 0 && existsSync(b.dist)) servers[b.name] = await serveStatic(b.dist, { gzip: true });
  }
});
test.afterAll(async () => {
  await Promise.all(Object.values(servers).map((s) => s.close()));
});

/** The variant's base URL; fails with the build output if it did not build. */
function base(name: string): string {
  const b = built[name];
  expect(b?.code, `variant ${name} did not build:\n${b?.stderr.slice(-3000)}`).toBe(0);
  return servers[name].url;
}

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

test('upcoming: a visible concert a month ahead shows the band, the hero date and the ticket stub', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto(base('upcoming') + '/');
  await expect(page.locator('#next')).toBeVisible();
  await expect(page.locator('#next .gig')).toHaveCount(1);
  await expect(page.locator('.hero__next [data-next-date]')).not.toBeEmpty();
  await expect(page.locator('[data-hero-stub]')).toBeVisible();
  await expect(page.locator('#next .gig__stub')).toHaveCount(1);
  await expect(page.locator('.top a[href="#next"]')).toHaveCount(1);
  await expect(page.locator('html')).not.toHaveClass(/no-next/);
  expect(errors).toEqual([]);
});

test('stale: a page built before the concert drops it in the browser the day after', async ({ page }) => {
  base('stale');
  // the build still listed it (its "now" was two days ago) …
  const html = readFileSync(path.join(built.stale.dist, 'index.html'), 'utf8');
  expect(html).toContain('id="next"');
  expect(html).toContain('data-hero-stub');
  // … and the browser removes it on load (pruneStaleConcerts)
  const errors = trackErrors(page);
  await page.goto(base('stale') + '/');
  await expect(page.locator('#next')).toHaveCount(0);
  await expect(page.locator('[data-hero-stub]')).toHaveCount(0);
  await expect(page.locator('.hero__next')).toHaveCount(0);
  await expect(page.locator('a[href="#next"]')).toHaveCount(0);
  await expect(page.locator('html')).toHaveClass(/no-next/);
  expect(errors).toEqual([]);
});

test('no-media: switching the section off removes it and its nav links', async ({ page }) => {
  for (const p of ['/', '/nl/']) {
    await page.goto(base('no-media') + p);
    await expect(page.locator('#media')).toHaveCount(0);
    await expect(page.locator('main > section.media')).toHaveCount(0);
    await expect(page.locator('a[href="#media"]')).toHaveCount(0);
    await expect(page.locator('#gallery')).toHaveCount(1); // the rest stays
  }
});

test('anbi-off: the page is gone in both languages and nothing links to it', async ({ page, request }) => {
  const url = base('anbi-off');
  for (const p of ['/anbi/', '/nl/anbi/']) expect((await request.get(url + p)).status(), p).toBe(404);
  for (const p of ['/', '/nl/', '/privacy/', '/nl/privacy/', '/gallery/', '/nope/']) {
    await page.goto(url + p);
    await expect(page.locator('a[href*="/anbi/"]')).toHaveCount(0);
    await expect(page.locator('footer a[href$="/privacy/"]')).toHaveCount(1); // the other links stay
  }
  expect(readFileSync(path.join(built['anbi-off'].dist, 'sitemap-0.xml'), 'utf8')).not.toContain('anbi');
});

test('anbi-on: switching it on brings back the page, its links and its sitemap entries', async ({ page }) => {
  const url = base('anbi-on');
  for (const [p, lang, home] of [['/anbi/', 'en', '/'], ['/nl/anbi/', 'nl', '/nl/']] as const) {
    expect((await page.goto(url + p))?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('main h1')).toContainText('ANBI');
    await expect(page.locator('header.top a[data-lang="nl"]')).toHaveAttribute('href', '/nl/anbi/');
    await page.goto(url + home);
    await expect(page.locator(`footer a[href="${p}"]`)).toHaveCount(1);
  }
  const map = readFileSync(path.join(built['anbi-on'].dist, 'sitemap-0.xml'), 'utf8');
  expect(map).toContain('https://tarabarts.nl/anbi/');
  expect(map).toContain('https://tarabarts.nl/nl/anbi/');
});

test('empty-nl: an empty Dutch hero title falls back to the English one on /nl/', async ({ page }) => {
  await page.goto(base('empty-nl') + '/nl/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
  await expect(page.locator('h1')).toContainText('Rapture shines');
  await expect(page.locator('h1')).toContainText('through');
});

test('bad-date: an impossible concert date fails the build and names the file and the field', async () => {
  const b = built['bad-date'];
  expect(b.code).not.toBe(0);
  // the error names the file, then the field and the value (Astro: "concerts → <file> … date: The date "2027-02-30" …")
  expect(b.stderr).toMatch(/2027-03-13-sample-concert[\s\S]*\bdate\b[\s\S]*2027-02-30/);
});

test('body-image: an uploads image in a page body is built and served', async ({ page, request }) => {
  await page.goto(base('body-image') + '/privacy/');
  const img = page.locator('main .cp__body img');
  await expect(img).toHaveCount(1);
  await expect(img).toHaveAttribute('alt', 'x');
  const src = await img.getAttribute('src');
  expect(src).toMatch(/^\/_astro\//);
  const res = await request.get(base('body-image') + src);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toMatch(/^image\//);
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
});

for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test(`few-photos: four photos use the fallback grid with no empty cells at ${vp.width}`, async ({ page }) => {
    await page.setViewportSize(vp);
    await page.goto(base('few-photos') + '/');
    const gallery = page.locator('#gallery');
    await expect(gallery.locator('.bento')).toHaveCount(0);
    await expect(gallery.locator('.gallery__grid figure')).toHaveCount(4);
    await gallery.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1800); // reveal
    // every row of the grid is filled edge to edge
    const rows = await gallery.locator('.gallery__grid').evaluate((g) => {
      const gr = g.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(g).columnGap) || 0;
      const byTop = new Map<number, { w: number; n: number }>();
      for (const f of g.querySelectorAll('figure')) {
        const r = f.getBoundingClientRect();
        const k = Math.round(r.top);
        const row = byTop.get(k) ?? { w: 0, n: 0 };
        row.w += r.width; row.n += 1; byTop.set(k, row);
      }
      return [...byTop.values()].map((r) => Math.round(gr.width - (r.w + gap * (r.n - 1))));
    });
    for (const slack of rows) expect(Math.abs(slack)).toBeLessThanOrEqual(2);
    const shown = await gallery.locator('.gallery__grid img').evaluateAll((imgs) =>
      imgs.filter((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0 && i.getBoundingClientRect().height > 0).length);
    expect(shown).toBe(4);
    // the browser picks a file at least as wide as the cell (the `sizes` match the grid's columns)
    const soft = await gallery.locator('.gallery__grid img').evaluateAll((imgs) => imgs
      .map((i) => ({ src: (i as HTMLImageElement).currentSrc, nat: (i as HTMLImageElement).naturalWidth, box: Math.round(i.getBoundingClientRect().width * devicePixelRatio) }))
      .filter((x) => x.nat < x.box * 0.98));
    expect(soft).toEqual([]);
    mkdirSync(ARTEFACTS, { recursive: true });
    await gallery.screenshot({ path: path.join(ARTEFACTS, `few-photos-${vp.width}.jpg`), type: 'jpeg', quality: 70 });
  });
}

test('cancelled: an upcoming cancelled concert keeps its row with the label and offers no tickets', async ({ page }) => {
  for (const [p, label] of [['/', 'Cancelled'], ['/nl/', 'Geannuleerd']] as const) {
    await page.goto(base('cancelled') + p);
    const gig = page.locator('#next .gig');
    await expect(gig).toHaveCount(1);
    await expect(gig.locator('.gig__sample')).toHaveText(label);
    await expect(gig.locator('.gig__stub, .gig__tlink')).toHaveCount(0);
    await expect(page.locator('[data-hero-stub]')).toHaveCount(0);
  }
});

test('editor-slips: a missing gold word, a forgotten date, empty lists and a photo in a folder all still build', async ({ page }) => {
  const url = base('editor-slips');
  const b = built['editor-slips'];
  // the build names the file and the gold word, and goes on
  expect(b.stdout + b.stderr).toMatch(/WARNING src\/content\/home\/hero\.json: title: .*"Raptures"/);
  const errors = trackErrors(page);
  for (const [p, also, tbc] of [['/', 'Also', 'Date to confirm'], ['/nl/', 'Ook', 'Datum volgt']] as const) {
    await page.goto(url + p);
    // the English headline shows without gold; the Dutch one (its own gold word) is untouched
    if (p === '/') {
      await expect(page.locator('h1')).toContainText('Rapture shines through us');
      await expect(page.locator('h1 em')).toHaveCount(0);
    } else {
      await expect(page.locator('h1 em')).toHaveText('door');
    }
    // the concert without a date is listed under "Also", without a date
    const last = page.locator('#past-list .yg').last();
    await expect(last.locator('.yg__year')).toHaveText(also);
    const ev = last.locator('.ev', { hasText: p === '/' ? 'Sample concert' : 'Voorbeeldconcert' });
    await expect(ev).toHaveCount(1);
    await expect(ev.locator('.ev__date')).toHaveText(tbc);
    await expect(page.locator('#next')).toHaveCount(0);
    // the orchestra keeps its text but has no strip and no Prev/Next
    await expect(page.locator('#orchestra h2')).toHaveCount(1);
    await expect(page.locator('#orchestra [data-strip-track], #orchestra [data-strip], #orchestra .orch__ctrl')).toHaveCount(0);
    // no partners: no section and no menu link
    await expect(page.locator('#partners')).toHaveCount(0);
    await expect(page.locator('a[href="#partners"]')).toHaveCount(0);
    await expect(page.locator('#gallery')).toHaveCount(1); // the rest stays
  }
  // the photo from the media library folder is built and shown
  const img = page.locator('.who__media img').first();
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  expect(errors).toEqual([]);
});
