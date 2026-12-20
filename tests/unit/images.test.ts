import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import {
  blurDataUrl,
  blurDataUrlFromFile,
  focusToPosition,
  resolveUpload,
  uploadPath,
} from '../../src/lib/images';

const FIRST_SEED = 'uploads/hero-choir-stage.jpg';
const ROTATED = fileURLToPath(new URL('../fixtures/rotated.jpg', import.meta.url));

async function decode(dataUrl: string) {
  const b64 = dataUrl.replace(/^data:image\/webp;base64,/, '');
  return sharp(Buffer.from(b64, 'base64')).metadata();
}

describe('blurDataUrl', () => {
  it('returns a small inline webp for a seed photo', async () => {
    const url = await blurDataUrl(FIRST_SEED);
    expect(url.startsWith('data:image/webp;base64,')).toBe(true);
    expect(url.length).toBeLessThan(800);
    const meta = await decode(url);
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(20);
  });

  it('is memoised (same promise for the same src)', () => {
    expect(blurDataUrl(FIRST_SEED)).toBe(blurDataUrl(FIRST_SEED));
  });

  it('honours EXIF orientation (30x10 stored, orientation 6 -> portrait)', async () => {
    const url = await blurDataUrlFromFile(ROTATED);
    const meta = await decode(url);
    expect(meta.width).toBe(20);
    expect(meta.height!).toBeGreaterThan(meta.width!);
  });

  it('rejects a missing upload with the editor-facing message', async () => {
    await expect(blurDataUrl('uploads/missing.jpg')).rejects.toThrow('Upload it again');
  });
});

describe('focusToPosition', () => {
  it("maps 'top' to the top centre", () => {
    expect(focusToPosition('top')).toBe('50% 0%');
  });
  it('passes percentage pairs through', () => {
    expect(focusToPosition('30% 70%')).toBe('30% 70%');
  });
  it('defaults to the centre', () => {
    expect(focusToPosition()).toBe('50% 50%');
    expect(focusToPosition('')).toBe('50% 50%');
    expect(focusToPosition('nonsense')).toBe('50% 50%');
  });
});

describe('resolveUpload', () => {
  it('throws a friendly error for a missing photo', () => {
    expect(() => resolveUpload('uploads/missing.jpg')).toThrow(
      'Photo not found: uploads/missing.jpg. Upload it again in Photos.',
    );
  });
  it('finds a seed photo', () => {
    expect(resolveUpload(FIRST_SEED)).toBeTruthy();
  });
});

describe('seed images', () => {
  const seedMd = fileURLToPath(new URL('../../src/assets/uploads/SEED.md', import.meta.url));
  it('SEED.md lists files that all exist, as JPEGs no larger than 2400 px', async () => {
    const md = readFileSync(seedMd, 'utf8');
    const files = [...md.matchAll(/`(uploads\/[^`]+\.jpg)`/g)].map((m) => m[1]);
    expect(new Set(files).size).toBeGreaterThanOrEqual(30);
    for (const src of new Set(files)) {
      const p = uploadPath(src);
      expect(existsSync(p), src).toBe(true);
      const m = await sharp(p).metadata();
      expect(m.format, src).toBe('jpeg');
      expect(Math.max(m.width!, m.height!), src).toBeLessThanOrEqual(2400);
    }
  });
});
