/**
 * English / Bulgarian. Every visible text on the site exists in both languages.
 *
 * Static text: index.html and math.html name each string by key (data-i18n); its English and Bulgarian sit side by
 * side in src/content, and the build writes the English into the HTML. Dynamic text: render functions call
 * L(english, bulgarian).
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
  applyStatic();
  listeners.forEach((fn) => fn());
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
