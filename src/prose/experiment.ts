import { escapeHtml } from '../util/dom';
import { dtex, tex } from '../util/tex';
import { L } from '../i18n';
import { term } from '../ui/glossary';
import { extra } from '../ui/extra';
import { expectedTests, normConstraintShares } from '../core/theory';
import { REPO } from './markup';

/** The theory parts of section 04: why the shares are what they are, the share calculator and the method panel. */

const pct = (x: number) => (100 * x).toFixed(2) + '\\,\\%';
const setTex = (i: number) => L(`\\text{set ${i}}`, `\\text{набор ${i}}`);

export function calculatorHtml(k: number): string {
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

/** Why the shares are 25 % each and 68.50 % for the norm constraint; the first part of the cost panel. */
export function sharesDerivation(): string {
  const k = 0.25;
  const a = Math.sqrt(k) / 2;
  const [p1, p2, p3, p4] = normConstraintShares(k);
  const inner = (2 / Math.PI) * (a * Math.sqrt(1 - a * a) + Math.asin(a));
  const inPct = `${(100 * inner).toFixed(2)}\\,\\%`;
  return `<h4>${L('Why 25 % each, and where 68.50 % comes from', 'Защо по 25 % и откъде идват 68.50 %')}</h4>
    <p>${L(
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
    <p>${L(
      'The results test the simulated shares against these formulas (χ² test), and the k-sweep chart below compares all four for every k.',
      'Резултатите проверяват симулираните дялове спрямо тези формули (χ² тест), а графиката по k по-долу сравнява и четирите за всяко k.',
    )}</p>`;
}

/** How the experiment is run: the random rotations, the timing protocol and a Python reproduction. */
export function methodPanel(): string {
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
    L(
      'How the experiment is run: random rotations, timing, Python',
      'Как се провежда експериментът: случайни завъртания, измерване, Python',
    ),
    `<h4>${L('Uniformly random rotations', 'Равномерно случайни завъртания')}</h4>
    <p>${L(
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
    )}</p>
    <h4>${L('Timed repetitions', 'Измерени повторения')}</h4>
    <p>${L(`A single timing in the browser is not reliable. The same work on the same matrices can take twice as long from one pass to the next, because of garbage collection, CPU frequency changes and other programs. One measurement could make one method look faster than another by chance.`, `Едно измерване на времето в браузъра не е надеждно. Една и съща работа върху едни и същи матрици може да отнеме двойно повече от едно изпълнение до следващото заради почистване на паметта, промени в честотата на процесора и други програми. Едно измерване би могло случайно да покаже един метод по-бърз от друг.`)}</p>
    <ul>
      <li>${L(`<strong>Median, not mean.</strong> Each method runs several times and the table shows the median, so one slow pass does not distort the result. The min–max range is shown below each time.`, `<strong>Медиана, а не средно.</strong> Всеки метод се изпълнява няколко пъти и таблицата показва медианата, така че едно бавно изпълнение не изкривява резултата. Под всяко време е показан обхватът от най-малкото до най-голямото.`)}</li>
      <li>${L(`<strong>Interleaved order.</strong> Repetitions run max → Shepperd → norm, then again. If the machine slows down during the run, every method is affected equally.`, `<strong>Редуване.</strong> Повторенията вървят макс. стойност → Шепърд → норма и отново. Ако машината се забави по време на измерването, това засяга всички методи еднакво.`)}</li>
      <li>${L(`<strong>Warm-up first.</strong> JavaScript compiles code to fast machine code only after it has run a few times. One untimed pass runs first so the timings measure the algorithms, not the compiler.`, `<strong>Първо загряване.</strong> JavaScript превежда кода в бърз машинен код едва след няколко изпълнения. Едно неизмервано изпълнение върви първо, така че времената измерват алгоритмите, а не компилатора.`)}</li>
    </ul>
    <p class="muted">${L(`Each pass takes only tens of milliseconds, so 5 repetitions add well under a second. Browser timings differ between machines and runs; compare methods within one run.`, `Всяко изпълнение отнема само десетки милисекунди, така че 5 повторения добавят много по-малко от секунда. Времената в браузъра се различават между машини и пускания; сравнявайте методите в рамките на едно пускане.`)}</p>
    <h4>${L('Reproduce it in Python (SciPy)', 'Възпроизведете го на Python (SciPy)')}</h4>
    <p>${L(
      `The same experiment in a few lines of NumPy. The full reference, with timings and a statistical comparison against a
      CSV exported from this site, is <a href="${REPO}/python/reference.py" target="_blank" rel="noopener">python/reference.py</a>.`,
      `Същият експеримент в няколко реда NumPy. Пълният вариант, с измерване на времето и статистическо сравнение с CSV
      файл, изтеглен от този сайт, е <a href="${REPO}/python/reference.py" target="_blank" rel="noopener">python/reference.py</a>.`,
    )}</p>
    <pre class="code"><code>${escapeHtml(code)}</code></pre>`,
    { id: 'method-panel', meta: L('method', 'метод') },
  );
}
