import type { RunResult } from '../worker/protocol';
import type { Counts } from '../core/batch';
import { METHODS, METHOD_LABELS, type MethodId } from '../core/types';
import { normConstraintSet1, normConstraintShares } from '../core/theory';
import { $, dtex, tex } from '../util/dom';
import { fmtInt, fmtMs, fmtPct, fmtSci, fmtSeconds } from '../util/format';

const SET_ROWS = [
  { set: 1, label: 'Eq. set 1', pivot: 'q_4' },
  { set: 2, label: 'Eq. set 2', pivot: 'q_1' },
  { set: 3, label: 'Eq. set 3', pivot: 'q_2' },
  { set: 4, label: 'Eq. set 4', pivot: 'q_3' },
] as const;

let timeMode: 'convert' | 'select' = 'convert';
let last: RunResult | null = null;

function methodHeader(m: MethodId, k: number): string {
  const label = m === 'norm' ? `${METHOD_LABELS[m]}, k = ${k}` : METHOD_LABELS[m];
  return `<th scope="col"><span class="th-inner"><span class="swatch" data-method="${m}"></span>${label}</span></th>`;
}

export function renderTable(r: RunResult): string {
  const key = timeMode === 'convert' ? 'convertMs' : 'selectMs';
  const pct = (m: MethodId, s: number) => r.methods[m].counts[s] / r.n;
  const top = (m: MethodId) => {
    const c = r.methods[m].counts;
    let best = 1;
    for (let s = 2; s <= 4; s++) if (c[s] > c[best]) best = s;
    return best;
  };
  const errors = r.methods.norm.counts[0];

  const rows = SET_ROWS.map(({ set, label, pivot }) => `
    <tr>
      <th scope="row"><span class="th-inner" style="justify-content:flex-start"><span class="swatch" data-set="${set}"></span><span>${label} (${tex(pivot)})</span></span></th>
      ${METHODS.map((m) => {
        const p = pct(m, set);
        return `<td class="${top(m) === set && m === 'norm' ? 'is-top' : ''}">
          <span class="cell-bar"><span>${fmtPct(p)}</span>
            <span class="cell-bar__track" aria-hidden="true"><span class="cell-bar__fill" style="--sw:var(--m-${m});width:${(p * 100).toFixed(1)}%;display:block"></span></span>
          </span></td>`;
      }).join('')}
    </tr>`).join('');

  const errorRow = errors > 0 ? `
    <tr><th scope="row">Error branch</th><td>–</td><td>–</td><td>${fmtPct(errors / r.n)}</td></tr>` : '';

  return `
  <table class="data">
    <caption class="visually-hidden">Share of rotations for which each method picks each equation set, and calculation time</caption>
    <thead><tr><th scope="col">Chosen equation set</th>${METHODS.map((m) => methodHeader(m, r.k)).join('')}</tr></thead>
    <tbody>
      ${rows}
      ${errorRow}
      <tr class="row-time">
        <th scope="row">Calculation time [s]<span class="sub">${timeMode === 'convert' ? 'selection + quaternion' : 'selection only'}, median of ${r.reps}</span></th>
        ${METHODS.map((m) => {
          const s = r.methods[m][key];
          return `<td>${fmtSeconds(s.median)}<span class="sub">${fmtMs(s.min)}–${fmtMs(s.max)} ms</span></td>`;
        }).join('')}
      </tr>
    </tbody>
  </table>`;
}

function renderFootnote(r: RunResult): string {
  const ua = navigator.userAgent.match(/(Firefox|Edg|Chrome|Safari)\/[\d.]+/)?.[0]?.replace('Edg', 'Edge') ?? 'browser';
  return `N = ${fmtInt(r.n)} uniformly random rotations · seed ${r.seed} · generation ${fmtSeconds(r.generateMs)} s ·
    ${r.reps} timed repetitions after a warm-up, median shown, range below · ${ua} · ${new Date(r.finishedAt).toLocaleString()}`;
}

function badge(ok: boolean, label: string, value: string): string {
  return `<div class="badge ${ok ? '' : 'badge--bad'}">
    <span class="badge__icon" aria-hidden="true">${ok ? '✓' : '!'}</span>
    <div><p class="badge__label">${label}</p><p class="badge__value">${ok ? '' : '<span class="visually-hidden">Problem: </span>'}${value}</p></div>
  </div>`;
}

function renderVerification(r: RunResult): string {
  const worstSign = Math.max(...METHODS.map((m) => r.methods[m].verification.maxSignlessError));
  const worstNorm = Math.max(...METHODS.map((m) => r.methods[m].verification.maxNormError));
  const checked = r.methods.max.verification.checked;
  const p1 = normConstraintSet1(Math.min(r.k, 1));
  const sim1 = r.methods.norm.counts[1] / r.n;
  return [
    badge(worstSign < 1e-9, `Recovered q = ±q<sub>true</sub> (${fmtInt(checked)} checked)`, `max error ${fmtSci(worstSign)}`),
    badge(worstNorm < 1e-9, 'Unit length |q| = 1', `max error ${fmtSci(worstNorm)}`),
    badge(r.agreementShepperdMax === 1, 'Shepperd picks the same set as max value', fmtPct(r.agreementShepperdMax, 4) + ' of samples'),
    badge(Math.abs(sim1 - p1) < 4 / Math.sqrt(r.n), `Norm constraint set 1 vs theory (${fmtPct(p1)})`, `${fmtPct(sim1)} simulated`),
  ].join('');
}

export function showResultsTable(r: RunResult): void {
  last = r;
  $('#results-empty').hidden = true;
  $('#results-body').hidden = false;
  $('#results-table').innerHTML = renderTable(r);
  $('#results-footnote').textContent = renderFootnote(r).replace(/\s+/g, ' ');
  $('#verification').innerHTML = renderVerification(r);
  renderInsights(r);
}

export function setTableTimeMode(mode: 'convert' | 'select'): void {
  timeMode = mode;
  if (last) $('#results-table').innerHTML = renderTable(last);
}

export function getTimeMode(): 'convert' | 'select' {
  return timeMode;
}

/* ------------------------------------------------------------------ */
/* Insights                                                             */
/* ------------------------------------------------------------------ */

export function renderInsights(r: RunResult | null): void {
  const k = r?.k ?? 0.25;
  const a = Math.sqrt(k) / 2;
  const p = normConstraintShares(Math.min(k, 1));
  const agree = r ? fmtPct(r.agreementShepperdMax, 4) : '—';
  const sel = r ? METHODS.map((m) => r.methods[m].selectMs.median) : null;
  const fastest = sel ? METHODS[sel.indexOf(Math.min(...sel))] : null;

  $('#insights-body').innerHTML = `
  <div class="grid-3 insights-grid">
    <article class="card insight">
      <h3>Shepperd = max value</h3>
      <p class="big">${agree}</p>
      <p class="muted">agreement on the current batch</p>
      <p>Substituting eq. (15) into Shepperd's tests turns each comparison of diagonal elements into a comparison of squared components:</p>
      ${dtex('\\operatorname{Tr}(C) - c_{11} = c_{22} + c_{33} = 2\\,(q_4^2 - q_1^2)')}
      ${dtex('c_{11} - c_{22} = 2\\,(q_1^2 - q_2^2)')}
      <p>So Shepperd picks the largest ${tex('|q_i|')}, like max value, using only comparisons. By symmetry each set gets
      ${tex('\\tfrac14')} of uniformly random rotations. The two differ only on exact ties (see the 90° preset in the Explorer).</p>
    </article>
    <article class="card insight">
      <h3>Norm constraint favours ${tex('q_4')}</h3>
      <p class="big">${fmtPct(p[0])}</p>
      <p class="muted">predicted share of set 1 at k = ${k}</p>
      <p>It takes the <em>first</em> pivot with ${tex('4q^2 > k')}, not the largest. Set 1 wins whenever ${tex('|q_4| > a = \\sqrt{k}/2 = ' + a.toFixed(3))}.
      One component of a uniform point on the 3-sphere has density ${tex('\\tfrac{2}{\\pi}\\sqrt{1-x^2}')}, so</p>
      ${dtex('P(\\text{set 1}) = 1 - \\tfrac{2}{\\pi}\\big(a\\sqrt{1-a^2} + \\arcsin a\\big)')}
      <p>Later sets only get the leftovers: ${fmtPct(p[1])}, ${fmtPct(p[2])} and ${fmtPct(p[3])}.</p>
    </article>
    <article class="card insight">
      <h3>The error branch never fires</h3>
      <p class="big">0 %</p>
      <p class="muted">for every k &lt; 1</p>
      <p>Adding eqs. (18)–(21) gives</p>
      ${dtex('4q_4^2 + 4q_1^2 + 4q_2^2 + 4q_3^2 = 4')}
      <p>so the largest of the four is at least 1. For any ${tex('k < 1')} at least one test passes. The pivot is then at least
      ${tex('\\sqrt{k}/2')}: ${tex(a.toFixed(3))} for k = ${k}, compared with at least ${tex('0.5')} for max value.</p>
    </article>
  </div>
  ${r && fastest ? `<div class="card card--note" style="margin-bottom:1.25rem">
    <h3 style="margin-bottom:.4rem">Speed</h3>
    <p>On this run, the fastest selection was <strong>${SHORT[fastest]}</strong>.
    Selection only: ${METHODS.map((m) => `${SHORT[m]} ${fmtMs(r.methods[m].selectMs.median)}&nbsp;ms`).join(' · ')}.
    Full conversion: ${METHODS.map((m) => `${SHORT[m]} ${fmtMs(r.methods[m].convertMs.median)}&nbsp;ms`).join(' · ')}.</p>
    <p style="margin:0">Counting operations does not explain these times. Every method needs only a few additions and comparisons
    per matrix, and the processor handles those quickly. The likely cost is <em>branch prediction</em>.
    Max value and Shepperd choose each set 25&nbsp;% of the time, at random, so the processor often guesses the next
    branch wrong and has to start again. Norm constraint takes its first branch ${fmtPct(p[0], 0)} of the time, which is
    easy to predict, so it can run fastest even though its pivot is often smaller. Browser timings vary between runs and machines;
    compare methods within one run.</p>
  </div>` : ''}`;
}

const SHORT: Record<MethodId, string> = { max: 'max value', shepperd: 'Shepperd', norm: 'norm constraint' };

/* ------------------------------------------------------------------ */
/* Sweep table (accessible alternative to the chart)                    */
/* ------------------------------------------------------------------ */

export function renderSweepTable(sweep: { n: number; points: { k: number; counts: Counts }[] } | null, ks: number[]): void {
  const rows = ks.map((k) => {
    const th = normConstraintShares(k);
    const pt = sweep?.points.find((p) => p.k === k);
    return `<tr><td>${k.toFixed(2)}</td>${[0, 1, 2, 3].map((s) => `<td>${pt ? fmtPct(pt.counts[s + 1] / sweep!.n) : '—'}<span class="sub">theory ${fmtPct(th[s])}</span></td>`).join('')}</tr>`;
  }).join('');
  $('#sweep-table').innerHTML = `
  <table class="data">
    <thead><tr><th>k</th>${['Set 1 (q₄)', 'Set 2 (q₁)', 'Set 3 (q₂)', 'Set 4 (q₃)'].map((h, i) => `<th><span class="th-inner"><span class="swatch" data-set="${i + 1}"></span>${h}</span></th>`).join('')}</tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

