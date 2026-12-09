import type { RunResult } from '../worker/protocol';
import type { Counts } from '../core/batch';
import { METHODS, METHOD_LABELS, type MethodId } from '../core/types';
import { expectedTests, normConstraintSet1, normConstraintShares, UNIFORM_SHARE } from '../core/theory';
import { chi2Test } from '../core/stats';
import { $, dtex, tex } from '../util/dom';
import { L, onLangChange } from '../i18n';
import { term } from './glossary';
import { extra } from './extra';

/** Keep the speed panel open across re-renders (language switch, new run). */
const speedOpen = () => (document.getElementById('speed-panel') as HTMLDetailsElement | null)?.open ?? false;
import { fmtInt, fmtMs, fmtPct, fmtSci, fmtSeconds } from '../util/format';

const SET_ROWS = [
  { set: 1, pivot: 'q_4' },
  { set: 2, pivot: 'q_1' },
  { set: 3, pivot: 'q_2' },
  { set: 4, pivot: 'q_3' },
] as const;

const setLabel = (set: number) => L(`Eq. set ${set}`, `Набор ${set}`);

/** Method names in the current language (the English ones match the lecture). */
export function methodLabel(m: MethodId): string {
  return L(
    METHOD_LABELS[m],
    {
      max: 'Макс. стойност (18)–(21)',
      shepperd: 'Алгоритъм 1: избор на Шепърд',
      norm: 'Алгоритъм 2: ограничение по норма',
    }[m],
  );
}

let timeMode: 'convert' | 'select' = 'convert';
let last: RunResult | null = null;

function methodHeader(m: MethodId, k: number): string {
  // keep equation ranges like "(18)–(21)" on one line in the header
  const base = methodLabel(m).replace(/\((\d+)\)–\((\d+)\)/, '<span style="white-space:nowrap">($1)–($2)</span>');
  const label = m === 'norm' ? `${base}, k = ${k}` : base;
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

  const rows = SET_ROWS.map(
    ({ set, pivot }) => `
    <tr>
      <th scope="row"><span class="th-inner" style="justify-content:flex-start"><span class="swatch" data-set="${set}"></span><span>${setLabel(set)} (${tex(pivot)})</span></span></th>
      ${METHODS.map((m) => {
        const p = pct(m, set);
        const ci = 1.96 * Math.sqrt((p * (1 - p)) / r.n);
        return `<td title="${fmtPct(p)} ± ${fmtPct(ci, 3)} (${L(`95 % confidence, ${fmtInt(r.methods[m].counts[set])} of ${fmtInt(r.n)}`, `95 % доверителен интервал, ${fmtInt(r.methods[m].counts[set])} от ${fmtInt(r.n)}`)})" class="${top(m) === set && m === 'norm' ? 'is-top' : ''}">
          <span class="cell-bar"><span>${fmtPct(p)}</span>
            <span class="cell-bar__track" aria-hidden="true"><span class="cell-bar__fill" style="--sw:var(--m-${m});width:${(p * 100).toFixed(1)}%;display:block"></span></span>
          </span></td>`;
      }).join('')}
    </tr>`,
  ).join('');

  const errorRow =
    errors > 0
      ? `
    <tr><th scope="row">${L('Error branch', 'Клон „грешка“')}</th><td>–</td><td>–</td><td>${fmtPct(errors / r.n)}</td></tr>`
      : '';

  return `
  <table class="data">
    <caption class="visually-hidden">${L('Share of rotations for which each method picks each equation set, and calculation time', 'Дял на завъртанията, за които всеки метод избира всеки набор уравнения, и време за изчисление')}</caption>
    <thead><tr><th scope="col">${L('Chosen equation set', 'Избран набор уравнения')}</th>${METHODS.map((m) => methodHeader(m, r.k)).join('')}</tr></thead>
    <tbody>
      ${rows}
      ${errorRow}
      <tr class="row-time">
        <th scope="row">${L('Calculation time [s]', 'Време за изчисление [s]')}<span class="sub">${
          timeMode === 'convert'
            ? L('choose the set and solve q', 'избор на набор и решаване за q')
            : L('choose the set and count it', 'избор на набор и преброяване')
        }, ${L(`all N matrices, median of ${r.reps}; excludes generating the matrices`, `всички N матрици, медиана от ${r.reps}; без генерирането на матриците`)}</span></th>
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
  const ci25 = 1.96 * Math.sqrt((0.25 * 0.75) / r.n);
  return L(
    `N = ${fmtInt(r.n)} uniformly random rotations · seed ${r.seed} · statistical uncertainty of a 25 % share: ±${fmtPct(ci25, 3)} (95 % confidence), so differences between the 25 % columns are noise ·
    generation ${fmtSeconds(r.generateMs)} s ·
    ${r.reps} timed repetitions after a warm-up, median shown, range below · ${ua} · ${new Date(r.finishedAt).toLocaleString()}`,
    `N = ${fmtInt(r.n)} равномерно случайни завъртания · начално число ${r.seed} · статистическа неопределеност на дял от 25 %: ±${fmtPct(ci25, 3)} (95 % доверителен интервал), така че разликите между колоните с 25 % са шум ·
    генериране ${fmtSeconds(r.generateMs)} s ·
    ${r.reps} измерени повторения след загряване, показана е медианата, под нея обхватът · ${ua} · ${new Date(r.finishedAt).toLocaleString('bg-BG')}`,
  );
}

function badge(ok: boolean, label: string, value: string): string {
  return `<div class="badge ${ok ? '' : 'badge--bad'}">
    <span class="badge__icon" aria-hidden="true">${ok ? '✓' : '!'}</span>
    <div><p class="badge__label">${label}</p><p class="badge__value">${ok ? '' : '<span class="visually-hidden">Problem: </span>'}${value}</p></div>
  </div>`;
}

const fmtP = (p: number) => (p < 0.001 ? '< 0.001' : p.toFixed(3));
const shortL = (m: MethodId) => L(SHORT[m], { max: 'макс. стойност', shepperd: 'Шепърд', norm: 'норма' }[m]);

function renderVerification(r: RunResult): string {
  const worstSign = Math.max(...METHODS.map((m) => r.methods[m].verification.maxSignlessError));
  const worstNorm = Math.max(...METHODS.map((m) => r.methods[m].verification.maxNormError));
  const checked = r.methods.max.verification.checked;
  const tests = METHODS.map((m) => ({
    m,
    ...chi2Test(r.methods[m].counts.slice(1), m === 'norm' ? normConstraintShares(Math.min(r.k, 1)) : UNIFORM_SHARE),
  }));
  return [
    badge(
      worstSign < 1e-9,
      L(
        `Recovered q = ±q<sub>true</sub> (${fmtInt(checked)} checked)`,
        `Възстановено q = ±q<sub>true</sub> (проверени ${fmtInt(checked)})`,
      ),
      L(`max error ${fmtSci(worstSign)}`, `макс. грешка ${fmtSci(worstSign)}`),
    ),
    badge(
      worstNorm < 1e-9,
      L('Unit length |q| = 1', 'Единична дължина |q| = 1'),
      L(`max error ${fmtSci(worstNorm)}`, `макс. грешка ${fmtSci(worstNorm)}`),
    ),
    badge(
      r.agreementShepperdMax === 1,
      L('Shepperd picks the same set as max value', 'Шепърд избира същия набор като максималната стойност'),
      fmtPct(r.agreementShepperdMax, 4) + L(' of samples', ' от извадката'),
    ),
    badge(
      tests.every((t) => t.p > 0.001),
      L(
        'All four shares match theory (χ² test, 3 degrees of freedom, pass if p > 0.001)',
        'Четирите дяла съвпадат с теорията (χ² тест, 3 степени на свобода, успех при p > 0,001)',
      ),
      tests.map((t) => `${shortL(t.m)}: p = ${fmtP(t.p)}`).join(' · '),
    ),
  ].join('');
}

/** The answer first: three lines above the table, from the measured data. */
function renderSummary(r: RunResult): string {
  const shares = (m: MethodId) => [1, 2, 3, 4].map((s) => r.methods[m].counts[s] / r.n);
  const mx = shares('max');
  const lo = Math.min(...mx),
    hi = Math.max(...mx);
  const norm1 = r.methods.norm.counts[1] / r.n;
  const conv = METHODS.map((m) => ({ m, s: r.methods[m].convertMs })).sort((a, b) => a.s.median - b.s.median);
  const fastest = conv[0];
  const clearly = conv.slice(1).every((x) => x.s.min > fastest.s.max);
  const fastName = {
    max: L('max value', 'максималната стойност'),
    shepperd: L('Shepperd', 'Шепърд'),
    norm: L('norm constraint', 'ограничението по норма'),
  }[fastest.m];
  const speed =
    fastest.m === 'norm'
      ? clearly
        ? L('and was the fastest in this run.', 'и беше най-бързо при това пускане.')
        : L(
            'and was among the fastest in this run (the time ranges overlap).',
            'и беше сред най-бързите при това пускане (обхватите на времената се припокриват).',
          )
      : L(`; the fastest in this run was ${fastName}.`, `; най-бързо при това пускане беше ${fastName}.`);
  const agree =
    r.agreementShepperdMax === 1
      ? L('always', 'винаги')
      : L(`on ${fmtPct(r.agreementShepperdMax, 4)} of matrices`, `в ${fmtPct(r.agreementShepperdMax, 4)} от матриците`);
  return `<h3 class="summary__title">${L('The answer in three lines', 'Отговорът в три реда')}</h3>
  <ol class="summary__list">
    <li><span class="summary__sw"><span class="swatch" data-method="max"></span><span class="swatch" data-method="shepperd"></span></span>
      <span>${L(
        `<strong>Max value and Shepperd</strong> ${agree} pick the same ${term('eqset', 'equation set')}, each set about a quarter of the time (${fmtPct(lo)}–${fmtPct(hi)}).`,
        `<strong>Максималната стойност и Шепърд</strong> ${agree} избират един и същ ${term('eqset', 'набор уравнения')}, всеки набор в около една четвърт от случаите (${fmtPct(lo)}–${fmtPct(hi)}).`,
      )}</span></li>
    <li><span class="summary__sw"><span class="swatch" data-method="norm"></span></span>
      <span>${L(
        `<strong>Norm constraint</strong> (k = ${r.k}) picks ${tex('q_4')} first for ${fmtPct(norm1)} of matrices${fastest.m === 'norm' ? ' ' : ''}${speed}`,
        `<strong>Ограничението по норма</strong> (k = ${r.k}) избира първо ${tex('q_4')} за ${fmtPct(norm1)} от матриците${fastest.m === 'norm' ? ' ' : ''}${speed}`,
      )}</span></li>
    <li><span class="summary__sw"><span class="swatch swatch--naive"></span></span>
      <span>${L(
        `<strong>All three</strong> keep the error at machine precision. Always starting from ${tex('q_4')} instead loses accuracy as ${tex('q_4 \\to 0')}: see the accuracy chart under Insights.`,
        `<strong>И трите</strong> запазват грешката на нивото на машинната точност. Ако винаги се започва от ${tex('q_4')}, точността се губи при ${tex('q_4 \\to 0')}: вижте графиката за точността в „Изводи“.`,
      )}</span></li>
  </ol>`;
}

export function showResultsTable(r: RunResult): void {
  last = r;
  $('#results-empty').hidden = true;
  $('#results-body').hidden = false;
  $('#results-summary').innerHTML = renderSummary(r);
  $('#results-table').innerHTML = renderTable(r);
  $('#results-footnote').textContent = renderFootnote(r).replace(/\s+/g, ' ');
  $('#verification').innerHTML = renderVerification(r);
  renderInsights(r);
}

onLangChange(() => {
  if (last) showResultsTable(last);
});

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

  $('#insights-body').innerHTML = `
  <div class="grid-3 insights-grid">
    <article class="card insight" id="insight-shepperd">
      <h3>Shepperd = max value</h3>
      <p class="big">${agree}</p>
      <p class="muted">agreement on the current batch</p>
      <p>Shepperd's comparisons pick the largest ${tex('|q_i|')}, the same set as max value, without a square root.</p>
      ${extra(
        'student',
        'Proof',
        `<p>Substituting eq. (15) into Shepperd's tests turns each comparison of diagonal elements into a comparison of squared components:</p>
        ${dtex('\\operatorname{Tr}(C) - c_{11} = c_{22} + c_{33} = 2\\,(q_4^2 - q_1^2)')}
        ${dtex('c_{11} - c_{22} = 2\\,(q_1^2 - q_2^2)')}
        <p>So Shepperd picks the largest ${tex('|q_i|')}, like max value, using only comparisons. By symmetry each set gets
        ${tex('\\tfrac14')} of uniformly random rotations. The two differ only on exact ties (see the 90° preset in the Explorer).</p>`,
      )}
    </article>
    <article class="card insight">
      <h3>Norm constraint favours ${tex('q_4')}</h3>
      <p class="big">${fmtPct(p[0])}</p>
      <p class="muted">predicted share of set 1 at k = ${k}</p>
      <p>It takes the <em>first</em> pivot with ${tex('4q^2 > k')}, not the largest. Later sets only get the leftovers:
      ${fmtPct(p[1])}, ${fmtPct(p[2])} and ${fmtPct(p[3])}.</p>
      ${extra(
        'student',
        'Derivation',
        `<p>Set 1 wins whenever ${tex('|q_4| > a = \\sqrt{k}/2 = ' + a.toFixed(3))}. One component of a uniform point on the
        3-sphere has density ${tex('\\tfrac{2}{\\pi}\\sqrt{1-x^2}')}, so</p>
        ${dtex('P(\\text{set 1}) = 1 - \\tfrac{2}{\\pi}\\big(a\\sqrt{1-a^2} + \\arcsin a\\big)')}
        <p>The full derivation of all four shares is under Theory → Go deeper.</p>`,
      )}
    </article>
    <article class="card insight">
      <h3>The error branch never fires</h3>
      <p class="big">0 %</p>
      <p class="muted">for every k &lt; 1</p>
      <p>The pivot is at least ${tex('\\sqrt{k}/2')}: ${tex(a.toFixed(3))} for k = ${k}, compared with at least ${tex('0.5')}
      for max value.</p>
      ${extra(
        'student',
        'Proof',
        `<p>Adding eqs. (18)–(21) gives</p>
        ${dtex('4q_4^2 + 4q_1^2 + 4q_2^2 + 4q_3^2 = 4')}
        <p>so the largest of the four is at least 1. For any ${tex('k < 1')} at least one test passes.</p>`,
      )}
    </article>
  </div>
  <div class="extras-stack">${costPanel(r, k)}${r ? renderSpeed(r, p[0]) : ''}</div>`;
}

const COST_KS = [0.1, 0.25, 0.5, 0.75, 0.95];

/** Operation counts of the three selection rules, the k trade-off, and what the measured times mean in practice. */
function costPanel(r: RunResult | null, k: number): string {
  const e = expectedTests(Math.min(k, 1));
  const kRows = COST_KS.map((kk) => {
    const ek = expectedTests(kk);
    return `<tr${kk === k ? ' class="is-current"' : ''}><td>${kk}</td><td>${(Math.sqrt(kk) / 2).toFixed(3)}</td><td>${fmtPct(normConstraintSet1(kk))}</td><td>${ek.toFixed(2)}</td><td>${(3 * ek).toFixed(1)}</td></tr>`;
  }).join('');
  let scale = '';
  if (r) {
    const ns = METHODS.map((m) => (r.methods[m].convertMs.median * 1e6) / r.n);
    const lo = Math.min(...ns),
      hi = Math.max(...ns);
    scale = `<p><strong>In practice.</strong> Here one full conversion took ${lo.toFixed(0)}–${hi.toFixed(0)} ns. An attitude
      loop at 10–100 Hz converts 10–100 matrices a second: at most ${((hi * 100) / 1000).toFixed(1)} µs of computing per
      second, about ${(((hi * 100) / 1e9) * 1e6).toFixed(0)} parts per million of one core. The choice between the rules is
      about accuracy and robustness, not speed; speed matters for batch work (Monte Carlo, star-catalogue processing,
      millions of matrices).</p>`;
  }
  return extra(
    'expert',
    'Cost model: operation counts, expected tests and the choice of k',
    `<p>All three rules read only the diagonal of ${tex('C')}. Counting the selection as written in the
    selector code (a compiler may share common sums):</p>
    <div class="table-wrap"><table class="data data--compact data--text">
      <thead><tr><th>Selection</th><th>additions</th><th>comparisons</th><th>data-dependent?</th></tr></thead>
      <tbody>
        <tr><td>Max value</td><td>12 (8 with shared sums)</td><td>3</td><td>no: always the same work</td></tr>
        <tr><td>Shepperd</td><td>2 (the trace)</td><td>3–6</td><td>yes: 4 exits</td></tr>
        <tr><td>Norm constraint, k = ${k}</td><td>3 per test: ${(3 * e).toFixed(1)} expected, 12 worst</td>
          <td>1 per test: ${e.toFixed(2)} expected, 4 worst</td><td>yes: usually the first exit</td></tr>
      </tbody>
    </table></div>
    <p>After the selection every method does the same work: the pivot term (3 additions), one square root, one division,
    4 multiplications and 3 additions for the off-diagonal pairs. The rules differ by only a few additions and
    comparisons, too little to explain the measured differences; those come mostly from
    ${term('branch', 'branch prediction')} (see the speed panel).</p>
    <p><strong>Choosing k.</strong> A larger k guarantees a larger pivot (${tex('\\ge \\sqrt{k}/2')}), but set 1 passes less
    often, so more tests run on average. The expected number of tests is
    ${tex('E[\\text{tests}] = 1\\cdot P_1 + 2P_2 + 3P_3 + 4P_4')}:</p>
    <div class="table-wrap"><table class="data data--compact">
      <thead><tr><th>k</th><th>min. pivot ${tex('\\sqrt{k}/2')}</th><th>P(set 1)</th><th>E[tests]</th><th>E[additions]</th></tr></thead>
      <tbody>${kRows}</tbody>
    </table></div>
    <p class="extra__foot">The worst case for the norm constraint is 4 tests (12 additions), reached when ${tex('q_4, q_1, q_2')}
    are all small. Even then the pivot is at least ${tex('\\sqrt{1 - 3k/4}')} ≥ 0.5 for k ≤ 1: the guarantee, not the speed,
    is what k buys.</p>
    ${scale}`,
    { id: 'cost-panel', meta: 'tables', open: costOpen() },
  );
}

const costOpen = () => (document.getElementById('cost-panel') as HTMLDetailsElement | null)?.open ?? false;

const SHORT: Record<MethodId, string> = { max: 'max value', shepperd: 'Shepperd', norm: 'norm constraint' };

/**
 * Name a fastest method only when its slowest repetition beats every repetition of
 * the others; otherwise report which methods cannot be separated.
 */
function ranking(r: RunResult, key: 'selectMs' | 'convertMs'): string {
  const xs = METHODS.map((m) => ({ m, s: r.methods[m][key] })).sort((a, b) => a.s.median - b.s.median);
  const [first, ...rest] = xs;
  const list = xs
    .map((x) => `${SHORT[x.m]} ${fmtMs(x.s.median)}&nbsp;ms (${fmtMs(x.s.min)}–${fmtMs(x.s.max)})`)
    .join(' · ');
  const tied = rest.filter((x) => x.s.min <= first.s.max);
  const verdict =
    tied.length === 0
      ? `<strong>${SHORT[first.m]}</strong> is clearly fastest: its slowest repetition beat every repetition of the others.`
      : `<strong>${[first, ...tied].map((x) => SHORT[x.m]).join(' and ')}</strong> cannot be separated: their ranges overlap.`;
  const loose = rest.filter((x) => !tied.includes(x));
  const extraNote =
    tied.length > 0 && loose.length > 0
      ? ` Both are clearly faster than ${loose.map((x) => SHORT[x.m]).join(' and ')}.`
      : '';
  return `${verdict}${extraNote} <span class="muted">${list}</span>`;
}

const names = (ms: readonly MethodId[]) => ms.map((m) => SHORT[m]).join(' and ');

function renderSpeed(r: RunResult, pSet1: number): string {
  const bt = r.branchTest;
  const speedup = (m: MethodId) => bt[m].shuffledMs.median / bt[m].sortedMs.median;
  const helped = METHODS.filter((m) => speedup(m) > 1.3);
  const flat = METHODS.filter((m) => speedup(m) < 1.15);
  const verdict = [
    helped.length
      ? `Sorting made ${helped.map((m) => `${SHORT[m]} ${speedup(m).toFixed(1)}×`).join(' and ')} faster with identical work, so branch
         mispredictions cost ${helped.length > 1 ? 'these methods' : 'this method'} a large share of ${helped.length > 1 ? 'their' : 'its'} time.`
      : 'Sorting did not clearly speed up any method on this run.',
    flat.length
      ? `${names(flat)} did not get faster on this run, so branch mispredictions do not explain ${flat.length > 1 ? 'their' : 'its'}
         time here. Run again to check that this repeats.`
      : '',
    helped.includes('max') && helped.includes('shepperd')
      ? 'Max value and Shepperd always pick the same set, so they meet the same branch pattern and gain about the same.'
      : '',
    helped.length
      ? 'Sorting by the chosen set does not make every branch predictable: the comparisons that come before the final decision can still go either way.'
      : '',
  ].join(' ');
  const rows = METHODS.map(
    (m) =>
      `<tr><td>${SHORT[m]}</td><td>${fmtMs(bt[m].shuffledMs.median)}</td><td>${fmtMs(bt[m].sortedMs.median)}</td><td>${speedup(m).toFixed(2)}×</td></tr>`,
  ).join('');
  return extra(
    'expert',
    'Speed: which method is fastest here, and why (a branch-prediction test)',
    `<p><strong>Selection only.</strong> ${ranking(r, 'selectMs')}</p>
    <p><strong>Full conversion.</strong> ${ranking(r, 'convertMs')}</p>
    <p>Every method needs only a few additions and comparisons per matrix, so counting operations does not explain the
    differences. One hypothesis is ${term('branch', '<em>branch prediction</em>')}: max value and Shepperd pick each set 25&nbsp;% of the time in
    random order, so the processor may often guess the next branch wrong, while norm constraint takes its first branch
    ${fmtPct(pSet1, 0)} of the time. To test this, the same matrices were timed again, sorted by the set each method picks.
    The work is identical, only the order changes:</p>
    <div class="table-wrap"><table class="data data--compact">
      <thead><tr><th>Selection only</th><th>random order [ms]</th><th>sorted by set [ms]</th><th>speed-up</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <p style="margin:.75rem 0 0">${verdict}
    Timings also depend on the implementation: in the vectorised NumPy/SciPy reference (see the README), which evaluates
    every branch for every matrix, Shepperd's selection is the fastest. Compare methods within one run and one implementation.</p>`,
    { id: 'speed-panel', open: speedOpen() },
  );
}

/* ------------------------------------------------------------------ */
/* Sweep table (accessible alternative to the chart)                    */
/* ------------------------------------------------------------------ */

export function renderSweepTable(
  sweep: { n: number; points: { k: number; counts: Counts }[] } | null,
  ks: number[],
): void {
  const rows = ks
    .map((k) => {
      const th = normConstraintShares(k);
      const pt = sweep?.points.find((p) => p.k === k);
      return `<tr><td>${k.toFixed(2)}</td>${[0, 1, 2, 3].map((s) => `<td>${pt ? fmtPct(pt.counts[s + 1] / sweep!.n) : '—'}<span class="sub">theory ${fmtPct(th[s])}</span></td>`).join('')}</tr>`;
    })
    .join('');
  $('#sweep-table').innerHTML = `
  <table class="data">
    <thead><tr><th>k</th>${['Set 1 (q₄)', 'Set 2 (q₁)', 'Set 3 (q₂)', 'Set 4 (q₃)'].map((h, i) => `<th><span class="th-inner"><span class="swatch" data-set="${i + 1}"></span>${h}</span></th>`).join('')}</tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}
