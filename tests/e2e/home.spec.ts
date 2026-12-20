import { test, expect, type Page } from '@playwright/test';

/** D's 12 homepage sections in order, minus `.next` (the only upcoming concert, the sample, is hidden). */
const D_ORDER = ['hero', 'tarab', 'who', 'maestro', 'choir', 'reh', 'orch', 'prog', 'media', 'gallery', 'partners'];
const YOUTUBE = /(^|\.)youtube\.com|(^|\.)ytimg\.com|youtube-nocookie\.com|googlevideo\.com/;

/** Scroll the whole page in 300 px steps with 150 ms pauses (real wheel-like steps, motion on). */
async function stepScroll(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 300) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(1200);
}

/** Every `.frame img` that is laid out: not clipped by a closed curtain, opaque, and loaded if on screen horizontally. */
async function hiddenFrameImages(page: Page) {
  return page.evaluate(() => {
    const bad: string[] = [];
    for (const img of document.querySelectorAll<HTMLImageElement>('.frame img')) {
      if (!img.checkVisibility()) continue; // display:none on this viewport by design (e.g. phone-only hides)
      const frame = img.closest('.frame')!;
      const name = img.currentSrc || img.src;
      if (getComputedStyle(frame).clipPath !== 'none') bad.push(`clipped: ${name}`);
      if (!img.checkVisibility({ opacityProperty: true, visibilityProperty: true })) bad.push(`invisible: ${name}`);
      for (let el: Element | null = img; el; el = el.parentElement) {
        if (+getComputedStyle(el).opacity < 0.99) { bad.push(`faded: ${name}`); break; }
      }
      const r = img.getBoundingClientRect();
      const inColumn = r.right > 0 && r.left < innerWidth;
      if (inColumn && !(img.complete && img.naturalWidth > 0)) bad.push(`not loaded: ${name}`);
    }
    return bad;
  });
}

test.describe('homepage (design D, motion on)', () => {
  test('EN has D’s sections in D’s order', async ({ page }) => {
    await page.goto('/');
    const classes = await page.$$eval('main > section', (s) => s.map((el) => el.classList[0]));
    expect(classes).toEqual(D_ORDER);
  });

  test('NL page is Dutch', async ({ page }) => {
    await page.goto('/nl/');
    await expect(page.locator('h1')).toContainText('door');
    expect(await page.getAttribute('html', 'lang')).toBe('nl');
  });

  test('header and menu do not link to #next when no concert is upcoming', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.top a[href="#next"], #menu a[href="#next"]')).toHaveCount(0);
    await expect(page.locator('#next')).toHaveCount(0);
  });

  test('the NL link keeps the section anchor', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/#maestro');
    await page.waitForLoadState('load');
    // the header steps aside after the jump down to #maestro; scrolling up a little brings it back (as in D)
    await page.mouse.move(700, 450);
    await page.mouse.wheel(0, -200);
    await expect(page.locator('html')).not.toHaveClass(/top-away/);
    await page.locator('.top .lang a[hreflang="nl"]').click();
    await page.waitForURL('**/nl/#maestro');
    expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe('/nl/#maestro');
  });

  for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`every photo is shown after a stepped scroll at ${vp.width}`, async ({ page }) => {
      await page.setViewportSize(vp);
      await page.goto('/');
      await page.waitForLoadState('load');
      await stepScroll(page);
      expect(await hiddenFrameImages(page)).toEqual([]);
    });
  }

  test('no horizontal overflow at 390×844', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/', '/nl/']) {
      await page.goto(path);
      await stepScroll(page);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(over, path).toBeLessThanOrEqual(0);
    }
  });

  test('no console errors, nothing from YouTube before a press, then the nocookie player', async ({ page }) => {
    const errors: string[] = [];
    const youtube: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('request', (r) => { if (YOUTUBE.test(new URL(r.url()).hostname)) youtube.push(r.url()); });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('load');
    await stepScroll(page);
    expect(errors).toEqual([]);
    expect(youtube).toEqual([]);

    const btn = page.locator('.perf__btn').first();
    const id = await btn.getAttribute('data-play');
    expect(id).toMatch(/^[\w-]{11}$/);
    await btn.click();
    const dialog = page.locator('dialog.player');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('iframe')).toHaveAttribute('src', new RegExp(`^https://www\\.youtube-nocookie\\.com/embed/${id}\\b`));
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(dialog.locator('iframe')).toHaveCount(0);
  });
});
