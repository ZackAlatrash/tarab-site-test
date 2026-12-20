import { describe, it, expect } from 'vitest';
import { dialNumber } from '../../src/lib/phone';
import { PHONE_PATTERN } from '../../src/lib/schemas';
import fs from 'node:fs';
import YAML from 'yaml';

describe('dialNumber', () => {
  it('turns the number as written into the number a phone dials', () => {
    expect(dialNumber('+31 6 40764788')).toBe('+31640764788');
    expect(dialNumber('06 40764788')).toBe('+31640764788');
    expect(dialNumber('0031 6-40764788')).toBe('+31640764788');
    expect(dialNumber('+32 2 123 45 67')).toBe('+3221234567');
    expect(dialNumber('+31 (0)6 4076 4788')).toBe('+31640764788');
  });
});

describe('phone rule', () => {
  const cms = YAML.parse(fs.readFileSync('.pages.yml', 'utf8'));
  const settings = cms.content.find((e: { name: string }) => e.name === 'settings');
  const display = settings.fields.find((f: { name: string }) => f.name === 'phone').fields[0];
  const formRule = new RegExp(display.pattern.regex);

  it('accepts and rejects exactly the same numbers in the form and in the build', () => {
    for (const n of ['+31 6 40764788', '06 40764788', '+31 (0)6 4076 4788', '010-1234567', '6 40764788', 'call me', '+31', '']) {
      expect(formRule.test(n), n).toBe(PHONE_PATTERN.test(n));
    }
  });

  it('only asks for the number once', () => {
    expect(settings.fields.find((f: { name: string }) => f.name === 'phone').fields.map((f: { name: string }) => f.name)).toEqual(['display']);
  });
});
