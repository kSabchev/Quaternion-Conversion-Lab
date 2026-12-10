/**
 * English / Bulgarian. Every visible text on the site exists in both languages.
 *
 * Static text: the three pages name each string by key (data-i18n); its English and Bulgarian sit side by side in
 * src/content, and the build writes the English into the HTML. Prose with equations and computed values lives in
 * src/prose and calls L(english, bulgarian); so does every other render function. A switch keeps the reader's place.
 */

import { STATIC } from './content';

export type Lang = 'en' | 'bg';

const STORAGE_KEY = 'qcl-lang';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'bg') return saved;
  } catch {
    /* private mode */
  }
  return 'en';
}

let lang: Lang = initialLang();
const listeners: (() => void)[] = [];

export const getLang = (): Lang => lang;

/** Pick the string for the current language. */
export const L = (en: string, bg: string): string => (lang === 'bg' ? bg : en);

export function onLangChange(fn: () => void): void {
  listeners.push(fn);
}

export function setLang(next: Lang): void {
  lang = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* private mode */
  }
  const place = readingPlace();
  applyStatic();
  listeners.forEach((fn) => fn());
  restorePlace(place);
  // Some views finish on the next frame (the contents list, the charts): settle once more.
  requestAnimationFrame(() => restorePlace(place, false));
}

interface Place {
  id: string;
  top: number;
  focus: string | null;
}

/**
 * Where the reader is: the first element with an id whose top is visible below the top bar (a heading, a figure, a
 * panel), and its distance from the top of the window. A language switch re-renders whole sections, and the other language is longer or shorter,
 * so without this the page would jump.
 */
function readingPlace(): Place | null {
  const line = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
  const focusId = document.activeElement instanceof HTMLElement ? document.activeElement.id || null : null;
  for (const el of document.querySelectorAll<HTMLElement>('main [id]')) {
    const r = el.getBoundingClientRect();
    if (r.height > 0 && r.top >= line) return { id: el.id, top: r.top, focus: focusId };
  }
  return null;
}

/** Scroll so the same element is back at the same height, and give focus back if the focused element was replaced. */
function restorePlace(place: Place | null, refocus = true): void {
  if (!place) return;
  const el = document.getElementById(place.id);
  // instant, not the page's smooth scrolling: the reader should not see the correction
  if (el) window.scrollBy({ top: el.getBoundingClientRect().top - place.top, behavior: 'instant' });
  if (refocus && place.focus && document.activeElement === document.body)
    document.getElementById(place.focus)?.focus({ preventScroll: true });
}

/** Swap every data-i18n element to the current language. */
export function applyStatic(root: ParentNode = document): void {
  document.documentElement.lang = lang;
  const pick = (key: string | undefined) => (key ? STATIC[key]?.[lang === 'bg' ? 1 : 0] : undefined);
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const s = pick(el.dataset.i18n);
    if (s !== undefined && el.innerHTML !== s) el.innerHTML = s;
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-label]').forEach((el) => {
    const s = pick(el.dataset.i18nLabel);
    if (s !== undefined) el.setAttribute('aria-label', s);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    const s = pick(el.dataset.i18nTitle);
    if (s !== undefined) el.setAttribute('title', s);
  });
  root.querySelectorAll<HTMLElement>('[data-lang-only]').forEach((el) => {
    el.hidden = el.dataset.langOnly !== lang;
  });
}
