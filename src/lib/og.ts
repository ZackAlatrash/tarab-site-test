/** The share image: the editor's photo cropped to 1200x630 (JPEG) by the image pipeline, as an absolute URL. */
import { getImage } from 'astro:assets';
import type { Photo } from './schemas';
import { resolveUpload } from './images';
import { absoluteUrl } from './seo';

export async function ogImage(photo: Photo): Promise<string> {
  const img = await getImage({ src: resolveUpload(photo.src), width: 1200, height: 630, fit: 'cover', format: 'jpeg', quality: 82 });
  return absoluteUrl(img.src);
}
