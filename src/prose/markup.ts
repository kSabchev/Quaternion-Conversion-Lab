import { escapeHtml } from '../util/dom';
import { dtex } from '../util/tex';
import { L } from '../i18n';

/** Markup shared by the prose modules: numbered equations, subsection headings, paragraphs and small labels. */

export const REPO = 'https://github.com/kSabchev/Quaternion-Conversion-Lab/blob/develop';

export const MIN = () => L('min', 'мин.');

/** A numbered display equation with a button that copies its LaTeX source. */
export function eqRow(latex: string, num: string): string {
  const label = L(`Copy equation (${num}) as LaTeX`, `Копирай уравнение (${num}) като LaTeX`);
  return `<div class="eq-row">${dtex(latex)}<span class="eq-num">(${num})</span><button type="button" class="copy-btn" data-copy="${escapeHtml(latex.replace(/\s+/g, ' ').trim())}" title="${label}" aria-label="${label}">${COPY_ICON}</button></div>`;
}

export const COPY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9h10v10H9z M5 15V5h10" /></svg>';

export const row = (dt: string, dd: string) => `<dt>${dt}</dt><dd>${dd}</dd>`;

/** Small chip that names the conventions in force; placed next to the converter output. */
export function conventionChip(): string {
  return `<a class="chip conv-chip" href="#conventions" title="${L('Conventions used on this site', 'Конвенции в този сайт')}">${L(
    'scalar last · passive C · Hamilton',
    'скалар накрая · пасивна C · Хамилтън',
  )}</a>`;
}

export const sub = (id: string, num: string, en: string, bg: string) =>
  `<h3 class="subhead" id="${id}"><span class="subhead__num">${num}</span>${L(en, bg)}</h3>`;

export const prose = (en: string, bg: string) => `<div class="prose"><p>${L(en, bg)}</p></div>`;
