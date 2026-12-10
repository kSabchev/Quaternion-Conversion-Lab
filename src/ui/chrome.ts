import { $, $$ } from '../util/dom';
import { getLang, onLangChange, setLang } from '../i18n';

/**
 * The top-bar controls both pages share: the language switch and the light / dark theme.
 * The theme was applied before first paint by the inline script in each page's <head>.
 */

function renderLangButton(): void {
  const bg = getLang() === 'bg';
  $$('[data-lang-opt]').forEach((el) => el.classList.toggle('is-current', el.dataset.langOpt === getLang()));
  $('#lang-sr').textContent = bg ? 'Switch to English' : 'Превключи на български';
  $('#lang-toggle').setAttribute('lang', bg ? 'en' : 'bg');
}

/** EN / БГ button. The page's own language listeners run on every switch. */
export function mountLangToggle(): void {
  renderLangButton();
  $('#lang-toggle').addEventListener('click', () => setLang(getLang() === 'bg' ? 'en' : 'bg'));
  onLangChange(renderLangButton);
}

/** Light / dark button; `redraw` repaints anything drawn on a canvas with theme colours. */
export function mountThemeToggle(redraw: () => void): void {
  $('#theme-toggle').addEventListener('click', () => {
    const root = document.documentElement;
    const isDark = root.dataset.theme
      ? root.dataset.theme === 'dark'
      : window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = isDark ? 'light' : 'dark';
    try {
      localStorage.setItem('qcl-theme', root.dataset.theme);
    } catch {
      /* private mode */
    }
    redraw();
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
}
