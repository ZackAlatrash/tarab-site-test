import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ANBI_ON } from './helpers/variants';

const PAGES = [['/privacy/', 'en'], ['/gallery/', 'en'], ['/nl/privacy/', 'nl'], ['/nl/gallery/', 'nl'], ...(ANBI_ON ? [['/anbi/', 'en'], ['/nl/anbi/', 'nl']] : [])];
for (const [url, lang] of PAGES) {
  test(`${url} is a real page with the shared header and footer`, async ({ page }) => {
    const res = await page.goto(url);
    expect(res?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('header.top .brand')).toBeVisible();
    await expect(page.locator('header.top .lang')).toBeVisible();
    await expect(page.locator('footer.cp-foot')).toBeVisible();
    await expect(page.locator('main h1')).not.toBeEmpty();
    const prefix = lang === 'nl' ? '/nl' : '';
    await expect(page.locator(`footer a[href="${prefix}/anbi/"]`)).toHaveCount(ANBI_ON ? 1 : 0);
    await expect(page.locator(`footer a[href="${prefix}/privacy/"]`)).toBeVisible();
    // canonical + hreflang are absolute, with x-default on the English page
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://tarabarts.nl${url}`);
    const alt = url.replace(/^\/nl/, '');
    await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute('href', `https://tarabarts.nl${alt}`);
    await expect(page.locator('link[hreflang="en"]')).toHaveAttribute('href', `https://tarabarts.nl${alt}`);
    await expect(page.locator('link[hreflang="nl"]')).toHaveAttribute('href', `https://tarabarts.nl/nl${alt}`);
  });
}

test('the language switch on a content page goes to its twin', async ({ page }) => {
  await page.goto('/privacy/');
  await expect(page.locator('header.top a[data-lang="nl"]')).toHaveAttribute('href', '/nl/privacy/');
  await page.goto('/nl/gallery/');
  await expect(page.locator('header.top a[data-lang="en"]')).toHaveAttribute('href', '/gallery/');
});

test('pages have their own meta description, not the home one', async ({ page }) => {
  await page.goto('/privacy/');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^Privacy: TARAB Arts, Rotterdam\.$/);
  await page.goto('/nl/gallery/');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /: TARAB Arts, Rotterdam\.$/);
});

test('privacy page has the page body as headings and paragraphs', async ({ page }) => {
  await page.goto('/privacy/');
  await expect(page.locator('main h2').first()).toBeVisible();
  expect(await page.locator('main script').count()).toBe(0);
});

test('gallery page shows every photo with its alt text', async ({ page }) => {
  await page.goto('/gallery/');
  const imgs = page.locator('main figure img');
  expect(await imgs.count()).toBeGreaterThan(6);
  for (const img of await imgs.all()) expect(await img.getAttribute('alt')).toBeTruthy();
  await page.locator('main figure').last().scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const broken = await page.evaluate(() => [...document.querySelectorAll('main figure img')].filter((i) => !(i as HTMLImageElement).complete || !(i as HTMLImageElement).naturalWidth).length);
  expect(broken).toBe(0);
});

test('home links to the real pages', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('footer a[href="/anbi/"]')).toHaveCount(ANBI_ON ? 1 : 0);
  await expect(page.locator('footer a[href="/privacy/"]')).toHaveCount(1);
  await expect(page.locator('#gallery a[href="/gallery/"]')).toHaveCount(1);
  await page.goto('/nl/');
  await expect(page.locator('#gallery a[href="/nl/gallery/"]')).toHaveCount(1);
});

test('sitemap lists the Dutch pages', async ({ request }) => {
  const index = await request.get('/sitemap-index.xml');
  expect(index.status()).toBe(200);
  const child = (await index.text()).match(/<loc>([^<]+)<\/loc>/)![1];
  const body = await (await request.get(new URL(child).pathname)).text();
  expect(body).toContain('https://tarabarts.nl/nl/');
  expect(body).toContain('https://tarabarts.nl/nl/privacy/');
  expect(body).toContain('https://tarabarts.nl/gallery/');
  expect(body).not.toContain('404');
});

test('robots.txt allows crawling and points at the sitemap', async ({ request }) => {
  const txt = await (await request.get('/robots.txt')).text();
  expect(txt).toContain('Sitemap: https://tarabarts.nl/sitemap-index.xml');
  expect(txt).not.toMatch(/Disallow: \/\s*$/m);
});

for (const [url, locale, ogLocale] of [['/', 'en', 'en_GB'], ['/nl/', 'nl', 'nl_NL']] as const) {
  test(`${url} head: one JSON-LD script with a MusicGroup, absolute share tags`, async ({ page }) => {
    await page.goto(url);
    const scripts = page.locator('head script[type="application/ld+json"]');
    await expect(scripts).toHaveCount(1);
    const ld = JSON.parse((await scripts.textContent())!);
    const types = (ld['@graph'] as { '@type': string }[]).map((x) => x['@type']);
    expect(types).toContain('MusicGroup');
    // events come from real concerts only: the hidden sample concert is never listed
    const eventNames = (ld['@graph'] as { '@type': string; name: string }[]).filter((x) => x['@type'] === 'Event').map((x) => x.name);
    expect(eventNames.length).toBeGreaterThan(0);
    expect(eventNames.join('|')).not.toMatch(/Sample|Voorbeeld/);
    const group = ld['@graph'].find((x: { '@type': string }) => x['@type'] === 'MusicGroup');
    expect(group.sameAs.every((u: string) => /^https?:\/\//.test(u))).toBe(true);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', ogLocale);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', `https://tarabarts.nl${locale === 'nl' ? '/nl/' : '/'}`);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https:\/\/tarabarts\.nl\/_astro\/.+\.jpe?g$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://tarabarts.nl${locale === 'nl' ? '/nl/' : '/'}`);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });
}

test('an unknown address serves the bilingual 404 page', async ({ page }) => {
  const res = await page.goto('/not-a-page/');
  expect(res?.status()).toBe(404);
  await expect(page.locator('main [lang="en"]')).toBeVisible();
  await expect(page.locator('main [lang="nl"]')).toBeVisible();
  await expect(page.locator('main a[href="/"]')).toBeVisible();
  await expect(page.locator('main a[href="/nl/"]')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('a PUBLIC_NOINDEX build is noindex everywhere and robots.txt disallows all', async () => {
  test.setTimeout(300_000);
  const out = mkdtempSync(path.join(tmpdir(), 'tarab-noindex-'));
  execFileSync('npx', ['astro', 'build', '--outDir', out], { env: { ...process.env, PUBLIC_NOINDEX: '1' }, stdio: 'pipe', timeout: 280_000 });
  for (const f of ['index.html', 'nl/index.html', 'privacy/index.html', 'gallery/index.html', '404.html']) {
    expect(readFileSync(path.join(out, f), 'utf8'), f).toMatch(/<meta name="robots" content="noindex, nofollow"/);
  }
  expect(existsSync(path.join(out, 'sitemap-index.xml'))).toBe(false);
  expect(existsSync(path.join(out, 'sitemap-0.xml'))).toBe(false);
  expect(readFileSync(path.join(out, 'robots.txt'), 'utf8')).toMatch(/User-agent: \*\s+Disallow: \/\s*$/m);
});
