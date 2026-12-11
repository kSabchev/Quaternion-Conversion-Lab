import { slewSeries, type SlewPoint } from '../core/continuity';
import { L, onLangChange } from '../i18n';
import { $, $$ } from '../util/dom';
import { tex } from '../util/tex';
import { withCharts } from './chartsLazy';

let points: SlewPoint[] = [];
let mode: 'raw' | 'fixed' = 'raw';

const f = (q: readonly number[]) => `(${q[0].toFixed(2)}, 0, 0, ${q[3].toFixed(2)})`;

function note(): string {
  const i = points.findIndex((p) => p.jump);
  if (i < 0) return '';
  const a = points[i - 1];
  const b = points[i];
  return mode === 'raw'
    ? L(
        `Between ${a.deg}° and ${b.deg}° the selection returns from set ${a.set} to set ${b.set}, which takes ${tex('q_4 > 0')}:
         the output jumps from ${tex(f(a.raw))} to ${tex(f(b.raw))}, the same attitude with the opposite sign.`,
        `Между ${a.deg}° и ${b.deg}° изборът се връща от набор ${a.set} към набор ${b.set}, който взема ${tex('q_4 > 0')}:
         резултатът скача от ${tex(f(a.raw))} към ${tex(f(b.raw))} — същата ориентация с обратен знак.`,
      )
    : L(
        `With the fix the series is smooth: at ${b.deg}° the output is ${tex(f(b.fixed))}. After the full turn it ends at
         ${tex('q_4 = -1')}: a 360° rotation is −1 in quaternions, and only a 720° turn returns to +1.`,
        `С поправката поредицата е гладка: при ${b.deg}° резултатът е ${tex(f(b.fixed))}. След пълния оборот тя завършва при
         ${tex('q_4 = -1')}: завъртането на 360° е −1 в кватерниони и едва завъртане на 720° се връща към +1.`,
      );
}

function show(next: 'raw' | 'fixed'): void {
  mode = next;
  $$('[data-slew]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.slew === mode)));
  $('#slew-note').innerHTML = note();
  withCharts((c) => c.showSlew(points, mode));
}

export function mountSlew(): void {
  if (!document.getElementById('chart-slew')) return;
  points = slewSeries();
  $$('[data-slew]').forEach((b) => b.addEventListener('click', () => show(b.dataset.slew as 'raw' | 'fixed')));
  show('raw');
  onLangChange(() => ($('#slew-note').innerHTML = note()));
}
