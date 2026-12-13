import { escapeHtml } from '../util/dom';
import { dtex, tex } from '../util/tex';
import { L } from '../i18n';
import { term } from '../ui/glossary';
import { extra } from '../ui/extra';
// Vite's ?raw import has a default export (the file's text); the import plugin cannot see it.
// oxlint-disable-next-line import/default
import selectorsSource from '../core/selectors.ts?raw';
import { MIN, REPO, eqRow, prose, sub } from './markup';
import { renderBasics } from './background';

/**
 * The rules section: the quaternion and its matrix, the four steps of the conversion, the four equation sets and the
 * three rules that choose one. Equations are numbered (1)-(15) in the order the section shows them.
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

/** The real selector function from src/core/selectors.ts, with its own doc comment only, so pseudocode and code can be compared. */
function codeOf(name: 'selectMax' | 'selectShepperd' | 'selectNorm'): string {
  const m = selectorsSource.match(
    new RegExp(`(?:/\\*\\*(?:(?!\\*/)[^])*\\*/\\n)?export function ${name}\\([^]*?\\n}\\n`),
  );
  return `<pre class="code"><code>${escapeHtml(m ? m[0].trim() : `// ${name} not found`)}</code></pre>`;
}

/** The three selectors as they run on this site, in one panel under the rule cards. */
function codePanel(): string {
  return extra(
    'advanced',
    L('The code behind the three rules', 'Кодът зад трите правила'),
    `<h4>${L('Max value', 'Максимална стойност')}</h4>${codeOf('selectMax')}
    <h4>${L("Shepperd's selection", 'Изборът на Шепърд')}</h4>${codeOf('selectShepperd')}
    <h4>${L('Norm constraint', 'Ограничение по норма')}</h4>${codeOf('selectNorm')}
    <p class="extra__foot"><a href="${REPO}/src/core/selectors.ts" target="_blank" rel="noopener">${L(
      'src/core/selectors.ts on GitHub',
      'src/core/selectors.ts в GitHub',
    )}</a></p>`,
    { meta: 'TypeScript' },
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

/* ------------------------------------------------------------------ */
/* 02 Conversion algorithms                                             */
/* ------------------------------------------------------------------ */

const step = (n: number, en: string, bg: string) =>
  `<h4 class="algo-step"><span class="algo-step__n">${L('Step', 'Стъпка')} ${n}</span>${L(en, bg)}</h4>`;

export function renderAlgorithms(): string {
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
    `The quaternion and its matrix, the four steps that undo the matrix, and the three rules for step 2, where the first
    component is chosen.`,
    `Кватернионът и матрицата му, четирите стъпки, които я „развиват“, и трите правила за стъпка 2, в която се избира
    първият компонент.`,
  )}</p>
  ${renderBasics()}

  ${sub('a-steps', '', 'The conversion in four steps', 'Преобразуването в четири стъпки')}
  <p class="worked-link">${L(
    `<a href="#converter">The converter</a> works these four steps on any matrix, live. It opens on half a turn about x,
    ${tex('q = (1, 0, 0, 0)')}, where ${tex('q_4 = 0')} and always starting from ${tex('q_4')} divides by zero.`,
    `<a href="#converter">Преобразувателят</a> изпълнява тези четири стъпки за всяка матрица, на живо. Отваря се на
    половин оборот около x, ${tex('q = (1, 0, 0, 0)')}, където ${tex('q_4 = 0')} и постоянното започване от
    ${tex('q_4')} дели на нула.`,
  )}</p>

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
  ${prose(
    `Each candidate is four times the square of one component: it says how <em>large</em> that component is, not its sign.
    By eq. (3) the four candidates always sum to 4, so the largest is at least 1 and its component is at least ½ in size.
    A candidate near 0 marks a component near 0.`,
    `Всеки кандидат е четири пъти квадрата на един компонент: той казва колко е <em>голям</em> компонентът, но не и
    знака му. Според ур. (3) сборът на четирите кандидата винаги е 4, така че най-големият е поне 1, а неговият
    компонент е поне ½ по големина. Кандидат близо до 0 означава компонент близо до 0.`,
  )}

  ${step(2, 'Select the pivot and calculate it', 'Изберете опорния компонент и го изчислете')}
  ${prose(
    `The component computed first is the ${term('pivot', 'pivot')}. The other three will be divided by ${tex('4\\times')}
    the pivot, so a pivot near zero divides by almost nothing and magnifies every ${term('roundoff', 'rounding error')}; a
    pivot of exactly zero divides by zero. Choosing the pivot is the whole difference between the methods compared on this
    site. The pivot is then half the square root of its candidate; the sign of the root is free
    (<a href="#f-ambiguity">sign ambiguity</a>), so it is taken positive.`,
    `Компонентът, изчислен първи, е ${term('pivot', 'опорният')}. Другите три ще се делят на ${tex('4\\times')} опорния
    компонент, така че опорен компонент близо до нула дели на почти нищо и усилва всяка
    ${term('roundoff', 'грешка от закръгляне')}, а точно нула означава делене на нула. Изборът на опорния компонент е
    цялата разлика между методите, сравнявани в сайта. След това опорният компонент е половината от корена на неговия
    кандидат; знакът на корена е свободен (<a href="#f-ambiguity">нееднозначност на знака</a>), затова се взема положителен.`,
  )}
  <div class="extras-stack">${smallPivotPanel()}</div>

  ${step(3, 'Calculate the other three components', 'Изчислете другите три компонента')}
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

  ${step(4, 'Normalise and verify', 'Нормализирайте и проверете')}
  ${prose(
    `For an exact rotation the result already has ${tex('|q| = 1')} up to rounding; dividing by ${tex('|q|')} removes the
    rounding, and for a matrix that is not quite a rotation it gives Markley's estimate, close to but not exactly the
    nearest rotation (<a href="#x-imperfect">Imperfect rotation matrices</a>). The check is to put ${tex('q')} back into
    eq. (4) and compare with ${tex('C')}.`,
    `За точно завъртане резултатът вече има ${tex('|q| = 1')} до закръгляне; делението на ${tex('|q|')} премахва
    закръглянето, а за матрица, която не е съвсем завъртане, дава оценката на Маркли, близка до най-близкото завъртане,
    но не точно него (<a href="#x-imperfect">„Неточни матрици на завъртане“</a>). Проверката е ${tex('q')} да се постави
    обратно в ур. (4) и да се сравни с ${tex('C')}.`,
  )}
  <div class="extras-stack">
    ${derivationPanel()}
  </div>

  ${sub('a-rules', '', 'Three rules for choosing the pivot', 'Три правила за избор на опорния компонент')}
  ${prose(
    `Step 2 needs a rule. On half a turn about x all three rules below pick ${tex('q_1')}; they differ on other
    rotations, in how much they check and in how small a pivot they accept.`,
    `Стъпка 2 има нужда от правило. При половин оборот около x и трите правила по-долу избират ${tex('q_1')}; те се различават при други
    завъртания — по това колко проверяват и колко малък опорен компонент приемат.`,
  )}
  ${rulesCards()}
  ${colourKey()}
  <div class="extras-stack">${codePanel()}${samePivotPanel()}</div>`;
}

/** One row of the worked example: what each choice of pivot gives at the same step. */
const pivotRow = (label: string, a: string, b: string) =>
  `<tr><th scope="row">${label}</th><td>${a}</td><td>${b}</td></tr>`;

/** Why the pivot must not be small: a worked example, the error chain, conditioning against stability, and the sign. */
function smallPivotPanel(): string {
  return extra(
    'advanced',
    L('Why the pivot must not be small', 'Защо опорният компонент не бива да е малък'),
    `<h4>${L('A worked example: 179.9° about x on an 8-digit calculator', 'Пример: 179.9° около x с 8-цифрен калкулатор')}</h4>
    <p>${L(
      `For a turn about x, ${tex('c_{11} = 1')}, ${tex('c_{22} = c_{33} = \\cos\\theta = -0.99999848')} and
      ${tex('c_{23} - c_{32} = 2\\sin\\theta = 0.0034906568')}, each to eight digits. The true answer is
      ${tex('q_4 = 0.00087266452')}, ${tex('q_1 = 0.99999962')}.`,
      `При завъртане около x ${tex('c_{11} = 1')}, ${tex('c_{22} = c_{33} = \\cos\\theta = -0.99999848')} и
      ${tex('c_{23} - c_{32} = 2\\sin\\theta = 0.0034906568')}, всяко с осем цифри. Верният отговор е
      ${tex('q_4 = 0.00087266452')}, ${tex('q_1 = 0.99999962')}.`,
    )}</p>
    <div class="table-wrap"><table class="data data--compact worked-pivot">
      <thead><tr><th scope="col"></th><th scope="col">${L('q₄ first (set 1)', 'Първо q₄ (набор 1)')}</th><th scope="col">${L('Largest first (set 2, q₁)', 'Първо най-големият (набор 2, q₁)')}</th></tr></thead>
      <tbody>
        ${pivotRow(L('Candidate', 'Кандидат'), `${tex('1 + c_{11} + c_{22} + c_{33}')}<br>= 0.00000302 <span class="bad">${L('(true 0.0000030462)', '(вярно 0.0000030462)')}</span>`, `${tex('1 + c_{11} - c_{22} - c_{33}')}<br>= 3.9999970`)}
        ${pivotRow(L('Pivot', 'Опорен'), `${tex('q_4')} = 0.00086891 <span class="bad">${L('(0.4 % off)', '(0.4 % грешка)')}</span>`, `${tex('q_1')} = 0.9999996`)}
        ${pivotRow(L('Divided by 4 × pivot', 'Делено на 4 × опорния'), `${tex('q_1')} = 1.0043 <span class="bad">${L('(more than 1: impossible)', '(повече от 1: невъзможно)')}</span>`, `${tex('q_4')} = 0.00087266455`)}
        ${pivotRow(L('Rotation angle', 'Ъгъл на завъртане'), `179.9009° <span class="bad">(0.0009°)</span>`, '179.9000000°')}
      </tbody>
    </table></div>
    <p>${L(
      `Eight digits go in. On the left the sum cancels down to its last three digits, and the division hands that loss to
      everything else. On the right nothing cancels and all eight digits survive.`,
      `Влизат осем цифри. Вляво при събирането се унищожават всички цифри освен последните три, а делението предава
      загубата на всичко останало. Вдясно нищо не се съкращава и всичките осем цифри оцеляват.`,
    )}</p>

    <h4>${L('Three stages of amplification', 'Три стъпки на усилване')}</h4>
    <ol>
      <li>${L(
        `<strong>Cancellation.</strong> Each ${tex('c_{ii}')} carries a rounding error of about the unit roundoff
        ${tex('u')}. The sum ${tex('1 + c_{11} + c_{22} + c_{33} = 4q_4^2')} is tiny, but the errors stay about
        ${tex('u')}, so its relative error is about ${tex('u/(4q_4^2)')}.`,
        `<strong>Съкращаване.</strong> Всеки ${tex('c_{ii}')} носи грешка от закръгляне от порядъка на единицата
        за закръгляне ${tex('u')}. Сумата ${tex('1 + c_{11} + c_{22} + c_{33} = 4q_4^2')} е много малка, но грешките остават около
        ${tex('u')}, така че относителната ѝ грешка е около ${tex('u/(4q_4^2)')}.`,
      )}</li>
      <li>${L(
        `<strong>Square root.</strong> It halves the relative error: ${tex('q_4')} is off by about ${tex('u/(8q_4^2)')} of itself.`,
        `<strong>Квадратен корен.</strong> Той намалява относителната грешка наполовина: относителната грешка на
        ${tex('q_4')} е около ${tex('u/(8q_4^2)')}.`,
      )}</li>
      <li>${L(
        `<strong>Division.</strong> ${tex('q_1, q_2, q_3')} are divided by ${tex('4q_4')} and inherit the same relative
        error. They are close to 1, so their error is about ${tex('u/q_4^2')}: the dashed line on the
        <a href="#x-stability">accuracy chart</a>. Normalising removes the part that only changes the length of
        ${tex('q')}; the error left in the rotation angle is smaller, about ${tex('u/q_4')}.`,
        `<strong>Деление.</strong> ${tex('q_1, q_2, q_3')} се делят на ${tex('4q_4')} и наследяват същата относителна
        грешка. Те са близо до 1, така че грешката им е около ${tex('u/q_4^2')}: пунктирът на
        <a href="#x-stability">графиката на точността</a>. Нормализирането премахва частта, която променя само дължината
        на ${tex('q')}; грешката, която остава в ъгъла на завъртане, е по-малка, около ${tex('u/q_4')}.`,
      )}</li>
    </ol>
    <p>${L(
      `When ${tex('4q_4^2')} falls below about ${tex('u')}, the sum rounds to zero or below and the rotation is lost:
      below ${tex('q_4 \\approx 10^{-4}')} in single precision (within about 0.01° of a half turn) and
      ${tex('q_4 \\approx 10^{-8}')} in double.`,
      `Когато ${tex('4q_4^2')} падне под около ${tex('u')}, сумата се закръгля до нула или под нея и завъртането се
      губи: под ${tex('q_4 \\approx 10^{-4}')} с единична точност (в рамките на около 0.01° от половин оборот) и под
      ${tex('q_4 \\approx 10^{-8}')} с двойна.`,
    )}</p>

    <h4>${L('The problem is well-conditioned; the algorithm is not', 'Задачата е добре обусловена; алгоритъмът — не')}</h4>
    <p>${L(
      `Is the conversion itself sensitive near a half turn? No. A small change in ${tex('C')} changes the true
      ${tex('q')} by about as much everywhere, and the rules that start from the largest component show it: their error
      stays at ${tex('u')} across the whole accuracy chart. The error of ${tex('q_4')} first comes from the order of
      the operations, not from the question asked. In the terms of numerical analysis, the problem is well-conditioned
      and always starting from ${tex('q_4')} is an unstable algorithm for it near half turns.`,
      `Чувствително ли е самото преобразуване близо до половин оборот? Не. Малка промяна в ${tex('C')} променя верния
      ${tex('q')} приблизително толкова навсякъде и правилата, които започват от най-големия компонент, го показват:
      грешката им остава ${tex('u')} по цялата графика на точността. Грешката при започване от ${tex('q_4')} идва от реда
      на действията, а не от поставения въпрос. С термините на числения анализ задачата е добре обусловена, а
      постоянното започване от ${tex('q_4')} е неустойчив алгоритъм за нея близо до половин оборот.`,
    )}</p>

    <h4>${L('Why every single set has such a place', 'Защо всеки отделен набор има такова място')}</h4>
    <p>${L(
      `Each equation set takes its pivot positive, which picks one of ${tex('q')} and ${tex('-q')}. Where the pivot passes
      through zero, that choice jumps from ${tex('q')} to ${tex('-q')}, so the formula cannot be continuous there, and the
      division by the pivot is where it shows. No choice of sign is continuous over all rotations, so every single set
      has such a place: set 1 at the half turns (${tex('q_4 = 0')}), set 2 where ${tex('q_1 = 0')}, and so on. A rule
      therefore has to switch between sets, and the same switch is what makes a sequence of quaternions jump
      (<a href="#x-continuity">Quaternion continuity</a>).`,
      `Всеки набор уравнения взема опорния си компонент положителен, с което избира едно от ${tex('q')} и ${tex('-q')}.
      Където опорният компонент минава през нула, този избор прескача от ${tex('q')} към ${tex('-q')}, така че формулата
      не може да е непрекъсната там, а делението на опорния компонент е мястото, където това се вижда. Никой избор на
      знак не е непрекъснат за всички завъртания, затова всеки отделен набор има такова място: набор 1 при половин
      оборот (${tex('q_4 = 0')}), набор 2 където ${tex('q_1 = 0')} и т.н. Така правилото трябва да сменя наборите и
      същата смяна кара поредица от кватерниони да скача (<a href="#x-continuity">„Непрекъснатост на кватерниона“</a>).`,
    )}</p>`,
    { id: 'a-small', meta: `4 ${MIN()}` },
  );
}

/** Why Shepperd's comparisons find the largest candidate: a short derivation, folded away. */
function samePivotPanel(): string {
  return extra(
    'advanced',
    L(
      'Why max value and Shepperd choose the same pivot',
      'Защо максималната стойност и Шепърд избират един и същ опорен компонент',
    ),
    `${prose(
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
    rules on this site use the same equations (step 3), so whenever they pick the same set they return the same
    quaternion. The rules differ only in the work spent choosing; <a href="#r-compare">Findings</a> compares them
    side by side.`,
    `Така „${tex('\\operatorname{Tr} C > c_{11}')}“ е точно „${tex('4q_4^2 > 4q_1^2')}“ и т.н.: Шепърд намира
    най-големия кандидат само със сравнения, без да изчислява кандидатите. Това важи за всяка матрица, защото и двете
    правила четат само диагонала. Двете се различават само при точно равенство: максималната стойност запазва първия от
    равните кандидати, а строгите проверки на Шепърд преминават към по-късен набор. И двата избора са еднакво добри.
    След избора и трите правила в сайта използват едни и същи уравнения (стъпка 3), така че когато изберат един и същ
    набор, връщат един и същ кватернион. Правилата се различават само по работата, вложена в избора;
    <a href="#r-compare">„Изводи“</a> ги сравнява едно до друго.`,
  )}`,
    { id: 'a-same', meta: `2 ${MIN()}` },
  );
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
        'Only comparisons of diagonal elements, one to three tests.',
        'Само сравнения на диагонални елементи, от една до три проверки.',
      )}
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
    </article>
  </div>`;
}

/** The one place that explains both colour systems: squares are equation sets, circles are selection rules. */
function colourKey(): string {
  const sets = [1, 2, 3, 4].map((i) => `<span class="swatch" data-set="${i}"></span>`).join('');
  const rules = ['max', 'shepperd', 'norm'].map((m) => `<span class="swatch" data-method="${m}"></span>`).join('');
  return `<p class="colour-key" id="colour-key">
    <span><span class="colour-key__sw">${sets}</span>${L(
      'Squares: the four equation sets, i.e. which component is solved first.',
      'Квадрати: четирите набора уравнения, т.е. кой компонент се решава първи.',
    )}</span>
    <span><span class="colour-key__sw">${rules}<span class="swatch swatch--naive"></span></span>${L(
      'Circles: the rules that choose a set (max value, Shepperd, norm constraint) and, in red, always using set 1.',
      'Кръгове: правилата, които избират набор (максимална стойност, Шепърд, ограничение по норма), и в червено — винаги набор 1.',
    )}</span>
  </p>`;
}

const algoNote = (en: string, bg: string) => `<p class="muted algo__note">${L(en, bg)}</p>`;
