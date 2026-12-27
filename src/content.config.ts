/**
 * Registers the content files with Astro. Concerts: one file per concert (glob). Every other file is a
 * single form in the CMS, loaded as one entry with the id 'main'. The schemas live in src/lib/schemas.ts.
 */
import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import type { z } from 'astro/zod';
import * as S from './lib/schemas';
import { goldWordWarnings } from './lib/text';

/**
 * One JSON file = one entry ('main'), validated by `schema`. Headlines whose English gold word is not
 * in the headline do not stop the build (the page shows them without gold); the build log says where.
 */
function single<T extends z.ZodType>(path: S.ContentFile | S.DeveloperFile, schema: T) {
  const parser = (text: string) => {
    const data = JSON.parse(text);
    for (const w of goldWordWarnings(data)) console.warn(`[content] WARNING src/content/${path}: ${w}`);
    return { main: data };
  };
  return defineCollection({ loader: file(`src/content/${path}`, { parser }), schema });
}

export const collections = {
  concerts: defineCollection({ loader: glob({ pattern: '*.json', base: './src/content/concerts' }), schema: S.ConcertSchema }),
  settings: single('settings.json', S.SettingsSchema),
  sections: single('home/sections.json', S.SectionsSchema),
  homeHero: single('home/hero.json', S.HeroSchema),
  homeTarab: single('home/tarab.json', S.TarabSchema),
  homeWho: single('home/who.json', S.WhoSchema),
  homeMaestro: single('home/maestro.json', S.MaestroSchema),
  homeChoir: single('home/choir.json', S.ChoirSchema),
  homeRehearsal: single('home/rehearsal.json', S.RehearsalSchema),
  homeOrchestra: single('home/orchestra.json', S.OrchestraSchema),
  homeConcerts: single('home/concerts.json', S.HomeConcertsSchema),
  homeMedia: single('home/media.json', S.MediaSchema),
  homeGallery: single('home/gallery.json', S.HomeGallerySchema),
  homePartners: single('home/partners.json', S.HomePartnersSchema),
  homeContact: single('home/contact.json', S.ContactSchema),
  videos: single('videos.json', S.VideosSchema),
  gallery: single('gallery.json', S.GallerySchema),
  partners: single('partners.json', S.PartnersSchema),
  quotes: single('quotes.json', S.QuotesSchema),
  pageAnbi: single('pages/anbi.json', S.AnbiPageSchema),
  pagePrivacy: single('pages/privacy.json', S.PageSchema),
  ui: single('ui.json', S.UiSchema),
  a11y: single('a11y.json', S.A11ySchema), // screen-reader strings, not in the CMS
};
