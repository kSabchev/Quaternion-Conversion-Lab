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
 * Static content: the problem statement and the theory from
 * Lecture 12, written for this site. Equation numbers follow the lecture.
 */

const pivotOf = { 1: 'q_4', 2: 'q_1', 3: 'q_2', 4: 'q_3' } as const;

const SETS: { set: 1 | 2 | 3 | 4; uses: string; pivot: string; rest: [string, string, string] }[] = [
  {
    set: 1,
    uses: '(18), (22), (23), (24)',
    pivot: 'q_4 = \\tfrac12\\sqrt{1 + c_{11} + c_{22} + c_{33}}',
    rest: [
      'q_1 = \\dfrac{c_{23} - c_{32}}{4q_4}',
      'q_2 = \\dfrac{c_{31} - c_{13}}{4q_4}',
      'q_3 = \\dfrac{c_{12} - c_{21}}{4q_4}',
    ],
  },
  {
    set: 2,
    uses: '(19), (22), (25), (26)',
    pivot: 'q_1 = \\tfrac12\\sqrt{1 + c_{11} - c_{22} - c_{33}}',
    rest: [
      'q_4 = \\dfrac{c_{23} - c_{32}}{4q_1}',
      'q_2 = \\dfrac{c_{12} + c_{21}}{4q_1}',
      'q_3 = \\dfrac{c_{31} + c_{13}}{4q_1}',
    ],
  },
  {
    set: 3,
    uses: '(20), (23), (25), (27)',
    pivot: 'q_2 = \\tfrac12\\sqrt{1 - c_{11} + c_{22} - c_{33}}',
    rest: [
      'q_4 = \\dfrac{c_{31} - c_{13}}{4q_2}',
      'q_1 = \\dfrac{c_{12} + c_{21}}{4q_2}',
      'q_3 = \\dfrac{c_{23} + c_{32}}{4q_2}',
    ],
  },
  {
    set: 4,
    uses: '(21), (24), (26), (27)',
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
      root and three divisions, and dividing by a number near zero is where it can go wrong. The Explorer at the end of the
      page lets you turn a small satellite and watch the four numbers change.</p>`,
      `<p>Всяко завъртане в 3D може да се опише като <em>едно завъртане на ъгъл ${tex('\\theta')} около една ос</em>.
      Кватернионът съхранява точно това в четири числа:</p>
      <ul>
        <li>${tex('q_4 = \\cos(\\theta/2)')} казва <strong>колко</strong> да се завърти: 1 без завъртане, 0 за половин оборот (180°);</li>
        <li>${tex('(q_1, q_2, q_3)')} сочи по <strong>оста</strong>, умножена по ${tex('\\sin(\\theta/2)')}.</li>
      </ul>
      <p>Четирите числа винаги имат дължина 1. Връщането от матрицата 3×3 към тях изисква един корен квадратен и три деления,
      а деленето на число близо до нула е мястото, където нещата могат да се объркат. В раздела „Изследване“ в края на
      страницата можете да завъртите малък спътник и да видите как се променят четирите числа.</p>`,
    ),
    { meta: `1 ${MIN()}` },
  );
}

function conventionPanel(): string {
  return extra(
    'expert',
    L(
      'Matrix convention: passive or active, and the lecture’s example',
      'Конвенция за матрицата: пасивна или активна, и примерът от лекцията',
    ),
    L(
      `<p>${tex('C')} transforms <em>coordinates</em> (a ${term('passive', 'passive')} matrix): ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}
      gives the components of ${tex('\\mathbf{r}')} in a frame rotated by ${tex('q')}. Rotating the vector itself,
      ${tex('q\\,\\mathbf{r}\\,q^{-1}')} as in the lecture's worked example, uses the transpose: ${tex('C^{\\mathsf T}\\mathbf{r}')}.
      The example's ${tex('\\mathbf{p}_1 = (1.5, 1, 2.5)')} rotated by 60° gives
      ${tex("C^{\\mathsf T}\\mathbf{p}_1 = (2.082,\\ 0.633,\\ 2.183) = \\mathbf{p}_1'")}. Both matrices have the same diagonal, so
      the choice of first component is the same for either convention.</p>`,
      `<p>${tex('C')} преобразува <em>координати</em> (${term('passive', 'пасивна')} матрица): ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')}
      дава компонентите на ${tex('\\mathbf{r}')} в система, завъртяна с ${tex('q')}. Завъртането на самия вектор,
      ${tex('q\\,\\mathbf{r}\\,q^{-1}')} както в примера от лекцията, използва транспонираната матрица: ${tex('C^{\\mathsf T}\\mathbf{r}')}.
      Векторът от примера ${tex('\\mathbf{p}_1 = (1.5, 1, 2.5)')}, завъртян на 60°, дава
      ${tex("C^{\\mathsf T}\\mathbf{p}_1 = (2.082,\\ 0.633,\\ 2.183) = \\mathbf{p}_1'")}. Двете матрици имат един и същ диагонал,
      затова изборът на първи компонент е еднакъв и при двете конвенции.</p>`,
    ),
  );
}

function derivationPanel(): string {
  return extra(
    'student',
    L('Derivation: from eq. (15) to (17)–(27)', 'Извеждане: от уравнение (15) до (17)–(27)'),
    `<p>${L(
      `Write ${tex('S = q_1^2 + q_2^2 + q_3^2 + q_4^2 = 1')} (eq. 8) and read the diagonal of eq. (15):`,
      `Нека ${tex('S = q_1^2 + q_2^2 + q_3^2 + q_4^2 = 1')} (ур. 8); диагоналът на уравнение (15) е:`,
    )}</p>
    ${dtex('\\begin{aligned} c_{11} &= q_4^2 + q_1^2 - q_2^2 - q_3^2 \\\\ c_{22} &= q_4^2 - q_1^2 + q_2^2 - q_3^2 \\\\ c_{33} &= q_4^2 - q_1^2 - q_2^2 + q_3^2 \\end{aligned}')}
    <p>${L(
      `<strong>Trace, eqs. (17) and (18).</strong> Add the three: ${tex('q_4^2')} appears with + three times, every other
      square once with + and twice with −:`,
      `<strong>Следа, ур. (17) и (18).</strong> Съберете трите: ${tex('q_4^2')} се появява три пъти с +, а всеки друг
      квадрат веднъж с + и два пъти с −:`,
    )}</p>
    ${dtex('\\begin{aligned} c_{11} + c_{22} + c_{33} &= 3q_4^2 - (q_1^2 + q_2^2 + q_3^2) \\\\ &= 4q_4^2 - S = 4q_4^2 - 1 \\end{aligned}')}
    <p>${L(
      `<strong>Eq. (19).</strong> Keep ${tex('c_{11}')} and subtract the other two. Now ${tex('q_1^2')} gets + three times:`,
      `<strong>Ур. (19).</strong> Запазете ${tex('c_{11}')} и извадете другите два. Сега ${tex('q_1^2')} получава + три пъти:`,
    )}</p>
    ${dtex('\\begin{aligned} c_{11} - c_{22} - c_{33} &= 3q_1^2 - (q_2^2 + q_3^2 + q_4^2) = 4q_1^2 - 1 \\\\ \\Rightarrow\\; 4q_1^2 &= 1 + c_{11} - c_{22} - c_{33} \\end{aligned}')}
    <p>${L(
      `Eqs. (20) and (21) follow in the same way, keeping ${tex('c_{22}')} or ${tex('c_{33}')}.`,
      `Ур. (20) и (21) следват по същия начин, като се запазва ${tex('c_{22}')} или ${tex('c_{33}')}.`,
    )}</p>
    <p>${L(
      '<strong>Eqs. (22)–(27).</strong> Each off-diagonal pair has the same product once with + and once with −:',
      '<strong>Ур. (22)–(27).</strong> Всяка извъндиагонална двойка съдържа едно и също произведение веднъж с + и веднъж с −:',
    )}</p>
    ${dtex('\\begin{aligned} c_{23} - c_{32} &= 2(q_2q_3 + q_4q_1) - 2(q_2q_3 - q_4q_1) = 4q_4q_1 \\\\ c_{12} + c_{21} &= 2(q_1q_2 + q_4q_3) + 2(q_1q_2 - q_4q_3) = 4q_1q_2 \\end{aligned}')}
    <p>${L(
      `The difference of a pair isolates a product with ${tex('q_4')} (22)–(24); the sum isolates a product without it
      (25)–(27). Every equation set divides three of these by ${tex('4\\times')} its pivot.`,
      `Разликата в двойката отделя произведение с ${tex('q_4')} (22)–(24); сборът отделя произведение без него (25)–(27).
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
          `Adding eqs. (18)–(21) gives ${tex('4q_4^2 + 4q_1^2 + 4q_2^2 + 4q_3^2 = 4')}. Four numbers that sum to 4 cannot all
          be below 1, so the largest is at least 1:`,
          `Събирането на ур. (18)–(21) дава ${tex('4q_4^2 + 4q_1^2 + 4q_2^2 + 4q_3^2 = 4')}. Четири числа със сбор 4 не могат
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
      ${tex('1/q_\\text{pivot}^2')} (see the accuracy chart under Insights). A pivot of at least 0.5 or 0.25 therefore costs at
      most a factor of about 4 or 16 over the best case: still at machine precision. Always starting from ${tex('q_4')} has no
      such floor. The guarantee also explains the shares: max value and Shepperd must find the <em>largest</em> component,
      which by symmetry is each one 25 % of the time; the norm constraint accepts ${tex('q_4')} whenever ${tex('|q_4| > 0.25')},
      which happens 68.5 % of the time.`,
      `<strong>Връзка с резултатите.</strong> Грешката от закръгляне при преобразуването расте приблизително като
      ${tex('1/q_\\text{pivot}^2')} (вижте графиката за точността в „Изводи“). Опорен компонент поне 0.5 или 0.25 струва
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
      'The Results section tests the simulated shares against these formulas (χ² test), and the k-sweep chart under Insights compares all four for every k.',
      'Разделът „Резултати“ проверява симулираните дялове спрямо тези формули (χ² тест), а графиката по k в „Изводи“ сравнява и четирите за всяко k.',
    )}</p>`,
    { meta: L('interactive', 'интерактивно') },
  );
}

const f5 = (x: number) => x.toFixed(5);

function workedPanel(): string {
  // Lecture 12, example calculation: 60° about r = (0.627507, 0.439385, 0.642788).
  // The lecture rounds q to 6 digits (|q| = 1.00002), so normalise it first.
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
    L('Worked example: the lecture’s 60° rotation, by hand', 'Решен пример: завъртането на 60° от лекцията, на ръка'),
    `<ol class="worked__steps">
      <li><p>${L(
        `<strong>The rotation.</strong> The lecture rotates by ${tex('\\theta = 60^\\circ')} about
        ${tex('\\mathbf{r} = (0.627507,\\ 0.439385,\\ 0.642788)')}, so eq. (5) gives
        ${tex('q = 0.86605 + 0.313754\\,i + 0.219693\\,j + 0.321394\\,k')}. Its values are rounded to 6 digits
        (${tex(`|q| = ${n.toFixed(5)}`)}), so we first divide by ${tex('|q|')}. Eq. (15) then gives`,
        `<strong>Завъртането.</strong> В лекцията завъртането е на ${tex('\\theta = 60^\\circ')} около
        ${tex('\\mathbf{r} = (0.627507,\\ 0.439385,\\ 0.642788)')}, така че ур. (5) дава
        ${tex('q = 0.86605 + 0.313754\\,i + 0.219693\\,j + 0.321394\\,k')}. Стойностите са закръглени до 6 цифри
        (${tex(`|q| = ${n.toFixed(5)}`)}), затова първо делим на ${tex('|q|')}. Тогава ур. (15) дава`,
      )}</p>
        ${dtex(mat)}
        <p class="muted">${L(
          `Pretend we only have ${tex('C')} and must recover ${tex('q')}.`,
          `Да приемем, че имаме само ${tex('C')} и трябва да възстановим ${tex('q')}.`,
        )}</p></li>
      <li><p><strong>${L('The four diagonal terms, eqs. (18)–(21).', 'Четирите диагонални члена, ур. (18)–(21).')}</strong></p>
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
        `<strong>Check.</strong> The result equals the normalised lecture quaternion, and
        ${tex(`|q| = ${quatNorm([q1, q2, q3, q4]).toFixed(5)}`)}. Try the same rotation in the Explorer with the
        axis-and-angle controls, or type the matrix into the grid.`,
        `<strong>Проверка.</strong> Резултатът съвпада с нормализирания кватернион от лекцията и
        ${tex(`|q| = ${quatNorm([q1, q2, q3, q4]).toFixed(5)}`)}. Опитайте същото завъртане в „Изследване“ с контролите за
        ос и ъгъл или въведете матрицата в таблицата.`,
      )}</p></li>
    </ol>`,
    { meta: `5 ${MIN()}` },
  );
}

function pythonPanel(): string {
  const code = `import numpy as np
from scipy.spatial.transform import Rotation

N = 1_000_000
C = Rotation.random(N, random_state=12345).as_matrix().transpose(0, 2, 1)  # eq. (15) is passive: C = active.T
d = np.stack([C[:, 0, 0], C[:, 1, 1], C[:, 2, 2]], axis=1)
T = np.stack([1 + d.sum(1),                          # 4 q4²  (18)
              1 + d[:, 0] - d[:, 1] - d[:, 2],       # 4 q1²  (19)
              1 - d[:, 0] + d[:, 1] - d[:, 2],       # 4 q2²  (20)
              1 - d[:, 0] - d[:, 1] + d[:, 2]], 1)   # 4 q3²  (21)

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
      eq. (15), and a seeded generator (sfc32) makes every run repeatable.`,
      `„Равномерно случайно“ означава разпределено според ${term('haar', 'мярката на Хаар')} върху групата на завъртанията
      SO(3): разпределението, което не се променя, когато всяка извадка се завърти с едно и също фиксирано завъртане. За
      единичните кватерниони това е равномерното разпределение върху 3-сферата ${tex('S^3')}. Изтеглят се четири независими
      стандартни нормални числа и се нормализират. Съвместната им плътност зависи само от дължината на вектора, така че
      посоката е равномерна върху ${tex('S^3')}. ${tex('\\texttt{Rotation.random()}')} в SciPy използва същата конструкция.
      Всеки кватернион след това се превръща в матрица с ур. (15), а генератор с начално число (sfc32) прави всяко пускане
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
        <li><strong>Scalar first or last?</strong> The lecture and SciPy store ${tex('q')} scalar-last, ${tex('(q_1, q_2, q_3, q_4)')}.
          So do Unity and ROS messages, as ${tex('(x, y, z, w)')}. Eigen's constructor, MATLAB and many papers put the scalar
          first, ${tex('(w, x, y, z)')}. Mixing the two gives a valid-looking but wrong rotation.</li>
        <li><strong>Passive or active matrix?</strong> Eq. (15) is passive: it changes coordinates. Rotating a vector uses its
          transpose. SciPy's ${tex('\\texttt{as\\_matrix()}')} returns the active one. The diagonal is the same, so the choice
          of pivot does not change, but the recovered ${tex('q')} is conjugated if you mix them.</li>
        <li><strong>Ties are not rare in practice.</strong> For random rotations they have probability zero, but sensor
          mounting matrices are often exact 90° rotations, which tie exactly. Max value and Shepperd then pick different sets:
          both quaternions are correct, but two implementations compared in a regression test will disagree.</li>
        <li><strong>The ${tex('tmp/4')} misprint.</strong> Algorithm 2's slide computes the pivot as ${tex('tmp/4')}. With
          ${tex('tmp = 4q^2')} that gives ${tex('q^2')}, not ${tex('q')}. The pivot is ${tex('\\sqrt{tmp}/2')}.</li>
        <li><strong>Element ${tex('c_{23}')}.</strong> The slide's eq. (15) prints ${tex('2q_3q_1 + 2q_4q_1')}; it must be
          ${tex('2(q_2q_3 + q_4q_1)')}, or eqs. (22) and (27) do not hold.</li>
      </ul>`,
      `<ul class="pitfalls">
        <li><strong>Скаларът първи или последен?</strong> Лекцията и SciPy пазят ${tex('q')} със скалара накрая,
          ${tex('(q_1, q_2, q_3, q_4)')}. Така правят и Unity и съобщенията в ROS, като ${tex('(x, y, z, w)')}. Конструкторът
          на Eigen, MATLAB и много статии слагат скалара първи, ${tex('(w, x, y, z)')}. Смесването на двете дава завъртане,
          което изглежда валидно, но е грешно.</li>
        <li><strong>Пасивна или активна матрица?</strong> Ур. (15) е пасивна: тя сменя координатите. Завъртането на вектор
          използва транспонираната ѝ. ${tex('\\texttt{as\\_matrix()}')} в SciPy връща активната. Диагоналът е същият, така че
          изборът на опорен компонент не се променя, но възстановеният ${tex('q')} е спрегнат, ако двете се смесят.</li>
        <li><strong>Равенствата не са редки на практика.</strong> При случайни завъртания имат вероятност нула, но матриците
          за монтаж на сензори често са точни завъртания на 90°, които дават точно равенство. Тогава максималната стойност и
          Шепърд избират различни набори: и двата кватерниона са верни, но две реализации, сравнявани в регресионен тест,
          ще се различават.</li>
        <li><strong>Печатната грешка ${tex('tmp/4')}.</strong> На слайда алгоритъм 2 изчислява опорния компонент като
          ${tex('tmp/4')}. При ${tex('tmp = 4q^2')} това дава ${tex('q^2')}, а не ${tex('q')}. Опорният компонент е
          ${tex('\\sqrt{tmp}/2')}.</li>
        <li><strong>Елементът ${tex('c_{23}')}.</strong> На слайда ур. (15) дава ${tex('2q_3q_1 + 2q_4q_1')}; трябва да е
          ${tex('2(q_2q_3 + q_4q_1)')}, иначе ур. (22) и (27) не са изпълнени.</li>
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

function eqRow(latex: string, num: string): string {
  return `<div class="eq-row">${dtex(latex)}<span class="eq-num">(${num})</span></div>`;
}

function renderProblem(): string {
  return `
  <div class="grid-2" style="margin-top:0">
    <div class="prose">
      <p>${L(
        `A rotation can be stored as a 3×3 ${term('dcm', 'direction cosine matrix (DCM)')} ${tex('C')} or as a unit ${term('quaternion', 'quaternion')} ${tex('q')}. Going from ${tex('q')} to ${tex('C')} is direct: eq. (15). Going back is not.`,
        `Завъртането може да се запише като ${term('dcm', 'матрица на направляващите косинуси (DCM)')} ${tex('C')} с размер 3×3 или като единичен ${term('quaternion', 'кватернион')} ${tex('q')}. Преходът от ${tex('q')} към ${tex('C')} е пряк: уравнение (15). Обратният не е.`,
      )}</p>
      <p>${L(
        `The diagonal of ${tex('C')} gives the <em>squares</em> of the quaternion components, so their signs are lost. The off-diagonal elements give <em>products</em> of pairs of components. The standard approach:`,
        `Диагоналът на ${tex('C')} дава <em>квадратите</em> на компонентите на кватерниона, така че знаците им се губят. Извъндиагоналните елементи дават <em>произведения</em> на двойки компоненти. Стандартният подход:`,
      )}</p>
      <ol>
        <li>${L(
          `pick one component (the ${term('pivot', '<strong>pivot</strong>')}) and take it from its square root;`,
          `избира се един компонент (${term('pivot', '<strong>опорният</strong>')}) и се изчислява чрез корен квадратен;`,
        )}</li>
        <li>${L(
          `get the other three by dividing off-diagonal combinations by ${tex('4\\times')} the pivot.`,
          `другите три се получават, като извъндиагонални комбинации се разделят на ${tex('4\\times')} опорния компонент.`,
        )}</li>
      </ol>
      <p>${L(
        `If the pivot is close to zero, that division magnifies rounding errors. For a 180° rotation, ${tex('q_4 = \\cos 90^\\circ = 0')}, so starting from ${tex('q_4')} fails completely. There are four ways to start, the four ${term('eqset', 'equation sets')}. <strong>Which component to pick first</strong> is the question this lab answers.`,
        `Ако опорният компонент е близо до нула, това делене усилва грешките от закръгляне. При завъртане на 180° ${tex('q_4 = \\cos 90^\\circ = 0')}, така че започването от ${tex('q_4')} се проваля напълно. Има четири възможни начала, четирите ${term('eqset', 'набора уравнения')}. <strong>Кой компонент да се избере първи</strong> е въпросът, на който отговаря тази лаборатория.`,
      )}</p>
      <div class="note">
        <span class="note__icon">±</span>
        <p>${L(
          `${tex('q')} and ${tex('-q')} describe the same rotation. Every DCM has two valid quaternions, so taking the pivot positive is always allowed.`,
          `${tex('q')} и ${tex('-q')} описват едно и също завъртане. Всяка матрица има два валидни кватерниона, затова опорният компонент винаги може да се вземе положителен.`,
        )}</p>
      </div>
    </div>
    <article class="card objective">
      <h3>${L('What the lab measures', 'Какво измерва лабораторията')}</h3>
      <p>${L(
        'Three rules for choosing the pivot run on the same <strong>1,000,000 uniformly random rotation matrices</strong>:',
        'Три правила за избор на опорния компонент се прилагат върху едни и същи <strong>1 000 000 равномерно случайни матрици на завъртане</strong>:',
      )}</p>
      <ul>
        <li>${L(
          '<strong>max value</strong>: take the largest of the four squared terms;',
          '<strong>максимална стойност</strong>: взема се най-големият от четирите квадратни члена;',
        )}</li>
        <li>${L(
          "<strong>Shepperd's selection</strong> (Algorithm 1): decide from comparisons of the diagonal alone;",
          '<strong>изборът на Шепърд</strong> (алгоритъм 1): решава само чрез сравнения на диагонала;',
        )}</li>
        <li>${L(
          `<strong>norm constraint</strong> (Algorithm 2): take the first term above a threshold, here ${tex('k = 0.25')}.`,
          `<strong>ограничение по норма</strong> (алгоритъм 2): взема се първият член над прага, тук ${tex('k = 0.25')}.`,
        )}</li>
      </ul>
      <p>${L(
        'For each rule you get <strong>how often each component is picked first</strong> and <strong>how long the choice and the full conversion take</strong>. Insights then shows what each rule costs in accuracy.',
        'За всяко правило получавате <strong>колко често всеки компонент се избира първи</strong> и <strong>колко време отнемат изборът и цялото преобразуване</strong>. В „Изводи“ се вижда и каква точност дава всяко правило.',
      )}</p>
      <p class="muted" style="font-size:.85rem;margin:0">${L(
        "The rotations are drawn in your browser the same way as SciPy's <code>Rotation.random()</code>; see Theory.",
        'Завъртанията се генерират в браузъра по същия начин като <code>Rotation.random()</code> в SciPy; вижте „Теория“.',
      )}</p>
    </article>
  </div>`;
}

const algoNote = (en: string, bg: string) =>
  `<p class="muted" style="font-size:.85rem;margin-top:.75rem">${L(en, bg)}</p>`;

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
  <div class="prose">
    <h3 class="subhead" style="margin-top:0">${L('Quaternions', 'Кватерниони')}</h3>
  </div>
  ${plainWordsPanel()}
  <div class="prose">
    <p>${L(
      `A rotation by angle ${tex('\\theta')} about the unit axis ${tex('\\mathbf{r} = (x_0, y_0, z_0)')} is the quaternion`,
      `Завъртане на ъгъл ${tex('\\theta')} около единичната ос ${tex('\\mathbf{r} = (x_0, y_0, z_0)')} е кватернионът`,
    )}</p>
  </div>
  <div class="eq-block">
    ${eqRow('q = \\cos\\tfrac{\\theta}{2} + \\sin\\tfrac{\\theta}{2}\\,(x_0 i + y_0 j + z_0 k)', '5')}
    ${eqRow('q = q_4 + q_1 i + q_2 j + q_3 k', '7')}
    ${eqRow('q_1^2 + q_2^2 + q_3^2 + q_4^2 = 1, \\qquad i^2 = j^2 = k^2 = ijk = -1', '8')}
  </div>
  <div class="prose">
    <p>${L(
      `${tex('q_4')} is the ${term('scalar', 'scalar part')}: it sets the angle. ${tex('(q_1, q_2, q_3)')} is the vector part: it sets the
      axis. The quaternion corresponds to the ${term('dcm', 'direction cosine matrix')}`,
      `${tex('q_4')} е ${term('scalar', 'скаларната част')}: тя задава ъгъла. ${tex('(q_1, q_2, q_3)')} е векторната част: тя задава
      оста. На кватерниона съответства ${term('dcm', 'матрицата на направляващите косинуси')}`,
    )}</p>
  </div>
  <div class="eq-block">${eqRow(dcm, '15')}</div>
  ${conventionPanel()}

  <h3 class="subhead">${L('From DCM back to quaternion', 'От матрицата обратно към кватерниона')}</h3>
  <div class="prose">
    <p>${L(
      `The ${term('trace', 'trace')} of ${tex('C')} (the sum of its diagonal) depends only on ${tex('q_4')}:`,
      `${term('trace', 'Следата')} на ${tex('C')} (сборът на диагонала ѝ) зависи само от ${tex('q_4')}:`,
    )}</p>
  </div>
  <div class="eq-block">${eqRow('\\operatorname{Tr}(C) = c_{11} + c_{22} + c_{33} = 3q_4^2 - (q_1^2 + q_2^2 + q_3^2) = 4q_4^2 - 1', '17')}</div>
  <div class="prose">
    <p>${L(
      "Adding and subtracting the diagonal elements in the other three useful ways isolates each component's square:",
      'Събирането и изваждането на диагоналните елементи по другите три полезни начина отделя квадрата на всеки компонент:',
    )}</p>
  </div>
  <div class="eq-block eq-grid">
    ${eqRow('4q_4^2 = 1 + c_{11} + c_{22} + c_{33}', '18')}
    ${eqRow('4q_1^2 = 1 + c_{11} - c_{22} - c_{33}', '19')}
    ${eqRow('4q_2^2 = 1 - c_{11} + c_{22} - c_{33}', '20')}
    ${eqRow('4q_3^2 = 1 - c_{11} - c_{22} + c_{33}', '21')}
  </div>
  <div class="prose">
    <p>${L(
      `Pairing ${tex('c_{mn}')} with ${tex('c_{nm}')} gives six products of two components:`,
      `Съчетаването на ${tex('c_{mn}')} с ${tex('c_{nm}')} дава шест произведения на по два компонента:`,
    )}</p>
  </div>
  <div class="eq-block eq-grid">
    ${eqRow('4q_4q_1 = c_{23} - c_{32}', '22')}
    ${eqRow('4q_1q_2 = c_{12} + c_{21}', '25')}
    ${eqRow('4q_4q_2 = c_{31} - c_{13}', '23')}
    ${eqRow('4q_1q_3 = c_{31} + c_{13}', '26')}
    ${eqRow('4q_4q_3 = c_{12} - c_{21}', '24')}
    ${eqRow('4q_2q_3 = c_{23} + c_{32}', '27')}
  </div>
  ${derivationPanel()}

  <h3 class="subhead">${L('The four equation sets', 'Четирите набора уравнения')}</h3>
  <div class="prose"><p>${L(
    `Pick one ${term('pivot', 'pivot')} from (18)–(21); the other three follow from three of (22)–(27).
    The colors below are used for the equation sets throughout the site.`,
    `Изберете един ${term('pivot', 'опорен компонент')} от (18)–(21); другите три следват от три от (22)–(27).
    Цветовете по-долу обозначават наборите уравнения в целия сайт.`,
  )}</p></div>
  <div class="grid-4">${setCards}</div>

  <h3 class="subhead">${L('Three ways to choose the pivot', 'Три начина за избор на опорния компонент')}</h3>
  <div class="prose"><p>${L(
    `Every equation set fails when its pivot approaches zero. These are the three selection
    rules this lab compares. The colors are used for the methods throughout the site.`,
    `Всеки набор уравнения се проваля, когато опорният му компонент клони към нула. Това са трите правила за избор,
    които сравнява лабораторията. Цветовете обозначават методите в целия сайт.`,
  )}</p></div>
  <div class="grid-3">
    <article class="card algo" data-method="max">
      <h4>${L('Max value', 'Максимална стойност')}</h4>
      <p class="algo__src">${L('The direct approach', 'Прекият подход')}</p>
<pre class="pseudo"><span class="cm"># evaluate all four of (18)–(21)</span>
T = [4q₄², 4q₁², 4q₂², 4q₃²]
<span class="kw">use</span> the set with the largest T</pre>
      ${algoNote(
        `Always picks the largest pivot, so ${tex('4q^2 \\ge 1')}. Costs four sums and three comparisons.`,
        `Винаги избира най-големия опорен компонент, така че ${tex('4q^2 \\ge 1')}. Струва четири събирания и три сравнения.`,
      )}
      ${codeOf('selectMax')}
    </article>
    <article class="card algo" data-method="shepperd">
      <h4>${L("Algorithm 1: Shepperd's selection", 'Алгоритъм 1: изборът на Шепърд')}</h4>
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
        'Uses only comparisons of the diagonal elements. It always picks the same set as max value: <a href="#insight-shepperd">see the proof under Insights</a>.',
        'Използва само сравнения на диагоналните елементи. Винаги избира същия набор като максималната стойност: <a href="#insight-shepperd">вижте доказателството в „Изводи“</a>.',
      )}
      ${codeOf('selectShepperd')}
    </article>
    <article class="card algo" data-method="norm">
      <h4>${L('Algorithm 2: Norm constraint', 'Алгоритъм 2: ограничение по норма')}</h4>
      <p class="algo__src">${L('Shuster &amp; Natanson (1993)', 'Шустър и Натансън (1993)')}</p>
<pre class="pseudo"><span class="cm"># k usually between 0.25 and 1.0</span>
<span class="cm"># 4q² terms from (18)–(21)</span>
<span class="kw">if</span>      4q₄² > k : <span class="kw">use</span> set 1
<span class="kw">else if</span> 4q₁² > k : <span class="kw">use</span> set 2
<span class="kw">else if</span> 4q₂² > k : <span class="kw">use</span> set 3
<span class="kw">else if</span> 4q₃² > k : <span class="kw">use</span> set 4
<span class="kw">else</span>
  error
<span class="cm"># pivot = √(4q²) / 2</span></pre>
      ${algoNote(
        `Takes the <em>first</em> pivot that is large enough, not the largest. The pivot is ${tex('\\sqrt{4q^2}/2 = |q|')}, as in eqs. (18)–(21).`,
        `Взема <em>първия</em> достатъчно голям опорен компонент, а не най-големия. Опорният компонент е ${tex('\\sqrt{4q^2}/2 = |q|')}, както в ур. (18)–(21).`,
      )}
      ${codeOf('selectNorm')}
    </article>
  </div>

  <h3 class="subhead">${L('Go deeper', 'Задълбочете се')}</h3>
  <div class="extras-stack">
    ${guaranteesPanel()}
    ${sharesPanel()}
    ${workedPanel()}
    ${pythonPanel()}
    ${haarPanel()}
    ${pitfallsPanel()}
  </div>

  <aside class="footnotes" aria-labelledby="notation-title">
    <h4 id="notation-title">${L('Notation and corrections', 'Означения и поправки')}</h4>
    <ol>${L(
      `<li>Eq. (15), element ${tex('c_{23}')}: the slide prints ${tex('2q_3q_1 + 2q_4q_1')}. The site uses
        ${tex('2(q_2q_3 + q_4q_1)')}, which is what eqs. (22) and (27) require.</li>
      <li>Algorithm 2: the slide writes the pivot as ${tex('q_4 = tmp/4')}. With ${tex('tmp = 4q_4^2')} from eq. (18) the pivot is
        ${tex('\\sqrt{tmp}/2')}, which the site uses. The pseudocode above writes ${tex('tmp')} as ${tex('4q^2')}.</li>
      <li>Matrix convention: eq. (15) is the coordinate-transformation (passive) matrix, see the note under it.
        SciPy's ${tex('\\texttt{as\\_matrix()}')} returns the active matrix ${tex('C^{\\mathsf T}')} with the scalar last.</li>`,
      `<li>Ур. (15), елемент ${tex('c_{23}')}: на слайда е ${tex('2q_3q_1 + 2q_4q_1')}. Сайтът използва
        ${tex('2(q_2q_3 + q_4q_1)')}, както изискват ур. (22) и (27).</li>
      <li>Алгоритъм 2: на слайда опорният компонент е ${tex('q_4 = tmp/4')}. При ${tex('tmp = 4q_4^2')} от ур. (18) опорният
        компонент е ${tex('\\sqrt{tmp}/2')}, което използва сайтът. Псевдокодът по-горе записва ${tex('tmp')} като ${tex('4q^2')}.</li>
      <li>Конвенция за матрицата: ур. (15) е матрицата на преобразуване на координати (пасивна), вижте бележката под нея.
        ${tex('\\texttt{as\\_matrix()}')} в SciPy връща активната матрица ${tex('C^{\\mathsf T}')} със скалара накрая.</li>`,
    )}</ol>
  </aside>`;
}

export function mountTheory(): void {
  const body = $('#theory-body');
  $('#problem-body').innerHTML = renderProblem();
  body.innerHTML = renderTheory();
  wireCalculator();
  onLangChange(() => {
    $('#problem-body').innerHTML = renderProblem();
    // Keep open panels and the calculator's threshold across the re-render.
    const open = [...body.querySelectorAll('details')].map((d) => d.open);
    const k = (document.getElementById('share-calc-k') as HTMLInputElement | null)?.value;
    body.innerHTML = renderTheory();
    body.querySelectorAll('details').forEach((d, i) => {
      if (open[i] !== undefined) d.open = open[i];
    });
    const input = document.getElementById('share-calc-k') as HTMLInputElement | null;
    if (input && k) {
      input.value = k;
      $('#share-calc-out').textContent = Number(k).toFixed(2);
      $('#share-calc-result').innerHTML = calculatorHtml(Number(k));
    }
    wireCalculator();
  });
}
