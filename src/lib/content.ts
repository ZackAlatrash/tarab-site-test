/**
 * Content getters for pages and components. Everything is read at build time from the validated
 * collections in src/content.config.ts.
 */
import { getCollection, getEntry } from 'astro:content';
import type { z } from 'astro/zod';
import type * as S from './schemas';
import { splitConcerts, type Concert } from './concerts';
import { parseYouTubeId } from './youtube';

type SingleName = Exclude<Parameters<typeof getEntry>[0], 'concerts'>;

async function single<T>(collection: SingleName): Promise<T> {
  const entry = await getEntry(collection as never, 'main');
  if (!entry) throw new Error(`Content file for "${collection}" is missing`);
  return (entry as { data: T }).data;
}

const HOME = {
  hero: 'homeHero',
  tarab: 'homeTarab',
  who: 'homeWho',
  maestro: 'homeMaestro',
  choir: 'homeChoir',
  rehearsal: 'homeRehearsal',
  orchestra: 'homeOrchestra',
  concerts: 'homeConcerts',
  media: 'homeMedia',
  gallery: 'homeGallery',
  partners: 'homePartners',
  contact: 'homeContact',
} as const satisfies Record<S.HomeKey, SingleName>;

export type { HomeKey, HomeData, Settings, Sections, Ui, A11y, Page, Partner, Quote, Photo } from './schemas';
export type { Concert } from './concerts';

/** A video with its YouTube ID worked out from the pasted link. */
export type VideoItem = S.Video & { id: string };
export type VideoLists = { films: VideoItem[]; performances: VideoItem[]; maestro: VideoItem[] };

export const getSettings = () => single<S.Settings>('settings');
export const getSections = () => single<S.Sections>('sections');
export const getUi = () => single<S.Ui>('ui');
/** Screen-reader strings (src/content/a11y.json, developer-only). */
export const getA11y = () => single<S.A11y>('a11y');
export const getHome = <K extends S.HomeKey>(k: K) => single<S.HomeData[K]>(HOME[k]);
export const getGallery = () => single<z.infer<typeof S.GallerySchema>>('gallery');
export const getPartners = () => single<z.infer<typeof S.PartnersSchema>>('partners');
export const getQuotes = () => single<z.infer<typeof S.QuotesSchema>>('quotes');
export const getPage = (p: 'anbi' | 'privacy') => single<S.Page>(p === 'anbi' ? 'pageAnbi' : 'pagePrivacy');
/** Whether the ANBI page is switched on in the CMS; when off, the page is not built and nothing links to it. */
export const showAnbi = async () => (await single<z.infer<typeof S.AnbiPageSchema>>('pageAnbi')).visible;

export async function getVideos(): Promise<VideoLists> {
  const v = await single<S.Videos>('videos');
  const withId = (list: S.Video[]) => list.map((x) => ({ ...x, id: parseYouTubeId(x.youtube) }));
  return { films: withId(v.films), performances: withId(v.performances), maestro: withId(v.maestro) };
}

/** "Now" for the upcoming/past split; TARAB_NOW (an ISO date) lets tests and previews pretend another day. */
const defaultNow = () => (process.env.TARAB_NOW ? new Date(process.env.TARAB_NOW) : new Date());

export async function getConcerts(now: Date = defaultNow()): Promise<{ upcoming: Concert[]; past: Concert[] }> {
  if (Number.isNaN(now.getTime())) throw new Error(`TARAB_NOW is not a valid date: ${process.env.TARAB_NOW}`);
  const entries = await getCollection('concerts');
  return splitConcerts(
    entries.map((e) => ({ ...(e.data as Concert), id: e.id })),
    now,
  );
}
