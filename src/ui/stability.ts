import { logspace, stabilityStudy, type StabilityPoint } from '../core/stability';
import { $, tex } from '../util/dom';
import { withCharts } from './chartsLazy';

const Q4S = logspace(-10, 0, 4);

/** 2.5e-9 → 2.5 \times 10^{-9} */
function texSci(x: number): string {
  const [m, e] = x.toExponential(1).split('e');
  return `${m} \\times 10^{${Number(e)}}`;
}

function sci(x: number): string {
  return x === 0 ? '0' : x.toExponential(1);
}

function render(points: StabilityPoint[], k: number): void {
  withCharts((c) => c.showStability(points, k));

  // first q4 at which "always set 1" is worse than 1e-8 (single-precision territory)
  const bad = [...points].reverse().find((p) => p.forced1 > 1e-8);
  const at1e4 = points.find((p) => Math.abs(Math.log10(p.q4) + 4) < 1e-9);
  $('#stability-note').innerHTML = `
    With ${tex('q_4')} first (equation set 1), the error grows about 100× for every factor 10 that ${tex('q_4')} shrinks.
    The pivot comes from ${tex('1 + c_{11} + c_{22} + c_{33} = 4q_4^2')}, a sum that cancels down to a tiny number, so its rounding
    error is magnified by about ${tex('1/q_4^2')}. At ${tex('q_4 = 10^{-4}')} the error is already ${at1e4 ? tex(texSci(at1e4.forced1)) : '—'}${
      bad
        ? `, and below
    ${tex('q_4 \\approx ' + sci(bad.q4).replace('e', '\\times 10^{') + '}')} it exceeds ${tex('10^{-8}')}`
        : ''
    }. Max value, Shepperd and
    norm constraint switch to a larger pivot and stay at machine precision (about ${tex('10^{-16}')}) over the whole range. The norm constraint's
    smaller guaranteed pivot (${tex('\\ge \\sqrt{k}/2')}) costs nothing measurable. The chart shows the median of
    400 random axes per point; the worst case, in the table, is a few times larger and follows the same trend
    (worst for max value and norm constraint over all points: ${tex(texSci(Math.max(...points.map((p) => Math.max(p.maxWorst, p.normWorst)))))}).`;

  $('#stability-table').innerHTML = `
  <table class="data data--compact">
    <thead><tr><th>q4</th><th>Always set 1<span class="sub">median / worst</span></th><th>Max value / Shepperd<span class="sub">median / worst</span></th><th>Norm constraint (k = ${k})<span class="sub">median / worst</span></th></tr></thead>
    <tbody>${points
      .filter((_, i) => i % 2 === 0)
      .map(
        (p) =>
          `<tr><td>${sci(p.q4)}</td><td>${sci(p.forced1)} / ${sci(p.forced1Worst)}</td><td>${sci(p.max)} / ${sci(p.maxWorst)}</td><td>${sci(p.norm)} / ${sci(p.normWorst)}</td></tr>`,
      )
      .join('')}</tbody>
  </table>`;
}

let timer = 0;
let last: { k: number; points: StabilityPoint[] } | null = null;

/** The most recent study, for the CSV export. */
export function getStability(): { k: number; points: StabilityPoint[] } | null {
  return last;
}

/** Compute and draw the study; debounced so dragging the k slider stays smooth. */
export function updateStability(k: number, immediate = false): void {
  clearTimeout(timer);
  const run = () => {
    const points = stabilityStudy(k, { q4s: Q4S, trials: 400 });
    last = { k, points };
    render(points, k);
  };
  if (immediate) run();
  else timer = window.setTimeout(run, 120);
}
