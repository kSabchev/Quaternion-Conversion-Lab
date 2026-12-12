import type { RunResult } from '../worker/protocol';
import { METHODS, type MethodId } from '../core/types';
import { expectedTests, normConstraintShares } from '../core/theory';
import { $ } from '../util/dom';
import { tex } from '../util/tex';
import { L, onLangChange } from '../i18n';
import { fmtNum, fmtPct } from '../util/format';
import { methodLabel } from './results';

/**
 * Findings: the answer to the main question first, then how the three rules differ, the comparison table, limitations,
 * references and source. The side results (noisy matrices, continuity) are stated under Beyond the main question.
 * The table starts from theory and fills in the simulated and measured values after a run.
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
  const times = r ? METHODS.map((m) => nsPer(r, m)) : null;
  const fastest = times ? Math.min(...times) : 0;

  return `
  <div class="table-wrap">
  <table class="data data--text comparison">
    <caption>${L(
      'What the findings above do not already say: the cost of each rule, its weakest pivot, its speed here and where it fits. The Source column says where each row comes from.',
      'Това, което изводите по-горе не казват: цената на всяко правило, най-слабият му опорен компонент, скоростта му тук и къде е подходящо. Колоната „Източник“ казва откъде идва всеки ред.',
    )}${r ? '' : L(' Running the experiment adds the measured time.', ' Пускането на експеримента добавя измереното време.')}</caption>
    <thead><tr><th scope="col">${L('Criterion', 'Критерий')}</th><th scope="col">${L('Source', 'Източник')}</th>${METHODS.map(
      (m) =>
        `<th scope="col"><span class="th-inner"><span class="swatch" data-method="${m}"></span>${methodLabel(m)}${m === 'norm' ? `, k = ${k}` : ''}</span></th>`,
    ).join('')}</tr></thead>
    <tbody>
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
    `On the main question the three rules tie: none of them starts from a small component. The rows are the trade-offs
    that remain. Noisy matrices and time series raise other questions: see <a href="#beyond">Beyond the main question</a>.`,
    `По основния въпрос трите правила са равни: нито едно не започва от малък компонент. Редовете са компромисите, които
    остават. Матриците с шум и времевите поредици повдигат други въпроси: вижте <a href="#beyond">„Отвъд основния въпрос“</a>.`,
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
  ${sub('r-findings', 'The answer', 'Отговорът')}
  <p class="findings__answer">${L(
    `<strong>Compute the largest component first.</strong> Always starting from ${tex('q_4')} divides by zero at every
    half turn and loses accuracy near one, although the conversion itself is well-conditioned there: the fault is the
    algorithm's. All three rules avoid a small first component and are exact to machine precision.
    ${see('#x-stability', 'Accuracy chart')} ${see('#a-small', 'Why')}`,
    `<strong>Изчислявайте първо най-големия компонент.</strong> Постоянното започване от ${tex('q_4')} дели на нула при
    всеки половин оборот и губи точност близо до такъв, макар самото преобразуване да е добре обусловено там: вината е
    на алгоритъма. И трите правила избягват малък първи компонент и са точни до машинната точност.
    ${see('#x-stability', 'Графика на точността')} ${see('#a-small', 'Защо')}`,
  )}</p>
  <p class="findings__then">${L(
    'The three rules differ only in what they spend on the choice:',
    'Трите правила се различават само по това колко изразходват за избора:',
  )}</p>
  <ol class="findings">
    <li>${L(
      `<strong>Shepperd is max value without the arithmetic:</strong> the same set on every matrix but exact ties${r ? ` (${fmtPct(r.agreementShepperdMax, 4)} agreement in this run)` : ''}. ${see('#a-same', 'Why')}`,
      `<strong>Шепърд е максималната стойност без аритметиката:</strong> същият набор за всяка матрица освен при точно равенство${r ? ` (${fmtPct(r.agreementShepperdMax, 4)} съвпадение при това пускане)` : ''}. ${see('#a-same', 'Защо')}`,
    )}</li>
    <li>${L(
      `<strong>The norm constraint saves tests by accepting a smaller pivot:</strong> ${tex('q_4')} first in ${fmtPct(p1)} of rotations${n1 !== null ? ` (${fmtPct(n1)} here)` : ''}, pivot down to ${fmtNum(Math.sqrt(k) / 2, 3)} instead of 0.5. ${see('#x-run', 'Counts')}`,
      `<strong>Ограничението по норма пести проверки, като приема по-малък опорен компонент:</strong> първо ${tex('q_4')} при ${fmtPct(p1)} от завъртанията${n1 !== null ? ` (${fmtPct(n1)} тук)` : ''}, опорен компонент до ${fmtNum(Math.sqrt(k) / 2, 3)} вместо 0.5. ${see('#x-run', 'Преброяване')}`,
    )}</li>
    <li>${speed}</li>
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
      'Всичко се изчислява с двойна точност освен кривите с единична точност на графиката на точността, които емулират float32 с Math.fround.',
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
    <li>K. Shoemake, <em>Quaternion Calculus and Fast Animation</em>, SIGGRAPH course notes, 1987.</li>
    <li>B. K. P. Horn, <em>Closed-form solution of absolute orientation using unit quaternions</em>, Journal of the Optical Society of America A 4 (1987), 629–642.</li>
    <li>D. Goldberg, <em>What Every Computer Scientist Should Know About Floating-Point Arithmetic</em>, ACM Computing Surveys 23 (1991), 5–48.</li>
    <li>S. Sarabandi, F. Thomas, <em>A Survey on the Computation of Quaternions From Rotation Matrices</em>, Journal of Mechanisms and Robotics 11 (2019), 021006.</li>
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
