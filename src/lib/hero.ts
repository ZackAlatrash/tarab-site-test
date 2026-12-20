/**
 * The hero photo's image sources, made once and shared by the hero <picture> and the <head> preload
 * (D preloaded its hero image; the preload must name exactly the files the <picture> uses, or the
 * browser downloads the photo twice).
 */
import { getImage } from 'astro:assets';
import { resolveUpload } from './images';
import type { Photo } from './schemas';

export const HERO_SIZES = '100vw';

export async function heroSources(photo: Photo) {
  const img = resolveUpload(photo.src);
  const widths = [...new Set([960, 1600].map((w) => Math.min(w, img.width)))];
  const [avif, webp] = await Promise.all(
    (['avif', 'webp'] as const).map((format) => getImage({ src: img, widths, format })),
  );
  return {
    avif: avif.srcSet.attribute,
    webp: webp.srcSet.attribute,
    src: webp.src,
    width: img.width,
    height: img.height,
  };
}
