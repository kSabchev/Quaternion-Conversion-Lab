import { $, $$, escapeHtml } from '../util/dom';
import { L, onLangChange } from '../i18n';

/**
 * Navigation: the grouped top menu (Learn / Convert / Experiment), the floating table of contents with
 * scroll-spy, and closing menus after a jump.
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
    const num = s.querySelector('.section-num')?.textContent ?? (s.id === 'top' ? '00' : '');
    out.push({
      id: s.id,
      text: `${num} ${h ? h.textContent!.trim() : L('Introduction', 'Въведение')}`,
      level: 1,
    });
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
  // the top menu highlights the group that contains the current section
  const group =
    activeSection === 'theory' || activeSection === 'explorer'
      ? 'learn'
      : activeSection === 'converter'
        ? 'convert'
        : activeSection === 'experiment' || activeSection === 'findings'
          ? 'experiment'
          : '';
  $$('.topnav [data-group]').forEach((g) => g.classList.toggle('is-active', g.dataset.group === group));
  $$('.topnav .navgroup__menu a, .mobile-nav a').forEach((a) => {
    const href = a.getAttribute('href')!.slice(1);
    a.classList.toggle('is-active', href === activeSection || href === activeId);
  });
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
  }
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

  $('#toc-toggle').addEventListener('click', () => setTocOpen(($('#toc-panel') as HTMLElement).hidden === true));
  $('#toc-panel').addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) setTocOpen(false);
  });

  const groups = $$('.navgroup') as HTMLDetailsElement[];
  // Only one group menu is open at a time.
  groups.forEach((g) =>
    g.addEventListener('toggle', () => {
      if (g.open) groups.forEach((o) => o !== g && (o.open = false));
    }),
  );
  const closeAll = () => {
    groups.forEach((g) => (g.open = false));
    setTocOpen(false);
  };
  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('.navgroup__menu a')) closeAll();
    else {
      if (!t.closest('.navgroup')) groups.forEach((g) => (g.open = false));
      if (!t.closest('#toc')) setTocOpen(false);
    }
    // The phone section menu closes after a jump.
    if (t.closest('.mobile-nav a')) ($('.mobile-nav') as HTMLDetailsElement).open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAll();
  });
}
