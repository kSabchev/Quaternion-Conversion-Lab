import { noisyStudy, type NoisyPoint } from '../core/noisy';
import { logspace } from '../core/stability';
import { $ } from '../util/dom';
import { tex } from '../util/tex';
import { fmtSci } from '../util/format';
import { sortTh } from './sortable';
import { L, onLangChange } from '../i18n';
import { withCharts } from './chartsLazy';

const SIGMAS = logspace(-8, -2, 2);
let lastK: number | null = null;
let lastRender: { points: NoisyPoint[]; k: number } | null = null;
let getK: () => number = () => 0.25;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function render(points: NoisyPoint[], k: number): void {
  lastRender = { points, k };
  withCharts((c) => {
    c.showNoisy(points, k);
    $('#noisy-pending').hidden = true;
  });
  const maxOverOpt = mean(points.map((p) => p.angle.max / p.angle.optimal));
  const normOverMax = mean(points.map((p) => p.angle.norm / p.angle.max));
  const drift = mean(points.map((p) => p.normErr.max / p.sigma));
  const kk = `k = ${k}`;
  const d = drift.toFixed(2);
  $('#noisy-note').innerHTML = L(
    `Every error grows in proportion to the noise ${tex('\\sigma')}. The optimal quaternion is the most accurate; max value
    (and Shepperd) are about ${maxOverOpt.toFixed(1)}× worse, because they use only the three off-diagonal sums of one
    equation set. Markley's line lies exactly on max value: normalising does not change the direction. The norm
    constraint (${kk}) is about ${normOverMax.toFixed(1)}× worse than max value, because it can accept a pivot as small
    as ${tex('\\sqrt{k}/2')}, and noise is divided by the pivot. Without normalisation, max value returns
    ${tex('\\big||q| - 1\\big| \\approx ' + d + '\\,\\sigma')}; Markley and optimal give ${tex('|q| = 1')} to rounding.`,
    `Всяка грешка расте пропорционално на шума ${tex('\\sigma')}. Оптималният кватернион е най-точен; максималната
    стойност (и Шепърд) са около ${maxOverOpt.toFixed(1)} пъти по-неточни, защото използват само трите извъндиагонални
    суми на един набор уравнения. Линията на Маркли лежи точно върху тази на максималната стойност: нормализирането не
    променя посоката. Ограничението по норма (${kk}) е около ${normOverMax.toFixed(1)} пъти по-неточно от максималната
    стойност, защото може да приеме опорен компонент едва ${tex('\\sqrt{k}/2')}, а шумът се дели на опорния компонент.
    Без нормализиране максималната стойност дава ${tex('\\big||q| - 1\\big| \\approx ' + d + '\\,\\sigma')}; Маркли и
    оптималният метод дават ${tex('|q| = 1')} до закръгляне.`,
  );
  renderTable(points, k);
}

const cell = (x: number) => `<td data-v="${x}">${fmtSci(x)}</td>`;

/** One row per σ: how far the matrices are from a rotation, and each estimator's attitude and reconstruction error. */
function renderTable(points: NoisyPoint[], k: number): void {
  const att = L('attitude error, rad', 'грешка на ориентацията, rad');
  const rec = tex('\\lVert C(\\hat q) - C \\rVert_F');
  $('#noisy-table').innerHTML = `
  <table class="data data--compact sortable">
    <caption class="visually-hidden">${L('Noisy matrices: medians per noise level', 'Матрици с шум: медиани по ниво на шума')}</caption>
    <thead>
      <tr><th colspan="3"></th><th colspan="4" scope="colgroup">${att}</th><th colspan="2" scope="colgroup">${rec}</th></tr>
      <tr>${[
        tex('\\sigma'),
        tex('\\varepsilon_\\text{orth}'),
        tex('\\varepsilon_\\text{det}'),
        L('max value', 'макс. стойност'),
        `${L('norm', 'норма')}, k = ${k}`,
        L('Markley', 'Маркли'),
        L('optimal', 'оптимален'),
        L('max value', 'макс. стойност'),
        L('optimal', 'оптимален'),
      ]
        .map(sortTh)
        .join('')}</tr>
    </thead>
    <tbody>${points
      .map(
        (p) =>
          `<tr>${cell(p.sigma)}${cell(p.orth)}${cell(p.det)}${cell(p.angle.max)}${cell(p.angle.norm)}${cell(p.angle.markley)}${cell(p.angle.optimal)}${cell(p.recon.max)}${cell(p.recon.optimal)}</tr>`,
      )
      .join('')}</tbody>
  </table>
  <p class="table-note">${L(
    `Medians over 300 random rotations per σ. ${tex('\\varepsilon_\\text{orth}')} and ${tex('\\varepsilon_\\text{det}')} measure
    the input; the last two columns measure how far the estimated rotation ${tex('C(\\hat q)')} is from the noisy matrix. The
    optimal quaternion is, by construction, the closest rotation.`,
    `Медиани от 300 случайни завъртания за всяко σ. ${tex('\\varepsilon_\\text{orth}')} и ${tex('\\varepsilon_\\text{det}')}
    измерват входа; последните две колони измерват колко е далеч оцененото завъртане ${tex('C(\\hat q)')} от матрицата с шум.
    Оптималният кватернион по построение е най-близкото завъртане.`,
  )}</p>`;
}

function compute(): void {
  const k = getK();
  if (k === lastK) return;
  lastK = k;
  // Show "Computing…" first: the study blocks the main thread for a moment, so it waits until the status is painted.
  $('#noisy-pending').hidden = false;
  requestAnimationFrame(() =>
    setTimeout(() => render(noisyStudy({ sigmas: SIGMAS, trials: 300, k: Math.min(k, 1) }), k), 0),
  );
}

let started = false;

function start(): void {
  started = true;
  compute();
}

/** The study runs the first time its chart comes near the screen (about 50 ms), and again on a new k after that. */
export function mountNoisy(kGetter: () => number): void {
  getK = kGetter;
  const canvas = document.getElementById('chart-noisy');
  if (!canvas) return;
  if (!('IntersectionObserver' in window)) return start();
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        io.disconnect();
        start();
      }
    },
    { rootMargin: '600px 0px' },
  );
  io.observe(canvas);
}

export function refreshNoisy(): void {
  if (started) compute();
  else lastK = null;
}

onLangChange(() => {
  if (lastRender) render(lastRender.points, lastRender.k);
});
