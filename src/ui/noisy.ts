import { noisyStudy, type NoisyPoint } from '../core/noisy';
import { logspace } from '../core/stability';
import { $, tex } from '../util/dom';
import { withCharts } from './chartsLazy';

const SIGMAS = logspace(-8, -2, 2);
let lastK: number | null = null;
let getK: () => number = () => 0.25;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function render(points: NoisyPoint[], k: number): void {
  withCharts((c) => c.showNoisy(points, k));
  const maxOverOpt = mean(points.map((p) => p.angle.max / p.angle.optimal));
  const normOverMax = mean(points.map((p) => p.angle.norm / p.angle.max));
  const drift = mean(points.map((p) => p.normErr.max / p.sigma));
  $('#noisy-note').innerHTML = `
    Every error grows in proportion to the noise ${tex('\\sigma')}. The optimal quaternion is the most accurate; max value
    (and Shepperd) are about ${maxOverOpt.toFixed(1)}× worse, because they use only the three off-diagonal sums of one
    equation set. Markley's line lies exactly on max value: normalising does not change the direction. The norm
    constraint (k = ${k}) is about ${normOverMax.toFixed(1)}× worse than max value, because it can accept a pivot as small
    as ${tex('\\sqrt{k}/2')}, and noise is divided by the pivot. Without normalisation, max value returns
    ${tex('\\big||q| - 1\\big| \\approx ' + drift.toFixed(2) + '\\,\\sigma')}; Markley and optimal give ${tex('|q| = 1')}
    to rounding.`;
}

function compute(): void {
  const k = getK();
  if (k === lastK) return;
  lastK = k;
  render(noisyStudy({ sigmas: SIGMAS, trials: 300, k: Math.min(k, 1) }), k);
}

/** The study runs the first time its panel is opened (about 50 ms), and again on a new k while it is open. */
export function mountNoisy(kGetter: () => number): void {
  getK = kGetter;
  const canvas = document.getElementById('chart-noisy');
  const panel = canvas?.closest('details');
  if (!panel) return;
  panel.addEventListener('toggle', () => {
    if (panel.open) compute();
  });
  if (panel.open) compute();
}

export function refreshNoisy(): void {
  const panel = document.getElementById('chart-noisy')?.closest('details');
  if (panel?.open) compute();
  else lastK = null;
}
