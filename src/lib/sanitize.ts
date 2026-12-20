/**
 * Page bodies come from the CMS's rich-text editor as HTML. Before they reach `set:html` they are
 * reduced to the few things the editor offers: paragraphs, headings (2 and 3), bold, italic, links
 * to the web / email / phone, lists, line breaks, and images from the uploads folder.
 * Anything else (scripts, event handlers, iframes, styles, other links) is dropped.
 */
import sanitize from 'sanitize-html';

const UPLOAD_SRC = /^\/?(src\/assets\/)?uploads\/[\w.\-@%/]+$/;
const isUpload = (src: string) => UPLOAD_SRC.test(src) && !src.includes('..');

export function sanitizeHtml(html: string): string {
  return sanitize(html ?? '', {
    allowedTags: ['p', 'h2', 'h3', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'br', 'img'],
    allowedAttributes: { a: ['href', 'rel'], img: ['src', 'alt'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { a: ['http', 'https', 'mailto', 'tel'] },
    allowProtocolRelative: false,
    // text of dropped script/style elements goes with them
    nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript'],
    transformTags: {
      a: (tag, attribs) => {
        const href = (attribs.href ?? '').trim();
        if (!/^(https?:|mailto:|tel:)/i.test(href)) return { tagName: tag, attribs: {} }; // relative or odd links: text only
        return { tagName: tag, attribs: /^https?:/i.test(href) ? { href, rel: 'noopener' } : { href } };
      },
    },
    exclusiveFilter: (frame) => {
      // links with no usable href and images from anywhere but uploads are removed
      if (frame.tag === 'img') return !isUpload((frame.attribs.src ?? '').trim());
      return false;
    },
  }).replace(/<a>(.*?)<\/a>/gs, '$1');
}

export type BodyImage = { src: string; width: number; height: number };

/**
 * Sanitised body HTML still points its images at 'uploads/<file>', which is not a public path.
 * `optimize` turns each into the built, optimised file (see ContentRoute); an image that cannot be
 * found is dropped rather than shown broken. Adds width, height and lazy loading.
 */
export async function withUploadImages(html: string, optimize: (src: string) => Promise<BodyImage | null>): Promise<string> {
  const tags = [...new Set(html.match(/<img\b[^>]*>/g) ?? [])];
  let out = html;
  for (const tag of tags) {
    const src = /\ssrc="([^"]*)"/.exec(tag)?.[1] ?? '';
    const alt = /\salt="([^"]*)"/.exec(tag)?.[1] ?? '';
    const img = await optimize(src).catch(() => null);
    const next = img ? `<img src="${img.src}" alt="${alt}" width="${img.width}" height="${img.height}" loading="lazy" decoding="async">` : '';
    out = out.split(tag).join(next);
  }
  return out;
}
