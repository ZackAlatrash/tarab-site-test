import type { Locale, T } from './i18n';

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c]);

/**
 * Headline + gold word → HTML with the first occurrence of `word` in <em> (D's gold italic).
 * Everything else is escaped. Throws if the word is empty or not in the text (the schema catches this first).
 */
export function withAccent(text: string, word: string): string {
  const w = word.trim();
  const i = w ? text.indexOf(w) : -1;
  if (i < 0) throw new Error(`The gold word "${word}" does not appear in "${text}"`);
  return escapeHtml(text.slice(0, i)) + '<em>' + escapeHtml(w) + '</em>' + escapeHtml(text.slice(i + w.length));
}

/**
 * A headline field ({ text, accent }) → HTML for one language. An empty Dutch headline uses the English
 * headline and gold word. If the Dutch gold word is empty or not in the Dutch headline, the Dutch
 * headline is shown without a gold word (never a broken page). English is checked by the schema.
 */
export function headlineHtml(h: { text: T; accent: T }, l: Locale): string {
  const useNl = l === 'nl' && !!h.text.nl.trim();
  const text = useNl ? h.text.nl : h.text.en;
  const word = (useNl ? h.accent.nl : h.accent.en).trim();
  return word && text.includes(word) ? withAccent(text, word) : escapeHtml(text);
}

const EN_UNITS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS: Record<number, string> = { 20: 'twenty', 30: 'thirty', 40: 'forty' };
const NL_UNITS = ['', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf',
  'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien'];
const NL_TENS: Record<number, string> = { 20: 'twintig', 30: 'dertig', 40: 'veertig' };

/** 1–40 as a word (EN/NL), for counts written into prose. Other numbers come back as digits. */
export function numberWord(n: number, l: Locale): string {
  if (!Number.isInteger(n) || n < 1 || n > 40) return String(n);
  const units = l === 'nl' ? NL_UNITS : EN_UNITS;
  if (n < 20) return units[n];
  const tens = Math.floor(n / 10) * 10, u = n % 10;
  const tw = (l === 'nl' ? NL_TENS : EN_TENS)[tens];
  if (!u) return tw;
  if (l === 'en') return `${tw}-${units[u]}`;
  // Dutch: unit + en + tens, with a diaeresis after a vowel ending in e (twee, drie)
  return `${units[u]}${units[u].endsWith('e') ? 'ën' : 'en'}${tw}`;
}

/**
 * Fill `{name}` placeholders. `{Name}` (capitalised) uses `name`'s value with a capital first letter,
 * so "{Partners} organisations" → "Five organisations". Unknown placeholders are left as they are.
 */
export function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => {
    if (key in vars) return String(vars[key]);
    const lower = key.charAt(0).toLowerCase() + key.slice(1);
    if (lower !== key && lower in vars) {
      const v = String(vars[lower]);
      return v.charAt(0).toUpperCase() + v.slice(1);
    }
    return m;
  });
}
