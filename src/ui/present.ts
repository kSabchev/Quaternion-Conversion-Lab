import { $, $$ } from '../util/dom';
import { withCharts } from './chartsLazy';

/**
 * Presentation mode (P): every section fills the screen below the top bar; arrow keys and Page Up / Down page through
 * a tall section before moving to the next one. Escape leaves it.
 */

const sections = () => $$('main > section.slide');

function togglePresent(force?: boolean): void {
  const on = document.body.classList.toggle('present', force);
  $('#present-toggle').setAttribute('aria-pressed', String(on));
  // Each slide fills exactly the space below the top bar, and scrolling to a slide lands just under the bar.
  const root = document.documentElement;
  const bar = Math.ceil($('.topbar').getBoundingClientRect().height);
  root.style.setProperty('--topbar-h', `${bar}px`);
  root.style.scrollPaddingTop = on ? `${bar}px` : '';
  requestAnimationFrame(() => withCharts((c) => c.redrawAll()));
}

function currentSectionIndex(): number {
  const list = sections();
  const mid = window.innerHeight * 0.35;
  let idx = 0;
  list.forEach((s, i) => {
    if (s.getBoundingClientRect().top <= mid) idx = i;
  });
  return idx;
}

export function mountPresentation(): void {
  $('#present-toggle').addEventListener('click', (e) => {
    togglePresent();
    // the button sits in the top bar's menu: close it so the first slide is not covered
    (e.currentTarget as HTMLElement).closest('details')?.removeAttribute('open');
  });
  document.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement).tagName;
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'p' || e.key === 'P') {
      togglePresent();
      return;
    }
    if (!document.body.classList.contains('present')) return;
    const list = sections();
    const i = currentSectionIndex();
    const rect = list[i].getBoundingClientRect();
    const header = $('.topbar').getBoundingClientRect().height;
    const page = window.innerHeight - header - 48; // one screen, with a little overlap for context
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault();
      // A section taller than the screen is paged through before moving to the next one.
      const below = rect.bottom - window.innerHeight;
      if (below > 8) window.scrollBy({ top: Math.min(page, below) });
      else list[Math.min(list.length - 1, i + 1)].scrollIntoView({ block: 'start' });
    } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      const above = header - rect.top;
      if (above > 8) window.scrollBy({ top: -Math.min(page, above) });
      else list[Math.max(0, i - 1)].scrollIntoView({ block: 'start' });
    } else if (e.key === 'Escape') {
      togglePresent(false);
    }
  });
}
