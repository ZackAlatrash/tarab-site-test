import { describe, it, expect } from 'vitest';
import { withAccent, numberWord, fill, headlineHtml, goldWordWarnings } from '../../src/lib/text';

describe('withAccent', () => {
  it('wraps the first occurrence in <em>', () => {
    expect(withAccent('Rapture shines through us', 'through')).toBe('Rapture shines <em>through</em> us');
  });
  it('works at the start of the text', () => {
    expect(withAccent('Maestro Majed Sarai Edin', 'Maestro')).toBe('<em>Maestro</em> Majed Sarai Edin');
  });
  it('escapes HTML around and inside the accent', () => {
    expect(withAccent('Tom & <Jerry> sing', '<Jerry>')).toBe('Tom &amp; <em>&lt;Jerry&gt;</em> sing');
  });
  it('throws when the word is missing', () => {
    expect(() => withAccent('Rapture shines through us', 'door')).toThrow(/door/);
  });
  it('throws on an empty word', () => {
    expect(() => withAccent('Rapture', '')).toThrow();
  });
});

describe('numberWord', () => {
  it('Dutch five', () => expect(numberWord(5, 'nl')).toBe('vijf'));
  it('English thirty', () => expect(numberWord(30, 'en')).toBe('thirty'));
  it('Dutch thirty', () => expect(numberWord(30, 'nl')).toBe('dertig'));
  it('compound numbers', () => {
    expect(numberWord(21, 'en')).toBe('twenty-one');
    expect(numberWord(21, 'nl')).toBe('eenentwintig');
    expect(numberWord(23, 'nl')).toBe('drieëntwintig');
    expect(numberWord(40, 'nl')).toBe('veertig');
  });
  it('falls back to digits outside 1 to 40', () => {
    expect(numberWord(41, 'en')).toBe('41');
    expect(numberWord(0, 'nl')).toBe('0');
  });
});

describe('fill', () => {
  it('replaces placeholders', () => {
    expect(fill('Tickets for {date}', { date: '13 March' })).toBe('Tickets for 13 March');
  });
  it('capitalises when the placeholder is capitalised', () => {
    expect(fill('{Partners} organisations', { partners: 'five' })).toBe('Five organisations');
  });
  it('accepts numbers and leaves unknown placeholders alone', () => {
    expect(fill('{n} of {m}', { n: 3 })).toBe('3 of {m}');
  });
});

describe('headlineHtml', () => {
  const h = (nlText: string, nlAccent: string) => ({
    text: { en: 'Rapture shines through us', nl: nlText },
    accent: { en: 'through', nl: nlAccent },
  });
  it('renders the gold word in both languages', () => {
    expect(headlineHtml(h('Vervoering straalt door ons heen', 'door'), 'en')).toBe('Rapture shines <em>through</em> us');
    expect(headlineHtml(h('Vervoering straalt door ons heen', 'door'), 'nl')).toBe('Vervoering straalt <em>door</em> ons heen');
  });
  it('shows the Dutch headline without gold when the Dutch gold word is empty', () => {
    expect(headlineHtml(h('Vervoering straalt door ons heen', ''), 'nl')).toBe('Vervoering straalt door ons heen');
  });
  it('shows the Dutch headline without gold when the Dutch gold word is not in it', () => {
    expect(headlineHtml(h('Vervoering & meer', 'door'), 'nl')).toBe('Vervoering &amp; meer');
  });
  it('falls back to the English headline and gold word when the Dutch headline is empty', () => {
    expect(headlineHtml(h('', ''), 'nl')).toBe('Rapture shines <em>through</em> us');
  });
  it('shows the English headline without gold when the English gold word is not in it', () => {
    const bad = { text: { en: 'Rapture & joy', nl: '' }, accent: { en: 'through', nl: '' } };
    expect(headlineHtml(bad, 'en')).toBe('Rapture &amp; joy');
    expect(headlineHtml(bad, 'nl')).toBe('Rapture &amp; joy');
  });
  it('shows the headline without gold when the gold word is empty or left out', () => {
    expect(headlineHtml({ text: { en: 'Rapture', nl: '' }, accent: { en: ' ', nl: '' } }, 'en')).toBe('Rapture');
    expect(headlineHtml({ text: { en: 'Rapture', nl: 'Vervoering' } }, 'nl')).toBe('Vervoering');
  });
});

describe('goldWordWarnings', () => {
  const file = {
    title: { text: { en: 'Rapture shines through us', nl: '' }, accent: { en: 'trough', nl: '' } },
    play: { title: { text: { en: 'Hear him play', nl: '' }, accent: { en: 'play', nl: 'x' } } },
    work: { title: { text: { en: 'At work', nl: '' } } },
    lead: { en: 'Not a headline', nl: '' },
    items: [{ title: { text: { en: 'In a list', nl: '' }, accent: { en: 'nope', nl: '' } } }],
  };
  it('names each English headline whose gold word is missing from it, by field', () => {
    const w = goldWordWarnings(file);
    expect(w).toHaveLength(3);
    expect(w[0]).toMatch(/^title: .*"trough".*"Rapture shines through us"/);
    expect(w[1]).toMatch(/^work\.title: .*empty/);
    expect(w[2]).toMatch(/^items\[0\]\.title: .*"nope"/);
  });
  it('is silent when every gold word is in its headline (Dutch is not checked)', () => {
    expect(goldWordWarnings({ title: file.play.title })).toEqual([]);
  });
});
