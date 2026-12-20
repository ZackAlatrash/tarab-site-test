import type { APIRoute } from 'astro';
import { SITE } from '../lib/seo';

/** Open to search engines; with PUBLIC_NOINDEX=1 (a staging build) the whole site is off limits. */
export const GET: APIRoute = () => {
  const closed = import.meta.env.PUBLIC_NOINDEX === '1';
  const body = closed ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap-index.xml\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
