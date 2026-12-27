/**
 * The content model: one zod schema per content file under `src/content/`.
 *
 * These schemas are the build's safety net: if the editor saves something the site cannot show
 * (a concert without a date, a photo without a description, a link that is not YouTube), the build
 * stops with a message naming the file and the field, and the live site stays as it was.
 * `.pages.yml` (the CMS forms) mirrors these schemas; `schemaFields` below is what Task 7 checks it against.
 *
 * Messages are written for the editor: plain English, no jargon.
 */
import { z } from 'astro/zod';
import { isYouTube } from './youtube';

/* ------------------------------------------------------------------ building blocks */

const filled = (what: string) => z.string().regex(/\S/, `Fill in ${what}`);

/** Translatable text. English is required; empty Dutch falls back to English on the Dutch page. */
export const TSchema = z.strictObject({
  en: filled('the English text'),
  nl: z.string().default(''),
});

/** Translatable text that may be left empty in both languages (optional captions, notes). */
export const TOptSchema = z.strictObject({
  en: z.string().default(''),
  nl: z.string().default(''),
});

/** Empty CMS values ('' or null) mean "not set". */
const emptyToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);
const optNumber = (n: z.ZodNumber) => z.preprocess(emptyToUndefined, n.optional());

/**
 * Web links. Only http(s) is accepted: z.url() would also accept `javascript:` and other schemes,
 * which would run code when a visitor clicks the link.
 */
const WEB = /^https?:\/\/\S+$/;
const WEB_OR_EMPTY = /^(|https?:\/\/\S+)$/;
const webLink = (message: string) => z.string().regex(WEB, message);

/** 'uploads/<file>' or 'uploads/<folder>/<sub-folder>/<file>' (media library folders); never '.' or '..' folders. */
const UPLOAD = /^\/?uploads\/(?:(?!\.{1,2}\/)[^/]+\/)*[^/]+\.[A-Za-z0-9]+$/;
const uploadPath = z.string().regex(UPLOAD, 'Choose a photo from the media library');

const FOCUS = /^(|center|centre|top|bottom|left|right|\d{1,3}(\.\d+)?% \d{1,3}(\.\d+)?%)$/i;

/** One photo slot: the file, its description for blind visitors, and optional caption/credit/focal point. */
export const PhotoSchema = z.strictObject({
  src: uploadPath, // 'uploads/<file>' or 'uploads/<folder>/<file>'
  alt: z.strictObject({
    en: filled('the English photo description (alt text)'),
    nl: z.string().default(''),
  }),
  caption: TOptSchema.optional(),
  credit: z.string().optional(),
  focus: z
    .string()
    .regex(FOCUS, 'Important point must be center, top, bottom, left, right or two percentages like "50% 20%"')
    .optional(),
});
export type Photo = z.infer<typeof PhotoSchema>;

/** An optional photo slot: an emptied slot (no file chosen) counts as "no photo". */
const optionalPhoto = z.preprocess(
  (v) => (v && typeof v === 'object' && !(v as { src?: unknown }).src ? undefined : v),
  PhotoSchema.optional(),
);

/**
 * A headline with one gold word (D's gold italic). Forgiving in both languages, so a normal headline
 * edit never stops the site: if the gold word is empty or not in its headline, that headline is shown
 * without gold (see `headlineHtml`); for English the build also prints a warning naming the file
 * (`goldWordWarnings`). An empty Dutch headline falls back to the English headline and gold word.
 */
export const HeadlineSchema = z.strictObject({
  text: TSchema,
  accent: TOptSchema.default({ en: '', nl: '' }), // a CMS save drops an emptied gold word entirely
});
export type Headline = z.infer<typeof HeadlineSchema>;

const loopSwitch = z.boolean().default(true); // "Play the concert video over this photo"

/* ------------------------------------------------------------------ concerts (one file each) */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const YEAR = /^\d{4}(-\d{2}-\d{2})?$/;
const realDay = (s: string) => {
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
const linkOrEmpty = z
  .string()
  .regex(/^(|#.*|https?:\/\/\S+)$/, 'Paste the full ticket link, starting with https://')
  .optional();

/** An optional concert photo with a file but no English description (a CMS save drops the empty text) is described by the concert's title. */
const photoAltFromTitle = (v: unknown) => {
  if (!v || typeof v !== 'object') return v;
  const c = v as { title?: { en?: unknown }; image?: { src?: unknown; alt?: { en?: unknown } } };
  const en = c.image?.alt?.en;
  if (!c.image || !c.image.src || (typeof en === 'string' && en.trim())) return v;
  const title = c.title?.en;
  if (typeof title !== 'string' || !title.trim()) return v;
  return { ...c, image: { ...c.image, alt: { ...(c.image.alt ?? {}), en: title } } };
};

const ConcertObject = z
  .strictObject({
    date: z.preprocess(emptyToUndefined, z.string().optional()), // 'YYYY-MM-DD'; 'YYYY' allowed for year-only; empty = date not known
    time: z
      .string()
      .regex(/^(|([01]\d|2[0-3]):[0-5]\d)$/, 'Write the time as 20:00')
      .optional(),
    datePrecision: z.enum(['day', 'year', 'unknown']).default('day'),
    title: TSchema,
    venue: TOptSchema.optional(),
    city: z.string().optional(),
    address: z.string().optional(),
    with: TOptSchema.optional(),
    ticketUrl: linkOrEmpty,
    note: TOptSchema.optional(),
    image: optionalPhoto,
    status: z.enum(['scheduled', 'cancelled', 'postponed']).default('scheduled'),
    visible: z.boolean().default(true),
  })
  .superRefine((c, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', path: ['date'], message });
    // No date (forgotten or cleared): never a build error; the site lists it as "Date not known" (splitConcerts).
    if (c.datePrecision === 'unknown' || !c.date) return;
    if (c.datePrecision === 'day' && !(DAY.test(c.date) && realDay(c.date)))
      return issue(`The date "${c.date}" is not a real day. Pick it from the calendar, e.g. 2027-03-13`);
    if (c.datePrecision === 'year' && !(YEAR.test(c.date) && (c.date.length === 4 || realDay(c.date))))
      return issue(`The date "${c.date}" is not valid. Pick any day in the right year, e.g. 2024-01-01`);
  });
export const ConcertSchema = z.preprocess(photoAltFromTitle, ConcertObject);
export type ConcertData = z.infer<typeof ConcertSchema>;

/* ------------------------------------------------------------------ videos, gallery, partners, quotes */

export const VideoSchema = z.strictObject({
  youtube: z.string().refine(isYouTube, {
    message: 'This is not a YouTube link. Paste the link from the YouTube address bar, e.g. https://www.youtube.com/watch?v=IahgjImYUpw',
  }),
  title: TSchema, // films/maestro: the title; performances with a transliteration: the meaning
  arabic: z.string().optional(), // original Arabic title, as published
  translit: z.string().optional(), // the Arabic title in Latin letters
  kind: TOptSchema.optional(), // "Muwashah", "Song", "Concert"
  by: TOptSchema.optional(), // "A film by De Stadscoalitie"
  maqam: z.string().optional(),
  year: optNumber(z.number().int().min(1900).max(2100)),
  poster: uploadPath.optional(), // optional own cover image; otherwise the YouTube cover is used
  home: z.boolean().default(true),
});
export type Video = z.infer<typeof VideoSchema>;

export const VideosSchema = z.strictObject({
  films: z.array(VideoSchema).default([]),
  performances: z.array(VideoSchema).default([]),
  maestro: z.array(VideoSchema).default([]),
});
export type Videos = z.infer<typeof VideosSchema>;

export const GallerySchema = z.strictObject({ photos: z.array(PhotoSchema).default([]) });

export const PartnersSchema = z.strictObject({
  partners: z
    .array(
      z.strictObject({
        name: filled('the partner name'),
        role: TSchema,
        url: z.string().regex(WEB_OR_EMPTY, 'Paste the full website link, starting with https://').optional(),
      }),
    )
    .default([]),
});
export type Partner = z.infer<typeof PartnersSchema>['partners'][number];

export const QuotesSchema = z.strictObject({
  quotes: z
    .array(z.strictObject({ quote: TSchema, name: filled('the name of the person quoted'), role: TSchema }))
    .default([]),
});
export type Quote = z.infer<typeof QuotesSchema>['quotes'][number];

/* ------------------------------------------------------------------ site settings and sections */

/** A phone number as people write it: starts with + or 0, then digits, spaces, dashes or brackets. */
export const PHONE_PATTERN = /^(\+|0)[0-9 ()-]{7,20}$/;

export const SettingsSchema = z.strictObject({
  orgName: filled('the name of the organisation'),
  legalName: filled('the legal name of the foundation'),
  email: z.email('Fill in a valid email address'),
  phone: z.strictObject({
    // Shown as typed; the number for tapping is worked out from it (src/lib/phone.ts).
    // Same rule as the CMS pattern in .pages.yml, so nothing the form accepts can fail here.
    display: z.string().regex(PHONE_PATTERN, 'Write the phone number like +31 6 40764788'),
    // Older files may still carry this; the site no longer needs it.
    e164: z.string().optional(),
  }),
  city: filled('the city'),
  country: z.string().regex(/^[A-Z]{2}$/, 'Use the two-letter country code, e.g. NL').default('NL'),
  founder: z.strictObject({
    name: filled('the founder name'),
    jobTitle: z.string().default(''),
    role: z.string().default(''),
  }),
  foundingYear: optNumber(z.number().int().min(1900).max(2100)),
  socials: z.array(z.strictObject({ label: filled('the name of the site'), url: webLink('Paste the full link, starting with https://') })).default([]),
  // the CMS lets a line be left empty; empty lines are skipped where the links are used
  otherProfiles: z.array(z.string().regex(WEB_OR_EMPTY, 'Paste the full link, starting with https://')).default([]),
  youtubeChannel: webLink('Paste the full YouTube channel link, starting with https://'),
  genres: z.array(z.string()).default([]),
  seo: z.strictObject({
    title: TSchema,
    description: TSchema,
    shareTitle: TSchema,
    shareDescription: TSchema,
  }),
  ogImage: PhotoSchema,
  credits: TOptSchema.optional(),
});
export type Settings = z.infer<typeof SettingsSchema>;

/** Which homepage sections are shown. Hero, Maestro and Contact are always on. */
export const SectionsSchema = z.strictObject({
  tarab: z.boolean().default(true),
  who: z.boolean().default(true),
  choir: z.boolean().default(true),
  rehearsal: z.boolean().default(true),
  orchestra: z.boolean().default(true),
  concerts: z.boolean().default(true),
  media: z.boolean().default(true),
  gallery: z.boolean().default(true),
  partners: z.boolean().default(true),
});
export type Sections = z.infer<typeof SectionsSchema>;

/* ------------------------------------------------------------------ homepage sections */

export const HeroSchema = z.strictObject({
  kicker: TSchema,
  title: HeadlineSchema,
  sub: TSchema, // "{voices}" becomes the choir's number of voices in words
  subPhone: TSchema,
  photo: PhotoSchema,
  loop: loopSwitch,
});

export const TarabSchema = z.strictObject({
  gram: TSchema,
  senses: z.array(TSchema).min(1, 'Add at least one meaning'),
  body: TSchema,
  beam: uploadPath, // decorative background light, no description needed
});

export const WhoSchema = z.strictObject({
  title: TSchema,
  statement: HeadlineSchema,
  body: TSchema,
  focus: TSchema,
  photo: PhotoSchema,
  loop: loopSwitch,
  repertoireTitle: TSchema,
  repertoire: z.array(TSchema).default([]),
});

export const MaestroSchema = z.strictObject({
  label: TSchema,
  title: HeadlineSchema,
  intro: TSchema, // always visible
  more: z.array(TSchema).default([]), // paragraphs behind "Read his full story" on phones
  portrait: PhotoSchema,
  careerTitle: TSchema,
  timeline: z
    .array(
      z.strictObject({
        from: z.number().int().min(1900).max(2100),
        to: optNumber(z.number().int().min(1900).max(2100)),
        label: TSchema,
      }),
    )
    .default([]),
  starsTitle: TSchema,
  stars: z.array(z.string()).default([]),
  play: z.strictObject({ title: HeadlineSchema, lead: TSchema, photo: PhotoSchema, loop: loopSwitch }),
  work: z.strictObject({
    title: HeadlineSchema,
    items: z.array(z.strictObject({ photo: PhotoSchema, when: TSchema })).default([]),
  }),
});

export const ChoirSchema = z.strictObject({
  voices: z.number().int().min(1, 'Fill in the number of voices'),
  voicesLine: TSchema,
  title: TSchema,
  panorama: PhotoSchema,
  body: TSchema,
  groupPhoto: PhotoSchema,
  dressPhoto: PhotoSchema,
});

export const RehearsalSchema = z.strictObject({
  title: HeadlineSchema,
  lead: TSchema,
  body: TSchema,
  mainPhoto: PhotoSchema,
  secondPhoto: PhotoSchema,
});

export const OrchestraSchema = z.strictObject({
  title: HeadlineSchema,
  body: TSchema,
  photos: z.array(PhotoSchema).default([]),
});

export const HomeConcertsSchema = z.strictObject({ title: HeadlineSchema, intro: TSchema });

export const MediaSchema = z.strictObject({
  title: HeadlineSchema,
  body: TSchema,
  stageTitle: TSchema,
  stageLead: TSchema,
});

export const HomeGallerySchema = z.strictObject({ title: HeadlineSchema });

export const HomePartnersSchema = z.strictObject({
  title: TSchema,
  lead: TSchema, // "{Partners}" becomes the number of partners in words
  photo: PhotoSchema,
});

export const ContactSchema = z.strictObject({ title: HeadlineSchema, lead: TSchema, place: TSchema });

/* ------------------------------------------------------------------ pages and interface labels */

export const PageSchema = z.strictObject({ title: TSchema, body: TSchema }); // body: HTML from the rich-text editor
export type Page = z.infer<typeof PageSchema>;
/** The ANBI page can be switched off (page and links) until the foundation's details are filled in. */
export const AnbiPageSchema = z.strictObject({ visible: z.boolean().default(true), ...PageSchema.shape });

const group = <K extends string>(...keys: K[]) =>
  z.strictObject(Object.fromEntries(keys.map((k) => [k, TSchema])) as Record<K, typeof TSchema>);

/** Buttons and labels shared by the components (everything of D's text not owned by a section file). */
export const UiSchema = z.strictObject({
  nav: group('next', 'about', 'maestro', 'choir', 'orchestra', 'concerts', 'media', 'partners', 'contact', 'menu', 'close'),
  hero: group('next', 'past', 'hintPointer', 'hintTouch'),
  next: group('title', 'tickets', 'ticketLink', 'soon'),
  maestro: group('more', 'less', 'listen', 'and'),
  choir: group('link'),
  orchestra: group('prev', 'next'),
  concerts: group('all', 'fewer', 'with', 'tbc', 'yearOnly', 'also', 'cancelled', 'postponed'),
  media: group('playFilm', 'channel', 'prev', 'next', 'note'),
  player: group('close', 'by'),
  gallery: group('link'),
  contact: group('email', 'call', 'follow', 'foundation', 'anbi', 'privacy', 'top'),
});
export type Ui = z.infer<typeof UiSchema>;

/**
 * Strings read aloud by screen readers (a11y.json). Developer-only: NOT in the CMS, because a CMS save
 * keeps only the fields its form describes, so a group the form does not show would be wiped on save.
 */
export const A11ySchema = group(
  'skip', 'navLabel', 'home', 'language', 'tarabMeans', 'rangeTo', 'quotes', 'orchestraStrip', 'performances', 'player', 'logo',
);
export type A11y = z.infer<typeof A11ySchema>;

/* ------------------------------------------------------------------ the file map */

/**
 * Every content file the editor edits in the CMS (path relative to `src/content/`) and its schema.
 * Concerts: one file per concert. `.pages.yml` must describe each of these (tests/unit/cms-config.test.ts).
 */
export const contentFiles = {
  'concerts/*.json': ConcertSchema,
  'settings.json': SettingsSchema,
  'home/sections.json': SectionsSchema,
  'home/hero.json': HeroSchema,
  'home/tarab.json': TarabSchema,
  'home/who.json': WhoSchema,
  'home/maestro.json': MaestroSchema,
  'home/choir.json': ChoirSchema,
  'home/rehearsal.json': RehearsalSchema,
  'home/orchestra.json': OrchestraSchema,
  'home/concerts.json': HomeConcertsSchema,
  'home/media.json': MediaSchema,
  'home/gallery.json': HomeGallerySchema,
  'home/partners.json': HomePartnersSchema,
  'home/contact.json': ContactSchema,
  'videos.json': VideosSchema,
  'gallery.json': GallerySchema,
  'partners.json': PartnersSchema,
  'quotes.json': QuotesSchema,
  'pages/anbi.json': AnbiPageSchema,
  'pages/privacy.json': PageSchema,
  'ui.json': UiSchema,
} as const;
export type ContentFile = keyof typeof contentFiles;

/** Content files kept out of the CMS on purpose (changed by a developer only). */
export const developerFiles = {
  'a11y.json': A11ySchema,
} as const;
export type DeveloperFile = keyof typeof developerFiles;

export type HomeData = {
  hero: z.infer<typeof HeroSchema>;
  tarab: z.infer<typeof TarabSchema>;
  who: z.infer<typeof WhoSchema>;
  maestro: z.infer<typeof MaestroSchema>;
  choir: z.infer<typeof ChoirSchema>;
  rehearsal: z.infer<typeof RehearsalSchema>;
  orchestra: z.infer<typeof OrchestraSchema>;
  concerts: z.infer<typeof HomeConcertsSchema>;
  media: z.infer<typeof MediaSchema>;
  gallery: z.infer<typeof HomeGallerySchema>;
  partners: z.infer<typeof HomePartnersSchema>;
  contact: z.infer<typeof ContactSchema>;
};
export type HomeKey = keyof HomeData;

/** The schema for a content file path relative to `src/content/` (e.g. 'home/hero.json'). */
export function schemaForFile(file: string): z.ZodType | undefined {
  const f = file.replace(/\\/g, '/');
  if (/^concerts\/[^/]+\.json$/.test(f)) return contentFiles['concerts/*.json'];
  return ({ ...contentFiles, ...developerFiles } as Record<string, z.ZodType>)[f];
}

/* ------------------------------------------------------------------ field list for the CMS check */

export type SchemaField = { path: string; required: boolean };

/**
 * Walks a schema into dot paths. List items appear as `[]` (e.g. 'partners[].role.en'); a list of
 * plain values (e.g. 'stars') is one entry. `required` = the build needs this key whenever its
 * parent object exists (optional and defaulted fields are not required).
 */
function fieldsOf(schema: z.ZodType): SchemaField[] {
  const out: SchemaField[] = [];
  const walk = (s: z.ZodType, path: string, required: boolean): void => {
    const def = (s as unknown as { _zod: { def: Record<string, any> } })._zod.def;
    switch (def.type) {
      case 'optional':
      case 'default':
      case 'prefault':
      case 'nullable':
        return walk(def.innerType, path, false);
      case 'pipe':
        return walk(def.out, path, required);
      case 'object':
        if (path) out.push({ path, required });
        for (const [k, v] of Object.entries(def.shape as Record<string, z.ZodType>)) walk(v, path ? `${path}.${k}` : k, true);
        return;
      case 'array': {
        out.push({ path, required });
        let el = def.element as z.ZodType;
        // unwrap to see whether the items are objects
        for (;;) {
          const d = (el as unknown as { _zod: { def: Record<string, any> } })._zod.def;
          if (d.type === 'optional' || d.type === 'default' || d.type === 'nullable') el = d.innerType;
          else if (d.type === 'pipe') el = d.out;
          else break;
        }
        const ed = (el as unknown as { _zod: { def: Record<string, any> } })._zod.def;
        if (ed.type === 'object')
          for (const [k, v] of Object.entries(ed.shape as Record<string, z.ZodType>)) walk(v, `${path}[].${k}`, true);
        return;
      }
      default:
        out.push({ path, required });
    }
  };
  walk(schema, '', true);
  return out;
}

/** For each CMS content file: every field path and whether the build requires it. */
export const schemaFields: Record<ContentFile, SchemaField[]> = Object.fromEntries(
  Object.entries(contentFiles).map(([f, s]) => [f, fieldsOf(s as z.ZodType)]),
) as Record<ContentFile, SchemaField[]>;
