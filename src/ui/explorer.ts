import { diagonalTerms, solveSet } from '../core/equations';
import { Rng } from '../core/rng';
import {
  axisAngleToQuat,
  dcmDistance,
  determinant,
  orthogonalityErrorF,
  quatNorm,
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
import { COPY_ICON, conventionChip } from '../prose/markup';
import { plainAngle } from './plain';

/**
 * Section 03: the converter. One matrix, converted with the selected rule; the steps card shows how that rule chose
 * its equation set, and the 3D view compares the original and the converted attitude.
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
    id: 'x180',
    label: () => L('180° about x', '180° около x'),
    note: () =>
      L(
        'The running example of the algorithms section. q₄ = cos 90° = 0, so set 1 would divide by zero: choose “Always q₄ first” above to see it fail. All three rules avoid it and pick set 2 (q₁ = 1).',
        'Примерът от раздела с алгоритмите. q₄ = cos 90° = 0, така че набор 1 би делил на нула: изберете „Винаги първо q₄“ по-горе, за да видите провала. И трите правила го избягват и избират набор 2 (q₁ = 1).',
      ),
    make: () => {
      const q = axisAngleToQuat([1, 0, 0], 180 * deg);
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

let view: AttitudeView | null = null;
let viewQ: AttitudeView | null = null;

/** The converter opens on half a turn about z: q₄ = 0, the case the selection rules exist for. */
let current: { dcm: Dcm; q: Quat | null } = PRESETS[2].make();
let activePreset = 'x180';
let getK: () => number = () => 0.25;
/** The converter also offers the naive approach, always equation set 1, to show what the rules prevent. */
type ConvMethod = MethodId | 'naive';
let convMethod: ConvMethod = 'max';
const convLabel = (m: ConvMethod) => (m === 'naive' ? L('Always q₄ first', 'Винаги първо q₄') : methodLabel(m));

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
    <figure class="card attitude">
      <div class="card__head">
        <figcaption><h3 data-ex="view3d"></h3></figcaption>
        <button type="button" class="btn btn--small btn--ghost" id="attitude-replay" data-ex="replay"></button>
      </div>
      <div class="attitude__pair" id="attitude-pair">
        <div class="attitude__pane">
          <p class="attitude__title" data-ex="viewC"></p>
          <canvas id="attitude" class="attitude__canvas" role="img" data-ex-label="canvas"></canvas>
          <p class="attitude__caption" id="attitude-caption"></p>
        </div>
        <div class="attitude__pane" id="attitude-q-pane">
          <p class="attitude__title" data-ex="viewQ"></p>
          <canvas id="attitude-q" class="attitude__canvas" role="img" data-ex-label="canvasQ"></canvas>
          <div class="attitude__empty" id="attitude-q-empty" hidden></div>
          <p class="attitude__caption" id="attitude-q-caption"></p>
        </div>
      </div>
      <p class="attitude__agree" id="attitude-agree" hidden></p>
      <p class="muted attitude__legend" data-ex="legend"></p>
    </figure>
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
    <div class="card conv-steps">
      <div class="conv-steps__bars">
        <h3 data-ex="diagTitle"></h3>
        <p class="muted conv-steps__text" data-ex="diagText"></p>
        <div class="tbars" id="tbars"></div>
        <p class="tbars__legend" id="tbars-legend"></p>
      </div>
      <div class="conv-steps__trace" aria-live="polite">
        <h3 id="steps-title"></h3>
        <div id="steps-body"></div>
      </div>
    </div>
  </div>`;
}

const SHELL: Record<string, () => string> = {
  convLede: () =>
    L(
      'Enter a rotation matrix, or build one from a preset or an axis and angle. Convert it with any of the three rules; the quaternion is turned back into a matrix to check it.',
      'Въведете матрица на завъртане или я получете от пример или от ос и ъгъл. Преобразувайте я с някое от трите правила; кватернионът се превръща обратно в матрица за проверка.',
    ),
  inTitle: () => L('Rotation matrix C', 'Матрица на завъртане C'),
  outTitle: () => L('Quaternion q', 'Кватернион q'),
  normalize: () =>
    L(`${term('normalization', 'Normalise')} q to length 1`, `${term('normalization', 'Нормализирай')} q до дължина 1`),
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
  canvas: () =>
    L('Satellite turned to the attitude of the current matrix', 'Спътникът, завъртян според текущата матрица'),
  canvasQ: () =>
    L(
      'Satellite turned by the matrix rebuilt from the converted quaternion',
      'Спътникът, завъртян от матрицата, възстановена от преобразувания кватернион',
    ),
};

function applyShellText(): void {
  const root = $('#converter-body');
  $$('[data-ex]', root).forEach((el) => (el.innerHTML = SHELL[el.dataset.ex!]()));
  $$('[data-ex-label]', root).forEach((el) => el.setAttribute('aria-label', SHELL_LABELS[el.dataset.exLabel!]()));
  $$('[data-conv-method]').forEach((b) => (b.textContent = convLabel(b.dataset.convMethod as ConvMethod)));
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
  $('#tbars').innerHTML = T.map(
    (t, i) => `
    <div class="tbar" title="${SET_NAMES[i].replace(/[_^]/g, '')} = ${t.toFixed(6)}">
      <span class="tbar__label"><span class="swatch" data-set="${i + 1}"></span>${tex(SET_NAMES[i])}<span class="eq-num">(${6 + i})</span></span>
      <span class="tbar__track">
        <span class="tbar__fill" data-set="${i + 1}" style="width:${Math.max(0, Math.min(100, (t / 4) * 100))}%"></span>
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

/** How the selected rule chose its equation set, and the three components that follow from the pivot. */
function renderSteps(m: Dcm, k: number): void {
  const T = diagonalTerms(m[0], m[4], m[8]);
  $('#steps-title').textContent =
    `${L('How it chose', 'Как избра')}: ${convLabel(convMethod)}${convMethod === 'norm' ? `, k = ${k}` : ''}`;
  let steps: string;
  let set: EquationSet | 0;
  let whyText: string;
  if (convMethod === 'naive') {
    set = T[0] > 0 ? 1 : 0;
    steps = `<li class="step"><span class="step__mark">→</span><span>${L('No test: always equation set 1.', 'Без проверка: винаги набор уравнения 1.')}</span></li>`;
    whyText = L('The candidates are not looked at.', 'Кандидатите не се разглеждат.');
  } else {
    const tr = trace(convMethod, m, k);
    set = tr.result;
    whyText = why(tr, T, k);
    steps =
      tr.method === 'max'
        ? `<li class="step"><span class="step__mark">→</span><span>${L('Compare all four terms; take the largest.', 'Сравнете четирите члена; вземете най-големия.')}</span></li>` +
          tr.steps
            .map(
              (st, i) =>
                `<li class="step ${stepClass(tr, i)}"><span class="step__mark">${st.passed ? '✓' : '·'}</span><span>${tex(st.evaluated)}</span></li>`,
            )
            .join('')
        : tr.steps
            .map(
              (st, i) => `<li class="step ${stepClass(tr, i)}"><span class="step__mark">${st.passed ? '✓' : '✗'}</span>
          <span>${tex(st.condition)}<br/><span class="muted">${tex(st.evaluated)}</span>${st.passed && st.leadsTo ? ` → ${L('set', 'набор')} ${st.leadsTo}` : ''}</span></li>`,
            )
            .join('');
  }
  let result: string;
  if (set === 0) {
    result =
      convMethod === 'naive'
        ? `<p class="bad">${L('4q₄² = 0: equations (10)–(12) would divide by zero.', '4q₄² = 0: уравнения (10)–(12) биха делили на нула.')}</p>`
        : `<p class="bad">${L(`No term exceeds k = ${k}. No quaternion is produced.`, `Нито един член не надхвърля k = ${k}. Не се получава кватернион.`)}</p>`;
  } else {
    result = `
      <p class="trace-set"><span class="chip"><span class="swatch" data-set="${set}"></span>${L('Equation set', 'Набор уравнения')} ${set} · ${L(`${tex(PIVOT[set])} first`, `първо ${tex(PIVOT[set])}`)}</span></p>
      <p class="trace-why">${whyText}</p>
      <div class="trace-solve">${solveSteps(set, m, solveSet(set, m))}</div>`;
  }
  $('#steps-body').innerHTML = `<ol class="steps">${steps}</ol><div class="trace-result">${result}</div>`;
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
  // The error in words: against the true q when the matrix came from one, else against the max-value result.
  const ref = current.q && m === current.dcm ? current.q : solveSet(selectMax(m[0], m[4], m[8]), m);
  const err = attitudeAngle(q, ref);
  const plainBad = Math.abs(n - 1) > 1e-6 && !normalise;
  const plain = plainBad
    ? L(
        `|q| = ${fmtNum(n, 4)}, not 1: this is not a rotation, so the rebuilt matrix stretches or shrinks the body.`,
        `|q| = ${fmtNum(n, 4)}, а не 1: това не е завъртане, така че възстановената матрица разтяга или свива тялото.`,
      )
    : L(
        `In plain words: the converted attitude is ${plainAngle(err)}.`,
        `С прости думи: преобразуваната ориентация е с ${plainAngle(err)}.`,
      );
  const pivot = 0.5 * Math.sqrt(Math.max(t1, 0));
  const kNote =
    convMethod === 'norm'
      ? `<p class="muted conv-k">${L(`k = ${k}, set under <a href="#x-run">Settings</a> in the experiment.`, `k = ${k}, задава се в <a href="#x-run">„Настройки“</a> на експеримента.`)}</p>`
      : naive
        ? `<p class="muted conv-k">${L(
            `No selection: set 1 every time, dividing by ${tex('4q_4')} = ${fmtSci(4 * pivot)}.${pivot < 0.05 ? ' The divisor is close to zero, so rounding errors in C are magnified; compare |q| and the check below with max value.' : ''}`,
            `Без избор: всеки път набор 1, с делене на ${tex('4q_4')} = ${fmtSci(4 * pivot)}.${pivot < 0.05 ? ' Делителят е близо до нула, така че грешките от закръгляне в C се усилват; сравнете |q| и проверката по-долу с максималната стойност.' : ''}`,
          )}</p>`
        : '';
  $('#conv-result').innerHTML = `
    ${kNote}
    <p class="conv-plain${plainBad ? ' bad' : ''}">${plain}</p>
    <p class="conv-set"><span class="chip"><span class="swatch" data-set="${sel}"></span>${L('Equation set', 'Набор уравнения')} ${sel} · ${L(`${tex(PIVOT[sel])} first`, `първо ${tex(PIVOT[sel])}`)}</span></p>
    <div class="qvec">
      <table class="qvec__table" id="conv-q" data-copy-text="${q.map((v) => v.toPrecision(17)).join(', ')}">
        <tbody>${q.map((v, i) => `<tr><th scope="row">${names[i]}</th><td>${fmtNum(v, 9)}</td></tr>`).join('')}</tbody>
      </table>
      ${copyBtn('conv-q', copyQ)}
    </div>
    <dl class="conv-dl">
      <dt>${normalise ? L('|q| before normalising', '|q| преди нормализиране') : '|q|'}</dt><dd>${fmtNum(n, 12)}</dd>
      <dt>max |C(q) − C|</dt><dd>${fmtSci(dcmDistance(back, m))}</dd>
      ${current.q && m === current.dcm ? `<dt>${L(`${term('attitude', 'attitude error')} vs. true q`, `${term('attitude', 'грешка на ориентацията')} спрямо истинския q`)}</dt><dd>${fmtSci(attitudeAngle(q, current.q))} rad</dd>` : ''}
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
    $('#attitude-q-pane').hidden = false;
    $('#attitude-pair').classList.remove('is-single');
    $('#attitude-agree').hidden = true;
    canvas.hidden = true;
    empty.hidden = false;
    empty.textContent = L('No quaternion: nothing to draw.', 'Няма кватернион: няма какво да се начертае.');
    cap.innerHTML = `<span class="bad">${L('The conversion failed.', 'Преобразуването се провали.')}</span>`;
    return;
  }
  canvas.hidden = false;
  empty.hidden = true;
  const back = quatToDcm(q);
  const d = dcmDistance(back, m);
  const agree = d < 1e-9;
  $('#attitude-q-pane').hidden = agree;
  $('#attitude-pair').classList.toggle('is-single', agree);
  const note = $('#attitude-agree');
  note.hidden = !agree;
  note.innerHTML = L(
    `The quaternion from ${escapeHtml(convLabel(convMethod))} rebuilds this attitude: max |C(q) − C| = ${fmtSci(d)}. A second view appears when they differ.`,
    `Кватернионът от „${escapeHtml(convLabel(convMethod))}“ възстановява тази ориентация: max |C(q) − C| = ${fmtSci(d)}. Втори изглед се появява, когато се различават.`,
  );
  if (!agree) viewQ?.show(back, animate);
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
  renderSteps(m, k);
}

/**
 * Show the current attitude in the axis-and-angle control, so it never contradicts the matrix: a named axis when the
 * rotation axis is x, y, z or (1, 1, 1), otherwise the "random" entry set to that axis. The angle is in [0°, 180°].
 */
function syncAxisAngle(): void {
  const q = current.q ?? solveSet(selectMax(current.dcm[0], current.dcm[4], current.dcm[8]), current.dcm);
  const n = Math.hypot(q[0], q[1], q[2], q[3]);
  const s = q[3] < 0 ? -1 / n : 1 / n; // q and -q are the same rotation; take q4 >= 0
  const theta = (2 * Math.acos(Math.min(1, q[3] * s))) / deg;
  const v: V3 = [q[0] * s, q[1] * s, q[2] * s];
  const len = Math.hypot(...v);
  const axisSelect = $('#axang-axis') as HTMLSelectElement;
  if (len > 1e-12) {
    const u = v.map((x) => x / len) as V3;
    const named = AXES.slice(0, 4).find((a) => {
      const w = a.v();
      const wl = Math.hypot(...w);
      return w.every((x, i) => Math.abs(x / wl - u[i]) < 1e-9);
    });
    if (named) axisSelect.value = named.id;
    else {
      randomAxis = u;
      axisSelect.value = 'random';
    }
  }
  ($('#axang-angle') as HTMLInputElement).value = String(Math.round(theta));
  const shown = Math.abs(theta - Math.round(theta)) < 1e-6 ? String(Math.round(theta)) : theta.toFixed(6);
  $('#axang-out').textContent = `${shown}°`;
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
  syncAxisAngle();
  update(true);
}

export function mountExplorer(kGetter: () => number): void {
  getK = kGetter;
  $('#converter-body').innerHTML = converterShell();
  applyShellText();
  view = new AttitudeView($('#attitude') as HTMLCanvasElement);
  viewQ = new AttitudeView($('#attitude-q') as HTMLCanvasElement);
  onLangChange(() => {
    applyShellText();
    $('#preset-note').innerHTML = noteFn();
    if (readMatrix()) update(false);
  });
  $('#converter-body').addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLElement>('[data-preset]');
    if (btn) void applyPreset(btn.dataset.preset!);
    const mb = target.closest<HTMLElement>('[data-conv-method]');
    if (mb) {
      convMethod = mb.dataset.convMethod as ConvMethod;
      $$('[data-conv-method]').forEach((b) => b.setAttribute('aria-checked', String(b === mb)));
      const m = readMatrix();
      if (m) {
        showConverted(m, renderConversion(m), true);
        renderSteps(m, getK());
      }
    }
  });
  $('#conv-normalize').addEventListener('change', () => {
    const m = readMatrix();
    if (m) showConverted(m, renderConversion(m), true);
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
