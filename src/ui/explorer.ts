import { diagonalTerms, solveSet } from '../core/equations';
import { Rng } from '../core/rng';
import {
  axisAngleToQuat,
  dcmDistance,
  determinant,
  orthogonalityErrorF,
  quatNorm,
  quatSignlessError,
  quatToDcm,
  randomQuaternion,
  yawPitchRoll,
} from '../core/rotation';
import { select, selectMax, trace, type Trace } from '../core/selectors';
import { attitudeAngle } from '../core/noisy';
import { AttitudeView } from './attitude3d';
import { term } from './glossary';
import { METHODS, type Dcm, type EquationSet, type MethodId, type Quat } from '../core/types';
import { $, $$, escapeHtml, tex } from '../util/dom';
import { L, onLangChange } from '../i18n';
import { methodLabel } from './results';
import { fmtNum, fmtSci } from '../util/format';
import { COPY_ICON, conventionChip } from './theory';

/**
 * Section 03: the converter and the algorithm explorer below it share one matrix: the converter edits it,
 * the explorer follows every rule's steps on it.
 */

interface Preset {
  id: string;
  label: () => string;
  note: () => string;
  make: () => { dcm: Dcm; q: Quat | null };
}

const deg = Math.PI / 180;
const fromQ = (q: Quat) => ({ dcm: quatToDcm(q), q });
/** Round values that are within 1e-15 of an integer, so exact ties stay exact. */
const snap = (m: Dcm): Dcm => m.map((v) => (Math.abs(v - Math.round(v)) < 1e-15 ? Math.round(v) : v)) as unknown as Dcm;

let localRng = new Rng(Date.now() >>> 0);
let sampleFromBatch: ((index: number) => Promise<{ dcm: Dcm; q: Quat | null }>) | null = null;
let batchSize = 0;

const NOISE = 0.01;
const spacecraft = () => yawPitchRoll(30 * deg, 20 * deg, 10 * deg);

const PRESETS: Preset[] = [
  {
    id: 'identity',
    label: () => L('Identity', 'Без завъртане'),
    note: () =>
      L(
        'No rotation: q = (0, 0, 0, 1). 4q₄² = 4 and the other terms are 0, so every method picks set 1.',
        'Без завъртане: q = (0, 0, 0, 1). 4q₄² = 4, а другите членове са 0, затова всеки метод избира набор 1.',
      ),
    make: () => ({ dcm: [1, 0, 0, 0, 1, 0, 0, 0, 1], q: [0, 0, 0, 1] }),
  },
  {
    id: 'x90',
    label: () => L('90° about x', '90° около x'),
    note: () =>
      L(
        "q₄ = q₁ = 0.707, so 4q₄² = 4q₁² = 2: an exact tie. Max value keeps the first, set 1. Shepperd's first test is strict (Tr = 1 is not > c₁₁ = 1), so it picks set 2. Both pivots are equally good.",
        'q₄ = q₁ = 0.707, така че 4q₄² = 4q₁² = 2: точно равенство. Максималната стойност запазва първия, набор 1. Първата проверка на Шепърд е строга (Tr = 1 не е > c₁₁ = 1), затова той избира набор 2. Двата опорни компонента са еднакво добри.',
      ),
    make: () => {
      const q = axisAngleToQuat([1, 0, 0], 90 * deg);
      return { dcm: snap(quatToDcm(q)), q };
    },
  },
  {
    id: 'z180',
    label: () => L('180° about z', '180° около z'),
    note: () =>
      L(
        'q₄ = cos 90° = 0, so set 1 would divide by zero: choose “Always q₄ first” above to see it fail. All three rules avoid it and pick set 4 (q₃ = 1).',
        'q₄ = cos 90° = 0, така че набор 1 би делил на нула: изберете „Винаги първо q₄“ по-горе, за да видите провала. И трите правила го избягват и избират набор 4 (q₃ = 1).',
      ),
    make: () => {
      const q = axisAngleToQuat([0, 0, 1], 180 * deg);
      return { dcm: snap(quatToDcm(q)), q };
    },
  },
  {
    id: 'near180',
    label: () => L('179.999999° about x', '179.999999° около x'),
    note: () =>
      L(
        'Almost half a turn: q₄ = cos 89.9999995° ≈ 8.7 × 10⁻⁹. The three rules pick set 2 (q₁ ≈ 1) and are exact. Choose “Always q₄ first” above: without normalising, |q| ≈ 1.66 and C(q) is far from C; normalising hides most of it, but the error is still about 50 million times the rounding of double precision.',
        'Почти половин оборот: q₄ = cos 89.9999995° ≈ 8.7 × 10⁻⁹. Трите правила избират набор 2 (q₁ ≈ 1) и са точни. Изберете „Винаги първо q₄“ по-горе: без нормализиране |q| ≈ 1.66 и C(q) е далеч от C; нормализирането скрива по-голямата част, но грешката пак е около 50 милиона пъти закръглянето при двойна точност.',
      ),
    make: () => fromQ(axisAngleToQuat([1, 0, 0], 179.999999 * deg)),
  },
  {
    id: 'diag120',
    label: () => L('120° about (1,1,1)', '120° около (1,1,1)'),
    note: () =>
      L(
        'q = (½, ½, ½, ½): all four terms equal 1, a four-way tie. Max value picks set 1, Shepperd falls through every test to set 4, norm constraint picks set 1. Every pivot is 0.5, so all are fine.',
        'q = (½, ½, ½, ½): и четирите члена са равни на 1, четворно равенство. Максималната стойност избира набор 1, Шепърд минава през всички проверки до набор 4, ограничението по норма избира набор 1. Всеки опорен компонент е 0.5, така че всички са наред.',
      ),
    make: () => ({ dcm: [0, 1, 0, 0, 0, 1, 1, 0, 0], q: [0.5, 0.5, 0.5, 0.5] }),
  },
  {
    id: 'weak',
    label: () => L('Weak pivot', 'Слаб опорен компонент'),
    note: () =>
      L(
        'q₄ = 0.3, so 4q₄² = 0.36, just above k = 0.25. Norm constraint accepts the small pivot q₄ = 0.3. Max value and Shepperd pick q₁ ≈ 0.95. With k above 0.36, norm constraint skips set 1 too.',
        'q₄ = 0.3, така че 4q₄² = 0.36, малко над k = 0.25. Ограничението по норма приема малкия опорен компонент q₄ = 0.3. Максималната стойност и Шепърд избират q₁ ≈ 0.95. При k над 0.36 ограничението по норма също пропуска набор 1.',
      ),
    make: () => fromQ(axisAngleToQuat([1, 0, 0], 2 * Math.acos(0.3))),
  },
  {
    id: 'spacecraft',
    label: () => L('Spacecraft attitude', 'Ориентация на апарат'),
    note: () =>
      L(
        'A spacecraft turned by yaw ψ = 30°, pitch θ = 20°, roll φ = 10° (3-2-1 sequence): C = R₁(φ) R₂(θ) R₃(ψ) maps reference-frame coordinates to body coordinates. A modest rotation, so q₄ ≈ 0.95 and every method starts from it.',
        'Космически апарат, завъртян с курс ψ = 30°, тангаж θ = 20° и крен φ = 10° (последователност 3-2-1): C = R₁(φ) R₂(θ) R₃(ψ) превръща координатите в отправната система в координати в тялото. Умерено завъртане, затова q₄ ≈ 0.95 и всеки метод започва от него.',
      ),
    make: spacecraft,
  },
  {
    id: 'noisy',
    label: () => L('Noisy matrix', 'Матрица с шум'),
    note: () =>
      L(
        `The spacecraft attitude with noise of σ = ${NOISE} added to every element, as from a sensor. The matrix is no longer a rotation: ε_orth is far above 10⁻¹⁶, |q| is not 1, and the three rules return slightly different quaternions. Normalising fixes |q|, not the attitude error.`,
        `Ориентацията на апарата с шум σ = ${NOISE}, добавен към всеки елемент, както от сензор. Матрицата вече не е завъртане: ε_orth е много над 10⁻¹⁶, |q| не е 1, а трите правила връщат малко различни кватерниони. Нормализирането поправя |q|, но не и грешката на ориентацията.`,
      ),
    make: () => {
      const { dcm, q } = spacecraft();
      const rng = new Rng(7);
      return { dcm: dcm.map((v) => v + NOISE * rng.gaussian()) as unknown as Dcm, q };
    },
  },
  {
    id: 'random',
    label: () => L('Random', 'Случайно'),
    note: () =>
      L(
        'A uniformly random rotation. After a run, it is drawn from the current batch.',
        'Равномерно случайно завъртане. След пускане се взема от текущата извадка.',
      ),
    make: () => fromQ(randomQuaternion(localRng)),
  },
];

/** Guided tour: each stop loads a preset and says what to look at. */
const TOUR: { preset: string; title: () => string; text: () => string }[] = [
  {
    preset: 'identity',
    title: () => L('Start: no rotation', 'Начало: без завъртане'),
    text: () =>
      L(
        'q = (0, 0, 0, 1): only q₄ is non-zero, so 4q₄² = 4, the other three terms are 0, and every rule picks equation set 1.',
        'q = (0, 0, 0, 1): само q₄ е различен от нула, така че 4q₄² = 4, другите три члена са 0 и всяко правило избира набор уравнения 1.',
      ),
  },
  {
    preset: 'z180',
    title: () => L('Half a turn: q₄ = 0', 'Половин оборот: q₄ = 0'),
    text: () =>
      L(
        '180° about z: q₄ = cos 90° = 0, so set 1 would divide by zero. The bar for 4q₄² is empty. See which set each rule picks instead: all three choose set 4 (q₃ = 1).',
        '180° около z: q₄ = cos 90° = 0, така че набор 1 би делил на нула. Стълбчето за 4q₄² е празно. Вижте кой набор избира всяко правило вместо това: и трите избират набор 4 (q₃ = 1).',
      ),
  },
  {
    preset: 'weak',
    title: () => L('A weak pivot', 'Слаб опорен компонент'),
    text: () =>
      L(
        'q₄ = 0.3 gives 4q₄² = 0.36, just above k = 0.25. The norm constraint accepts the small pivot q₄; max value and Shepperd take q₁ ≈ 0.95. Both answers are correct, but the norm constraint divides by 4 × 0.3 instead of 4 × 0.95. With k above 0.36 (Settings in section 04) the norm constraint switches too.',
        'q₄ = 0.3 дава 4q₄² = 0.36, малко над k = 0.25. Ограничението по норма приема малкия опорен компонент q₄; максималната стойност и Шепърд вземат q₁ ≈ 0.95. И двата отговора са верни, но ограничението по норма дели на 4 × 0.3 вместо на 4 × 0.95. При k над 0.36 („Настройки“ в раздел 04) ограничението по норма също сменя набора.',
      ),
  },
  {
    preset: 'x90',
    title: () => L('An exact tie', 'Точно равенство'),
    text: () =>
      L(
        "90° about x: q₄ = q₁ = 0.707. Max value keeps the first of two equal terms (set 1); Shepperd's strict test sends it to set 2. Both pivots are 0.707, so both are fine. Ties like this have probability zero for random rotations.",
        '90° около x: q₄ = q₁ = 0.707. Максималната стойност запазва първия от два равни члена (набор 1); строгата проверка на Шепърд го праща към набор 2. И двата опорни компонента са 0.707, така че и двата са наред. При случайни завъртания такова равенство има вероятност нула.',
      ),
  },
  {
    preset: 'diag120',
    title: () => L('A four-way tie', 'Четворно равенство'),
    text: () =>
      L(
        '120° about (1, 1, 1): all four components are ½, so every term equals 1. Each method breaks the tie its own way, and every pivot is 0.5, exactly the guaranteed minimum for max value.',
        '120° около (1, 1, 1): и четирите компонента са ½, така че всеки член е 1. Всеки метод разрешава равенството по свой начин и всеки опорен компонент е 0.5 — точно гарантираният минимум за максималната стойност.',
      ),
  },
  {
    preset: 'random',
    title: () => L('Your turn: random rotations', 'Ваш ред: случайни завъртания'),
    text: () =>
      L(
        'Press "Random" in the converter a few times (after a run it draws from the generated batch). Max value and Shepperd always agree; the norm constraint usually picks set 1. The "vs. true q" error stays near 10⁻¹⁶.',
        'Натиснете „Случайно“ в преобразувателя няколко пъти (след пускане завъртането се взема от генерираната извадка). Максималната стойност и Шепърд винаги съвпадат; ограничението по норма обикновено избира набор 1. Грешката „спрямо истинския q“ остава около 10⁻¹⁶.',
      ),
  },
];
let tourStep = 0;
let view: AttitudeView | null = null;
let viewQ: AttitudeView | null = null;

let current: { dcm: Dcm; q: Quat | null } = PRESETS[0].make();
let activePreset = 'identity';
let getK: () => number = () => 0.25;
/** The converter also offers the naive approach, always equation set 1, to show what the rules prevent. */
type ConvMethod = MethodId | 'naive';
let convMethod: ConvMethod = 'max';
const convLabel = (m: ConvMethod) => (m === 'naive' ? L('Always q₄ first', 'Винаги първо q₄') : methodLabel(m));
const shown = new Set<MethodId>(METHODS);

type V3 = [number, number, number];
const AXES: { id: string; label: string; v: () => V3 }[] = [
  { id: 'x', label: 'x', v: () => [1, 0, 0] },
  { id: 'y', label: 'y', v: () => [0, 1, 0] },
  { id: 'z', label: 'z', v: () => [0, 0, 1] },
  { id: 'diag', label: '(1, 1, 1)', v: () => [1, 1, 1] },
  { id: 'random', label: 'random', v: () => [localRng.gaussian(), localRng.gaussian(), localRng.gaussian()] },
];
let randomAxis: V3 | null = null;
let axangFrame = 0;

function axisVector(id: string): V3 {
  if (id === 'random') return (randomAxis ??= AXES[4].v());
  return AXES.find((a) => a.id === id)!.v();
}

/** Axis-and-angle control: one rAF-throttled update per frame while dragging. */
function onAxisAngle(): void {
  if (axangFrame) return;
  axangFrame = requestAnimationFrame(() => {
    axangFrame = 0;
    const id = ($('#axang-axis') as HTMLSelectElement).value;
    const theta = Number(($('#axang-angle') as HTMLInputElement).value);
    const axis = axisVector(id);
    const q = axisAngleToQuat(axis, theta * deg);
    current = { dcm: snap(quatToDcm(q)), q };
    $('#axang-out').textContent = `${theta}°`;
    $$('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    const n = Math.hypot(...axis);
    const name =
      id === 'random' ? `(${axis.map((v) => (v / n).toFixed(2)).join(', ')})` : AXES.find((a) => a.id === id)!.label;
    const qt = tex(`q_4 = \\cos(\\theta/2) = ${q[3].toFixed(3)}`);
    setNote(() =>
      L(
        `${theta}° about ${name}: ${qt}. Drag slowly and watch the selected set change where two diagonal terms cross; about x
        the switches are at 90° and 270°.`,
        `${theta}° около ${name}: ${qt}. Плъзгайте бавно и вижте как избраният набор се сменя там, където два диагонални
        члена се пресичат; около x смените са при 90° и 270°.`,
      ),
    );
    writeMatrix(current.dcm);
    update(false);
  });
}

const SET_NAMES = ['4q_4^2', '4q_1^2', '4q_2^2', '4q_3^2'];
const PIVOT: Record<EquationSet, string> = { 1: 'q_4', 2: 'q_1', 3: 'q_2', 4: 'q_3' };
/** Index of the pivot in [q1, q2, q3, q4]. */
const PIVOT_IDX: Record<EquationSet, number> = { 1: 3, 2: 0, 3: 1, 4: 2 };
/** The three other components of each set: [component, latex numerator, index in q]. */
const REST: Record<EquationSet, [string, string, number][]> = {
  1: [
    ['q_1', 'c_{23} - c_{32}', 0],
    ['q_2', 'c_{31} - c_{13}', 1],
    ['q_3', 'c_{12} - c_{21}', 2],
  ],
  2: [
    ['q_4', 'c_{23} - c_{32}', 3],
    ['q_2', 'c_{12} + c_{21}', 1],
    ['q_3', 'c_{31} + c_{13}', 2],
  ],
  3: [
    ['q_4', 'c_{31} - c_{13}', 3],
    ['q_1', 'c_{12} + c_{21}', 0],
    ['q_3', 'c_{23} + c_{32}', 2],
  ],
  4: [
    ['q_4', 'c_{12} - c_{21}', 3],
    ['q_1', 'c_{31} + c_{13}', 0],
    ['q_2', 'c_{23} + c_{32}', 1],
  ],
};

const copyQ = () => L('Copy q', 'Копирай q');
const copyC = () => L('Copy the matrix', 'Копирай матрицата');
const copyBtn = (id: string, label: () => string) =>
  `<button type="button" class="copy-btn" data-copy-from="${id}" title="${label()}" aria-label="${label()}">${COPY_ICON}</button>`;

function converterShell(): string {
  return `
  <p class="section-lede" data-ex="convLede"></p>
  <div class="converter">
    <div class="card conv-input">
      <h3 data-ex="inTitle"></h3>
      <div class="presets" role="group" data-ex-label="presets">
        ${PRESETS.map((p) => `<button type="button" class="btn btn--small btn--ghost" data-preset="${p.id}" aria-pressed="false" data-ex="preset-${p.id}"></button>`).join('')}
      </div>
      <div class="axang" role="group" data-ex-label="axang">
        <label class="axang__axis"><span data-ex="axis"></span>
          <select id="axang-axis">
            ${AXES.map((a) => `<option value="${a.id}"${a.id === 'random' ? ' data-ex="randomAxis"' : ''}>${a.label}</option>`).join('')}
          </select>
        </label>
        <label class="axang__angle"><span><span data-ex="angle"></span> θ = <output id="axang-out">0°</output></span>
          <input id="axang-angle" type="range" min="0" max="360" step="1" value="0" />
        </label>
      </div>
      <div class="matrix-wrap">
        <div class="matrix" id="matrix" role="group" data-ex-label="matrix">
          ${Array.from({ length: 9 }, (_, i) => {
            const r = Math.floor(i / 3) + 1,
              c = (i % 3) + 1;
            return `<input type="text" inputmode="decimal" aria-label="c${r}${c}" data-i="${i}" class="${r === c ? 'is-diag' : ''}" spellcheck="false" />`;
          }).join('')}
        </div>
      </div>
      <div class="validity" id="matrix-meta" aria-live="polite"></div>
      <div class="note preset-note"><span class="note__icon">i</span><p id="preset-note"></p></div>
    </div>
    <div class="card conv-output">
      <div class="card__head">
        <h3 data-ex="outTitle"></h3>
        <span id="conv-chip"></span>
      </div>
      <div class="conv-options">
        <div class="seg" role="radiogroup" data-ex-label="method">
          ${[...METHODS, 'naive' as const].map((m) => `<button type="button" role="radio" data-conv-method="${m}" aria-checked="${m === convMethod}"></button>`).join('')}
        </div>
        <label class="check"><input type="checkbox" id="conv-normalize" checked /> <span data-ex="normalize"></span></label>
      </div>
      <div id="conv-result" aria-live="polite"></div>
    </div>
    <figure class="card attitude">
      <div class="card__head">
        <figcaption><h3 data-ex="view3d"></h3></figcaption>
        <button type="button" class="btn btn--small btn--ghost" id="attitude-replay" data-ex="replay"></button>
      </div>
      <div class="attitude__pair">
        <div class="attitude__pane">
          <p class="attitude__title" data-ex="viewC"></p>
          <canvas id="attitude" class="attitude__canvas" role="img" data-ex-label="canvas"></canvas>
          <p class="attitude__caption" id="attitude-caption"></p>
        </div>
        <div class="attitude__pane">
          <p class="attitude__title" data-ex="viewQ"></p>
          <canvas id="attitude-q" class="attitude__canvas" role="img" data-ex-label="canvasQ"></canvas>
          <div class="attitude__empty" id="attitude-q-empty" hidden></div>
          <p class="attitude__caption" id="attitude-q-caption"></p>
        </div>
      </div>
      <p class="muted attitude__legend" data-ex="legend"></p>
    </figure>
  </div>`;
}

function explorerShell(): string {
  return `
  <p class="section-lede" data-ex="lede"></p>
  <div class="explorer-top explorer-top--tour">
    <section class="card tour" aria-labelledby="tour-title" aria-live="polite">
      <div class="tour__head">
        <h3 id="tour-title" data-ex="tour"></h3>
        <span class="tour__count" id="tour-count"></span>
      </div>
      <h4 id="tour-step-title"></h4>
      <p id="tour-text"></p>
      <div class="tour__nav">
        <button type="button" class="btn btn--small btn--ghost" data-tour="prev" data-ex="back"></button>
        <button type="button" class="btn btn--small btn--primary" data-tour="next" data-ex="next"></button>
      </div>
    </section>
    <div class="card">
      <div class="card__head">
        <h3 data-ex="diagTitle"></h3>
        <a class="btn btn--small btn--ghost" href="#converter" data-ex="edit"></a>
      </div>
      <div class="ex-matrix" id="ex-matrix" aria-hidden="true"></div>
      <p class="muted" style="font-size:.85rem" data-ex="diagText"></p>
      <div class="tbars" id="tbars"></div>
      <p class="tbars__legend" id="tbars-legend"></p>
    </div>
  </div>
  <div class="method-filter" role="group" data-ex-label="filter">
    <span class="muted" data-ex="show"></span>
    ${METHODS.map((m) => `<label class="check"><input type="checkbox" data-show="${m}" checked /> <span class="swatch" data-method="${m}"></span><span data-method-name="${m}"></span></label>`).join('')}
  </div>
  <div class="grid-3" id="traces"></div>`;
}

const SHELL: Record<string, () => string> = {
  convLede: () =>
    L(
      'Enter a rotation matrix, or build one from a preset or an axis and angle. Convert it with any of the three rules; the quaternion is turned back into a matrix to check it.',
      'Въведете матрица на завъртане или я получете от пример или от ос и ъгъл. Преобразувайте я с някое от трите правила; кватернионът се превръща обратно в матрица за проверка.',
    ),
  inTitle: () => L('Rotation matrix C', 'Матрица на завъртане C'),
  outTitle: () => L('Quaternion q', 'Кватернион q'),
  normalize: () => L('Normalise q to length 1', 'Нормализирай q до дължина 1'),
  lede: () =>
    L(
      'Every calculation of the three rules on the matrix from the converter: which terms each rule compares, the component it picks and why, how the other three follow, and the check. The bars show the four candidates.',
      'Всички изчисления на трите правила върху матрицата от преобразувателя: кои членове сравнява всяко правило, кой компонент избира и защо, как следват другите три и проверката. Стълбчетата показват четирите кандидата.',
    ),
  tour: () => L('Guided tour', 'Обиколка с пояснения'),
  back: () => L('← Back', '← Назад'),
  next: () => L('Next →', 'Напред →'),
  edit: () => L('Edit above ↑', 'Промени по-горе ↑'),
  show: () => L('Show:', 'Покажи:'),
  view3d: () => L('Original and converted attitude', 'Изходна и преобразувана ориентация'),
  viewC: () => L('The matrix C', 'Матрицата C'),
  viewQ: () => L('C(q) from the converted quaternion', 'C(q) от преобразувания кватернион'),
  replay: () => L('Replay', 'Повтори'),
  legend: () =>
    L(
      "Dashed grey: reference axes X, Y, Z. Coloured: the satellite's own axes x, y, z. Dotted: the rotation axis.",
      'Сив пунктир: осите на отправната система X, Y, Z. Цветни: собствените оси на спътника x, y, z. Точки: оста на завъртане.',
    ),
  axis: () => L('Axis', 'Ос'),
  angle: () => L('Angle', 'Ъгъл'),
  randomAxis: () => L('random', 'случайна'),
  diagTitle: () => L('The four candidates: 4q²', 'Четирите кандидата: 4q²'),
  diagText: () =>
    L(
      `Each diagonal term is 4 × the square of one component, eqs. (6)–(9); the largest gives the safest ${term('pivot', 'pivot')}. The four always sum to 4.`,
      `Всеки диагонален член е 4 × квадрата на един компонент, ур. (6)–(9); най-големият дава най-сигурния ${term('pivot', 'опорен компонент')}. Сборът на четирите винаги е 4.`,
    ),
  ...Object.fromEntries(PRESETS.map((p) => [`preset-${p.id}`, p.label])),
};

const SHELL_LABELS: Record<string, () => string> = {
  presets: () => L('Example matrices', 'Примерни матрици'),
  axang: () => L('Build a rotation from an axis and an angle', 'Завъртане по ос и ъгъл'),
  matrix: () => L('Rotation matrix C, editable', 'Матрица на завъртане C, може да се редактира'),
  method: () => L('Selection rule', 'Правило за избор'),
  filter: () => L('Rules to show', 'Показани правила'),
  canvas: () =>
    L('Satellite turned to the attitude of the current matrix', 'Спътникът, завъртян според текущата матрица'),
  canvasQ: () =>
    L(
      'Satellite turned by the matrix rebuilt from the converted quaternion',
      'Спътникът, завъртян от матрицата, възстановена от преобразувания кватернион',
    ),
};

function applyShellText(): void {
  for (const root of [$('#converter-body'), $('#explorer-body')]) {
    $$('[data-ex]', root).forEach((el) => (el.innerHTML = SHELL[el.dataset.ex!]()));
    $$('[data-ex-label]', root).forEach((el) => el.setAttribute('aria-label', SHELL_LABELS[el.dataset.exLabel!]()));
  }
  $$('[data-conv-method]').forEach((b) => (b.textContent = convLabel(b.dataset.convMethod as ConvMethod)));
  $$('[data-method-name]').forEach((el) => (el.textContent = methodLabel(el.dataset.methodName as MethodId)));
  $('#conv-chip').innerHTML = conventionChip();
}

/** The note under the matrix: a function, so it follows a language switch. */
let noteFn: () => string = () => '';
function setNote(fn: () => string): void {
  noteFn = fn;
  $('#preset-note').innerHTML = fn();
}

/**
 * The matrix in the grid. The cells show 6 significant digits; while they still show the current preset, its exact
 * values are used, so a preset is not turned into a slightly non-orthogonal matrix by the rounding of the display.
 */
function readMatrix(): Dcm | null {
  const vals = $$('#matrix input').map((el) => Number((el as HTMLInputElement).value.replace(',', '.')));
  if (vals.some((v) => !Number.isFinite(v))) return null;
  const m = vals as unknown as Dcm;
  return matchesCurrent(m) ? current.dcm : m;
}

function writeMatrix(m: Dcm): void {
  $$('#matrix input').forEach((el, i) => {
    const v = m[i];
    (el as HTMLInputElement).value = Number.isInteger(v) ? String(v) : fmtNum(v, 6);
  });
}

const matrixTex = (m: Dcm, digits = 4) =>
  `\\begin{bmatrix} ${[0, 1, 2].map((r) => [0, 1, 2].map((c) => fmtNum(m[r * 3 + c], digits)).join(' & ')).join(' \\\\ ')} \\end{bmatrix}`;

function renderBars(m: Dcm, k: number): void {
  const T = diagonalTerms(m[0], m[4], m[8]);
  const kPct = (k / 4) * 100;
  $('#ex-matrix').innerHTML = tex(`C = ${matrixTex(m, 3)}`);
  $('#tbars').innerHTML = T.map(
    (t, i) => `
    <div class="tbar" title="${SET_NAMES[i].replace(/[_^]/g, '')} = ${t.toFixed(6)}">
      <span class="tbar__label"><span class="swatch" data-set="${i + 1}"></span>${tex(SET_NAMES[i])}<span class="eq-num">(${6 + i})</span></span>
      <span class="tbar__track">
        <span class="tbar__fill" style="display:block;--sw:var(--s${i + 1});width:${Math.max(0, Math.min(100, (t / 4) * 100))}%"></span>
        <span class="tbar__k" style="left:${kPct}%" aria-hidden="true"></span>
      </span>
      <span class="tbar__value">${fmtNum(t, 3)}</span>
    </div>`,
  ).join('');
  $('#tbars-legend').innerHTML = L(
    `Scale 0 to 4. The black line marks the norm-constraint threshold k = ${k}.`,
    `Скала от 0 до 4. Черната линия отбелязва прага на ограничението по норма k = ${k}.`,
  );
}

/** One sentence on why the rule stopped where it did. */
function why(tr: Trace, T: number[], k: number): string {
  if (tr.result === 0) return '';
  const t = fmtNum(T[tr.result - 1], 3);
  const name = tex(SET_NAMES[tr.result - 1]);
  switch (tr.method) {
    case 'max':
      return L(`${name} = ${t} is the largest of the four terms.`, `${name} = ${t} е най-големият от четирите члена.`);
    case 'shepperd': {
      const n = tr.steps.length;
      return n === 4 && tr.result === 4
        ? L(
            'None of the three tests passed, so the last set remains.',
            'Нито една от трите проверки не мина, така че остава последният набор.',
          )
        : L(`Test ${n} is the first that passes.`, `Проверка ${n} е първата, която минава.`);
    }
    case 'norm':
      return L(
        `${name} = ${t} is the first term above k = ${k}${tr.steps.length > 1 ? `; ${tr.steps.length - 1} earlier ${tr.steps.length > 2 ? 'terms were' : 'term was'} too small` : ''}.`,
        `${name} = ${t} е първият член над k = ${k}${tr.steps.length > 1 ? `; ${tr.steps.length === 2 ? 'предходният член беше твърде малък' : `предходните ${tr.steps.length - 1} члена бяха твърде малки`}` : ''}.`,
      );
  }
}

function solveSteps(set: EquationSet, m: Dcm, q: Quat): string {
  const T = diagonalTerms(m[0], m[4], m[8])[set - 1];
  const p = PIVOT[set];
  const lines = [
    `${p} &= \\tfrac12\\sqrt{${fmtNum(T, 4)}} = ${fmtNum(q[PIVOT_IDX[set]], 4)}`,
    ...REST[set].map(([c, num, i]) => `${c} &= \\frac{${num}}{4${p}} = ${fmtNum(q[i], 4)}`),
  ];
  return tex(`\\begin{aligned} ${lines.join(' \\\\ ')} \\end{aligned}`, true);
}

function stepClass(tr: Trace, i: number): string {
  return tr.steps[i].passed ? 'step--pass' : 'step--fail';
}

function renderTraces(m: Dcm, qTrue: Quat | null, k: number): void {
  const T = diagonalTerms(m[0], m[4], m[8]);
  $('#traces').innerHTML = METHODS.map((method) => {
    const tr = trace(method, m, k);
    const steps =
      tr.method === 'max'
        ? `<li class="step"><span class="step__mark">→</span><span>${L('Compare all four terms; take the largest.', 'Сравнете четирите члена; вземете най-големия.')}</span></li>` +
          tr.steps
            .map(
              (s, i) =>
                `<li class="step ${stepClass(tr, i)}"><span class="step__mark">${s.passed ? '✓' : '·'}</span><span>${tex(s.evaluated)}</span></li>`,
            )
            .join('')
        : tr.steps
            .map(
              (s, i) => `<li class="step ${stepClass(tr, i)}"><span class="step__mark">${s.passed ? '✓' : '✗'}</span>
          <span>${tex(s.condition)}<br/><span class="muted">${tex(s.evaluated)}</span>${s.passed && s.leadsTo ? ` → ${L('set', 'набор')} ${s.leadsTo}` : ''}</span></li>`,
            )
            .join('');

    let result: string;
    if (tr.result === 0) {
      result = `<p>${L(
        `<strong>Error:</strong> no term exceeds k = ${k}. No quaternion is produced.`,
        `<strong>Грешка:</strong> нито един член не надхвърля k = ${k}. Не се получава кватернион.`,
      )}</p>`;
    } else {
      const q = solveSet(tr.result, m);
      const recon = dcmDistance(quatToDcm(q), m);
      result = `
        <p style="margin:0"><span class="chip"><span class="swatch" data-set="${tr.result}"></span>${L('Equation set', 'Набор уравнения')} ${tr.result} · ${L(`${tex(PIVOT[tr.result])} first`, `първо ${tex(PIVOT[tr.result])}`)}</span></p>
        <p class="trace-why">${why(tr, T, k)}</p>
        <div class="trace-solve">${solveSteps(tr.result, m, q)}</div>
        <dl>
          <dt>q (q₁, q₂, q₃, q₄)</dt><dd class="q">${q.map((v) => fmtNum(v, 4)).join(', ')}</dd>
          <dt>|q|</dt><dd>${fmtNum(quatNorm(q), 12)}</dd>
          <dt>max |C(q) − C|</dt><dd>${fmtSci(recon)}</dd>
          ${qTrue ? `<dt>${L('vs. true q', 'спрямо истинския q')}</dt><dd>${fmtSci(quatSignlessError(q, qTrue))}</dd>` : ''}
        </dl>`;
    }
    return `
      <article class="card trace-card" data-method="${method}"${shown.has(method) ? '' : ' hidden'}>
        <h4><span class="swatch" data-method="${method}"></span> ${escapeHtml(methodLabel(method))}${method === 'norm' ? `, k = ${k}` : ''}</h4>
        <ol class="steps">${steps}</ol>
        <div class="trace-result">${result}</div>
      </article>`;
  }).join('');
}

function renderValidity(m: Dcm): void {
  const orth = orthogonalityErrorF(m);
  const det = determinant(m);
  const eDet = Math.abs(det - 1);
  const ok = orth < 1e-6 && eDet < 1e-6;
  const status = ok
    ? `<span class="validity__status good">✓ ${L('Valid rotation', 'Валидно завъртане')}</span>`
    : det <= 0
      ? `<span class="validity__status bad">✗ ${L('Not a rotation: det C ≤ 0, so it mirrors space. No quaternion describes it.', 'Не е завъртане: det C ≤ 0, тоест отразява пространството. Никой кватернион не я описва.')}</span>`
      : `<span class="validity__status warn">! ${L('Not exactly a rotation. The rules still run, but their quaternions differ and none reproduces C exactly.', 'Не е точно завъртане. Правилата работят, но кватернионите им се различават и нито един не възпроизвежда C точно.')}</span>`;
  $('#matrix-meta').innerHTML = `${status}
    <span class="validity__nums">det C = ${fmtNum(det, 6)} · ${tex('\\varepsilon_\\text{orth}')} = ${fmtSci(orth)} · ${tex('\\varepsilon_\\text{det}')} = ${fmtSci(eDet)}</span>`;
}

function renderConversion(m: Dcm): Quat | null {
  const k = getK();
  const naive = convMethod === 'naive';
  const sel = convMethod === 'naive' ? 1 : select(convMethod, m, k);
  const normalise = ($('#conv-normalize') as HTMLInputElement).checked;
  if (sel === 0) {
    $('#conv-result').innerHTML = `<p class="bad">${L(
      `No term exceeds k = ${k}, so the norm constraint stops with an error.`,
      `Нито един член не надхвърля k = ${k}, затова ограничението по норма спира с грешка.`,
    )}</p>`;
    return null;
  }
  const t1 = 1 + m[0] + m[4] + m[8];
  if (naive && !(t1 > 0)) {
    $('#conv-result').innerHTML = `<p class="bad">${L(
      `${tex('4q_4^2 = 1 + c_{11} + c_{22} + c_{33}')} = ${fmtNum(t1, 6)}, so ${tex('q_4 = 0')} and eqs. (10)–(12) divide by zero.
      There is no result. This is the case the three selection rules exist for: each of them picks another component here.`,
      `${tex('4q_4^2 = 1 + c_{11} + c_{22} + c_{33}')} = ${fmtNum(t1, 6)}, така че ${tex('q_4 = 0')} и ур. (10)–(12) делят на нула.
      Резултат няма. Точно за този случай съществуват трите правила за избор: всяко от тях избира друг компонент тук.`,
    )}</p>`;
    return null;
  }
  const raw = solveSet(sel, m);
  const n = quatNorm(raw);
  const q = (normalise ? raw.map((v) => v / n) : raw) as unknown as Quat;
  const back = quatToDcm(q);
  const names = ['q₁ (x)', 'q₂ (y)', 'q₃ (z)', 'q₄ (w)'];
  const pivot = 0.5 * Math.sqrt(Math.max(t1, 0));
  const kNote =
    convMethod === 'norm'
      ? `<p class="muted conv-k">${L(`k = ${k}, set under Settings in section 04.`, `k = ${k}, задава се в „Настройки“ в раздел 04.`)}</p>`
      : naive
        ? `<p class="muted conv-k">${L(
            `No selection: set 1 every time, dividing by ${tex('4q_4')} = ${fmtSci(4 * pivot)}.${pivot < 0.05 ? ' The divisor is close to zero, so rounding errors in C are magnified; compare |q| and the check below with max value.' : ''}`,
            `Без избор: всеки път набор 1, с делене на ${tex('4q_4')} = ${fmtSci(4 * pivot)}.${pivot < 0.05 ? ' Делителят е близо до нула, така че грешките от закръгляне в C се усилват; сравнете |q| и проверката по-долу с максималната стойност.' : ''}`,
          )}</p>`
        : '';
  $('#conv-result').innerHTML = `
    ${kNote}
    <p style="margin:0 0 .5rem"><span class="chip"><span class="swatch" data-set="${sel}"></span>${L('Equation set', 'Набор уравнения')} ${sel} · ${L(`${tex(PIVOT[sel])} first`, `първо ${tex(PIVOT[sel])}`)}</span></p>
    <div class="qvec">
      <table class="qvec__table" id="conv-q" data-copy-text="${q.map((v) => v.toPrecision(17)).join(', ')}">
        <tbody>${q.map((v, i) => `<tr><th scope="row">${names[i]}</th><td>${fmtNum(v, 9)}</td></tr>`).join('')}</tbody>
      </table>
      ${copyBtn('conv-q', copyQ)}
    </div>
    <dl class="conv-dl">
      <dt>${normalise ? L('|q| before normalising', '|q| преди нормализиране') : '|q|'}</dt><dd>${fmtNum(n, 12)}</dd>
      <dt>max |C(q) − C|</dt><dd>${fmtSci(dcmDistance(back, m))}</dd>
      ${current.q && m === current.dcm ? `<dt>${L('attitude error vs. true q', 'грешка на ориентацията спрямо истинския q')}</dt><dd>${fmtSci(attitudeAngle(q, current.q))} rad</dd>` : ''}
    </dl>
    <div class="recon">
      <p class="recon__title">${L('Reconstructed matrix C(q), eq. (4)', 'Възстановена матрица C(q), ур. (4)')}</p>
      <div class="recon__body" id="conv-c" data-copy-text="${[0, 1, 2].map((r) => [0, 1, 2].map((c) => back[r * 3 + c].toPrecision(17)).join(', ')).join('\n')}">${tex(matrixTex(back, 6), true)}</div>
      ${copyBtn('conv-c', copyC)}
    </div>`;
  return q;
}

/** Right-hand 3D view: the attitude of C(q) from the converted quaternion, next to the original. */
function showConverted(m: Dcm, q: Quat | null, animate: boolean): void {
  const canvas = $('#attitude-q') as HTMLCanvasElement;
  const empty = $('#attitude-q-empty');
  const cap = $('#attitude-q-caption');
  if (!q) {
    canvas.hidden = true;
    empty.hidden = false;
    empty.textContent = L('No quaternion: nothing to draw.', 'Няма кватернион: няма какво да се начертае.');
    cap.innerHTML = `<span class="bad">${L('The conversion failed.', 'Преобразуването се провали.')}</span>`;
    return;
  }
  canvas.hidden = false;
  empty.hidden = true;
  const back = quatToDcm(q);
  viewQ?.show(back, animate);
  const d = dcmDistance(back, m);
  const proper = orthogonalityErrorF(back) < 1e-6;
  cap.innerHTML = `${L('Drawn from', 'Начертано по')} ${escapeHtml(convLabel(convMethod))}: max |C(q) − C| = ${fmtSci(d)}.
    ${
      d < 1e-9
        ? L('The two attitudes agree.', 'Двете ориентации съвпадат.')
        : proper
          ? `<strong class="bad">${L('The attitudes differ.', 'Ориентациите се различават.')}</strong>`
          : `<strong class="bad">${L(
              '|q| ≠ 1, so C(q) is not a rotation: the body is stretched or shrunk.',
              '|q| ≠ 1, така че C(q) не е завъртане: тялото е разтегнато или свито.',
            )}</strong>`
    }`;
}

function renderAttitudeCaption(m: Dcm): void {
  const el = $('#attitude-caption');
  if (orthogonalityErrorF(m) > 1e-6 || Math.abs(determinant(m) - 1) > 1e-6) {
    el.innerHTML = L(
      '<span class="bad">Not a proper rotation:</span> the drawing applies the matrix as it is.',
      '<span class="bad">Не е истинско завъртане:</span> чертежът прилага матрицата такава, каквато е.',
    );
    return;
  }
  let q = solveSet(selectMax(m[0], m[4], m[8]), m);
  if (q[3] < 0) q = q.map((v) => -v) as unknown as Quat;
  const theta = 2 * Math.acos(Math.min(1, q[3]));
  const s = Math.sin(theta / 2);
  const axis =
    s > 1e-9
      ? `${L('axis', 'ос')} (${[q[0], q[1], q[2]].map((v) => fmtNum(v / s, 3)).join(', ')})`
      : L('no axis (no rotation)', 'без ос (няма завъртане)');
  const warn =
    Math.abs(q[3]) < 0.05
      ? ` <strong class="bad">${L(
          'q₄ ≈ 0: equation set 1 would divide by (almost) zero.',
          'q₄ ≈ 0: набор уравнения 1 би делил на (почти) нула.',
        )}</strong>`
      : '';
  el.innerHTML = `θ = ${fmtNum((theta * 180) / Math.PI, 1)}°, ${axis}. ${tex('q_4 = \\cos(\\theta/2)')} = ${fmtNum(q[3], 3)}.${warn}`;
}

function renderTour(): void {
  const t = TOUR[tourStep];
  $('#tour-count').textContent = `${tourStep + 1} / ${TOUR.length}`;
  $('#tour-step-title').textContent = t.title();
  $('#tour-text').textContent = t.text();
  ($('[data-tour="prev"]') as HTMLButtonElement).disabled = tourStep === 0;
  ($('[data-tour="next"]') as HTMLButtonElement).disabled = tourStep === TOUR.length - 1;
}

function update(animate = false): void {
  const m = readMatrix();
  if (!m) {
    $('#matrix-meta').innerHTML =
      `<span class="validity__status bad">${L('Enter a number in every cell.', 'Въведете число във всяка клетка.')}</span>`;
    return;
  }
  const k = getK();
  renderValidity(m);
  const q = renderConversion(m);
  renderBars(m, k);
  renderAttitudeCaption(m);
  view?.show(m, animate);
  showConverted(m, q, animate);
  renderTraces(m, m === current.dcm ? current.q : null, k);
}

function matchesCurrent(m: Dcm): boolean {
  return dcmDistance(m, current.dcm) < 5e-7;
}

async function applyPreset(id: string): Promise<void> {
  const p = PRESETS.find((x) => x.id === id)!;
  activePreset = id;
  if (id === 'random' && sampleFromBatch && batchSize > 0) {
    current = await sampleFromBatch(Math.floor(Math.random() * batchSize));
  } else {
    current = p.make();
  }
  $$('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === id)));
  setNote(p.note);
  writeMatrix(current.dcm);
  update(true);
}

export function mountExplorer(kGetter: () => number): void {
  getK = kGetter;
  $('#converter-body').innerHTML = converterShell();
  $('#explorer-body').innerHTML = explorerShell();
  applyShellText();
  view = new AttitudeView($('#attitude') as HTMLCanvasElement);
  viewQ = new AttitudeView($('#attitude-q') as HTMLCanvasElement);
  onLangChange(() => {
    applyShellText();
    renderTour();
    $('#preset-note').innerHTML = noteFn();
    if (readMatrix()) update(false);
  });
  renderTour();
  $('#converter-body').addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLElement>('[data-preset]');
    if (btn) void applyPreset(btn.dataset.preset!);
    const mb = target.closest<HTMLElement>('[data-conv-method]');
    if (mb) {
      convMethod = mb.dataset.convMethod as ConvMethod;
      $$('[data-conv-method]').forEach((b) => b.setAttribute('aria-checked', String(b === mb)));
      const m = readMatrix();
      if (m) showConverted(m, renderConversion(m), true);
    }
  });
  $('#conv-normalize').addEventListener('change', () => {
    const m = readMatrix();
    if (m) showConverted(m, renderConversion(m), true);
  });
  $('#explorer-body').addEventListener('click', (e) => {
    const nav = (e.target as HTMLElement).closest<HTMLElement>('[data-tour]');
    if (nav) {
      tourStep = Math.max(0, Math.min(TOUR.length - 1, tourStep + (nav.dataset.tour === 'next' ? 1 : -1)));
      renderTour();
      void applyPreset(TOUR[tourStep].preset);
    }
  });
  $('#explorer-body').addEventListener('change', (e) => {
    const box = (e.target as HTMLElement).closest<HTMLInputElement>('[data-show]');
    if (!box) return;
    const m = box.dataset.show as MethodId;
    if (box.checked) shown.add(m);
    else shown.delete(m);
    $$('.trace-card').forEach((c) => (c.hidden = !shown.has(c.dataset.method as MethodId)));
  });
  $('#attitude-replay').addEventListener('click', () => {
    view?.replay();
    viewQ?.replay();
  });
  $('#axang-angle').addEventListener('input', onAxisAngle);
  $('#axang-axis').addEventListener('change', () => {
    if (($('#axang-axis') as HTMLSelectElement).value === 'random') randomAxis = null;
    onAxisAngle();
  });
  $('#matrix').addEventListener('input', () => {
    $$('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    setNote(() =>
      L(
        'Custom matrix. The check above says whether it is a rotation.',
        'Собствена матрица. Проверката по-горе казва дали е завъртане.',
      ),
    );
    update();
  });
  void applyPreset(activePreset);
}

/** Re-render with the current k (called when the k slider moves). */
export function refreshExplorer(): void {
  if (readMatrix()) update();
}

/** After a run, "Random" draws from the generated batch. */
export function connectBatch(
  sampler: (index: number) => Promise<{ dcm: Dcm; q: Quat | null }>,
  n: number,
  seed: number,
): void {
  sampleFromBatch = sampler;
  batchSize = n;
  localRng = new Rng(seed ^ 0x5bd1e995);
}
