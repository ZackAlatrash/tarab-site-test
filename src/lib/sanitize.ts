/**
 * Page bodies come from the CMS's rich-text editor as HTML. Before they reach `set:html` they are
 * reduced to the few things the editor offers: paragraphs, headings (2 and 3), bold, italic, links
 * to the web / email / phone, lists, line breaks, and images from the uploads folder.
 * Anything else (scripts, event handlers, iframes, styles, other links) is dropped.
 */
import sanitize from 'sanitize-html';

const UPLOAD_SRC = /^\/?(src\/assets\/)?uploads\/[\w.\-@%/]+$/;

export function sanitizeHtml(html: string): string {
  return sanitize(html ?? '', {
    allowedTags: ['p', 'h2', 'h3', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'br', 'img'],
    allowedAttributes: { a: ['href'], img: ['src', 'alt'] },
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
      if (frame.tag === 'img') return !UPLOAD_SRC.test((frame.attribs.src ?? '').trim());
      return false;
    },
  }).replace(/<a>(.*?)<\/a>/gs, '$1');
}
