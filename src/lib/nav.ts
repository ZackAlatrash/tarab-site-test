/**
 * The header nav and the phone menu, built from the section switches (home/sections.json).
 * Order and membership follow design D: the desktop nav has no Partners link and puts "Next concert"
 * last; the menu starts with "Next concert" and lists Partners before Contact. A hidden section loses
 * its link; "Next concert" appears only when a concert is upcoming. Maestro and Contact are always on.
 */
import { t, type Locale } from './i18n';
import type { Sections, Ui } from './schemas';

export type NavId = 'next' | 'about' | 'maestro' | 'choir' | 'orchestra' | 'concerts' | 'media' | 'partners' | 'contact';
export type NavItem = { id: NavId; label: string };

/** The section switch that controls each link (null = always shown). `next` is handled separately. */
const SWITCH: Record<Exclude<NavId, 'next'>, keyof Sections | null> = {
  about: 'tarab',
  maestro: null,
  choir: 'choir',
  orchestra: 'orchestra',
  concerts: 'concerts',
  media: 'media',
  partners: 'partners',
  contact: null,
};

const ORDER: Record<'header' | 'menu', NavId[]> = {
  header: ['about', 'maestro', 'choir', 'orchestra', 'concerts', 'media', 'contact', 'next'],
  menu: ['next', 'about', 'maestro', 'choir', 'orchestra', 'concerts', 'media', 'partners', 'contact'],
};

export function navItems(
  sections: Sections,
  hasUpcoming: boolean,
  ui: Ui,
  locale: Locale,
  place: 'header' | 'menu' = 'header',
): NavItem[] {
  return ORDER[place]
    .filter((id) => {
      if (id === 'next') return hasUpcoming;
      const key = SWITCH[id];
      return key === null || sections[key] !== false;
    })
    .map((id) => ({ id, label: t(ui.nav[id], locale) }));
}

/**
 * The section switches as the page uses them: a section with nothing to show is treated like a
 * switched-off one, so it and its menu link disappear (no partners in the list = no Partners section).
 */
export function shownSections(sections: Sections, counts: { partners: number }): Sections {
  return { ...sections, partners: sections.partners !== false && counts.partners > 0 };
}
