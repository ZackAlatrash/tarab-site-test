/**
 * Image pipeline helpers for editor-uploaded photos.
 *
 * Editors upload photos through Pages CMS into `src/assets/uploads/`; content stores them as
 * `uploads/<file>`. At build time Astro (sharp) makes the AVIF/WebP widths; these helpers find the
 * file, make the 20 px blurred placeholder D shows while a photo loads, and turn the editor's focal
 * point into an `object-position`.
 */
import path from 'node:path';
import { existsSync } from 'node:fs';
import sharp from 'sharp';
import type { ImageMetadata } from 'astro';
import type { T } from './i18n';

/** Structurally identical to the zod-derived photo type in the content schema (Task 2). */
export type Photo = {
  src: string; // 'uploads/<file>'
  alt: T;
  caption?: T;
  credit?: string;
  focus?: string; // 'top' | 'NN% NN%' | ... (see focusToPosition)
};

// Image files only: the folder also holds SEED.md, which must not be imported.
const uploads = import.meta.glob<ImageMetadata>(
  '/src/assets/uploads/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}',
  { eager: true, import: 'default' },
);

/** 'uploads/x.jpg', '/uploads/x.jpg', 'src/assets/uploads/x.jpg' → 'uploads/x.jpg'. */
function normalise(src: string): string {
  return src.trim().replace(/^\/+/, '').replace(/^src\/assets\//, '');
}

function notFound(src: string): Error {
  return new Error(`Photo not found: ${src}. Upload it again in Photos.`);
}

/** The imported image (width, height, format) for an upload path. */
export function resolveUpload(src: string): ImageMetadata {
  const img = uploads[`/src/assets/${normalise(src)}`];
  if (!img) throw notFound(src);
  return img;
}

/** Absolute path on disk of an upload (the build and the tests both run from the site root). */
export function uploadPath(src: string): string {
  return path.join(process.cwd(), 'src', 'assets', normalise(src));
}

/** A 20 px wide, EXIF-upright WebP of the file, as a data URL. */
export async function blurDataUrlFromFile(file: string): Promise<string> {
  const buf = await sharp(file).rotate().resize({ width: 20 }).webp({ quality: 40 }).toBuffer();
  return `data:image/webp;base64,${buf.toString('base64')}`;
}

const blurCache = new Map<string, Promise<string>>();

/** Memoised placeholder for an upload path; rejects with the editor-facing message if missing. */
export function blurDataUrl(src: string): Promise<string> {
  const key = normalise(src);
  let p = blurCache.get(key);
  if (!p) {
    const file = uploadPath(key);
    p = existsSync(file) ? blurDataUrlFromFile(file) : Promise.reject(notFound(src));
    // Do not keep failures: a photo uploaded later (dev server) should then work.
    p.catch(() => blurCache.delete(key));
    blurCache.set(key, p);
  }
  return p;
}

const KEYWORDS: Record<string, string> = {
  top: '50% 0%',
  bottom: '50% 100%',
  left: '0% 50%',
  right: '100% 50%',
  center: '50% 50%',
  centre: '50% 50%',
};
const PAIR = /^\d{1,3}(?:\.\d+)?% \d{1,3}(?:\.\d+)?%$/;

/** Editor focal point → CSS object-position. 'top' → '50% 0%', 'NN% NN%' as is, else centre. */
export function focusToPosition(focus?: string): string {
  const f = (focus ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (KEYWORDS[f]) return KEYWORDS[f];
  if (PAIR.test(f)) return f;
  return '50% 50%';
}
