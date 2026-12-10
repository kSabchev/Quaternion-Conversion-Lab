import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { STATIC, injectStatic } from '../src/content';

const PAGES = ['index.html', 'math.html', 'everyone.html'].map((f) => readFileSync(f, 'utf8'));
const keysIn = (html: string) => [...html.matchAll(/data-i18n(?:-label|-title|-meta)?="([^"]+)"/g)].map((m) => m[1]);

describe('static text', () => {
  it('has English and Bulgarian for every key the pages use, and no unused keys', () => {
    const used = new Set(PAGES.flatMap(keysIn));
    for (const k of used) expect(STATIC[k], k).toBeDefined();
    for (const [k, [en, bg]] of Object.entries(STATIC)) {
      expect(used.has(k), `unused key ${k}`).toBe(true);
      expect(en.trim(), k).not.toBe('');
      expect(bg.trim(), k).not.toBe('');
    }
  });

  it('writes the English into both pages', () => {
    for (const html of PAGES) {
      const out = injectStatic(html);
      expect(out).not.toMatch(/data-i18n="[^"]+"[^>]*>\s*<\//);
    }
    expect(injectStatic(PAGES[0])).toContain('>Numerical experiment</h2>');
    expect(injectStatic(PAGES[0])).toMatch(/data-i18n-label="nav.label" aria-label="Sections"/);
  });

  it('refuses a key without text and a keyed element that is not empty', () => {
    expect(() => injectStatic('<p data-i18n="no.such"></p>')).toThrow(/no.such/);
    expect(() => injectStatic('<p data-i18n="nav.learn">Learn</p>')).toThrow(/not empty/);
  });
});
