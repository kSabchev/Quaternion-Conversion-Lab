import { fitSet1Model, logspace, stabilityStudy, type Precision, type StabilityPoint } from '../core/stability';
import { $, $$ } from '../util/dom';
import { tex } from '../util/tex';
import { L, onLangChange } from '../i18n';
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

let precision: Precision = 'double';

/** Lead sentences in view, the rest folded underneath (kept open across re-renders). */
let moreOpen = false;
function withMore(lead: string, rest: string): string {
  return `<p>${lead}</p><details class="more"${moreOpen ? ' open' : ''}><summary>${L('More detail', 'Повече подробности')}</summary><p>${rest}</p></details>`;
}

/** 180° − θ in degrees for a rotation with scalar part q4 (θ = 2 arccos q4). */
const offDeg = (q4: number) => 180 - (360 / Math.PI) * Math.acos(q4);

function render(points: StabilityPoint[], k: number): void {
  const c = fitSet1Model(points, precision);
  withCharts((ch) => ch.showStability(points, k, { precision, c }));
  $('#stability-prec').textContent = precision === 'double' ? L('double', 'двойна') : L('single', 'единична');
  const cTex = tex(`c = ${c.toFixed(precision === 'double' ? 2 : 3)}`);
  const uTex = tex(`u = 2^{${precision === 'double' ? -53 : -24}}`);
  const modelLine = L(
    `The dashed line is the model ${tex(`\\text{error} \\approx c\\,u/q_4^2`)} with the unit roundoff ${uTex} and ${cTex}
    fitted to the sloped part. The constant depends on how ${tex('C')} itself was rounded, so it differs between precisions.
    The chart measures the four components before normalising; the error in the rotation angle is smaller and grows
    only as ${tex('u/q_4')} (<a href="#a-small">why</a>).`,
    `Пунктирът е моделът ${tex(`\\text{грешка} \\approx c\\,u/q_4^2`)} с единицата за закръгляне ${uTex} и ${cTex},
    напасната към наклонената част. Константата зависи от това как е закръглена самата ${tex('C')}, затова е различна
    за двете точности. Графиката измерва четирите компонента преди нормализиране; грешката в ъгъла на завъртане е
    по-малка и расте само като ${tex('u/q_4')} (<a href="#a-small">защо</a>).`,
  );
  if (precision === 'single') {
    const bad = [...points].reverse().find((p) => p.forced1 > 1e-4);
    const badW = [...points].reverse().find((p) => p.forced1Worst > 1e-4);
    const q4b = tex('q_4 \\approx ' + (bad ? bad.q4.toPrecision(1) : '—'));
    const q4w = tex('q_4 \\approx ' + (badW ? badW.q4.toPrecision(1) : '—'));
    const db = bad ? offDeg(bad.q4).toFixed(1) : '—';
    const dw = badW ? offDeg(badW.q4).toFixed(1) : '—';
    // where the median result is a total loss: the shaded band on the chart
    const lost = [...points].reverse().find((p) => p.forced1 >= 1);
    // the band's edge lies between the last lost point and the next one: quote the next one (the grid is coarse)
    const edge = lost ? (points[points.indexOf(lost) + 1] ?? lost) : null;
    const lostDeg = edge ? offDeg(edge.q4).toPrecision(1) : '';
    const lostAt = lost ? `; within about ${lostDeg}° (the shaded band) the rotation is lost altogether` : '';
    const lostAtBg = lost ? `; в рамките на около ${lostDeg}° (засенчената ивица) завъртането се губи напълно` : '';
    $('#stability-note').innerHTML = withMore(
      L(
        `In single precision (float32, as on many flight computers and GPUs) the same growth starts from
        ${tex('u \\approx 6 \\times 10^{-8}')}: the median error of set 1 exceeds ${tex('10^{-4}')} below ${q4b},
        within ${db}° of a 180° turn${lostAt}. The other methods stay at float32 precision everywhere.`,
        `С единична точност (float32, както в много бордови компютри и графични процесори) същият растеж започва от
        ${tex('u \\approx 6 \\times 10^{-8}')}: медианната грешка на набор 1 надхвърля ${tex('10^{-4}')} под ${q4b},
        т.е. в рамките на ${db}° от завъртане на 180°${lostAtBg}. Другите методи остават на точността на float32 навсякъде.`,
      ),
      L(
        `The worst of the 400 axes exceeds ${tex('10^{-4}')} already below ${q4w} (${dw}°). ${modelLine}`,
        `Най-лошата от 400-те оси надхвърля ${tex('10^{-4}')} още под ${q4w} (${dw}°). ${modelLine}`,
      ),
    );
    renderTable(points, k);
    return;
  }

  // first q4 at which "always set 1" is worse than 1e-8 (single-precision territory)
  const bad = [...points].reverse().find((p) => p.forced1 > 1e-8);
  const at1e4 = points.find((p) => Math.abs(Math.log10(p.q4) + 4) < 1e-9);
  const errAt = at1e4 ? tex(texSci(at1e4.forced1)) : '—';
  const below = bad ? tex('q_4 \\approx ' + sci(bad.q4).replace('e', '\\times 10^{') + '}') : '';
  const worst = tex(texSci(Math.max(...points.map((p) => Math.max(p.maxWorst, p.normWorst)))));
  $('#stability-note').innerHTML = withMore(
    L(
      `With ${tex('q_4')} first (equation set 1), the error grows about 100× for every factor 10 that ${tex('q_4')}
      shrinks: at ${tex('q_4 = 10^{-4}')} it is already ${errAt}. Max value, Shepperd and the norm constraint switch to a
      larger pivot and stay at machine precision (about ${tex('10^{-16}')}) over the whole range.`,
      `Когато се започва с ${tex('q_4')} (набор уравнения 1), грешката нараства около 100 пъти при всяко десетократно
      намаляване на ${tex('q_4')}: при ${tex('q_4 = 10^{-4}')} тя вече е ${errAt}. Максималната стойност, Шепърд и
      ограничението по норма преминават към по-голям опорен компонент и остават на машинната точност (около
      ${tex('10^{-16}')}) в целия диапазон.`,
    ),
    L(
      `The pivot comes from ${tex('1 + c_{11} + c_{22} + c_{33} = 4q_4^2')}, a sum that cancels down to a tiny number, so
      its rounding error is magnified by about ${tex('1/q_4^2')}${bad ? `; below ${below} the error exceeds ${tex('10^{-8}')}` : ''}.
      The norm constraint's smaller guaranteed pivot (${tex('\\ge \\sqrt{k}/2')}) costs nothing measurable. The chart shows
      the median of 400 random axes per point; the worst case, in the table, is a few times larger and follows the same
      trend (worst for max value and norm constraint over all points: ${worst}). ${modelLine}`,
      `Опорният член идва от ${tex('1 + c_{11} + c_{22} + c_{33} = 4q_4^2')} — сума, която се съкращава до много малко
      число, затова грешката ѝ от закръгляне се усилва около ${tex('1/q_4^2')} пъти${bad ? `; под ${below} грешката надхвърля ${tex('10^{-8}')}` : ''}.
      По-малкият гарантиран опорен компонент на ограничението по норма (${tex('\\ge \\sqrt{k}/2')}) не струва нищо
      измеримо. Графиката показва медианата от 400 случайни оси за всяка точка; най-лошият случай, в таблицата, е няколко
      пъти по-голям и следва същата тенденция (най-лошо за максималната стойност и ограничението по норма във всички
      точки: ${worst}). ${modelLine}`,
    ),
  );
  renderTable(points, k);
}

function renderTable(points: StabilityPoint[], k: number): void {
  const mw = `<span class="sub">${L('median / worst', 'медиана / най-лошо')}</span>`;
  $('#stability-table').innerHTML = `
  <table class="data data--compact">
    <thead><tr><th>q4</th><th>${L('Always set 1', 'Винаги набор 1')}${mw}</th><th>${L('Max value / Shepperd', 'Макс. стойност / Шепърд')}${mw}</th><th>${L('Norm constraint', 'Ограничение по норма')} (k = ${k})${mw}</th></tr></thead>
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
let last: { k: number; points: StabilityPoint[]; precision: Precision } | null = null;

/** The most recent study, for the CSV export. */
export function getStability(): { k: number; points: StabilityPoint[]; precision: Precision } | null {
  return last;
}

/** The Double / Single switch on the accuracy chart. */
export function mountPrecisionToggle(getK: () => number): void {
  $$('[data-precision]').forEach((b) =>
    b.addEventListener('click', () => {
      precision = b.dataset.precision as Precision;
      $$('[data-precision]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      updateStability(getK(), true);
    }),
  );
  // 'toggle' does not bubble: listen in the capture phase to remember the fold state.
  $('#stability-note').addEventListener(
    'toggle',
    (e) => {
      if ((e.target as HTMLElement).matches('details.more')) moreOpen = (e.target as HTMLDetailsElement).open;
    },
    true,
  );
}

/** Compute and draw the study; debounced so dragging the k slider stays smooth. */
export function updateStability(k: number, immediate = false): void {
  clearTimeout(timer);
  const run = () => {
    const points = stabilityStudy(k, { q4s: Q4S, trials: 400, precision });
    last = { k, points, precision };
    render(points, k);
  };
  if (immediate) run();
  else timer = window.setTimeout(run, 120);
}

onLangChange(() => {
  if (last) render(last.points, last.k);
});
