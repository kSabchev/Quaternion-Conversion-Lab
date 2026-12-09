import { $, dtex, escapeHtml, tex } from '../util/dom';
import { L, onLangChange } from '../i18n';
import { term } from './glossary';
import { extra } from './extra';
import { diagonalTerms } from '../core/equations';
import { quatNorm, quatToDcm } from '../core/rotation';
import { expectedTests, normConstraintShares } from '../core/theory';
import type { Quat } from '../core/types';
// Vite's ?raw import has a default export (the file's text); the import plugin cannot see it.
// oxlint-disable-next-line import/default
import selectorsSource from '../core/selectors.ts?raw';

/**
 * Static content: section 01 (mathematical foundations) and the three selection rules shown in section 03.
 * Equations are numbered (1)-(15) in the order section 01 shows them.
 */

const pivotOf = { 1: 'q_4', 2: 'q_1', 3: 'q_2', 4: 'q_3' } as const;

const SETS: { set: 1 | 2 | 3 | 4; uses: string; pivot: string; rest: [string, string, string] }[] = [
  {
    set: 1,
    uses: '(6), (10), (11), (12)',
    pivot: 'q_4 = \\tfrac12\\sqrt{1 + c_{11} + c_{22} + c_{33}}',
    rest: [
      'q_1 = \\dfrac{c_{23} - c_{32}}{4q_4}',
      'q_2 = \\dfrac{c_{31} - c_{13}}{4q_4}',
      'q_3 = \\dfrac{c_{12} - c_{21}}{4q_4}',
    ],
  },
  {
    set: 2,
    uses: '(7), (10), (13), (14)',
    pivot: 'q_1 = \\tfrac12\\sqrt{1 + c_{11} - c_{22} - c_{33}}',
    rest: [
      'q_4 = \\dfrac{c_{23} - c_{32}}{4q_1}',
      'q_2 = \\dfrac{c_{12} + c_{21}}{4q_1}',
      'q_3 = \\dfrac{c_{31} + c_{13}}{4q_1}',
    ],
  },
  {
    set: 3,
    uses: '(8), (11), (13), (15)',
    pivot: 'q_2 = \\tfrac12\\sqrt{1 - c_{11} + c_{22} - c_{33}}',
    rest: [
      'q_4 = \\dfrac{c_{31} - c_{13}}{4q_2}',
      'q_1 = \\dfrac{c_{12} + c_{21}}{4q_2}',
      'q_3 = \\dfrac{c_{23} + c_{32}}{4q_2}',
    ],
  },
  {
    set: 4,
    uses: '(9), (12), (14), (15)',
    pivot: 'q_3 = \\tfrac12\\sqrt{1 - c_{11} - c_{22} + c_{33}}',
    rest: [
      'q_4 = \\dfrac{c_{12} - c_{21}}{4q_3}',
      'q_1 = \\dfrac{c_{31} + c_{13}}{4q_3}',
      'q_2 = \\dfrac{c_{23} + c_{32}}{4q_3}',
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Optional deep-dives, each in a labelled panel (see extra.ts).        */
/* ------------------------------------------------------------------ */

const REPO = 'https://github.com/kSabchev/Quaternion-Conversion-Lab/blob/develop';

/** The real selector function from src/core/selectors.ts, so pseudocode and code can be compared. */
function codeOf(name: 'selectMax' | 'selectShepperd' | 'selectNorm'): string {
  const m = selectorsSource.match(new RegExp(`(?:/\\*\\*[^]*?\\*/\\n)?export function ${name}\\([^]*?\\n}\\n`));
  const src = m ? m[0].trim() : `// ${name} not found`;
  return extra(
    'student',
    L('The code behind it', 'Кодът зад него'),
    `<pre class="code"><code>${escapeHtml(src)}</code></pre>
    <p class="extra__foot"><a href="${REPO}/src/core/selectors.ts" target="_blank" rel="noopener">${L(
      'src/core/selectors.ts on GitHub',
      'src/core/selectors.ts в GitHub',
    )}</a></p>`,
    { meta: 'TypeScript' },
  );
}

const MIN = () => L('min', 'мин.');

function plainWordsPanel(): string {
  return extra(
    'enthusiast',
    L('In plain words: what a quaternion is', 'С прости думи: какво е кватернион'),
    L(
      `<p>Every rotation in 3D can be described as <em>one turn by an angle ${tex('\\theta')} about one axis</em>. A quaternion
      stores exactly that, in four numbers:</p>
      <ul>
        <li>${tex('q_4 = \\cos(\\theta/2)')} says <strong>how far</strong> to turn: 1 for no turn, 0 for half a turn (180°);</li>
        <li>${tex('(q_1, q_2, q_3)')} points along the <strong>axis</strong>, scaled by ${tex('\\sin(\\theta/2)')}.</li>
      </ul>
      <p>The four numbers always have length 1. Going from the 3×3 matrix back to these four numbers means taking one square
      root and three divisions, and dividing by a number near zero is where it can go wrong. The converter in section 02
      turns a small satellite to any matrix you enter and shows the four numbers.</p>`,
      `<p>Всяко завъртане в 3D може да се опише като <em>едно завъртане на ъгъл ${tex('\\theta')} около една ос</em>.
      Кватернионът съхранява точно това в четири числа:</p>
      <ul>
        <li>${tex('q_4 = \\cos(\\theta/2)')} казва <strong>колко</strong> да се завърти: 1 без завъртане, 0 за половин оборот (180°);</li>
        <li>${tex('(q_1, q_2, q_3)')} сочи по <strong>оста</strong>, умножена по ${tex('\\sin(\\theta/2)')}.</li>
      </ul>
      <p>Четирите числа винаги имат дължина 1. Връщането от матрицата 3×3 към тях изисква един корен квадратен и три деления,
      а деленето на число близо до нула е мястото, където нещата могат да се объркат. Преобразувателят в раздел 02
      завърта малък спътник според въведената матрица и показва четирите числа.</p>`,
    ),
    { meta: `1 ${MIN()}` },
  );
}

function conventionPanel(): string {
  return extra(
    'expert',
    L('Passive or active matrix: an example', 'Пасивна или активна матрица: пример'),
    L(
      `<p>${tex('C')} transforms <em>coordinates</em> (a ${term('passive', 'passive')} matrix): ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}
      gives the components of ${tex('\\mathbf{r}')} in a frame rotated by ${tex('q')}. Rotating the vector itself,
      ${tex('q\\,\\mathbf{r}\\,q^{-1}')}, uses the transpose: ${tex('C^{\\mathsf T}\\mathbf{r}')}.
      For example, ${tex('\\mathbf{p}_1 = (1.5, 1, 2.5)')} rotated by the 60° rotation of the worked example below gives
      ${tex("C^{\\mathsf T}\\mathbf{p}_1 = (2.082,\\ 0.633,\\ 2.183) = \\mathbf{p}_1'")}. Both matrices have the same diagonal, so
      the choice of first component is the same for either convention.</p>`,
      `<p>${tex('C')} преобразува <em>координати</em> (${term('passive', 'пасивна')} матрица): ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}
      дава компонентите на ${tex('\\mathbf{r}')} в система, завъртяна с ${tex('q')}. Завъртането на самия вектор,
      ${tex('q\\,\\mathbf{r}\\,q^{-1}')}, използва транспонираната матрица: ${tex('C^{\\mathsf T}\\mathbf{r}')}.
      Например ${tex('\\mathbf{p}_1 = (1.5, 1, 2.5)')}, завъртян със завъртането на 60° от решения пример по-долу, дава
      ${tex("C^{\\mathsf T}\\mathbf{p}_1 = (2.082,\\ 0.633,\\ 2.183) = \\mathbf{p}_1'")}. Двете матрици имат един и същ диагонал,
      затова изборът на първи компонент е еднакъв и при двете конвенции.</p>`,
    ),
  );
}

function derivationPanel(): string {
  return extra(
    'student',
    L('Derivation: from eq. (4) to (5)–(15)', 'Извеждане: от уравнение (4) до (5)–(15)'),
    `<p>${L(
      `Write ${tex('S = q_1^2 + q_2^2 + q_3^2 + q_4^2 = 1')} (eq. 3) and read the diagonal of eq. (4):`,
      `Нека ${tex('S = q_1^2 + q_2^2 + q_3^2 + q_4^2 = 1')} (ур. 3); диагоналът на уравнение (4) е:`,
    )}</p>
    ${dtex('\\begin{aligned} c_{11} &= q_4^2 + q_1^2 - q_2^2 - q_3^2 \\\\ c_{22} &= q_4^2 - q_1^2 + q_2^2 - q_3^2 \\\\ c_{33} &= q_4^2 - q_1^2 - q_2^2 + q_3^2 \\end{aligned}')}
    <p>${L(
      `<strong>Trace, eqs. (5) and (6).</strong> Add the three: ${tex('q_4^2')} appears with + three times, every other
      square once with + and twice with −:`,
      `<strong>Следа, ур. (5) и (6).</strong> Съберете трите: ${tex('q_4^2')} се появява три пъти с +, а всеки друг
      квадрат веднъж с + и два пъти с −:`,
    )}</p>
    ${dtex('\\begin{aligned} c_{11} + c_{22} + c_{33} &= 3q_4^2 - (q_1^2 + q_2^2 + q_3^2) \\\\ &= 4q_4^2 - S = 4q_4^2 - 1 \\end{aligned}')}
    <p>${L(
      `<strong>Eq. (7).</strong> Keep ${tex('c_{11}')} and subtract the other two. Now ${tex('q_1^2')} gets + three times:`,
      `<strong>Ур. (7).</strong> Запазете ${tex('c_{11}')} и извадете другите два. Сега ${tex('q_1^2')} получава + три пъти:`,
    )}</p>
    ${dtex('\\begin{aligned} c_{11} - c_{22} - c_{33} &= 3q_1^2 - (q_2^2 + q_3^2 + q_4^2) = 4q_1^2 - 1 \\\\ \\Rightarrow\\; 4q_1^2 &= 1 + c_{11} - c_{22} - c_{33} \\end{aligned}')}
    <p>${L(
      `Eqs. (8) and (9) follow in the same way, keeping ${tex('c_{22}')} or ${tex('c_{33}')}.`,
      `Ур. (8) и (9) следват по същия начин, като се запазва ${tex('c_{22}')} или ${tex('c_{33}')}.`,
    )}</p>
    <p>${L(
      '<strong>Eqs. (10)–(15).</strong> Each off-diagonal pair has the same product once with + and once with −:',
      '<strong>Ур. (10)–(15).</strong> Всяка извъндиагонална двойка съдържа едно и също произведение веднъж с + и веднъж с −:',
    )}</p>
    ${dtex('\\begin{aligned} c_{23} - c_{32} &= 2(q_2q_3 + q_4q_1) - 2(q_2q_3 - q_4q_1) = 4q_4q_1 \\\\ c_{12} + c_{21} &= 2(q_1q_2 + q_4q_3) + 2(q_1q_2 - q_4q_3) = 4q_1q_2 \\end{aligned}')}
    <p>${L(
      `The difference of a pair isolates a product with ${tex('q_4')} (10)–(12); the sum isolates a product without it
      (13)–(15). Every equation set divides three of these by ${tex('4\\times')} its pivot.`,
      `Разликата в двойката отделя произведение с ${tex('q_4')} (10)–(12); сборът отделя произведение без него (13)–(15).
      Всеки набор уравнения дели три от тях на ${tex('4\\times')} своя опорен компонент.`,
    )}</p>`,
    { meta: `5 ${MIN()}` },
  );
}

function guaranteesPanel(): string {
  return extra(
    'student',
    L('Why every method is safe: the pivot guarantee', 'Защо всеки метод е безопасен: гаранцията за опорния компонент'),
    `<div class="grid-2">
      <article class="card guarantee" data-method="max">
        <h4>${L('Max value and Shepperd: pivot ≥ ½', 'Максимална стойност и Шепърд: опорен ≥ ½')}</h4>
        <p>${L(
          `Adding eqs. (6)–(9) gives ${tex('4q_4^2 + 4q_1^2 + 4q_2^2 + 4q_3^2 = 4')}. Four numbers that sum to 4 cannot all
          be below 1, so the largest is at least 1:`,
          `Събирането на ур. (6)–(9) дава ${tex('4q_4^2 + 4q_1^2 + 4q_2^2 + 4q_3^2 = 4')}. Четири числа със сбор 4 не могат
          всички да са под 1, така че най-голямото е поне 1:`,
        )}</p>
        ${dtex('\\max_i 4q_i^2 \\ge 1 \\;\\Rightarrow\\; |q_\\text{pivot}| \\ge \\tfrac12')}
        <p>${L(
          `The other components are divided by ${tex('4|q_\\text{pivot}| \\ge 2')}: never by a small number.`,
          `Другите компоненти се делят на ${tex('4|q_\\text{pivot}| \\ge 2')}: никога на малко число.`,
        )}</p>
      </article>
      <article class="card guarantee" data-method="norm">
        <h4>${L('Norm constraint: pivot > √k / 2', 'Ограничение по норма: опорен > √k / 2')}</h4>
        <p>${L(`It accepts the first term with ${tex('4q^2 > k')}, so`, `То приема първия член с ${tex('4q^2 > k')}, следователно`)}</p>
        ${dtex('|q_\\text{pivot}| > \\tfrac{\\sqrt{k}}{2} = 0.25 \\quad (k = 0.25)')}
        <p>${L(
          `Weaker than ½ but still far from zero, and it usually stops at the first test. Since the four terms sum to 4,
          some term always exceeds any ${tex('k < 1')}, so the error branch cannot happen.`,
          `По-слабо от ½, но все още далеч от нулата, и обикновено спира още на първата проверка. Тъй като сборът на четирите
          члена е 4, някой член винаги надхвърля всяко ${tex('k < 1')}, така че клонът „грешка“ не може да се случи.`,
        )}</p>
      </article>
    </div>
    <p>${L(
      `<strong>How this connects to the results.</strong> The rounding error of a conversion grows roughly like
      ${tex('1/q_\\text{pivot}^2')} (see the accuracy chart in section 04). A pivot of at least 0.5 or 0.25 therefore costs at
      most a factor of about 4 or 16 over the best case: still at machine precision. Always starting from ${tex('q_4')} has no
      such floor. The guarantee also explains the shares: max value and Shepperd must find the <em>largest</em> component,
      which by symmetry is each one 25 % of the time; the norm constraint accepts ${tex('q_4')} whenever ${tex('|q_4| > 0.25')},
      which happens 68.5 % of the time.`,
      `<strong>Връзка с резултатите.</strong> Грешката от закръгляне при преобразуването расте приблизително като
      ${tex('1/q_\\text{pivot}^2')} (вижте графиката за точността в раздел 04). Опорен компонент поне 0.5 или 0.25 струва
      най-много около 4 или 16 пъти спрямо най-добрия случай: все още на машинната точност. Ако винаги се започва от
      ${tex('q_4')}, такава долна граница няма. Гаранцията обяснява и дяловете: максималната стойност и Шепърд трябва да
      намерят <em>най-големия</em> компонент, а от симетрията това е всеки от тях в 25 % от случаите; ограничението по
      норма приема ${tex('q_4')} винаги когато ${tex('|q_4| > 0.25')}, което се случва в 68.5 % от случаите.`,
    )}</p>`,
    { meta: `3 ${MIN()}` },
  );
}

const pct = (x: number) => (100 * x).toFixed(2) + '\\,\\%';
const setTex = (i: number) => L(`\\text{set ${i}}`, `\\text{набор ${i}}`);

function calculatorHtml(k: number): string {
  const p = normConstraintShares(Math.min(k, 1));
  return `<div class="calc__out">
    ${p
      .map(
        (v, i) =>
          `<div class="calc__cell"><span class="swatch" data-set="${i + 1}"></span>${tex(setTex(i + 1))}<strong>${(100 * v).toFixed(2)} %</strong></div>`,
      )
      .join('')}
    <div class="calc__cell"><span>${L('min. pivot', 'мин. опорен')} ${tex('\\sqrt{k}/2')}</span><strong>${(Math.sqrt(k) / 2).toFixed(3)}</strong></div>
    <div class="calc__cell"><span>${L('tests on average', 'проверки средно')}</span><strong>${expectedTests(k).toFixed(2)}</strong></div>
  </div>`;
}

function sharesPanel(): string {
  const k = 0.25;
  const a = Math.sqrt(k) / 2;
  const [p1, p2, p3, p4] = normConstraintShares(k);
  const inner = (2 / Math.PI) * (a * Math.sqrt(1 - a * a) + Math.asin(a));
  const inPct = `${(100 * inner).toFixed(2)}\\,\\%`;
  return extra(
    'student',
    L('Derivation: why 25 % each, and where 68.50 % comes from', 'Извеждане: защо по 25 % и откъде идват 68.50 %'),
    `<p>${L(
      `<strong>25 % for max value and Shepperd.</strong> A uniformly random rotation is made from four independent,
      identically distributed normal numbers, normalised to length 1. None of the four is special, so each is the largest
      with the same probability. Ties have probability 0. So each equation set gets exactly ${tex('\\tfrac14')}.`,
      `<strong>По 25 % за максималната стойност и Шепърд.</strong> Равномерно случайното завъртане се получава от четири
      независими, еднакво разпределени нормални числа, нормализирани до дължина 1. Никое от четирите не е специално, така че
      всяко е най-голямо с една и съща вероятност. Равенствата имат вероятност 0. Следователно всеки набор уравнения получава
      точно ${tex('\\tfrac14')}.`,
    )}</p>
    <p>${L(
      `<strong>Norm constraint, set 1.</strong> Set 1 is chosen when ${tex('4q_4^2 > k')}, i.e. ${tex('|q_4| > a')} with
      ${tex('a = \\sqrt{k}/2 = ' + a)}. One coordinate of a uniform point on the 3-sphere has density
      ${tex('f(x) = \\tfrac{2}{\\pi}\\sqrt{1-x^2}')} on ${tex('[-1, 1]')}. Integrating over ${tex('[-a, a]')}:`,
      `<strong>Ограничение по норма, набор 1.</strong> Набор 1 се избира, когато ${tex('4q_4^2 > k')}, т.е. ${tex('|q_4| > a')}
      при ${tex('a = \\sqrt{k}/2 = ' + a)}. Една координата на равномерно разпределена точка върху 3-сферата има плътност
      ${tex('f(x) = \\tfrac{2}{\\pi}\\sqrt{1-x^2}')} в ${tex('[-1, 1]')}. Интегриране по ${tex('[-a, a]')}:`,
    )}</p>
    ${dtex(`\\begin{aligned} P(|q_4| \\le a) &= \\tfrac{2}{\\pi}\\big(a\\sqrt{1-a^2} + \\arcsin a\\big) = ${inPct} \\\\ P(${setTex(1)}) &= 1 - ${inPct} = ${pct(p1)} \\end{aligned}`)}
    <p>${L(
      `<strong>Set 2</strong> needs ${tex('|q_4| \\le a')} and ${tex('|q_1| > a')}. Two coordinates of a uniform point on the
      3-sphere are uniform on the unit disk, so this is an area ratio: the strip ${tex('|x| \\le a')} of the disk minus the
      square ${tex('|x|, |y| \\le a')}, divided by ${tex('\\pi')}:`,
      `<strong>Набор 2</strong> изисква ${tex('|q_4| \\le a')} и ${tex('|q_1| > a')}. Две координати на равномерно
      разпределена точка върху 3-сферата са равномерно разпределени в единичния кръг, така че това е отношение на площи:
      ивицата ${tex('|x| \\le a')} от кръга без квадрата ${tex('|x|, |y| \\le a')}, разделено на ${tex('\\pi')}:`,
    )}</p>
    ${dtex(`P(${setTex(2)}) = ${inPct} - \\frac{(2a)^2}{\\pi} = ${pct(p2)}`)}
    <p>${L(
      `<strong>Sets 3 and 4.</strong> Set 3 needs the first two to fail and ${tex('|q_2| > a')}. Three coordinates have
      density ${tex('1/(\\pi^2\\sqrt{1-r^2})')} inside the unit ball; integrating it over the cube ${tex('|x|,|y|,|z| \\le a')}
      (done numerically) gives ${tex(`P(${setTex(3)}) = ${pct(p3)}`)}. Set 4 takes the rest, ${tex(pct(p4))}: if all of
      ${tex('|q_4|, |q_1|, |q_2| \\le a')} then ${tex('q_3^2 \\ge 1 - 3a^2 > a^2')}, so set 4 always passes.`,
      `<strong>Набори 3 и 4.</strong> Набор 3 изисква първите два да не минат и ${tex('|q_2| > a')}. Три координати имат
      плътност ${tex('1/(\\pi^2\\sqrt{1-r^2})')} в единичното кълбо; интегрирането ѝ по куба ${tex('|x|,|y|,|z| \\le a')}
      (числено) дава ${tex(`P(${setTex(3)}) = ${pct(p3)}`)}. Набор 4 получава остатъка, ${tex(pct(p4))}: ако всички
      ${tex('|q_4|, |q_1|, |q_2| \\le a')}, то ${tex('q_3^2 \\ge 1 - 3a^2 > a^2')}, така че набор 4 винаги минава.`,
    )}</p>
    <div class="calc" id="share-calc">
      <label class="calc__label" for="share-calc-k">${L('Try another threshold', 'Опитайте друг праг')}: k = <output id="share-calc-out">0.25</output></label>
      <input id="share-calc-k" type="range" min="0.05" max="1" step="0.01" value="0.25" />
      <div id="share-calc-result">${calculatorHtml(0.25)}</div>
    </div>
    <p class="extra__foot">${L(
      'The results in section 04 test the simulated shares against these formulas (χ² test), and the k-sweep chart there compares all four for every k.',
      'Резултатите в раздел 04 проверяват симулираните дялове спрямо тези формули (χ² тест), а графиката по k там сравнява и четирите за всяко k.',
    )}</p>`,
    { meta: L('interactive', 'интерактивно') },
  );
}

const f5 = (x: number) => x.toFixed(5);

function workedPanel(): string {
  // 60° about r = (0.627507, 0.439385, 0.642788), with q given to 6 digits
  // (|q| = 1.00002), so normalise it first.
  const raw: Quat = [0.313754, 0.219693, 0.321394, 0.86605];
  const n = quatNorm(raw);
  const q = raw.map((v) => v / n) as unknown as Quat;
  const C = quatToDcm(q);
  const [c11, c12, c13, c21, c22, c23, c31, c32, c33] = C;
  const T = diagonalTerms(c11, c22, c33);
  const q4 = Math.sqrt(T[0]) / 2;
  const q1 = (c23 - c32) / (4 * q4),
    q2 = (c31 - c13) / (4 * q4),
    q3 = (c12 - c21) / (4 * q4);
  const tr = c11 + c22 + c33;
  const mat = `C = \\begin{bmatrix} ${f5(c11)} & ${f5(c12)} & ${f5(c13)} \\\\ ${f5(c21)} & ${f5(c22)} & ${f5(c23)} \\\\ ${f5(c31)} & ${f5(c32)} & ${f5(c33)} \\end{bmatrix}`;
  const solve = (name: string, num: string, a: number, b: number, v: number) =>
    dtex(
      `\\begin{aligned} ${name} &= \\frac{${num}}{4q_4} \\\\ &= \\frac{${f5(a)} - (${f5(b)})}{${f5(4 * q4)}} = ${f5(v)} \\end{aligned}`,
    );
  return extra(
    'student',
    L('Worked example: a 60° rotation, by hand', 'Решен пример: завъртане на 60°, на ръка'),
    `<ol class="worked__steps">
      <li><p>${L(
        `<strong>The rotation.</strong> Take a rotation by ${tex('\\theta = 60^\\circ')} about
        ${tex('\\mathbf{r} = (0.627507,\\ 0.439385,\\ 0.642788)')}, so eq. (1) gives
        ${tex('q = 0.86605 + 0.313754\\,i + 0.219693\\,j + 0.321394\\,k')}. Its values are rounded to 6 digits
        (${tex(`|q| = ${n.toFixed(5)}`)}), so we first divide by ${tex('|q|')}. Eq. (4) then gives`,
        `<strong>Завъртането.</strong> Да вземем завъртане на ${tex('\\theta = 60^\\circ')} около
        ${tex('\\mathbf{r} = (0.627507,\\ 0.439385,\\ 0.642788)')}, така че ур. (1) дава
        ${tex('q = 0.86605 + 0.313754\\,i + 0.219693\\,j + 0.321394\\,k')}. Стойностите са закръглени до 6 цифри
        (${tex(`|q| = ${n.toFixed(5)}`)}), затова първо делим на ${tex('|q|')}. Тогава ур. (4) дава`,
      )}</p>
        ${dtex(mat)}
        <p class="muted">${L(
          `Pretend we only have ${tex('C')} and must recover ${tex('q')}.`,
          `Да приемем, че имаме само ${tex('C')} и трябва да възстановим ${tex('q')}.`,
        )}</p></li>
      <li><p><strong>${L('The four diagonal terms, eqs. (6)–(9).', 'Четирите диагонални члена, ур. (6)–(9).')}</strong></p>
        ${dtex(`\\begin{aligned} 4q_4^2 &= 1 + c_{11} + c_{22} + c_{33} = ${f5(T[0])} \\\\ 4q_1^2 &= 1 + c_{11} - c_{22} - c_{33} = ${f5(T[1])} \\\\ 4q_2^2 &= 1 - c_{11} + c_{22} - c_{33} = ${f5(T[2])} \\\\ 4q_3^2 &= 1 - c_{11} - c_{22} + c_{33} = ${f5(T[3])} \\end{aligned}`)}
        <p class="muted">${L('Check: they sum to', 'Проверка: сборът им е')} ${f5(T[0] + T[1] + T[2] + T[3])}.</p></li>
      <li><p>${L(
        `<strong>Choose the pivot.</strong> Max value: the largest term is ${tex('4q_4^2')}, set 1. Shepperd:
        ${tex(`\\operatorname{Tr}(C) = ${f5(tr)}`)} is larger than every diagonal element, set 1. Norm constraint:
        ${tex(`4q_4^2 = ${f5(T[0])} > k = 0.25`)} at the first test, set 1. All three agree; ${tex('q_4')} is large because
        60° is a small rotation.`,
        `<strong>Избор на опорен компонент.</strong> Максимална стойност: най-големият член е ${tex('4q_4^2')}, набор 1.
        Шепърд: ${tex(`\\operatorname{Tr}(C) = ${f5(tr)}`)} е по-голяма от всеки диагонален елемент, набор 1. Ограничение по
        норма: ${tex(`4q_4^2 = ${f5(T[0])} > k = 0.25`)} още при първата проверка, набор 1. И трите съвпадат; ${tex('q_4')}
        е голям, защото 60° е малко завъртане.`,
      )}</p></li>
      <li><p><strong>${L('Solve set 1.', 'Решаване с набор 1.')}</strong></p>
        ${dtex(`q_4 = \\tfrac12\\sqrt{${f5(T[0])}} = ${f5(q4)}`)}
        ${solve('q_1', 'c_{23} - c_{32}', c23, c32, q1)}
        ${solve('q_2', 'c_{31} - c_{13}', c31, c13, q2)}
        ${solve('q_3', 'c_{12} - c_{21}', c12, c21, q3)}</li>
      <li><p>${L(
        `<strong>Check.</strong> The result equals the normalised starting quaternion, and
        ${tex(`|q| = ${quatNorm([q1, q2, q3, q4]).toFixed(5)}`)}. Try the same rotation in the converter (section 02)
        with the axis-and-angle controls, or type the matrix into the grid.`,
        `<strong>Проверка.</strong> Резултатът съвпада с нормализирания начален кватернион и
        ${tex(`|q| = ${quatNorm([q1, q2, q3, q4]).toFixed(5)}`)}. Опитайте същото завъртане в преобразувателя (раздел 02)
        с контролите за ос и ъгъл или въведете матрицата в таблицата.`,
      )}</p></li>
    </ol>`,
    { meta: `5 ${MIN()}` },
  );
}

function pythonPanel(): string {
  const code = `import numpy as np
from scipy.spatial.transform import Rotation

N = 1_000_000
C = Rotation.random(N, random_state=12345).as_matrix().transpose(0, 2, 1)  # eq. (4) is passive: C = active.T
d = np.stack([C[:, 0, 0], C[:, 1, 1], C[:, 2, 2]], axis=1)
T = np.stack([1 + d.sum(1),                          # 4 q4²  (6)
              1 + d[:, 0] - d[:, 1] - d[:, 2],       # 4 q1²  (7)
              1 - d[:, 0] + d[:, 1] - d[:, 2],       # 4 q2²  (8)
              1 - d[:, 0] - d[:, 1] + d[:, 2]], 1)   # 4 q3²  (9)

max_set = T.argmax(1) + 1                            # max value (= Shepperd)
k = 0.25
norm_set = np.argmax(T > k, axis=1) + 1              # first term above k
for s in range(1, 5):
    print(s, f"{np.mean(max_set == s):.2%}", f"{np.mean(norm_set == s):.2%}")`;
  return extra(
    'student',
    L('Reproduce it in Python (SciPy)', 'Възпроизведете го на Python (SciPy)'),
    `<p>${L(
      `The same experiment in a few lines of NumPy. The full reference, with timings and a statistical comparison against a
      CSV exported from this site, is <a href="${REPO}/python/reference.py" target="_blank" rel="noopener">python/reference.py</a>.`,
      `Същият експеримент в няколко реда NumPy. Пълният вариант, с измерване на времето и статистическо сравнение с CSV
      файл, изтеглен от този сайт, е <a href="${REPO}/python/reference.py" target="_blank" rel="noopener">python/reference.py</a>.`,
    )}</p>
    <pre class="code"><code>${escapeHtml(code)}</code></pre>`,
    { meta: L('code', 'код') },
  );
}

function haarPanel(): string {
  return extra(
    'expert',
    L('How “uniformly random” rotations are generated', 'Как се генерират „равномерно случайни“ завъртания'),
    `<p>${L(
      `"Uniformly random" means distributed according to the ${term('haar', 'Haar measure')} on the rotation group SO(3): the
      distribution that does not change when every sample is rotated by the same fixed rotation. For unit quaternions this is
      the uniform distribution on the 3-sphere ${tex('S^3')}. Draw four independent standard normal numbers and normalise
      them. Their joint density depends only on the vector's length, so the direction is uniform on ${tex('S^3')}. SciPy's
      ${tex('\\texttt{Rotation.random()}')} uses the same construction. Each quaternion is then turned into a matrix with
      eq. (4), and a seeded generator (sfc32) makes every run repeatable.`,
      `„Равномерно случайно“ означава разпределено според ${term('haar', 'мярката на Хаар')} върху групата на завъртанията
      SO(3): разпределението, което не се променя, когато всяка извадка се завърти с едно и също фиксирано завъртане. За
      единичните кватерниони това е равномерното разпределение върху 3-сферата ${tex('S^3')}. Изтеглят се четири независими
      стандартни нормални числа и се нормализират. Съвместната им плътност зависи само от дължината на вектора, така че
      посоката е равномерна върху ${tex('S^3')}. ${tex('\\texttt{Rotation.random()}')} в SciPy използва същата конструкция.
      Всеки кватернион след това се превръща в матрица с ур. (4), а генератор с начално число (sfc32) прави всяко пускане
      повторимо.`,
    )}</p>`,
  );
}

function pitfallsPanel(): string {
  return extra(
    'student',
    L('Common pitfalls', 'Чести грешки'),
    L(
      `<ul class="pitfalls">
        <li><strong>Scalar first or last?</strong> This site and SciPy store ${tex('q')} scalar-last, ${tex('(q_1, q_2, q_3, q_4)')}.
          So do Unity and ROS messages, as ${tex('(x, y, z, w)')}. Eigen's constructor, MATLAB and many papers put the scalar
          first, ${tex('(w, x, y, z)')}. Mixing the two gives a valid-looking but wrong rotation.</li>
        <li><strong>Passive or active matrix?</strong> Eq. (4) is passive: it changes coordinates. Rotating a vector uses its
          transpose. SciPy's ${tex('\\texttt{as\\_matrix()}')} returns the active one. The diagonal is the same, so the choice
          of pivot does not change, but the recovered ${tex('q')} is conjugated if you mix them.</li>
        <li><strong>Ties are not rare in practice.</strong> For random rotations they have probability zero, but sensor
          mounting matrices are often exact 90° rotations, which tie exactly. Max value and Shepperd then pick different sets:
          both quaternions are correct, but two implementations compared in a regression test will disagree.</li>
        <li><strong>Pivot from its term.</strong> With ${tex('T = 4q^2')} the pivot is ${tex('\\sqrt{T}/2')}. Writing
          ${tex('T/4')} instead is an easy slip in pseudocode: it gives ${tex('q^2')}, not ${tex('q')}.</li>
        <li><strong>One wrong matrix element.</strong> A copied DCM formula with, say, ${tex('c_{23} = 2q_3q_1 + 2q_4q_1')}
          instead of ${tex('2(q_2q_3 + q_4q_1)')} still looks plausible, but eqs. (10) and (15) then fail. Checking
          ${tex('C^{\\mathsf T}C = I')} for a few random quaternions catches it.</li>
      </ul>`,
      `<ul class="pitfalls">
        <li><strong>Скаларът първи или последен?</strong> Този сайт и SciPy пазят ${tex('q')} със скалара накрая,
          ${tex('(q_1, q_2, q_3, q_4)')}. Така правят и Unity и съобщенията в ROS, като ${tex('(x, y, z, w)')}. Конструкторът
          на Eigen, MATLAB и много статии слагат скалара първи, ${tex('(w, x, y, z)')}. Смесването на двете дава завъртане,
          което изглежда валидно, но е грешно.</li>
        <li><strong>Пасивна или активна матрица?</strong> Ур. (4) е пасивна: тя сменя координатите. Завъртането на вектор
          използва транспонираната ѝ. ${tex('\\texttt{as\\_matrix()}')} в SciPy връща активната. Диагоналът е същият, така че
          изборът на опорен компонент не се променя, но възстановеният ${tex('q')} е спрегнат, ако двете се смесят.</li>
        <li><strong>Равенствата не са редки на практика.</strong> При случайни завъртания имат вероятност нула, но матриците
          за монтаж на сензори често са точни завъртания на 90°, които дават точно равенство. Тогава максималната стойност и
          Шепърд избират различни набори: и двата кватерниона са верни, но две реализации, сравнявани в регресионен тест,
          ще се различават.</li>
        <li><strong>Опорният компонент от члена.</strong> При ${tex('T = 4q^2')} опорният компонент е ${tex('\\sqrt{T}/2')}.
          Записът ${tex('T/4')} е лесна грешка в псевдокод: той дава ${tex('q^2')}, а не ${tex('q')}.</li>
        <li><strong>Един грешен елемент на матрицата.</strong> Преписана формула с, например, ${tex('c_{23} = 2q_3q_1 + 2q_4q_1')}
          вместо ${tex('2(q_2q_3 + q_4q_1)')} изглежда правдоподобно, но тогава ур. (10) и (15) не са изпълнени. Проверката
          ${tex('C^{\\mathsf T}C = I')} за няколко случайни кватерниона я открива.</li>
      </ul>`,
    ),
  );
}

/** Live share calculator in the shares panel. */
function wireCalculator(): void {
  const input = document.getElementById('share-calc-k') as HTMLInputElement | null;
  if (!input) return;
  input.addEventListener('input', () => {
    const k = Number(input.value);
    $('#share-calc-out').textContent = k.toFixed(2);
    $('#share-calc-result').innerHTML = calculatorHtml(k);
  });
}

/** A numbered display equation with a button that copies its LaTeX source. */
export function eqRow(latex: string, num: string): string {
  const label = L(`Copy equation (${num}) as LaTeX`, `Копирай уравнение (${num}) като LaTeX`);
  return `<div class="eq-row">${dtex(latex)}<span class="eq-num">(${num})</span><button type="button" class="copy-btn" data-copy="${escapeHtml(latex.replace(/\s+/g, ' ').trim())}" title="${label}" aria-label="${label}">${COPY_ICON}</button></div>`;
}

export const COPY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9h10v10H9z M5 15V5h10" /></svg>';

/** The conventions box at the top of section 01; other sections link to it. */
const row = (dt: string, dd: string) => `<dt>${dt}</dt><dd>${dd}</dd>`;

function conventionsBox(): string {
  return `
  <aside class="card conventions" id="conventions" aria-labelledby="conventions-title">
    <h3 id="conventions-title">${L('Conventions used on this site', 'Конвенции в този сайт')}</h3>
    <dl>
      ${row(
        L('Quaternion order', 'Ред на компонентите'),
        L(
          `Scalar last: ${tex('q = (q_1, q_2, q_3, q_4) = (x, y, z, w)')}, with ${tex('q_4 = \\cos(\\theta/2)')}.`,
          `Скаларът накрая: ${tex('q = (q_1, q_2, q_3, q_4) = (x, y, z, w)')}, като ${tex('q_4 = \\cos(\\theta/2)')}.`,
        ),
      )}
      ${row(
        L('Multiplication', 'Умножение'),
        L(`Hamilton: ${tex('i^2 = j^2 = k^2 = ijk = -1')}.`, `На Хамилтън: ${tex('i^2 = j^2 = k^2 = ijk = -1')}.`),
      )}
      ${row(
        L('Rotation matrix', 'Матрица на завъртане'),
        L(
          `Passive: ${tex('C')} maps the coordinates of a vector in the reference (inertial) frame to its coordinates in
          the body frame, ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}. Rotating the vector itself uses ${tex('C^{\\mathsf T}')}.`,
          `Пасивна: ${tex('C')} превръща координатите на вектор в отправната (инерциалната) система в координатите му в
          системата на тялото, ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}. Завъртането на самия вектор използва
          ${tex('C^{\\mathsf T}')}.`,
        ),
      )}
      ${row(
        L('Matrix elements', 'Елементи'),
        L(
          `${tex('c_{mn}')} is row ${tex('m')}, column ${tex('n')}; matrices are entered and stored row by row.`,
          `${tex('c_{mn}')} е ред ${tex('m')}, стълб ${tex('n')}; матриците се въвеждат и пазят ред по ред.`,
        ),
      )}
      ${row(
        L('Sign', 'Знак'),
        L(
          `${tex('q')} and ${tex('-q')} are the same rotation; every equation set returns its first component positive.`,
          `${tex('q')} и ${tex('-q')} са едно и също завъртане; всеки набор уравнения връща първия си компонент положителен.`,
        ),
      )}
      ${row(
        L('Precision', 'Точност'),
        L(
          'Double precision (float64) unless a chart says otherwise.',
          'Двойна точност (float64), освен ако графиката не казва друго.',
        ),
      )}
    </dl>
    <p class="muted conventions__foot">${L(
      `Another convention changes the order or the signs in the formulas, not the selection problem: the rules only read
      the diagonal of ${tex('C')}, which is the same for ${tex('C')} and ${tex('C^{\\mathsf T}')}.`,
      `Друга конвенция променя реда или знаците във формулите, но не и задачата за избора: правилата четат само
      диагонала на ${tex('C')}, а той е един и същ за ${tex('C')} и ${tex('C^{\\mathsf T}')}.`,
    )}</p>
  </aside>`;
}

/** Small chip that names the conventions in force; placed next to every converter and explorer output. */
export function conventionChip(): string {
  return `<a class="chip conv-chip" href="#conventions" title="${L('Conventions used on this site', 'Конвенции в този сайт')}">${L(
    'scalar last · passive C · Hamilton',
    'скалар накрая · пасивна C · Хамилтън',
  )}</a>`;
}

const sub = (id: string, num: string, en: string, bg: string) =>
  `<h3 class="subhead" id="${id}"><span class="subhead__num">${num}</span>${L(en, bg)}</h3>`;

function renderTheory(): string {
  const dcm = `C = \\begin{bmatrix}
    q_4^2 + q_1^2 - q_2^2 - q_3^2 & 2(q_1q_2 + q_4q_3) & 2(q_1q_3 - q_4q_2) \\\\
    2(q_1q_2 - q_4q_3) & q_4^2 - q_1^2 + q_2^2 - q_3^2 & 2(q_2q_3 + q_4q_1) \\\\
    2(q_1q_3 + q_4q_2) & 2(q_2q_3 - q_4q_1) & q_4^2 - q_1^2 - q_2^2 + q_3^2
  \\end{bmatrix}`;

  const setCards = SETS.map(
    (s) => `
    <article class="card set-card" data-set="${s.set}">
      <h4>${L('Equation set', 'Набор уравнения')} ${s.set} <span>${tex(pivotOf[s.set])} ${L('first', 'първи')} · ${s.uses}</span></h4>
      ${dtex(s.pivot)}
      ${s.rest.map((r) => dtex(r)).join('')}
    </article>`,
  ).join('');

  return `
  <p class="section-lede">${L(
    'Everything the rest of the lab relies on, in six short steps. Equations are numbered (1)–(15); later sections refer to them.',
    'Всичко, на което се опира останалата част от сайта, в шест кратки стъпки. Уравненията са номерирани (1)–(15); следващите раздели се позовават на тях.',
  )}</p>
  ${conventionsBox()}

  ${sub('f-matrices', '1', 'Rotation matrices', 'Матрици на завъртане')}
  <div class="prose">
    <p>${L(
      `A rotation can be stored as a 3×3 ${term('dcm', 'direction cosine matrix (DCM)')} ${tex('C')} or as a unit
      ${term('quaternion', 'quaternion')} ${tex('q')}. The matrix has nine numbers, but a rotation has only three degrees of
      freedom. The columns of ${tex('C')} are unit vectors at right angles to each other, which ties the nine numbers
      together, and the matrix must not mirror space:`,
      `Завъртането може да се запише като ${term('dcm', 'матрица на направляващите косинуси (DCM)')} ${tex('C')} с размер
      3×3 или като единичен ${term('quaternion', 'кватернион')} ${tex('q')}. Матрицата има девет числа, но завъртането има
      само три степени на свобода. Стълбовете на ${tex('C')} са единични вектори, перпендикулярни един на друг, което
      свързва деветте числа, а матрицата не трябва да отразява пространството огледално:`,
    )}</p>
  </div>
  <div class="eq-block">${dtex('C^{\\mathsf T} C = I, \\qquad \\det C = +1')}</div>
  <div class="prose">
    <p>${L(
      `A matrix read from sensors, integrated from angular rates or stored with rounded values meets these conditions
      only approximately. Two numbers measure how far it is from a rotation (${term('orthogonality', 'orthogonality error')}
      and determinant error):`,
      `Матрица, получена от сензори, интегрирана от ъглови скорости или записана със закръглени стойности, изпълнява тези
      условия само приблизително. Две числа измерват колко е далеч от завъртане (${term('orthogonality', 'грешка на ортогоналност')}
      и грешка на детерминантата):`,
    )}</p>
  </div>
  <div class="eq-block">${dtex('\\varepsilon_\\text{orth} = \\lVert C^{\\mathsf T} C - I \\rVert_F, \\qquad \\varepsilon_\\text{det} = |\\det C - 1|')}</div>
  <div class="prose">
    <p>${L(
      `For a rotation computed in double precision both are about ${tex('10^{-16}')}. The conversion formulas below assume an
      exact rotation. The converter in section 02 shows both numbers for any matrix you enter, and section 04 tests what
      happens when they are not small.`,
      `За завъртане, изчислено с двойна точност, и двете са около ${tex('10^{-16}')}. Формулите за преобразуване по-долу
      предполагат точно завъртане. Преобразувателят в раздел 02 показва двете числа за всяка въведена матрица, а раздел 04
      проверява какво става, когато те не са малки.`,
    )}</p>
  </div>

  ${sub('f-quaternions', '2', 'Quaternions', 'Кватерниони')}
  ${plainWordsPanel()}
  <div class="prose">
    <p>${L(
      `A rotation by angle ${tex('\\theta')} about the unit axis ${tex('\\mathbf{r} = (x_0, y_0, z_0)')} is the quaternion`,
      `Завъртане на ъгъл ${tex('\\theta')} около единичната ос ${tex('\\mathbf{r} = (x_0, y_0, z_0)')} е кватернионът`,
    )}</p>
  </div>
  <div class="eq-block">
    ${eqRow('q = \\cos\\tfrac{\\theta}{2} + \\sin\\tfrac{\\theta}{2}\\,(x_0 i + y_0 j + z_0 k)', '1')}
    ${eqRow('q = q_4 + q_1 i + q_2 j + q_3 k', '2')}
    ${eqRow('q_1^2 + q_2^2 + q_3^2 + q_4^2 = 1, \\qquad i^2 = j^2 = k^2 = ijk = -1', '3')}
  </div>
  <div class="prose">
    <p>${L(
      `${tex('q_4')} is the ${term('scalar', 'scalar part')}: it sets the angle. ${tex('(q_1, q_2, q_3)')} is the vector part: it sets the
      axis. The quaternion gives the rotation matrix directly:`,
      `${tex('q_4')} е ${term('scalar', 'скаларната част')}: тя задава ъгъла. ${tex('(q_1, q_2, q_3)')} е векторната част: тя задава
      оста. Кватернионът дава матрицата на завъртане директно:`,
    )}</p>
  </div>
  <div class="eq-block">${eqRow(dcm, '4')}</div>
  <div class="prose"><p>${L(
    `Going from ${tex('q')} to ${tex('C')} is this one formula. Going back, from ${tex('C')} to ${tex('q')}, is the problem
    the rest of the lab is about.`,
    `Преходът от ${tex('q')} към ${tex('C')} е тази една формула. Обратният преход, от ${tex('C')} към ${tex('q')}, е
    задачата, на която е посветена останалата част от сайта.`,
  )}</p></div>
  ${conventionPanel()}

  ${sub('f-conversion', '3', 'From matrix to quaternion', 'От матрицата към кватерниона')}
  <div class="prose">
    <p>${L(
      `The diagonal of ${tex('C')} gives the <em>squares</em> of the components, so their signs are lost. The
      ${term('trace', 'trace')} (the sum of the diagonal) depends only on ${tex('q_4')}:`,
      `Диагоналът на ${tex('C')} дава <em>квадратите</em> на компонентите, така че знаците им се губят.
      ${term('trace', 'Следата')} (сборът на диагонала) зависи само от ${tex('q_4')}:`,
    )}</p>
  </div>
  <div class="eq-block">${eqRow('\\operatorname{Tr}(C) = c_{11} + c_{22} + c_{33} = 3q_4^2 - (q_1^2 + q_2^2 + q_3^2) = 4q_4^2 - 1', '5')}</div>
  <div class="prose">
    <p>${L(
      "Adding and subtracting the diagonal elements in the other three useful ways isolates each component's square:",
      'Събирането и изваждането на диагоналните елементи по другите три полезни начина отделя квадрата на всеки компонент:',
    )}</p>
  </div>
  <div class="eq-block eq-grid">
    ${eqRow('4q_4^2 = 1 + c_{11} + c_{22} + c_{33}', '6')}
    ${eqRow('4q_1^2 = 1 + c_{11} - c_{22} - c_{33}', '7')}
    ${eqRow('4q_2^2 = 1 - c_{11} + c_{22} - c_{33}', '8')}
    ${eqRow('4q_3^2 = 1 - c_{11} - c_{22} + c_{33}', '9')}
  </div>
  <div class="prose">
    <p>${L(
      `The off-diagonal elements give <em>products</em> of two components. Pairing ${tex('c_{mn}')} with ${tex('c_{nm}')}:`,
      `Извъндиагоналните елементи дават <em>произведения</em> на два компонента. Съчетаване на ${tex('c_{mn}')} с ${tex('c_{nm}')}:`,
    )}</p>
  </div>
  <div class="eq-block eq-grid">
    ${eqRow('4q_4q_1 = c_{23} - c_{32}', '10')}
    ${eqRow('4q_1q_2 = c_{12} + c_{21}', '13')}
    ${eqRow('4q_4q_2 = c_{31} - c_{13}', '11')}
    ${eqRow('4q_1q_3 = c_{31} + c_{13}', '14')}
    ${eqRow('4q_4q_3 = c_{12} - c_{21}', '12')}
    ${eqRow('4q_2q_3 = c_{23} + c_{32}', '15')}
  </div>
  <div class="prose">
    <p>${L('So the standard conversion has two steps:', 'Затова стандартното преобразуване има две стъпки:')}</p>
    <ol>
      <li>${L(
        `pick one component, the ${term('pivot', '<strong>pivot</strong>')}, and take it from its square root, one of (6)–(9);`,
        `избира се един компонент, ${term('pivot', '<strong>опорният</strong>')}, и се изчислява чрез корен квадратен от едно от (6)–(9);`,
      )}</li>
      <li>${L(
        `get the other three by dividing three of (10)–(15) by ${tex('4\\times')} the pivot.`,
        `другите три се получават, като три от (10)–(15) се разделят на ${tex('4\\times')} опорния компонент.`,
      )}</li>
    </ol>
  </div>
  <div class="extras-stack">
    ${derivationPanel()}
    ${workedPanel()}
  </div>

  ${sub('f-selection', '4', 'Choosing the first component', 'Изборът на първия компонент')}
  <div class="prose"><p>${L(
    `Each choice of ${term('pivot', 'pivot')} gives one ${term('eqset', 'equation set')}. The colours below are used for the
    equation sets throughout the site.`,
    `Всеки избор на ${term('pivot', 'опорен компонент')} дава един ${term('eqset', 'набор уравнения')}. Цветовете по-долу
    обозначават наборите уравнения в целия сайт.`,
  )}</p></div>
  <div class="grid-4">${setCards}</div>
  <div class="prose"><p>${L(
    `For an exact rotation, every set whose pivot is not zero returns the same rotation. The sets differ in what rounding
    does to them (next step), so a conversion needs a <strong>selection rule</strong>: a test on the four diagonal terms
    that decides which set to use. This lab compares three rules, <em>max value</em>, <em>Shepperd's selection</em> and the
    <em>norm constraint</em>, step by step in section 03 and on a million rotations in section 04.`,
    `При точно завъртане всеки набор с ненулев опорен компонент връща едно и също завъртане. Наборите се различават по
    това какво им причинява закръглянето (следващата стъпка), затова преобразуването има нужда от <strong>правило за
    избор</strong>: проверка на четирите диагонални члена, която решава кой набор да се използва. Сайтът сравнява три
    правила, <em>максимална стойност</em>, <em>изборът на Шепърд</em> и <em>ограничението по норма</em>, стъпка по стъпка в
    раздел 03 и върху милион завъртания в раздел 04.`,
  )}</p></div>

  ${sub('f-stability', '5', 'Numerical stability', 'Числена устойчивост')}
  <div class="prose">
    <p>${L(
      `Every set divides by ${tex('4\\times')} its pivot. In floating point each matrix element carries a relative rounding
      error of about the unit roundoff ${tex('u')}: ${tex('1.1 \\times 10^{-16}')} in double precision (float64),
      ${tex('6.0 \\times 10^{-8}')} in single precision (float32). A small pivot, taken from a square root of a small sum,
      has a large relative error, and the division passes it on to the other three components. The error of the result
      grows roughly like`,
      `Всеки набор дели на ${tex('4\\times')} своя опорен компонент. При изчисления с плаваща запетая всеки елемент на
      матрицата носи относителна грешка от закръгляне от порядъка на единичната грешка ${tex('u')}: ${tex('1.1 \\times 10^{-16}')}
      при двойна точност (float64) и ${tex('6.0 \\times 10^{-8}')} при единична (float32). Малкият опорен компонент, получен
      като корен от малък сбор, има голяма относителна грешка, а делението я предава на другите три компонента. Грешката на
      резултата расте приблизително като`,
    )}</p>
  </div>
  <div class="eq-block">${dtex('\\text{error} \\approx \\frac{u}{q_\\text{pivot}^2}')}</div>
  <div class="prose">
    <p>${L(
      `For a 180° rotation ${tex('q_4 = \\cos 90^\\circ = 0')}, so starting from ${tex('q_4')} fails completely; near 180° it
      is merely inaccurate. Every equation set fails for some rotations. A rule that keeps the pivot away from zero keeps the
      error at machine precision, but it has to inspect the matrix first, and that costs time on every conversion.
      <strong>How much checking is enough</strong> is the question the three rules answer differently.`,
      `При завъртане на 180° ${tex('q_4 = \\cos 90^\\circ = 0')}, така че започването от ${tex('q_4')} се проваля напълно;
      близо до 180° то е просто неточно. Всеки набор уравнения се проваля за някои завъртания. Правило, което държи опорния
      компонент далеч от нулата, запазва грешката на нивото на машинната точност, но трябва първо да провери матрицата, а
      това струва време при всяко преобразуване. <strong>Колко проверка е достатъчна</strong> е въпросът, на който трите
      правила отговарят различно.`,
    )}</p>
    <p>${L(
      `<strong>Matrices that are not rotations.</strong> If ${tex('C^{\\mathsf T}C \\ne I')}, the equations no longer agree:
      different sets return different quaternions, and none of them is the rotation closest to ${tex('C')}. If
      ${tex('\\det C = -1')} the matrix is a reflection and no quaternion describes it. The converter flags such matrices.`,
      `<strong>Матрици, които не са завъртания.</strong> Ако ${tex('C^{\\mathsf T}C \\ne I')}, уравненията вече не са
      съгласувани: различните набори връщат различни кватерниони и нито един от тях не е завъртането, най-близко до
      ${tex('C')}. Ако ${tex('\\det C = -1')}, матрицата е отражение и никой кватернион не я описва. Преобразувателят
      отбелязва такива матрици.`,
    )}</p>
  </div>
  <div class="extras-stack">${guaranteesPanel()}</div>

  ${sub('f-ambiguity', '6', 'Quaternion ambiguity: q and −q', 'Нееднозначност: q и −q')}
  <div class="prose">
    <p>${L(
      `Every element of eq. (4) is a product of two components, so changing the sign of all four changes nothing:
      ${tex('q')} and ${tex('-q')} describe the same rotation. Every rotation matrix has exactly two valid quaternions, and
      each equation set may take its pivot positive. Two rules that pick different sets can therefore return opposite signs
      for the same matrix. Both answers are correct.`,
      `Всеки елемент на ур. (4) е произведение на два компонента, така че смяната на знака и на четирите не променя нищо:
      ${tex('q')} и ${tex('-q')} описват едно и също завъртане. Всяка матрица на завъртане има точно два валидни
      кватерниона и всеки набор уравнения може да вземе опорния си компонент положителен. Затова две правила, които
      избират различни набори, могат да върнат противоположни знаци за една и съща матрица. И двата отговора са верни.`,
    )}</p>
  </div>
  <div class="callout">${L(
    `<strong>Valid is not the same as continuous.</strong> In a sequence of attitudes, for example a slewing spacecraft, a
    change of equation set between two samples can flip the output from ${tex('q')} to ${tex('-q')}. Each sample is still
    correct, but interpolation, filtering and numerical derivatives of the sequence break. The usual fix keeps the sign
    closer to the previous sample (${tex('q \\cdot q_\\text{prev} \\ge 0')}). It chooses between two equivalent
    representations; it does not make any single estimate more accurate. Section 04 shows it on a slew.`,
    `<strong>Валиден не означава непрекъснат.</strong> В поредица от ориентации, например при завъртащ се космически
    апарат, смяна на набора уравнения между две извадки може да обърне резултата от ${tex('q')} на ${tex('-q')}. Всяка
    извадка пак е вярна, но интерполацията, филтрирането и числените производни на поредицата се развалят. Обичайното
    решение запазва знака, по-близък до предишната извадка (${tex('q \\cdot q_\\text{prev} \\ge 0')}). То избира между
    две равностойни представяния; не прави нито една оценка по-точна. Раздел 04 го показва при завъртане.`,
  )}</div>

  <h3 class="subhead" id="f-deeper">${L('Go deeper', 'Задълбочете се')}</h3>
  <div class="extras-stack">
    ${sharesPanel()}
    ${pythonPanel()}
    ${haarPanel()}
    ${pitfallsPanel()}
  </div>`;
}

/** The three selection rules, shown at the top of section 03. */
function renderRules(): string {
  return `
  <h3 class="subhead" id="rules-title" style="margin-top:0">${L('The three selection rules', 'Трите правила за избор')}</h3>
  <div class="prose"><p>${L(
    `Each rule looks at the four diagonal terms ${tex('4q_4^2, 4q_1^2, 4q_2^2, 4q_3^2')} of eqs. (6)–(9) and picks an
    equation set: set 1 starts from ${tex('q_4')}, set 2 from ${tex('q_1')}, set 3 from ${tex('q_2')}, set 4 from
    ${tex('q_3')}. The colours of the three rules are used throughout the site.`,
    `Всяко правило разглежда четирите диагонални члена ${tex('4q_4^2, 4q_1^2, 4q_2^2, 4q_3^2')} от ур. (6)–(9) и избира
    набор уравнения: набор 1 започва от ${tex('q_4')}, набор 2 от ${tex('q_1')}, набор 3 от ${tex('q_2')}, набор 4 от
    ${tex('q_3')}. Цветовете на трите правила се използват в целия сайт.`,
  )}</p></div>
  <div class="grid-3">
    <article class="card algo" data-method="max">
      <h4>${L('Max value', 'Максимална стойност')}</h4>
      <p class="algo__src">${L('The direct approach', 'Прекият подход')}</p>
<pre class="pseudo"><span class="cm"># evaluate all four terms</span>
T = [4q₄², 4q₁², 4q₂², 4q₃²]
<span class="kw">use</span> the set with the largest T</pre>
      ${algoNote(
        `Always picks the largest pivot, so ${tex('4q^2 \\ge 1')}. Costs four sums and three comparisons.`,
        `Винаги избира най-големия опорен компонент, така че ${tex('4q^2 \\ge 1')}. Струва четири събирания и три сравнения.`,
      )}
      ${codeOf('selectMax')}
    </article>
    <article class="card algo" data-method="shepperd">
      <h4>${L("Shepperd's selection", 'Изборът на Шепърд')}</h4>
      <p class="algo__src">${L('Shepperd (1978)', 'Шепърд (1978)')}</p>
<pre class="pseudo"><span class="kw">if</span> Tr(C) > c₁₁ <span class="kw">and</span> Tr(C) > c₂₂
   <span class="kw">and</span> Tr(C) > c₃₃
  <span class="kw">use</span> set 1
<span class="kw">else if</span> c₁₁ > c₂₂ <span class="kw">and</span> c₁₁ > c₃₃
  <span class="kw">use</span> set 2
<span class="kw">else if</span> c₂₂ > c₃₃
  <span class="kw">use</span> set 3
<span class="kw">else</span>
  <span class="kw">use</span> set 4</pre>
      ${algoNote(
        'Uses only comparisons of the diagonal elements. It always picks the same set as max value: <a href="#insight-shepperd">see the proof in section 04</a>.',
        'Използва само сравнения на диагоналните елементи. Винаги избира същия набор като максималната стойност: <a href="#insight-shepperd">вижте доказателството в раздел 04</a>.',
      )}
      ${codeOf('selectShepperd')}
    </article>
    <article class="card algo" data-method="norm">
      <h4>${L('Norm constraint', 'Ограничение по норма')}</h4>
      <p class="algo__src">${L('Shuster &amp; Natanson (1993)', 'Шустър и Натансън (1993)')}</p>
<pre class="pseudo"><span class="cm"># k usually between 0.25 and 1.0</span>
<span class="kw">if</span>      4q₄² > k : <span class="kw">use</span> set 1
<span class="kw">else if</span> 4q₁² > k : <span class="kw">use</span> set 2
<span class="kw">else if</span> 4q₂² > k : <span class="kw">use</span> set 3
<span class="kw">else if</span> 4q₃² > k : <span class="kw">use</span> set 4
<span class="kw">else</span>
  error
<span class="cm"># pivot = √(4q²) / 2</span></pre>
      ${algoNote(
        `Takes the <em>first</em> pivot that is large enough, not the largest. The pivot is ${tex('\\sqrt{4q^2}/2 = |q|')}.`,
        `Взема <em>първия</em> достатъчно голям опорен компонент, а не най-големия. Опорният компонент е ${tex('\\sqrt{4q^2}/2 = |q|')}.`,
      )}
      ${codeOf('selectNorm')}
    </article>
  </div>`;
}

const algoNote = (en: string, bg: string) =>
  `<p class="muted" style="font-size:.85rem;margin-top:.75rem">${L(en, bg)}</p>`;

/** Re-render a container, keeping which panels were open. */
function rerender(el: HTMLElement, html: string): void {
  const open = [...el.querySelectorAll('details')].map((d) => d.open);
  el.innerHTML = html;
  el.querySelectorAll('details').forEach((d, i) => {
    if (open[i] !== undefined) d.open = open[i];
  });
}

export function mountTheory(): void {
  const body = $('#theory-body');
  const rules = $('#rules-body');
  rules.innerHTML = renderRules();
  body.innerHTML = renderTheory();
  wireCalculator();
  onLangChange(() => {
    rerender(rules, renderRules());
    // Keep the calculator's threshold across the re-render.
    const k = (document.getElementById('share-calc-k') as HTMLInputElement | null)?.value;
    rerender(body, renderTheory());
    const input = document.getElementById('share-calc-k') as HTMLInputElement | null;
    if (input && k) {
      input.value = k;
      $('#share-calc-out').textContent = Number(k).toFixed(2);
      $('#share-calc-result').innerHTML = calculatorHtml(Number(k));
    }
    wireCalculator();
  });
}
