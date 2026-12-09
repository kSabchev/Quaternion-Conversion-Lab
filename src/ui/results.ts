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

/** Method names in the current language. */
export function methodLabel(m: MethodId): string {
  return L(
    METHOD_LABELS[m],
    {
      max: 'Максимална стойност',
      shepperd: 'Изборът на Шепърд',
      norm: 'Ограничение по норма',
    }[m],
  );
}

let timeMode: 'convert' | 'select' = 'convert';
let last: RunResult | null = null;

function methodHeader(m: MethodId, k: number): string {
  const base = methodLabel(m);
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

function badge(ok: boolean, label: string, value: string, detail = ''): string {
  return `<div class="badge ${ok ? '' : 'badge--bad'}"${detail ? ` title="${detail}"` : ''}>
    <span class="badge__icon" aria-hidden="true">${ok ? '✓' : '!'}</span>
    <div><p class="badge__label">${label}</p><p class="badge__value">${ok ? '' : `<span class="visually-hidden">${L('Problem: ', 'Проблем: ')}</span>`}${value}</p></div>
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
      L('Shares match theory (χ² test)', 'Дяловете съвпадат с теорията (χ² тест)'),
      L(
        `lowest p = ${fmtP(Math.min(...tests.map((t) => t.p)))}`,
        `най-малко p = ${fmtP(Math.min(...tests.map((t) => t.p)))}`,
      ),
      L(
        `All four shares of each method against theory; 3 degrees of freedom, pass if p > 0.001. `,
        `Четирите дяла на всеки метод спрямо теорията; 3 степени на свобода, успех при p > 0.001. `,
      ) + tests.map((t) => `${shortL(t.m)}: p = ${fmtP(t.p)}`).join(' · '),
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
        `<strong>All three</strong> keep the error at machine precision. Always starting from ${tex('q_4')} instead loses accuracy as ${tex('q_4 \\to 0')}: see the accuracy chart under Numerical stability below.`,
        `<strong>И трите</strong> запазват грешката на нивото на машинната точност. Ако винаги се започва от ${tex('q_4')}, точността се губи при ${tex('q_4 \\to 0')}: вижте графиката за точността в „Числена устойчивост“ по-долу.`,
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

let lastInsights: RunResult | null = null;

export function renderInsights(r: RunResult | null): void {
  lastInsights = r;
  const k = r?.k ?? 0.25;
  const a = Math.sqrt(k) / 2;
  const p = normConstraintShares(Math.min(k, 1));
  const agree = r ? fmtPct(r.agreementShepperdMax, 4) : '—';

  $('#insights-body').innerHTML = `
  <div class="grid-3 insights-grid">
    <article class="card insight" id="insight-shepperd">
      <h3>${L('Shepperd = max value', 'Шепърд = максималната стойност')}</h3>
      <p class="big">${agree}</p>
      <p class="muted">${L('agreement on the current batch', 'съвпадение в текущата извадка')}</p>
      <p>${L(
        `Shepperd's comparisons pick the largest ${tex('|q_i|')}, the same set as max value, without a square root.`,
        `Сравненията на Шепърд избират най-големия ${tex('|q_i|')}, същия набор като максималната стойност, без корен квадратен.`,
      )}</p>
      ${extra(
        'student',
        L('Proof', 'Доказателство'),
        `<p>${L(
          "Substituting the DCM formula (eq. 4, section 01) into Shepperd's tests turns each comparison of diagonal elements into a comparison of squared components:",
          'Ако в проверките на Шепърд се замести формулата за матрицата (ур. 4, раздел 01), всяко сравнение на диагонални елементи става сравнение на квадрати на компоненти:',
        )}</p>
        ${dtex('\\operatorname{Tr}(C) - c_{11} = c_{22} + c_{33} = 2\\,(q_4^2 - q_1^2)')}
        ${dtex('c_{11} - c_{22} = 2\\,(q_1^2 - q_2^2)')}
        <p>${L(
          `So Shepperd picks the largest ${tex('|q_i|')}, like max value, using only comparisons. By symmetry each set gets
          ${tex('\\tfrac14')} of uniformly random rotations. The two differ only on exact ties (see the 90° preset in the converter, section 02).`,
          `Значи Шепърд избира най-големия ${tex('|q_i|')}, както максималната стойност, само със сравнения. От симетрията всеки
          набор получава ${tex('\\tfrac14')} от равномерно случайните завъртания. Двата метода се различават само при точно
          равенство (вижте примера „90° около x“ в преобразувателя, раздел 02).`,
        )}</p>`,
      )}
    </article>
    <article class="card insight">
      <h3>${L(`Norm constraint favours ${tex('q_4')}`, `Ограничението по норма предпочита ${tex('q_4')}`)}</h3>
      <p class="big">${fmtPct(p[0])}</p>
      <p class="muted">${L(`predicted share of set 1 at k = ${k}`, `прогнозен дял на набор 1 при k = ${k}`)}</p>
      <p>${L(
        `It takes the <em>first</em> pivot with ${tex('4q^2 > k')}, not the largest. Later sets only get the leftovers:
        ${fmtPct(p[1])}, ${fmtPct(p[2])} and ${fmtPct(p[3])}.`,
        `То взема <em>първия</em> опорен компонент с ${tex('4q^2 > k')}, а не най-големия. За следващите набори остава само
        остатъкът: ${fmtPct(p[1])}, ${fmtPct(p[2])} и ${fmtPct(p[3])}.`,
      )}</p>
      ${extra(
        'student',
        L('Derivation', 'Извеждане'),
        `<p>${L(
          `Set 1 wins whenever ${tex('|q_4| > a = \\sqrt{k}/2 = ' + a.toFixed(3))}. One component of a uniform point on the
          3-sphere has density ${tex('\\tfrac{2}{\\pi}\\sqrt{1-x^2}')}, so`,
          `Набор 1 се избира винаги когато ${tex('|q_4| > a = \\sqrt{k}/2 = ' + a.toFixed(3))}. Един компонент на равномерно
          разпределена точка върху 3-сферата има плътност ${tex('\\tfrac{2}{\\pi}\\sqrt{1-x^2}')}, следователно`,
        )}</p>
        ${dtex(L('P(\\text{set 1})', 'P(\\text{набор 1})') + ' = 1 - \\tfrac{2}{\\pi}\\big(a\\sqrt{1-a^2} + \\arcsin a\\big)')}
        <p>${L(
          'The full derivation of all four shares is in section 01 → Go deeper.',
          'Пълното извеждане на четирите дяла е в раздел 01 → „Задълбочете се“.',
        )}</p>`,
      )}
    </article>
    <article class="card insight">
      <h3>${L('The error branch never fires', 'Клонът „грешка“ никога не се изпълнява')}</h3>
      <p class="big">0 %</p>
      <p class="muted">${L('for every k &lt; 1', 'за всяко k &lt; 1')}</p>
      <p>${L(
        `The pivot is at least ${tex('\\sqrt{k}/2')}: ${tex(a.toFixed(3))} for k = ${k}, compared with at least ${tex('0.5')}
        for max value.`,
        `Опорният компонент е поне ${tex('\\sqrt{k}/2')}: ${tex(a.toFixed(3))} при k = ${k}, срещу поне ${tex('0.5')} при
        максималната стойност.`,
      )}</p>
      ${extra(
        'student',
        L('Proof', 'Доказателство'),
        `<p>${L('Adding the four diagonal terms gives', 'Събирането на четирите диагонални члена дава')}</p>
        ${dtex('4q_4^2 + 4q_1^2 + 4q_2^2 + 4q_3^2 = 4')}
        <p>${L(
          `so the largest of the four is at least 1. For any ${tex('k < 1')} at least one test passes.`,
          `така че най-големият от четирите е поне 1. За всяко ${tex('k < 1')} поне една проверка е успешна.`,
        )}</p>`,
      )}
    </article>
  </div>
  <div class="extras-stack">${costPanel(r, k)}${r ? renderSpeed(r, p[0]) : ''}</div>`;
}

onLangChange(() => renderInsights(lastInsights));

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
    const lo = Math.min(...ns).toFixed(0),
      hi = Math.max(...ns);
    const us = ((hi * 100) / 1000).toFixed(1),
      ppm = (((hi * 100) / 1e9) * 1e6).toFixed(0);
    scale = `<p>${L(
      `<strong>In practice.</strong> Here one full conversion took ${lo}–${hi.toFixed(0)} ns. An attitude loop at 10–100 Hz
      converts 10–100 matrices a second: at most ${us} µs of computing per second, about ${ppm} parts per million of one
      core. The choice between the rules is about accuracy and robustness, not speed; speed matters for batch work (Monte
      Carlo, star-catalogue processing, millions of matrices).`,
      `<strong>На практика.</strong> Тук едно пълно преобразуване отне ${lo}–${hi.toFixed(0)} ns. Контур за управление на
      ориентацията с 10–100 Hz преобразува 10–100 матрици в секунда: най-много ${us} µs изчисления в секунда, около ${ppm}
      милионни от едно процесорно ядро. Изборът между правилата е въпрос на точност и надеждност, а не на скорост;
      скоростта е важна при масова обработка (Монте Карло, обработка на звездни каталози, милиони матрици).`,
    )}</p>`;
  }
  return extra(
    'expert',
    L(
      'Cost model: operation counts, expected tests and the choice of k',
      'Модел на разходите: брой операции, очакван брой проверки и изборът на k',
    ),
    `<p>${L(
      `All three rules read only the diagonal of ${tex('C')}. Counting the selection as written in the selector code (a
      compiler may share common sums):`,
      `И трите правила четат само диагонала на ${tex('C')}. Броят на операциите за избора според кода на селекторите
      (компилаторът може да преизползва общите суми):`,
    )}</p>
    <div class="table-wrap"><table class="data data--compact data--text">
      <thead><tr><th>${L('Selection', 'Избор')}</th><th>${L('additions', 'събирания')}</th><th>${L('comparisons', 'сравнения')}</th><th>${L('data-dependent?', 'зависи от данните?')}</th></tr></thead>
      <tbody>
        <tr><td>${L('Max value', 'Максимална стойност')}</td><td>${L('12 (8 with shared sums)', '12 (8 с общи суми)')}</td><td>3</td><td>${L('no: always the same work', 'не: винаги същата работа')}</td></tr>
        <tr><td>${L('Shepperd', 'Шепърд')}</td><td>${L('2 (the trace)', '2 (следата)')}</td><td>3–6</td><td>${L('yes: 4 exits', 'да: 4 изхода')}</td></tr>
        <tr><td>${L('Norm constraint', 'Ограничение по норма')}, k = ${k}</td>
          <td>${L(`3 per test: ${(3 * e).toFixed(1)} expected, 12 worst`, `3 за проверка: ${(3 * e).toFixed(1)} очаквано, 12 най-много`)}</td>
          <td>${L(`1 per test: ${e.toFixed(2)} expected, 4 worst`, `1 за проверка: ${e.toFixed(2)} очаквано, 4 най-много`)}</td>
          <td>${L('yes: usually the first exit', 'да: обикновено първият изход')}</td></tr>
      </tbody>
    </table></div>
    <p>${L(
      `After the selection every method does the same work: the pivot term (3 additions), one square root, one division,
      4 multiplications and 3 additions for the off-diagonal pairs. The rules differ by only a few additions and
      comparisons, too little to explain the measured differences; those come mostly from
      ${term('branch', 'branch prediction')} (see the speed panel).`,
      `След избора всеки метод върши една и съща работа: опорният член (3 събирания), един корен квадратен, едно делене,
      4 умножения и 3 събирания за извъндиагоналните двойки. Правилата се различават само с няколко събирания и сравнения,
      което е твърде малко, за да обясни измерените разлики; те идват главно от
      ${term('branch', 'предсказването на разклонения')} (вижте панела за скоростта).`,
    )}</p>
    <p>${L(
      `<strong>Choosing k.</strong> A larger k guarantees a larger pivot (${tex('\\ge \\sqrt{k}/2')}), but set 1 passes less
      often, so more tests run on average. The expected number of tests is
      ${tex('E[\\text{tests}] = 1\\cdot P_1 + 2P_2 + 3P_3 + 4P_4')}:`,
      `<strong>Избор на k.</strong> По-голямо k гарантира по-голям опорен компонент (${tex('\\ge \\sqrt{k}/2')}), но набор 1
      минава по-рядко, така че средно се правят повече проверки. Очакваният брой проверки е
      ${tex('E[\\text{проверки}] = 1\\cdot P_1 + 2P_2 + 3P_3 + 4P_4')}:`,
    )}</p>
    <div class="table-wrap"><table class="data data--compact">
      <thead><tr><th>k</th><th>${L('min. pivot', 'мин. опорен')} ${tex('\\sqrt{k}/2')}</th><th>${L('P(set 1)', 'P(набор 1)')}</th><th>${L('E[tests]', 'E[проверки]')}</th><th>${L('E[additions]', 'E[събирания]')}</th></tr></thead>
      <tbody>${kRows}</tbody>
    </table></div>
    <p class="extra__foot">${L(
      `The worst case for the norm constraint is 4 tests (12 additions), reached when ${tex('q_4, q_1, q_2')} are all
      small. Even then the pivot is at least ${tex('\\sqrt{1 - 3k/4}')} ≥ 0.5 for k ≤ 1: the guarantee, not the speed, is
      what k buys.`,
      `Най-лошият случай за ограничението по норма е 4 проверки (12 събирания), когато ${tex('q_4, q_1, q_2')} са всички
      малки. Дори тогава опорният компонент е поне ${tex('\\sqrt{1 - 3k/4}')} ≥ 0.5 при k ≤ 1: k купува гаранцията, а не
      скоростта.`,
    )}</p>
    ${scale}`,
    { id: 'cost-panel', meta: L('tables', 'таблици'), open: costOpen() },
  );
}

const costOpen = () => (document.getElementById('cost-panel') as HTMLDetailsElement | null)?.open ?? false;

const SHORT: Record<MethodId, string> = { max: 'max value', shepperd: 'Shepperd', norm: 'norm constraint' };
const SHORT_BG: Record<MethodId, string> = {
  max: 'максималната стойност',
  shepperd: 'Шепърд',
  norm: 'ограничението по норма',
};
const nameL = (m: MethodId) => L(SHORT[m], SHORT_BG[m]);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const andL = () => L(' and ', ' и ');

/**
 * Name a fastest method only when its slowest repetition beats every repetition of
 * the others; otherwise report which methods cannot be separated.
 */
function ranking(r: RunResult, key: 'selectMs' | 'convertMs'): string {
  const xs = METHODS.map((m) => ({ m, s: r.methods[m][key] })).sort((a, b) => a.s.median - b.s.median);
  const [first, ...rest] = xs;
  const list = xs
    .map((x) => `${nameL(x.m)} ${fmtMs(x.s.median)}&nbsp;ms (${fmtMs(x.s.min)}–${fmtMs(x.s.max)})`)
    .join(' · ');
  const tied = rest.filter((x) => x.s.min <= first.s.max);
  const group = [first, ...tied].map((x) => nameL(x.m)).join(andL());
  const verdict =
    tied.length === 0
      ? L(
          `<strong>${cap(nameL(first.m))}</strong> is clearly fastest: its slowest repetition beat every repetition of the others.`,
          `<strong>${cap(nameL(first.m))}</strong> е явно най-бързо: най-бавното му повторение е по-бързо от всяко повторение на останалите.`,
        )
      : L(
          `<strong>${cap(group)}</strong> cannot be separated: their ranges overlap.`,
          `<strong>${cap(group)}</strong> не могат да се разграничат: обхватите им се припокриват.`,
        );
  const loose = rest.filter((x) => !tied.includes(x));
  const extraNote =
    tied.length > 0 && loose.length > 0
      ? L(
          ` Both are clearly faster than ${loose.map((x) => nameL(x.m)).join(andL())}.`,
          ` И двата са явно по-бързи от ${loose.map((x) => nameL(x.m)).join(andL())}.`,
        )
      : '';
  return `${verdict}${extraNote} <span class="muted">${list}</span>`;
}

/** "a", "a and b", "a, b and c". */
const listL = (xs: string[]) =>
  xs.length < 3 ? xs.join(andL()) : xs.slice(0, -1).join(', ') + andL() + xs[xs.length - 1];
const names = (ms: readonly MethodId[]) => listL(ms.map(nameL));

function renderSpeed(r: RunResult, pSet1: number): string {
  const bt = r.branchTest;
  const speedup = (m: MethodId) => bt[m].shuffledMs.median / bt[m].sortedMs.median;
  const helped = METHODS.filter((m) => speedup(m) > 1.3);
  const flat = METHODS.filter((m) => speedup(m) < 1.15);
  const many = helped.length > 1;
  const helpedList = listL(helped.map((m) => `${nameL(m)} ${speedup(m).toFixed(1)}×`));
  const verdict = [
    helped.length
      ? L(
          `Sorting made ${helpedList} faster with identical work, so branch mispredictions cost ${many ? 'these methods' : 'this method'}
           a large share of ${many ? 'their' : 'its'} time.`,
          `Подреждането ускори ${helpedList} при същата работа, значи грешно предсказаните разклонения струват на
           ${many ? 'тези методи' : 'този метод'} голяма част от времето.`,
        )
      : L(
          'Sorting did not clearly speed up any method on this run.',
          'При това пускане подреждането не ускори ясно нито един метод.',
        ),
    flat.length
      ? L(
          `${cap(names(flat))} did not get faster on this run, so branch mispredictions do not explain ${flat.length > 1 ? 'their' : 'its'}
           time here. Run again to check that this repeats.`,
          `${cap(names(flat))} ${flat.length > 1 ? 'не се ускориха' : 'не се ускори'} при това пускане, така че грешно
           предсказаните разклонения не обясняват времето ${flat.length > 1 ? 'им' : 'му'} тук. Пуснете отново, за да
           проверите дали това се повтаря.`,
        )
      : '',
    helped.includes('max') && helped.includes('shepperd')
      ? L(
          'Max value and Shepperd always pick the same set, so they meet the same branch pattern and gain about the same.',
          'Максималната стойност и Шепърд винаги избират един и същ набор, така че срещат една и съща последователност от разклонения и печелят приблизително еднакво.',
        )
      : '',
    helped.length
      ? L(
          'Sorting by the chosen set does not make every branch predictable: the comparisons that come before the final decision can still go either way.',
          'Подреждането по избрания набор не прави всяко разклонение предсказуемо: сравненията преди окончателното решение пак могат да тръгнат във всяка посока.',
        )
      : '',
  ].join(' ');
  const rows = METHODS.map(
    (m) =>
      `<tr><td>${nameL(m)}</td><td>${fmtMs(bt[m].shuffledMs.median)}</td><td>${fmtMs(bt[m].sortedMs.median)}</td><td>${speedup(m).toFixed(2)}×</td></tr>`,
  ).join('');
  return extra(
    'expert',
    L(
      'Speed: which method is fastest here, and why (a branch-prediction test)',
      'Скорост: кой метод е най-бърз тук и защо (тест за предсказване на разклонения)',
    ),
    `<p><strong>${L('Selection only.', 'Само избор.')}</strong> ${ranking(r, 'selectMs')}</p>
    <p><strong>${L('Full conversion.', 'Пълно преобразуване.')}</strong> ${ranking(r, 'convertMs')}</p>
    <p>${L(
      `Every method needs only a few additions and comparisons per matrix, so counting operations does not explain the
      differences. One hypothesis is ${term('branch', '<em>branch prediction</em>')}: max value and Shepperd pick each set
      25&nbsp;% of the time in random order, so the processor may often guess the next branch wrong, while norm constraint
      takes its first branch ${fmtPct(pSet1, 0)} of the time. To test this, the same matrices were timed again, sorted by
      the set each method picks. The work is identical, only the order changes:`,
      `Всеки метод има нужда само от няколко събирания и сравнения на матрица, така че броят на операциите не обяснява
      разликите. Една хипотеза е ${term('branch', '<em>предсказването на разклонения</em>')}: максималната стойност и Шепърд
      избират всеки набор в 25&nbsp;% от случаите в случаен ред, затова процесорът често може да сгреши следващото
      разклонение, докато ограничението по норма взема първия си клон в ${fmtPct(pSet1, 0)} от случаите. За проверка
      същите матрици са измерени отново, подредени по набора, който избира всеки метод. Работата е същата, сменя се само
      редът:`,
    )}</p>
    <div class="table-wrap"><table class="data data--compact">
      <thead><tr><th>${L('Selection only', 'Само избор')}</th><th>${L('random order [ms]', 'случаен ред [ms]')}</th><th>${L('sorted by set [ms]', 'подредени по набор [ms]')}</th><th>${L('speed-up', 'ускорение')}</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <p style="margin:.75rem 0 0">${verdict}
    ${L(
      `Timings also depend on the implementation: in the vectorised NumPy/SciPy reference (see the README), which evaluates
      every branch for every matrix, Shepperd's selection is the fastest. Compare methods within one run and one
      implementation.`,
      `Времената зависят и от реализацията: във векторизирания вариант с NumPy/SciPy (вижте README), който изчислява всеки
      клон за всяка матрица, изборът на Шепърд е най-бърз. Сравнявайте методите в рамките на едно пускане и една реализация.`,
    )}</p>`,
    { id: 'speed-panel', open: speedOpen() },
  );
}

/* ------------------------------------------------------------------ */
/* Sweep table (accessible alternative to the chart)                    */
/* ------------------------------------------------------------------ */

let lastSweepTable: { sweep: { n: number; points: { k: number; counts: Counts }[] } | null; ks: number[] } | null =
  null;

export function renderSweepTable(
  sweep: { n: number; points: { k: number; counts: Counts }[] } | null,
  ks: number[],
): void {
  lastSweepTable = { sweep, ks };
  const rows = ks
    .map((k) => {
      const th = normConstraintShares(k);
      const pt = sweep?.points.find((p) => p.k === k);
      return `<tr><td>${k.toFixed(2)}</td>${[0, 1, 2, 3].map((s) => `<td>${pt ? fmtPct(pt.counts[s + 1] / sweep!.n) : '—'}<span class="sub">${L('theory', 'теория')} ${fmtPct(th[s])}</span></td>`).join('')}</tr>`;
    })
    .join('');
  const heads = L(
    'Set 1 (q₄)|Set 2 (q₁)|Set 3 (q₂)|Set 4 (q₃)',
    'Набор 1 (q₄)|Набор 2 (q₁)|Набор 3 (q₂)|Набор 4 (q₃)',
  ).split('|');
  $('#sweep-table').innerHTML = `
  <table class="data">
    <thead><tr><th>k</th>${heads.map((h, i) => `<th><span class="th-inner"><span class="swatch" data-set="${i + 1}"></span>${h}</span></th>`).join('')}</tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

onLangChange(() => {
  if (lastSweepTable) renderSweepTable(lastSweepTable.sweep, lastSweepTable.ks);
});
