import type { RunResult } from '../worker/protocol';
import { METHODS, type MethodId } from '../core/types';
import { expectedTests, normConstraintShares } from '../core/theory';
import { $, tex } from '../util/dom';
import { L, onLangChange } from '../i18n';
import { fmtNum, fmtPct } from '../util/format';
import { methodLabel } from './results';

/**
 * Findings: the conclusions, the comparison table of the three rules, limitations, references and source. The table starts
 * from theory and fills in the simulated and measured values after a run.
 */

const REPO = 'https://github.com/kSabchev/Quaternion-Conversion-Lab';

let lastRun: RunResult | null = null;
let getK: () => number = () => 0.25;

type Source = 'theory' | 'sim' | 'measured';
const SRC: Record<Source, () => string> = {
  theory: () => L('Theory', 'Теория'),
  sim: () => L('Simulation', 'Симулация'),
  measured: () => L('Measured', 'Измерено'),
};
const tag = (s: Source) => `<span class="src src--${s}">${SRC[s]()}</span>`;

/** Nanoseconds per matrix from a run's median conversion time. */
const nsPer = (r: RunResult, m: MethodId) => (r.methods[m].convertMs.median * 1e6) / r.n;

const row = (label: string, src: Source[], cells: string[]) =>
  `<tr><th scope="row">${label}</th><td class="comparison__src">${src.map(tag).join(' ')}</td>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;

function comparisonTable(): string {
  const r = lastRun;
  const k = r?.k ?? getK();
  const p1 = normConstraintShares(Math.min(k, 1))[0];
  const times = r ? METHODS.map((m) => nsPer(r, m)) : null;
  const fastest = times ? Math.min(...times) : 0;

  return `
  <div class="table-wrap">
  <table class="data data--text comparison">
    <caption>${L(
      'The three rules side by side. Each row says where its numbers come from: derived (theory), counted on random rotations (simulation) or timed on this device (measured).',
      'Трите правила едно до друго. Всеки ред казва откъде идват числата му: изведени (теория), преброени върху случайни завъртания (симулация) или измерени на това устройство (измерено).',
    )}${r ? '' : L(' Running the experiment adds the measured rows.', ' Пускането на експеримента добавя измерените редове.')}</caption>
    <thead><tr><th scope="col">${L('Criterion', 'Критерий')}</th><th scope="col">${L('Source', 'Източник')}</th>${METHODS.map(
      (m) =>
        `<th scope="col"><span class="th-inner"><span class="swatch" data-method="${m}"></span>${methodLabel(m)}${m === 'norm' ? `, k = ${k}` : ''}</span></th>`,
    ).join('')}</tr></thead>
    <tbody>
      ${row(
        L('How it decides', 'Как решава'),
        ['theory'],
        [
          L('largest of the four terms 4q²', 'най-големият от четирите члена 4q²'),
          L('comparisons of diagonal elements', 'сравнения на диагонални елементи'),
          L('first term above k', 'първият член над k'),
        ],
      )}
      ${row(
        L('Tests per matrix', 'Проверки на матрица'),
        ['theory'],
        [
          L('always 4 terms, 3 comparisons', 'винаги 4 члена, 3 сравнения'),
          L('1 to 3 tests, 2.25 on average', 'от 1 до 3 проверки, средно 2.25'),
          L(
            `1 to 4 tests, ${fmtNum(expectedTests(k), 2)} on average`,
            `от 1 до 4 проверки, средно ${fmtNum(expectedTests(k), 2)}`,
          ),
        ],
      )}
      ${row(
        L('Smallest possible pivot', 'Най-малък възможен опорен компонент'),
        ['theory'],
        ['0.5', '0.5', `${fmtNum(Math.sqrt(k) / 2, 3)} (${tex('\\sqrt{k}/2')})`],
      )}
      ${row(
        L(`Picks ${tex('q_4')} first`, `Избира първо ${tex('q_4')}`),
        r ? ['theory', 'sim'] : ['theory'],
        [0.25, 0.25, p1].map(
          (p, i) =>
            fmtPct(p) +
            (r
              ? ` <span class="muted">(${fmtPct(r.methods[METHODS[i]].counts[1] / r.n)} ${L('counted', 'преброено')})</span>`
              : ''),
        ),
      )}
      ${row(
        L('Error on exact rotations', 'Грешка при точни завъртания'),
        ['sim'],
        [
          L('machine precision', 'машинна точност'),
          L('machine precision', 'машинна точност'),
          L(
            'machine precision, up to about 16× the best case',
            'машинна точност, до около 16 пъти над най-добрия случай',
          ),
        ],
      )}
      ${row(
        L('Noisy matrices', 'Матрици с шум'),
        ['sim'],
        [
          L('error grows with σ', 'грешката расте със σ'),
          L('same as max value', 'като максималната стойност'),
          L('larger: a small pivot amplifies the noise', 'по-голяма: малкият опорен компонент усилва шума'),
        ],
      )}
      ${
        times
          ? row(
              L('Conversion time per matrix', 'Време за преобразуване на матрица'),
              ['measured'],
              METHODS.map(
                (_, i) =>
                  `${fmtNum(times[i], 1)} ns${times[i] === fastest ? ` <span class="src src--best">${L('fastest here', 'най-бързо тук')}</span>` : ''}`,
              ),
            )
          : ''
      }
      <tr><th scope="row">${L('Suited to', 'Подходящо за')}</th><td class="comparison__src">${L('Summary', 'Обобщение')}</td>${[
        L('exact matrices and the simplest safe code', 'точни матрици и най-простия сигурен код'),
        L('the same, without computing the four terms', 'същото, без да се изчисляват четирите члена'),
        L(
          'mostly small rotations and a tight time budget; measure on your hardware',
          'предимно малки завъртания и ограничено време; измерете на своя хардуер',
        ),
      ]
        .map((c) => `<td>${c}</td>`)
        .join('')}</tr>
    </tbody>
  </table>
  </div>
  <p class="table-note">${L(
    `No rule is best on every row. For matrices from sensors or integration the estimator matters more than the rule
    (Markley or the optimal quaternion); for a time series any rule needs the sign check.`,
    `Нито едно правило не е най-добро на всеки ред. При матрици от сензори или интегриране методът за оценка има
    по-голямо значение от правилото (Маркли или оптималният кватернион); при времева поредица всяко правило се нуждае от
    проверката на знака.`,
  )}</p>`;
}

/** A short "→ Where" link after a one-line finding, pointing at the place on the page that shows it. */
const see = (href: string, label: string) => `<a class="findings__see" href="${href}">→ ${label}</a>`;

const sub = (id: string, en: string, bg: string) => `<h3 class="subhead" id="${id}">${L(en, bg)}</h3>`;

function findingsHtml(): string {
  const r = lastRun;
  const k = r?.k ?? getK();
  const p1 = normConstraintShares(Math.min(k, 1))[0];
  let speed: string;
  if (r) {
    const t = METHODS.map((m) => ({ m, ns: nsPer(r, m) })).sort((a, b) => a.ns - b.ns);
    speed = L(
      `<strong>Speed depends on the machine.</strong> In this run on this device ${methodLabel(t[0].m)} was fastest
      (${fmtNum(t[0].ns, 1)} ns per matrix) and ${methodLabel(t[2].m)} slowest (${fmtNum(t[2].ns, 1)} ns). The whole
      spread is a few nanoseconds: the choice matters for code that converts millions of matrices, not for one.`,
      `<strong>Скоростта зависи от машината.</strong> При това пускане на това устройство ${methodLabel(t[0].m)} беше
      най-бързо (${fmtNum(t[0].ns, 1)} ns на матрица), а ${methodLabel(t[2].m)} най-бавно (${fmtNum(t[2].ns, 1)} ns).
      Цялата разлика е няколко наносекунди: изборът има значение за код, който преобразува милиони матрици, а не за една.`,
    );
  } else {
    speed = L(
      '<strong>Speed depends on the machine.</strong> <a href="#x-run">Run the experiment</a> to time the three rules on this device.',
      '<strong>Скоростта зависи от машината.</strong> <a href="#x-run">Пуснете експеримента</a>, за да измерите трите правила на това устройство.',
    );
  }
  const n1 = r ? r.methods.norm.counts[1] / r.n : null;

  return `
  ${sub('r-findings', 'What the lab shows', 'Какво показва лабораторията')}
  <ol class="findings">
    <li>${L(
      `<strong>Shepperd is max value without the arithmetic:</strong> the same set on every matrix but exact ties${r ? ` (${fmtPct(r.agreementShepperdMax, 4)} agreement in this run)` : ''}. ${see('#a-same', 'Why')}`,
      `<strong>Шепърд е максималната стойност без аритметиката:</strong> същият набор за всяка матрица освен при точно равенство${r ? ` (${fmtPct(r.agreementShepperdMax, 4)} съвпадение при това пускане)` : ''}. ${see('#a-same', 'Защо')}`,
    )}</li>
    <li>${L(
      `<strong>The norm constraint saves tests by accepting a smaller pivot:</strong> ${tex('q_4')} first in ${fmtPct(p1)} of rotations${n1 !== null ? ` (${fmtPct(n1)} here)` : ''}, pivot down to ${fmtNum(Math.sqrt(k) / 2, 3)} instead of 0.5. ${see('#x-run', 'Counts')}`,
      `<strong>Ограничението по норма пести проверки, като приема по-малък опорен компонент:</strong> първо ${tex('q_4')} при ${fmtPct(p1)} от завъртанията${n1 !== null ? ` (${fmtPct(n1)} тук)` : ''}, опорен компонент до ${fmtNum(Math.sqrt(k) / 2, 3)} вместо 0.5. ${see('#x-run', 'Преброяване')}`,
    )}</li>
    <li>${L(
      `<strong>All three rules are exact to machine precision; always starting from ${tex('q_4')} is what fails,</strong> completely at 180°. ${see('#x-stability', 'Accuracy chart')}`,
      `<strong>И трите правила са точни до машинната точност; провалът е постоянното започване от ${tex('q_4')},</strong> напълно при 180°. ${see('#x-stability', 'Графика на точността')}`,
    )}</li>
    <li>${speed}</li>
    <li>${L(
      `<strong>On noisy matrices the rule matters less than the estimator.</strong> None of the three returns the rotation
      closest to a noisy matrix. Normalising (Markley) fixes the length of ${tex('q')}, not its direction; the optimal
      quaternion (Bar-Itzhack) uses all nine elements and gives the closest rotation.`,
      `<strong>При матрици с шум правилото има по-малко значение от метода за оценка.</strong> Нито едно от трите не връща
      завъртането, най-близко до матрицата с шум. Нормализирането (Маркли) поправя дължината на ${tex('q')}, но не и
      посоката му; оптималният кватернион (Бар-Ицхак) използва и деветте елемента и дава най-близкото завъртане.`,
    )}</li>
    <li>${L(
      `<strong>Continuity is a separate step.</strong> Any rule can switch equation sets between two samples and flip the
      sign of ${tex('q')}. Keeping ${tex('q \\cdot q_\\text{prev} \\ge 0')} restores a continuous sequence.`,
      `<strong>Непрекъснатостта е отделна стъпка.</strong> Всяко правило може да смени набора уравнения между две
      извадки и да обърне знака на ${tex('q')}. Условието ${tex('q \\cdot q_\\text{prev} \\ge 0')} възстановява
      непрекъсната поредица.`,
    )}</li>
  </ol>

  ${sub('r-compare', 'The three rules side by side', 'Трите правила едно до друго')}
  <div id="comparison">${comparisonTable()}</div>

  ${sub('r-limits', 'Limitations', 'Ограничения')}
  <ul class="limits">
    <li>${L(
      'Timings come from JavaScript in this browser on this device. Compiled code, another processor or vectorised loops can change the order.',
      'Времената са от JavaScript в този браузър на това устройство. Компилиран код, друг процесор или векторизирани цикли могат да променят реда.',
    )}</li>
    <li>${L(
      'The rotations are uniformly random. Real attitude data is not: small rotations from a reference are common, and they shift every rule towards set 1.',
      'Завъртанията са равномерно случайни. Реалните данни не са: малките завъртания спрямо отправна ориентация са чести и изместват всяко правило към набор 1.',
    )}</li>
    <li>${L(
      'The noise model adds independent Gaussian noise to every element. Real errors are often correlated.',
      'Моделът на шума добавя независим гаусов шум към всеки елемент. Реалните грешки често са корелирани.',
    )}</li>
    <li>${L(
      'Everything runs in double precision except the single-precision curves of the accuracy chart, which emulate float32 with Math.fround.',
      'Всичко се изчислява с двойна точност освен кривите с единична точност на графиката за точността, които емулират float32 с Math.fround.',
    )}</li>
  </ul>

  ${sub('r-refs', 'References', 'Литература')}
  <ol class="refs">
    <li>S. Ivanov, <em>Orbital Dynamics and Orbital Design</em>, ${L('course notes, Sofia, 2025 (theory, eqs. (1)–(15)).', 'учебни материали, София, 2025 (теория, ур. (1)–(15)).')}</li>
    <li>S. W. Shepperd, <em>Quaternion from Rotation Matrix</em>, Journal of Guidance and Control 1 (1978), 223–224.</li>
    <li>M. D. Shuster, G. A. Natanson, <em>Quaternion Computation from a Geometric Point of View</em>, Journal of the Astronautical Sciences 41 (1993), 545–556.</li>
    <li>I. Y. Bar-Itzhack, <em>New Method for Extracting the Quaternion from a Rotation Matrix</em>, Journal of Guidance, Control, and Dynamics 23 (2000), 1085–1087.</li>
    <li>F. L. Markley, <em>Unit Quaternion from Rotation Matrix</em>, Journal of Guidance, Control, and Dynamics 31 (2008), 440–442.</li>
    <li>K. A. Motekew, <em>Quaternion to DCM and Back Again</em>, 2014.</li>
  </ol>

  ${sub('r-source', 'Source code and data', 'Изходен код и данни')}
  <ul class="limits">
    <li>${L(
      `<a href="${REPO}">github.com/kSabchev/Quaternion-Conversion-Lab</a> (MIT license): source code, tests and
      <a href="${REPO}/blob/develop/python/reference.py">python/reference.py</a>, which repeats the experiment with NumPy and
      SciPy and compares it with a CSV exported from this site.`,
      `<a href="${REPO}">github.com/kSabchev/Quaternion-Conversion-Lab</a> (лиценз MIT): изходен код, тестове и
      <a href="${REPO}/blob/develop/python/reference.py">python/reference.py</a>, който повтаря експеримента с NumPy и
      SciPy и го сравнява с CSV файл, изтеглен от този сайт.`,
    )}</li>
    <li>${L(
      `After a run the results can be downloaded as CSV, copied as Markdown or printed. To cite the lab, use
      <a href="${REPO}/blob/develop/CITATION.cff">CITATION.cff</a>.`,
      `След пускане резултатите могат да се изтеглят като CSV, да се копират като Markdown или да се отпечатат. За
      цитиране използвайте <a href="${REPO}/blob/develop/CITATION.cff">CITATION.cff</a>.`,
    )}</li>
  </ul>`;
}

function render(): void {
  $('#findings-body').innerHTML = findingsHtml();
}

export function mountFindings(kGetter: () => number): void {
  getK = kGetter;
  render();
  onLangChange(render);
}

/** After a run, or when k changes. */
export function updateFindings(r?: RunResult): void {
  if (r) lastRun = r;
  render();
}
