import { slewSeries, type SlewPoint } from '../core/continuity';
import { $, $$, tex } from '../util/dom';
import { withCharts } from './chartsLazy';

let points: SlewPoint[] = [];

const f = (q: readonly number[]) => `(${q[0].toFixed(2)}, 0, 0, ${q[3].toFixed(2)})`;

function note(mode: 'raw' | 'fixed'): string {
  const i = points.findIndex((p) => p.jump);
  if (i < 0) return '';
  const a = points[i - 1];
  const b = points[i];
  return mode === 'raw'
    ? `Between ${a.deg}° and ${b.deg}° the selection returns from set ${a.set} to set ${b.set}, which takes ${tex('q_4 > 0')}:
       the output jumps from ${tex(f(a.raw))} to ${tex(f(b.raw))}, the same attitude with the opposite sign.`
    : `With the fix the series is smooth: at ${b.deg}° the output is ${tex(f(b.fixed))}. After the full turn it ends at
       ${tex('q_4 = -1')}: a 360° rotation is −1 in quaternions, and only a 720° turn returns to +1.`;
}

function show(mode: 'raw' | 'fixed'): void {
  $$('[data-slew]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.slew === mode)));
  $('#slew-note').innerHTML = note(mode);
  withCharts((c) => c.showSlew(points, mode));
}

export function mountSlew(): void {
  if (!document.getElementById('chart-slew')) return;
  points = slewSeries();
  $$('[data-slew]').forEach((b) => b.addEventListener('click', () => show(b.dataset.slew as 'raw' | 'fixed')));
  show('raw');
}
