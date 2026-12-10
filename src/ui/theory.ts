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
 * Static content: section 01 (mathematical background), section 02 (conversion algorithms) and the theory parts of
 * section 04. Equations are numbered (1)-(15) in the order sections 01 and 02 show them.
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
    'advanced',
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
    'basic',
    L('In plain words: what a quaternion is', 'С прости думи: какво е кватернион'),
    L(
      `<p>Every rotation in 3D can be described as <em>one turn by an angle ${tex('\\theta')} about one axis</em>. A quaternion
      stores exactly that, in four numbers:</p>
      <ul>
        <li>${tex('q_4 = \\cos(\\theta/2)')} says <strong>how far</strong> to turn: 1 for no turn, 0 for half a turn (180°);</li>
        <li>${tex('(q_1, q_2, q_3)')} points along the <strong>axis</strong>, scaled by ${tex('\\sin(\\theta/2)')}.</li>
      </ul>
      <p>The four numbers always have length 1. Going from the 3×3 matrix back to these four numbers means taking one square
      root and three divisions, and dividing by a number near zero is where it can go wrong. The converter in section 03
      turns a small satellite to any matrix you enter and shows the four numbers.</p>`,
      `<p>Всяко завъртане в 3D може да се опише като <em>едно завъртане на ъгъл ${tex('\\theta')} около една ос</em>.
      Кватернионът съхранява точно това в четири числа:</p>
      <ul>
        <li>${tex('q_4 = \\cos(\\theta/2)')} казва <strong>колко</strong> да се завърти: 1 без завъртане, 0 за половин оборот (180°);</li>
        <li>${tex('(q_1, q_2, q_3)')} сочи по <strong>оста</strong>, умножена по ${tex('\\sin(\\theta/2)')}.</li>
      </ul>
      <p>Четирите числа винаги имат дължина 1. Връщането от матрицата 3×3 към тях изисква един корен квадратен и три деления,
      а деленето на число близо до нула е мястото, където нещата могат да се объркат. Преобразувателят в раздел 03
      завърта малък спътник според въведената матрица и показва четирите числа.</p>`,
    ),
    { meta: `1 ${MIN()}` },
  );
}

function conventionPanel(): string {
  return extra(
    'basic',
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
    'advanced',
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
    'advanced',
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
      ${tex('1/q_\\text{pivot}^2')} (see the accuracy chart under Numerical stability). A pivot of at least 0.5 or 0.25 therefore costs at
      most a factor of about 4 or 16 over the best case: still at machine precision. Always starting from ${tex('q_4')} has no
      such floor. The guarantee also explains the shares: max value and Shepperd must find the <em>largest</em> component,
      which by symmetry is each one 25 % of the time; the norm constraint accepts ${tex('q_4')} whenever ${tex('|q_4| > 0.25')},
      which happens 68.5 % of the time.`,
      `<strong>Връзка с резултатите.</strong> Грешката от закръгляне при преобразуването расте приблизително като
      ${tex('1/q_\\text{pivot}^2')} (вижте графиката за точността в „Числена устойчивост“). Опорен компонент поне 0.5 или 0.25 струва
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
    'advanced',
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
      'The results test the simulated shares against these formulas (χ² test), and the k-sweep chart below compares all four for every k.',
      'Резултатите проверяват симулираните дялове спрямо тези формули (χ² тест), а графиката по k по-долу сравнява и четирите за всяко k.',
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
    'basic',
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
        ${tex(`|q| = ${quatNorm([q1, q2, q3, q4]).toFixed(5)}`)}. Try the same rotation in the converter (section 03)
        with the axis-and-angle controls, or type the matrix into the grid.`,
        `<strong>Проверка.</strong> Резултатът съвпада с нормализирания начален кватернион и
        ${tex(`|q| = ${quatNorm([q1, q2, q3, q4]).toFixed(5)}`)}. Опитайте същото завъртане в преобразувателя (раздел 03)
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
    'advanced',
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
    'advanced',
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
    'basic',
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

const row = (dt: string, dd: string) => `<dt>${dt}</dt><dd>${dd}</dd>`;

/** Small chip that names the conventions in force; placed next to the converter output. */
export function conventionChip(): string {
  return `<a class="chip conv-chip" href="#conventions" title="${L('Conventions used on this site', 'Конвенции в този сайт')}">${L(
    'scalar last · passive C · Hamilton',
    'скалар накрая · пасивна C · Хамилтън',
  )}</a>`;
}

const sub = (id: string, num: string, en: string, bg: string) =>
  `<h3 class="subhead" id="${id}"><span class="subhead__num">${num}</span>${L(en, bg)}</h3>`;

const prose = (en: string, bg: string) => `<div class="prose"><p>${L(en, bg)}</p></div>`;

/* ------------------------------------------------------------------ */
/* 01 Mathematical background                                           */
/* ------------------------------------------------------------------ */

function conventionsCard(): string {
  return `
  <div class="card conventions" id="conventions">
    <dl>
      ${row(
        L('Quaternion order', 'Ред на компонентите'),
        L(
          `Scalar last: ${tex('q = (q_1, q_2, q_3, q_4) = (x, y, z, w)')}, with ${tex('q_4 = \\cos(\\theta/2)')}. Eigen,
          MATLAB and many papers put the scalar first, ${tex('(w, x, y, z)')}.`,
          `Скаларът накрая: ${tex('q = (q_1, q_2, q_3, q_4) = (x, y, z, w)')}, като ${tex('q_4 = \\cos(\\theta/2)')}.
          Eigen, MATLAB и много статии слагат скалара първи, ${tex('(w, x, y, z)')}.`,
        ),
      )}
      ${row(
        L('Multiplication', 'Умножение'),
        L(
          `Hamilton: ${tex('i^2 = j^2 = k^2 = ijk = -1')}, so ${tex('ij = k')}. The JPL convention uses ${tex('ij = -k')};
          its quaternion for the same matrix is the conjugate.`,
          `На Хамилтън: ${tex('i^2 = j^2 = k^2 = ijk = -1')}, така че ${tex('ij = k')}. Конвенцията на JPL използва
          ${tex('ij = -k')}; нейният кватернион за същата матрица е спрегнатият.`,
        ),
      )}
      ${row(
        L('Passive, not active', 'Пасивна, не активна'),
        L(
          `${tex('C')} changes <em>coordinates</em>: the same vector, seen from a rotated frame,
          ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}. An active matrix moves the vector instead,
          ${tex('q\\,\\mathbf{r}\\,q^{-1} = C^{\\mathsf T}\\mathbf{r}')}. SciPy's ${tex('\\texttt{as\\_matrix()}')} is active.`,
          `${tex('C')} сменя <em>координатите</em>: същият вектор, гледан от завъртяна система,
          ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}. Активната матрица вместо това премества вектора,
          ${tex('q\\,\\mathbf{r}\\,q^{-1} = C^{\\mathsf T}\\mathbf{r}')}. ${tex('\\texttt{as\\_matrix()}')} в SciPy е активна.`,
        ),
      )}
      ${row(
        L('Direction', 'Посока'),
        L(
          `Inertial to body: ${tex('\\mathbf{r}_B = C\\,\\mathbf{r}_I')} gives the body-frame coordinates of a vector known in the
          reference (inertial) frame. Body to inertial is the transpose, ${tex('\\mathbf{r}_I = C^{\\mathsf T}\\mathbf{r}_B')}.`,
          `От инерциалната система към тялото: ${tex('\\mathbf{r}_B = C\\,\\mathbf{r}_I')} дава координатите в системата на
          тялото на вектор, известен в отправната (инерциалната) система. Обратната посока е транспонираната,
          ${tex('\\mathbf{r}_I = C^{\\mathsf T}\\mathbf{r}_B')}.`,
        ),
      )}
      ${row(
        L('Storage', 'Съхранение'),
        L(
          `${tex('c_{mn}')} is row ${tex('m')}, column ${tex('n')}. Matrices are entered and stored row by row:
          ${tex('[c_{11}, c_{12}, c_{13}, c_{21}, \\dots, c_{33}]')}.`,
          `${tex('c_{mn}')} е ред ${tex('m')}, стълб ${tex('n')}. Матриците се въвеждат и пазят ред по ред:
          ${tex('[c_{11}, c_{12}, c_{13}, c_{21}, \\dots, c_{33}]')}.`,
        ),
      )}
      ${row(
        L('Precision', 'Точност'),
        L(
          'Double precision (float64), except where a chart says single (float32).',
          'Двойна точност (float64), освен където графиката казва единична (float32).',
        ),
      )}
    </dl>
    <p class="muted conventions__foot">${L(
      `None of these choices changes which component is picked first. The selection rules read only the diagonal of
      ${tex('C')}, and the diagonal is the same for ${tex('C')} and ${tex('C^{\\mathsf T}')}, for a quaternion and its
      conjugate, and for either storage order. They do change the formulas of the other three components, which is why
      a mixed-up convention gives a valid-looking but wrong rotation.`,
      `Нито един от тези избори не променя кой компонент се избира първи. Правилата за избор четат само диагонала на
      ${tex('C')}, а той е един и същ за ${tex('C')} и ${tex('C^{\\mathsf T}')}, за кватерниона и спрегнатия му и за
      двата реда на съхранение. Те обаче променят формулите за другите три компонента, затова смесените конвенции
      дават завъртане, което изглежда валидно, но е грешно.`,
    )}</p>
  </div>`;
}

const DCM_TEX = `C = \\begin{bmatrix}
    q_4^2 + q_1^2 - q_2^2 - q_3^2 & 2(q_1q_2 + q_4q_3) & 2(q_1q_3 - q_4q_2) \\\\
    2(q_1q_2 - q_4q_3) & q_4^2 - q_1^2 + q_2^2 - q_3^2 & 2(q_2q_3 + q_4q_1) \\\\
    2(q_1q_3 + q_4q_2) & 2(q_2q_3 - q_4q_1) & q_4^2 - q_1^2 - q_2^2 + q_3^2
  \\end{bmatrix}`;

function renderBackground(): string {
  return `
  <p class="section-lede">${L(
    'Only what the conversion needs: the quaternion, its matrix, the properties of that matrix, the sign ambiguity and the conventions. Equations are numbered (1)–(15) across sections 01 and 02.',
    'Само необходимото за преобразуването: кватернионът, матрицата му, свойствата на тази матрица, нееднозначността на знака и конвенциите. Уравненията са номерирани (1)–(15) в раздели 01 и 02.',
  )}</p>

  ${sub('f-quaternions', '1', 'Quaternions and the unit constraint', 'Кватерниони и условието за единична дължина')}
  ${prose(
    `A rotation by angle ${tex('\\theta')} about the unit axis ${tex('\\mathbf{r} = (x_0, y_0, z_0)')} is the unit
    ${term('quaternion', 'quaternion')}`,
    `Завъртане на ъгъл ${tex('\\theta')} около единичната ос ${tex('\\mathbf{r} = (x_0, y_0, z_0)')} е единичният
    ${term('quaternion', 'кватернион')}`,
  )}
  <div class="eq-block">
    ${eqRow('q = \\cos\\tfrac{\\theta}{2} + \\sin\\tfrac{\\theta}{2}\\,(x_0 i + y_0 j + z_0 k)', '1')}
    ${eqRow('q = q_4 + q_1 i + q_2 j + q_3 k', '2')}
    ${eqRow('q_1^2 + q_2^2 + q_3^2 + q_4^2 = 1', '3')}
  </div>
  ${prose(
    `${tex('q_4')} is the ${term('scalar', 'scalar part')} and sets the angle; ${tex('(q_1, q_2, q_3)')} is the vector part
    and points along the axis. Eq. (3), the unit constraint, is what later guarantees that at least one component is
    large.`,
    `${tex('q_4')} е ${term('scalar', 'скаларната част')} и задава ъгъла; ${tex('(q_1, q_2, q_3)')} е векторната част и
    сочи по оста. Ур. (3), условието за единична дължина, по-късно гарантира, че поне един компонент е голям.`,
  )}
  <div class="extras-stack">${plainWordsPanel()}</div>

  ${sub('f-dcm', '2', 'From quaternion to rotation matrix', 'От кватерниона към матрицата на завъртане')}
  ${prose(
    `The quaternion gives the ${term('dcm', 'direction cosine matrix (DCM)')} directly:`,
    `Кватернионът дава ${term('dcm', 'матрицата на направляващите косинуси (DCM)')} директно:`,
  )}
  <div class="eq-block">${eqRow(DCM_TEX, '4')}</div>
  ${prose(
    `Every element is a sum of products of two components. The diagonal contains only <em>squares</em>; the off-diagonal
    elements contain <em>products of pairs</em>. Going from ${tex('q')} to ${tex('C')} is this one formula. Going back
    means undoing it, which is the subject of section 02.`,
    `Всеки елемент е сбор от произведения на два компонента. Диагоналът съдържа само <em>квадрати</em>, а
    извъндиагоналните елементи — <em>произведения на двойки</em>. Преходът от ${tex('q')} към ${tex('C')} е тази една
    формула. Обратният преход означава тя да се „развие“, което е темата на раздел 02.`,
  )}

  ${sub('f-matrices', '3', 'Properties of a rotation matrix', 'Свойства на матрицата на завъртане')}
  ${prose(
    `The columns of ${tex('C')} are unit vectors at right angles to each other, and ${tex('C')} does not mirror space:`,
    `Стълбовете на ${tex('C')} са единични вектори, перпендикулярни един на друг, и ${tex('C')} не отразява
    пространството огледално:`,
  )}
  <div class="eq-block">${dtex('C^{\\mathsf T} C = I, \\qquad \\det C = +1, \\qquad \\operatorname{Tr}(C) = 1 + 2\\cos\\theta')}</div>
  ${prose(
    `Nine numbers, three degrees of freedom. A matrix from sensors, from integrating angular rates or from rounded values
    meets these conditions only approximately. Two numbers measure how far it is from a rotation (the
    ${term('orthogonality', 'orthogonality error')} and the determinant error); both are about ${tex('10^{-16}')} for a
    rotation computed in double precision:`,
    `Девет числа, три степени на свобода. Матрица от сензори, от интегриране на ъглови скорости или със закръглени
    стойности изпълнява тези условия само приблизително. Две числа измерват колко е далеч от завъртане
    (${term('orthogonality', 'грешката на ортогоналност')} и грешката на детерминантата); и двете са около
    ${tex('10^{-16}')} за завъртане, изчислено с двойна точност:`,
  )}
  <div class="eq-block">${dtex('\\varepsilon_\\text{orth} = \\lVert C^{\\mathsf T} C - I \\rVert_F, \\qquad \\varepsilon_\\text{det} = |\\det C - 1|')}</div>

  ${sub('f-ambiguity', '4', 'Sign ambiguity: q and −q', 'Нееднозначност на знака: q и −q')}
  ${prose(
    `Every element of eq. (4) is a product of two components, so changing the sign of all four changes nothing:
    ${tex('q')} and ${tex('-q')} describe the same rotation. Every rotation matrix has exactly two quaternions. This is why
    the conversion may take the first component it computes as positive, and why two methods can return opposite signs
    for the same matrix and both be right. For a sequence of attitudes the sign matters again: see Quaternion continuity
    in section 04.`,
    `Всеки елемент на ур. (4) е произведение на два компонента, така че смяната на знака и на четирите не променя
    нищо: ${tex('q')} и ${tex('-q')} описват едно и също завъртане. Всяка матрица на завъртане има точно два
    кватерниона. Затова преобразуването може да вземе първия изчислен компонент положителен и затова два метода могат
    да върнат противоположни знаци за една и съща матрица и пак и двата да са верни. За поредица от ориентации знакът
    отново има значение: вижте „Непрекъснатост на кватерниона“ в раздел 04.`,
  )}

  ${sub('f-conventions', '5', 'Conventions', 'Конвенции')}
  ${prose(
    'Formulas for rotations come in several conventions. This site uses one set throughout:',
    'Формулите за завъртания съществуват в няколко конвенции. Сайтът използва навсякъде една и съща:',
  )}
  ${conventionsCard()}
  <div class="extras-stack">${conventionPanel()}${pitfallsPanel()}</div>
  <p class="more-math"><a href="math.html">${L(
    'Further mathematics, outside the main question: Euler angles and gimbal lock →',
    'Допълнителна математика, извън основния въпрос: ъгли на Ойлер и „заключване на кардана“ →',
  )}</a></p>`;
}

/* ------------------------------------------------------------------ */
/* 02 Conversion algorithms                                             */
/* ------------------------------------------------------------------ */

const step = (n: number, en: string, bg: string) =>
  `<h4 class="algo-step"><span class="algo-step__n">${L('Step', 'Стъпка')} ${n}</span>${L(en, bg)}</h4>`;

const example = (en: string, bg: string) =>
  `<div class="example"><span class="example__tag">${L('Example', 'Пример')}</span><div>${L(en, bg)}</div></div>`;

function renderAlgorithms(): string {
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
    `The formulas for the conversion are standard. The hard part is deciding which of the four components to compute
    first, because the other three are divided by it. This section follows one rotation through the six steps of the
    conversion, then compares the three rules that make the decision.`,
    `Формулите за преобразуването са стандартни. Трудната част е решението кой от четирите компонента да се изчисли
    първи, защото другите три се делят на него. Разделът проследява едно завъртане през шестте стъпки на
    преобразуването и след това сравнява трите правила, които вземат решението.`,
  )}</p>

  <div class="card running-example">
    <p class="running-example__title">${L('Running example: half a turn about x', 'Пример през целия раздел: половин оборот около x')}</p>
    ${dtex('\\theta = 180^\\circ,\\ \\mathbf{r} = (1, 0, 0): \\qquad q = (q_1, q_2, q_3, q_4) = (1, 0, 0, 0), \\qquad C = \\begin{bmatrix} 1 & 0 & 0 \\\\ 0 & -1 & 0 \\\\ 0 & 0 & -1 \\end{bmatrix}')}
    <p class="muted">${L(
      `Here ${tex('q_4 = \\cos 90^\\circ = 0')}: the rotation that breaks the obvious approach of always starting from
      ${tex('q_4')}.`,
      `Тук ${tex('q_4 = \\cos 90^\\circ = 0')}: завъртането, което проваля очевидния подход винаги да се започва от
      ${tex('q_4')}.`,
    )}</p>
  </div>

  ${sub('a-steps', '', 'The conversion in six steps', 'Преобразуването в шест стъпки')}

  ${step(1, 'Calculate the four candidates', 'Изчислете четирите кандидата')}
  ${prose(
    `The ${term('trace', 'trace')} of eq. (4) depends only on ${tex('q_4')}; adding and subtracting the diagonal elements in
    the other three ways isolates each of the other squares. Together, with eq. (3):`,
    `${term('trace', 'Следата')} на ур. (4) зависи само от ${tex('q_4')}; събирането и изваждането на диагоналните
    елементи по другите три начина отделя всеки от другите квадрати. Заедно, с ур. (3):`,
  )}
  <div class="eq-block">${eqRow('\\operatorname{Tr}(C) = c_{11} + c_{22} + c_{33} = 4q_4^2 - 1', '5')}</div>
  <div class="eq-block eq-grid">
    ${eqRow('4q_4^2 = 1 + c_{11} + c_{22} + c_{33}', '6')}
    ${eqRow('4q_1^2 = 1 + c_{11} - c_{22} - c_{33}', '7')}
    ${eqRow('4q_2^2 = 1 - c_{11} + c_{22} - c_{33}', '8')}
    ${eqRow('4q_3^2 = 1 - c_{11} - c_{22} + c_{33}', '9')}
  </div>
  ${example(
    `${tex('4q_4^2 = 1 + 1 - 1 - 1 = 0')}, ${tex('4q_1^2 = 1 + 1 + 1 + 1 = 4')}, ${tex('4q_2^2 = 1 - 1 - 1 + 1 = 0')},
    ${tex('4q_3^2 = 1 - 1 + 1 - 1 = 0')}.`,
    `${tex('4q_4^2 = 1 + 1 - 1 - 1 = 0')}, ${tex('4q_1^2 = 1 + 1 + 1 + 1 = 4')}, ${tex('4q_2^2 = 1 - 1 - 1 + 1 = 0')},
    ${tex('4q_3^2 = 1 - 1 + 1 - 1 = 0')}.`,
  )}

  ${step(2, 'Read what each candidate says', 'Разчетете какво казва всеки кандидат')}
  ${prose(
    `Each candidate is four times the square of one component: it says how <em>large</em> that component is, not its sign.
    By eq. (3) the four candidates always sum to 4, so the largest is at least 1 and its component is at least ½ in size.
    A candidate near 0 marks a component near 0.`,
    `Всеки кандидат е четири пъти квадрата на един компонент: той казва колко е <em>голям</em> компонентът, но не и
    знака му. Според ур. (3) сборът на четирите кандидата винаги е 4, така че най-големият е поне 1, а неговият
    компонент е поне ½ по големина. Кандидат близо до 0 означава компонент близо до 0.`,
  )}
  ${example(
    `All of the rotation is in ${tex('q_1')}: the candidates are ${tex('(0, 4, 0, 0)')} for ${tex('(q_4, q_1, q_2, q_3)')}.`,
    `Цялото завъртане е в ${tex('q_1')}: кандидатите са ${tex('(0, 4, 0, 0)')} за ${tex('(q_4, q_1, q_2, q_3)')}.`,
  )}

  ${step(3, 'Select the pivot', 'Изберете опорния компонент')}
  ${prose(
    `The component computed first is the ${term('pivot', 'pivot')}. The other three will be divided by ${tex('4\\times')}
    the pivot, so a pivot near zero divides by almost nothing and magnifies every rounding error; a pivot of exactly zero
    divides by zero. Choosing the pivot is the whole difference between the methods compared on this site.`,
    `Компонентът, изчислен първи, е ${term('pivot', 'опорният')}. Другите три ще се делят на ${tex('4\\times')} опорния
    компонент, така че опорен компонент близо до нула дели на почти нищо и усилва всяка грешка от закръгляне, а точно
    нула означава делене на нула. Изборът на опорния компонент е цялата разлика между методите, сравнявани в сайта.`,
  )}
  ${example(
    `Starting from ${tex('q_4')} would give ${tex('q_4 = \\tfrac12\\sqrt{0} = 0')} and then divide by ${tex('4q_4 = 0')}.
    Taking the largest candidate, ${tex('4q_1^2 = 4')}, avoids the division by zero: the pivot is ${tex('q_1')}.`,
    `Започването от ${tex('q_4')} би дало ${tex('q_4 = \\tfrac12\\sqrt{0} = 0')} и после делене на ${tex('4q_4 = 0')}.
    Изборът на най-големия кандидат, ${tex('4q_1^2 = 4')}, избягва деленето на нула: опорният компонент е ${tex('q_1')}.`,
  )}

  ${step(4, 'Calculate the pivot', 'Изчислете опорния компонент')}
  ${prose(
    `The pivot is half the square root of its candidate. The sign of the root is free (section 01.4), so it is taken
    positive.`,
    `Опорният компонент е половината от корена на неговия кандидат. Знакът на корена е свободен (раздел 01.4), затова се
    взема положителен.`,
  )}
  ${example(`${tex('q_1 = \\tfrac12\\sqrt{4} = 1')}.`, `${tex('q_1 = \\tfrac12\\sqrt{4} = 1')}.`)}

  ${step(5, 'Calculate the other three components', 'Изчислете другите три компонента')}
  ${prose(
    `The off-diagonal elements come in pairs ${tex('c_{mn}, c_{nm}')}. Their difference isolates a product with
    ${tex('q_4')}, their sum a product without it:`,
    `Извъндиагоналните елементи идват по двойки ${tex('c_{mn}, c_{nm}')}. Разликата им отделя произведение с
    ${tex('q_4')}, а сборът — произведение без него:`,
  )}
  <div class="eq-block eq-grid">
    ${eqRow('4q_4q_1 = c_{23} - c_{32}', '10')}
    ${eqRow('4q_1q_2 = c_{12} + c_{21}', '13')}
    ${eqRow('4q_4q_2 = c_{31} - c_{13}', '11')}
    ${eqRow('4q_1q_3 = c_{31} + c_{13}', '14')}
    ${eqRow('4q_4q_3 = c_{12} - c_{21}', '12')}
    ${eqRow('4q_2q_3 = c_{23} + c_{32}', '15')}
  </div>
  ${prose(
    `Each pivot uses the three products that contain it, divided by ${tex('4\\times')} the pivot. That gives four
    ${term('eqset', 'equation sets')}, one per pivot; their colours are used throughout the site:`,
    `Всеки опорен компонент използва трите произведения, които го съдържат, разделени на ${tex('4\\times')} него. Така се
    получават четири ${term('eqset', 'набора уравнения')}, по един за всеки опорен компонент; цветовете им се използват в
    целия сайт:`,
  )}
  <div class="grid-4">${setCards}</div>
  ${example(
    `Set 2: ${tex('q_4 = \\frac{c_{23} - c_{32}}{4q_1} = \\frac{0 - 0}{4} = 0')},
    ${tex('q_2 = \\frac{c_{12} + c_{21}}{4q_1} = 0')}, ${tex('q_3 = \\frac{c_{31} + c_{13}}{4q_1} = 0')}.`,
    `Набор 2: ${tex('q_4 = \\frac{c_{23} - c_{32}}{4q_1} = \\frac{0 - 0}{4} = 0')},
    ${tex('q_2 = \\frac{c_{12} + c_{21}}{4q_1} = 0')}, ${tex('q_3 = \\frac{c_{31} + c_{13}}{4q_1} = 0')}.`,
  )}

  ${step(6, 'Normalise and verify', 'Нормализирайте и проверете')}
  ${prose(
    `For an exact rotation the result already has ${tex('|q| = 1')} up to rounding; dividing by ${tex('|q|')} removes the
    rounding, and for a matrix that is not quite a rotation it is the minimum repair (section 04). The check is to put
    ${tex('q')} back into eq. (4) and compare with ${tex('C')}.`,
    `За точно завъртане резултатът вече има ${tex('|q| = 1')} до закръгляне; делението на ${tex('|q|')} премахва
    закръглянето, а за матрица, която не е съвсем завъртане, е минималната поправка (раздел 04). Проверката е
    ${tex('q')} да се постави обратно в ур. (4) и да се сравни с ${tex('C')}.`,
  )}
  ${example(
    `${tex('q = (1, 0, 0, 0)')}, ${tex('|q| = 1')}. Eq. (4): ${tex('c_{11} = q_4^2 + q_1^2 - q_2^2 - q_3^2 = 1')},
    ${tex('c_{22} = c_{33} = -1')}, all off-diagonal elements 0: the original ${tex('C')}.`,
    `${tex('q = (1, 0, 0, 0)')}, ${tex('|q| = 1')}. Ур. (4): ${tex('c_{11} = q_4^2 + q_1^2 - q_2^2 - q_3^2 = 1')},
    ${tex('c_{22} = c_{33} = -1')}, всички извъндиагонални елементи са 0: първоначалната ${tex('C')}.`,
  )}
  <div class="extras-stack">
    ${workedPanel()}
    ${derivationPanel()}
  </div>

  ${sub('a-rules', '', 'Three rules for choosing the pivot', 'Три правила за избор на опорния компонент')}
  ${prose(
    `Step 3 needs a rule. In the running example all three rules below pick ${tex('q_1')}; they differ on other
    rotations, in how much they check and in how small a pivot they accept.`,
    `Стъпка 3 има нужда от правило. В примера и трите правила по-долу избират ${tex('q_1')}; те се различават при други
    завъртания — по това колко проверяват и колко малък опорен компонент приемат.`,
  )}
  ${rulesCards()}

  ${sub('a-same', '', 'Max value and Shepperd choose the same pivot', 'Максималната стойност и Шепърд избират един и същ опорен компонент')}
  ${prose(
    `Shepperd's tests compare diagonal elements, but each comparison is a comparison of two candidates in disguise.
    Subtracting eqs. (6)–(9):`,
    `Проверките на Шепърд сравняват диагонални елементи, но всяко сравнение всъщност сравнява два кандидата.
    Изваждане на ур. (6)–(9):`,
  )}
  <div class="eq-block">${dtex('\\begin{aligned} 4q_4^2 - 4q_1^2 &= 2(c_{22} + c_{33}) = 2\\,(\\operatorname{Tr} C - c_{11}) \\\\ 4q_1^2 - 4q_2^2 &= 2\\,(c_{11} - c_{22}) \\\\ 4q_2^2 - 4q_3^2 &= 2\\,(c_{22} - c_{33}) \\end{aligned}')}</div>
  ${prose(
    `So "${tex('\\operatorname{Tr} C > c_{11}')}" is exactly "${tex('4q_4^2 > 4q_1^2')}", and so on: Shepperd finds the
    largest candidate with comparisons only, without computing the candidates. This holds for any matrix, since both
    rules read only the diagonal. The two differ only on exact ties: max value keeps the first of equal candidates, while
    Shepperd's strict tests move on to a later set. Both choices are equally good pivots. After the selection, all three
    rules on this site use the same equations (step 5), so whenever they pick the same set they return the same
    quaternion. The rules differ only in the work spent choosing.`,
    `Така „${tex('\\operatorname{Tr} C > c_{11}')}“ е точно „${tex('4q_4^2 > 4q_1^2')}“ и т.н.: Шепърд намира
    най-големия кандидат само със сравнения, без да изчислява кандидатите. Това важи за всяка матрица, защото и двете
    правила четат само диагонала. Двете се различават само при точно равенство: максималната стойност запазва първия от
    равните кандидати, а строгите проверки на Шепърд преминават към по-късен набор. И двата избора са еднакво добри.
    След избора и трите правила в сайта използват едни и същи уравнения (стъпка 5), така че когато изберат един и същ
    набор, връщат един и същ кватернион. Правилата се различават само по работата, вложена в избора.`,
  )}

  ${sub('a-compare', '', 'The three rules at a glance', 'Трите правила накратко')}
  <div id="comparison"></div>`;
}

/** The three selection rules with pseudocode and the real code. */
function rulesCards(): string {
  return `
  <div class="grid-3">
    <article class="card algo" data-method="max">
      <h4>${L('Max value', 'Максимална стойност')}</h4>
      <p class="algo__src">${L('The direct approach', 'Прекият подход')}</p>
<pre class="pseudo"><span class="cm"># evaluate all four candidates</span>
T = [4q₄², 4q₁², 4q₂², 4q₃²]
<span class="kw">use</span> the set with the largest T</pre>
      ${algoNote(
        `Always picks the largest pivot, so ${tex('|q_\\text{pivot}| \\ge \\tfrac12')}. Costs four sums and three comparisons.`,
        `Винаги избира най-големия опорен компонент, така че ${tex('|q_\\text{pivot}| \\ge \\tfrac12')}. Струва четири събирания и три сравнения.`,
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
        'Only comparisons of diagonal elements, one to three tests. Picks the same set as max value (below).',
        'Само сравнения на диагонални елементи, от една до три проверки. Избира същия набор като максималната стойност (по-долу).',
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
  error</pre>
      ${algoNote(
        `Takes the <em>first</em> candidate above ${tex('k')}, not the largest, so ${tex('|q_\\text{pivot}| > \\sqrt{k}/2')}. Usually stops at the first test.`,
        `Взема <em>първия</em> кандидат над ${tex('k')}, а не най-големия, така че ${tex('|q_\\text{pivot}| > \\sqrt{k}/2')}. Обикновено спира на първата проверка.`,
      )}
      ${codeOf('selectNorm')}
    </article>
  </div>`;
}

const algoNote = (en: string, bg: string) =>
  `<p class="muted" style="font-size:.85rem;margin-top:.75rem">${L(en, bg)}</p>`;

/* ------------------------------------------------------------------ */
/* 04: the pivot guarantees (Selection and cost) and the method panels  */
/* ------------------------------------------------------------------ */

function renderGuarantees(): string {
  return `
  <div class="guarantees">
    <div class="guarantee-box" data-method="max">
      <p class="guarantee-box__who"><span class="swatch" data-method="max"></span><span class="swatch" data-method="shepperd"></span>${L('Max value and Shepperd', 'Максимална стойност и Шепърд')}</p>
      ${dtex('|q_\\text{pivot}| \\ge \\tfrac12')}
      <p class="muted">${L(
        'The four candidates sum to 4, so the largest is at least 1.',
        'Сборът на четирите кандидата е 4, така че най-големият е поне 1.',
      )}</p>
    </div>
    <div class="guarantee-box" data-method="norm">
      <p class="guarantee-box__who"><span class="swatch" data-method="norm"></span>${L('Norm constraint', 'Ограничение по норма')}</p>
      ${dtex('|q_\\text{pivot}| > \\tfrac{\\sqrt{k}}{2}')}
      <p class="muted">${L(
        `It accepts the first candidate above ${tex('k')}: 0.25 for ${tex('k = 0.25')}. For ${tex('k < 1')} some candidate is always above ${tex('k')}, so the error branch never runs.`,
        `То приема първия кандидат над ${tex('k')}: 0.25 при ${tex('k = 0.25')}. При ${tex('k < 1')} винаги има кандидат над ${tex('k')}, така че клонът „грешка“ никога не се изпълнява.`,
      )}</p>
    </div>
  </div>
  <div class="extras-stack">${guaranteesPanel()}${sharesPanel()}</div>`;
}

function renderMethodPanels(): string {
  return `${haarPanel()}${pythonPanel()}`;
}

/** Re-render a container, keeping which panels were open. */
function rerender(el: HTMLElement, html: string): void {
  const open = [...el.querySelectorAll('details')].map((d) => d.open);
  el.innerHTML = html;
  el.querySelectorAll('details').forEach((d, i) => {
    if (open[i] !== undefined) d.open = open[i];
  });
}

const VIEWS: [string, () => string][] = [
  ['#theory-body', renderBackground],
  ['#algorithms-body', renderAlgorithms],
  ['#guarantees', renderGuarantees],
  ['#method-panels', renderMethodPanels],
];

/** Fill sections 01 and 02 and the theory parts of section 04. `afterRender` runs after every render. */
export function mountTheory(afterRender: () => void = () => {}): void {
  for (const [sel, fn] of VIEWS) $(sel).innerHTML = fn();
  wireCalculator();
  afterRender();
  onLangChange(() => {
    // Keep the calculator's threshold across the re-render.
    const k = (document.getElementById('share-calc-k') as HTMLInputElement | null)?.value;
    for (const [sel, fn] of VIEWS) rerender($(sel), fn());
    const input = document.getElementById('share-calc-k') as HTMLInputElement | null;
    if (input && k) {
      input.value = k;
      $('#share-calc-out').textContent = Number(k).toFixed(2);
      $('#share-calc-result').innerHTML = calculatorHtml(Number(k));
    }
    wireCalculator();
    afterRender();
  });
}
