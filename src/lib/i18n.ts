export type Locale = 'en' | 'nl';
export type T = { en: string; nl: string };

export function t(field: T | undefined, locale: Locale): string {
  if (!field) return '';
  if (locale === 'nl' && field.nl?.trim()) return field.nl; // spaces only count as empty
  return field.en ?? '';
}

export function otherLocale(l: Locale): Locale {
  return l === 'en' ? 'nl' : 'en';
}

export function localePath(l: Locale, path = '/'): string {
  return l === 'en' ? path : '/nl' + path;
}
