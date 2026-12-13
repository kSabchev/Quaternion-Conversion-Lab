import { L, onLangChange } from '../i18n';
import { $$ } from '../util/dom';

/**
 * Optional deep-dives. The main path stays visible; everything else is a collapsed panel labelled with the
 * reader it is written for:
 *   basic    — no background needed: intuition, pictures, worked examples, interactive studies
 *   advanced — derivations, proofs, code and benchmarking detail
 * A filter in the top bar shows or hides each level; the choice is remembered.
 */

export type Level = 'basic' | 'advanced';
export const LEVELS: readonly Level[] = ['basic', 'advanced'];

const NAMES: Record<Level, () => string> = {
  basic: () => L('Basic', 'За начинаещи'),
  advanced: () => L('Advanced', 'За напреднали'),
};

const BARS: Record<Level, number> = { basic: 1, advanced: 2 };

/** Two small bars, filled up to the level: readable without colour. */
function bars(level: Level): string {
  const n = BARS[level];
  return `<svg class="lvl__bars" viewBox="0 0 8 12" aria-hidden="true">${[0, 1]
    .map(
      (i) =>
        `<rect x="${i * 4.2}" y="${8 - i * 3}" width="3" height="${4 + i * 3}" rx="1" ${i < n ? '' : 'class="off"'}/>`,
    )
    .join('')}</svg>`;
}

export function levelChip(level: Level): string {
  return `<span class="lvl" data-level="${level}">${bars(level)}<span class="lvl__name">${NAMES[level]()}</span></span>`;
}

/**
 * A collapsible panel for one level.
 * `meta` is a short hint after the title, e.g. "3 min" or "interactive".
 */
export function extra(
  level: Level,
  title: string,
  body: string,
  opts: { id?: string; meta?: string; open?: boolean } = {},
): string {
  return `<details class="extra" data-level="${level}"${opts.id ? ` id="${opts.id}"` : ''}${opts.open ? ' open' : ''}>
    <summary class="extra__summary">
      ${levelChip(level)}
      <span class="extra__title">${title}</span>
      ${opts.meta ? `<span class="extra__meta">${opts.meta}</span>` : ''}
      <span class="extra__chev" aria-hidden="true"></span>
    </summary>
    <div class="extra__body">${body}</div>
  </details>`;
}

/**
 * Turn static placeholders in index.html, <div data-extra="level" data-title="…" data-meta="…">body</div>,
 * into panels. The body nodes are moved, not copied, so canvases and ids keep working.
 */
export function upgradeStaticExtras(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-extra]').forEach((el) => {
    const tmp = document.createElement('div');
    tmp.innerHTML = extra(el.dataset.extra as Level, el.dataset.title ?? '', '', {
      meta: el.dataset.meta,
      id: el.id || undefined,
    });
    const panel = tmp.firstElementChild as HTMLElement;
    const body = panel.querySelector('.extra__body')!;
    if (el.dataset.i18nTitle) (panel.querySelector('.extra__title') as HTMLElement).dataset.i18n = el.dataset.i18nTitle;
    if (el.dataset.i18nMeta)
      (panel.querySelector('.extra__meta') as HTMLElement | null)?.setAttribute('data-i18n', el.dataset.i18nMeta);
    while (el.firstChild) body.append(el.firstChild);
    el.replaceWith(panel);
  });
}

/**
 * Open the panels around a link's target, so "→ Why" and similar links land on readable text. A panel hidden by the
 * reading-level filter is shown for that one visit (is-asked).
 */
function revealTarget(id: string): void {
  const target = id ? document.getElementById(id) : null;
  if (!target) return;
  for (let d = target.closest('details.extra'); d; d = d.parentElement?.closest('details.extra') ?? null) {
    (d as HTMLDetailsElement).open = true;
    d.classList.add('is-asked');
  }
}

/** Links within the page, and an address that names a panel, open it. */
export function mountPanelLinks(): void {
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (a) revealTarget(decodeURIComponent(a.hash.slice(1)));
  });
  window.addEventListener('hashchange', revealFromHash);
  revealFromHash();
}

const revealFromHash = () => revealTarget(decodeURIComponent(location.hash.slice(1)));

/* ------------------------------ filter ------------------------------ */

const KEY = 'qcl-levels2';

function loadShown(): Set<Level> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(v)) return new Set(v.filter((x): x is Level => LEVELS.includes(x)));
  } catch {
    /* ignore */
  }
  return new Set(LEVELS);
}

let shown = loadShown();

function apply(): void {
  for (const lv of LEVELS) document.body.classList.toggle(`hide-${lv}`, !shown.has(lv));
  // Static panels were built once; keep their level names in the current language.
  $$('.lvl[data-level] .lvl__name').forEach(
    (n) => (n.textContent = NAMES[(n.parentElement as HTMLElement).dataset.level as Level]()),
  );
  $$('[data-level-toggle]').forEach((b) =>
    b.setAttribute('aria-pressed', String(shown.has(b.dataset.levelToggle as Level))),
  );
  const counts = Object.fromEntries(LEVELS.map((lv) => [lv, $$(`.extra[data-level="${lv}"]`).length]));
  $$('[data-level-count]').forEach((el) => (el.textContent = String(counts[el.dataset.levelCount as Level])));
}

function renderFilter(): string {
  return `
    <p class="guide__title">${L('Reading level', 'Ниво на четене')}</p>
    <p class="guide__text">${L(
      'The main path is short. Optional deep-dives are folded away and marked by reader; choose which to show:',
      'Основният път е кратък. Допълнителните теми са сгънати и отбелязани според читателя; изберете кои да се показват:',
    )}</p>
    <div class="guide__controls" role="group" aria-label="${L('Show deep-dives for', 'Покажи допълнителните теми за')}">
      ${LEVELS.map(
        (lv) =>
          `<button type="button" class="guide__chip" data-level-toggle="${lv}" aria-pressed="true">${levelChip(lv)}<span class="guide__count" data-level-count="${lv}"></span></button>`,
      ).join('')}
      <span class="guide__sep" aria-hidden="true"></span>
      <button type="button" class="guide__link" data-extras="open">${L('Expand all', 'Разгъни всички')}</button>
      <button type="button" class="guide__link" data-extras="close">${L('Collapse all', 'Сгъни всички')}</button>
    </div>`;
}

export function mountLevelFilter(): void {
  const host = document.getElementById('level-guide');
  if (!host) return;
  const draw = () => {
    host.innerHTML = renderFilter();
    apply();
  };
  draw();
  host.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const chip = t.closest<HTMLElement>('[data-level-toggle]');
    if (chip) {
      const lv = chip.dataset.levelToggle as Level;
      if (shown.has(lv)) shown.delete(lv);
      else shown.add(lv);
      try {
        localStorage.setItem(KEY, JSON.stringify([...shown]));
      } catch {
        /* private mode */
      }
      apply();
    }
    const all = t.closest<HTMLElement>('[data-extras]');
    if (all) {
      const open = all.dataset.extras === 'open';
      $$('details.extra').forEach((d) => {
        if (!d.closest(`.hide-${d.dataset.level}`)) (d as HTMLDetailsElement).open = open;
      });
    }
  });
  onLangChange(draw);

  // Close the menu on a click outside it or on Escape.
  const menu = document.getElementById('level-menu') as HTMLDetailsElement | null;
  if (menu) {
    document.addEventListener('click', (e) => {
      if (menu.open && !menu.contains(e.target as Node)) menu.open = false;
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu.open) {
        menu.open = false;
        (menu.querySelector('summary') as HTMLElement).focus();
      }
    });
  }
}

/** Recount after sections re-render (e.g. a language switch). */
export function refreshLevelFilter(): void {
  apply();
}
