import { describe, it, expect } from 'vitest';
import { navItems } from '../../src/lib/nav';
import { SectionsSchema, UiSchema } from '../../src/lib/schemas';
import uiJson from '../../src/content/ui.json';

const ui = UiSchema.parse(uiJson);
const all = SectionsSchema.parse({});

describe('navItems', () => {
  it("matches D's desktop nav when everything is on (next last, no partners)", () => {
    expect(navItems(all, true, ui, 'en').map((i) => i.id)).toEqual([
      'about', 'maestro', 'choir', 'orchestra', 'concerts', 'media', 'contact', 'next',
    ]);
  });

  it("matches D's menu (next first, partners before contact)", () => {
    expect(navItems(all, true, ui, 'en', 'menu').map((i) => i.id)).toEqual([
      'next', 'about', 'maestro', 'choir', 'orchestra', 'concerts', 'media', 'partners', 'contact',
    ]);
  });

  it('drops media when the media section is off', () => {
    const ids = navItems({ ...all, media: false }, true, ui, 'en').map((i) => i.id);
    expect(ids).not.toContain('media');
    expect(navItems({ ...all, media: false }, true, ui, 'en', 'menu').map((i) => i.id)).not.toContain('media');
  });

  it('has no next link without an upcoming concert', () => {
    expect(navItems(all, false, ui, 'en').map((i) => i.id)).not.toContain('next');
    expect(navItems(all, false, ui, 'en', 'menu').map((i) => i.id)).not.toContain('next');
  });

  it('maps every hideable nav section to its switch; maestro and contact always stay', () => {
    const none = Object.fromEntries(Object.keys(all).map((k) => [k, false])) as typeof all;
    expect(navItems(none, false, ui, 'en', 'menu').map((i) => i.id)).toEqual(['maestro', 'contact']);
  });

  it('uses the Dutch labels on the Dutch page', () => {
    const nl = navItems(all, true, ui, 'nl');
    expect(nl.find((i) => i.id === 'about')?.label).toBe('Over ons');
    expect(nl.find((i) => i.id === 'next')?.label).toBe('Volgend concert');
  });
});
