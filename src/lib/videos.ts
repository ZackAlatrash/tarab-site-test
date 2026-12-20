/**
 * Video helpers for the homepage: the cover image of each video and the wording D shows for it.
 * Covers: the editor's own upload when set, otherwise the YouTube cover fetched at build
 * (scripts/fetch-posters.mjs → src/assets/video-posters/<id>.jpg). Nothing loads from YouTube in the browser.
 */
import type { ImageMetadata } from 'astro';
import { t, type Locale } from './i18n';
import { resolveUpload } from './images';
import type { VideoItem } from './content';
import type { Ui } from './schemas';

const posters = import.meta.glob<ImageMetadata>('/src/assets/video-posters/*.jpg', { eager: true, import: 'default' });

export function posterFor(v: VideoItem): ImageMetadata {
  if (v.poster) return resolveUpload(v.poster);
  const img = posters[`/src/assets/video-posters/${v.id}.jpg`];
  if (!img) throw new Error(`No cover image for the YouTube video ${v.id}. Run the build with internet once, or upload a cover.`);
  return img;
}

/** A performance's title: the Arabic title in Latin letters when given, else the title field. */
export const perfTitle = (v: VideoItem, l: Locale) => v.translit?.trim() || t(v.title, l);

/** D's line under a performance: kind · “meaning” · year (the meaning only when a transliteration is the title). */
export function perfMeta(v: VideoItem, l: Locale): string {
  const meaning = v.translit?.trim() ? t(v.title, l) : '';
  return [t(v.kind, l), meaning ? `“${meaning}”` : '', v.year ? String(v.year) : ''].filter(Boolean).join(' · ');
}

export type PlayerInfo = { ar: string; title: string; by: string };

/** What the player dialog shows for each video, keyed by YouTube ID (rendered into #tarab-data). */
export function playerInfo(lists: { films: VideoItem[]; performances: VideoItem[]; maestro: VideoItem[] }, ui: Ui, l: Locale) {
  const out: Record<string, PlayerInfo> = {};
  for (const v of lists.films) out[v.id] = { ar: v.arabic ?? '', title: t(v.title, l), by: t(v.by, l) };
  for (const v of lists.performances) out[v.id] = { ar: v.arabic ?? '', title: perfTitle(v, l), by: perfMeta(v, l) };
  for (const v of lists.maestro)
    out[v.id] = { ar: v.arabic ?? '', title: t(v.title, l), by: v.maqam ? `${v.maqam}. ${t(ui.player.by, l)}` : t(ui.player.by, l) };
  return out;
}
