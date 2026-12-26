import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SITE } from '../../src/lib/seo';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('deployment settings', () => {
  const wrangler = JSON.parse(read('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));

  it('Cloudflare Workers serves the built site from dist/ with the 404 page', () => {
    expect(wrangler.name).toBe('tarab-site');
    expect(wrangler.assets.directory).toBe('./dist/');
    expect(wrangler.assets.not_found_handling).toBe('404-page');
    expect(wrangler.main).toBeUndefined(); // plain files, no server code
  });

  it('the site lives on tarabarts.nl everywhere', () => {
    expect(SITE).toBe('https://tarabarts.nl');
    expect(read('astro.config.mjs')).toContain("site: 'https://tarabarts.nl'");
    const settings = JSON.parse(read('src/content/settings.json'));
    expect(settings.email).toBe('info@tarabarts.nl');
  });

  it('no page or setting still points at the old tarabarts.com (now owned by someone else)', () => {
    for (const f of ['src/content/settings.json', 'src/content/pages/anbi.json', 'src/content/pages/privacy.json', 'src/lib/seo.ts', 'astro.config.mjs']) {
      expect(read(f), f).not.toMatch(/tarabarts\.com/);
    }
  });
});
