import { $, $$, escapeHtml } from '../util/dom';
import { L, onLangChange } from '../i18n';

/**
 * Navigation: one top link per section, named after its heading; on phones, where those links fold into a menu, a
 * floating table of contents with every subsection; scroll-spy; and closing menus after a jump.
 */

const sections = () => $$('main > section.slide');

/** A subsection's title with its number, if any, separated by a space ("1 Rotation matrices"). */
function subText(h: HTMLElement): string {
  const num = h.querySelector('.subhead__num')?.textContent;
  const rest = [...h.childNodes]
    .filter((n) => !(n instanceof HTMLElement && n.classList.contains('subhead__num')))
    .map((n) => n.textContent)
    .join('')
    .trim();
  return num ? `${num} ${rest}` : rest;
}

/** Headings listed in the contents panel: every section and its numbered or grouped subsections. */
function tocEntries(): { id: string; text: string; level: 1 | 2 }[] {
  const out: { id: string; text: string; level: 1 | 2 }[] = [];
  for (const s of sections()) {
    const h = s.id === 'top' ? null : s.querySelector('h2');
    out.push({ id: s.id, text: h ? h.textContent!.trim() : L('Introduction', 'Въведение'), level: 1 });
    s.querySelectorAll<HTMLElement>('h3.subhead[id]').forEach((sub) =>
      out.push({ id: sub.id, text: subText(sub), level: 2 }),
    );
  }
  return out;
}

function renderToc(): void {
  $('#toc-panel').innerHTML = `<ol>${tocEntries()
    .map((e) => `<li class="toc__l${e.level}"><a href="#${e.id}">${escapeHtml(e.text)}</a></li>`)
    .join('')}</ol>`;
  markActive();
}

let activeId = '';
let activeSection = '';

function markActive(): void {
  $$('#toc-panel a').forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${activeId}`));
  // The top links highlight the current section.
  $$('.topnav a, .mobile-nav a').forEach((a) => a.classList.toggle('is-active', a.dataset.group === activeSection));
}

/** Scroll-spy: the last heading above 30 % of the viewport is the current one. */
function spy(): void {
  const line = window.innerHeight * 0.3;
  let id = '';
  let sec = '';
  for (const s of sections()) {
    if (s.getBoundingClientRect().top <= line) {
      sec = s.id;
      id = s.id;
      s.querySelectorAll<HTMLElement>('h3.subhead[id]').forEach((h) => {
        if (h.getBoundingClientRect().top <= line) id = h.id;
      });
    }
  }
  if (id !== activeId || sec !== activeSection) {
    activeId = id;
    activeSection = sec;
    markActive();
    // the floating contents button (phones) appears once the hero is left behind
    $('#toc').classList.toggle('is-shown', sec !== '' && sec !== 'top');
  }
}

/** Move the contents button aside (reading down) or back; never while its panel is open. */
function tuck(down: boolean): void {
  if ($('#toc-panel').hidden) $('#toc').classList.toggle('is-tucked', down);
}

function setTocOpen(open: boolean): void {
  $('#toc-panel').hidden = !open;
  $('#toc-toggle').setAttribute('aria-expanded', String(open));
}

export function mountNav(): void {
  renderToc();
  onLangChange(() => requestAnimationFrame(renderToc));

  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        spy();
      });
    },
    { passive: true },
  );
  spy();

  // While the reader scrolls down, the contents button steps aside so it covers nothing; scrolling up
  // or following a link brings it back. Driven by the reader's wheel and finger, not by scroll events,
  // so a smooth jump to a link (many small steps down) does not count as reading.
  let touchY = 0;
  window.addEventListener('wheel', (e) => e.deltaY !== 0 && tuck(e.deltaY > 0), { passive: true });
  window.addEventListener('touchstart', (e) => (touchY = e.touches[0]!.clientY), { passive: true });
  window.addEventListener(
    'touchmove',
    (e) => {
      const y = e.touches[0]!.clientY;
      if (Math.abs(y - touchY) < 8) return;
      tuck(y < touchY);
      touchY = y;
    },
    { passive: true },
  );
  window.addEventListener('hashchange', () => tuck(false));

  $('#toc-toggle').addEventListener('click', () => setTocOpen(($('#toc-panel') as HTMLElement).hidden === true));
  $('#toc-panel').addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) setTocOpen(false);
  });

  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (!t.closest('#toc')) setTocOpen(false);
    // The phone section menu closes after a jump.
    if (t.closest('.mobile-nav a')) ($('.mobile-nav') as HTMLDetailsElement).open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setTocOpen(false);
  });
}
