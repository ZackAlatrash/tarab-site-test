import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// A staging build (PUBLIC_NOINDEX=1) must not publish a sitemap
const indexable = process.env.PUBLIC_NOINDEX !== '1';

export default defineConfig({
  site: 'https://tarabarts.com',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: indexable ? [
    sitemap({
      i18n: { defaultLocale: 'en', locales: { en: 'en-GB', nl: 'nl-NL' } },
      filter: (page) => !/\/404\/?$/.test(page),
    }),
  ] : [],
});
