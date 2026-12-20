import { describe, it, expect } from 'vitest';
import { t, localePath, otherLocale } from '../../src/lib/i18n';

describe('i18n', () => {
  it('falls back to en when nl is empty', () => {
    expect(t({ en: 'Hi', nl: '' }, 'nl')).toBe('Hi');
  });
  it('uses nl when present', () => {
    expect(t({ en: 'Hi', nl: 'Hoi' }, 'nl')).toBe('Hoi');
  });
  it('returns empty string for undefined', () => {
    expect(t(undefined, 'en')).toBe('');
  });
  it('prefixes nl paths', () => {
    expect(localePath('nl', '/anbi/')).toBe('/nl/anbi/');
  });
  it('leaves en paths alone', () => {
    expect(localePath('en', '/')).toBe('/');
  });
  it('flips locale', () => {
    expect(otherLocale('en')).toBe('nl');
    expect(otherLocale('nl')).toBe('en');
  });
});

describe('t() with whitespace-only Dutch', () => {
  it('falls back to English when the Dutch text is only spaces or line breaks', () => {
    expect(t({ en: 'Hi', nl: '   ' }, 'nl')).toBe('Hi');
    expect(t({ en: 'Hi', nl: '\n\t ' }, 'nl')).toBe('Hi');
  });
});
