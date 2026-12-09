import { diagonalTerms, solveSet } from '../core/equations';
import { Rng } from '../core/rng';
import {
  axisAngleToQuat,
  dcmDistance,
  determinant,
  orthogonalityError,
  quatNorm,
  quatSignlessError,
  quatToDcm,
  randomQuaternion,
} from '../core/rotation';
import { selectMax, trace, type Trace } from '../core/selectors';
import { AttitudeView } from './attitude3d';
import { term } from './glossary';
import { METHODS, type Dcm, type EquationSet, type Quat } from '../core/types';
import { $, $$, escapeHtml, tex } from '../util/dom';
import { L, onLangChange } from '../i18n';
import { methodLabel } from './results';
import { fmtNum, fmtSci } from '../util/format';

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

const PRESETS: Preset[] = [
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
        'q₄ = cos 90° = 0, so set 1 would divide by zero. All three methods avoid it and pick set 4 (q₃ = 1).',
        'q₄ = cos 90° = 0, така че набор 1 би делил на нула. И трите метода го избягват и избират набор 4 (q₃ = 1).',
      ),
    make: () => {
      const q = axisAngleToQuat([0, 0, 1], 180 * deg);
      return { dcm: snap(quatToDcm(q)), q };
    },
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
];

/** Guided tour: each stop loads a preset and says what to look at. */
const TOUR: { preset: string; title: () => string; text: () => string }[] = [
  {
    preset: 'identity',
    title: () => L('Start: no rotation', 'Начало: без завъртане'),
    text: () =>
      L(
        'The satellite is in the reference orientation. q = (0, 0, 0, 1): only q₄ is non-zero, so 4q₄² = 4 and every method picks equation set 1.',
        'Спътникът е в началната ориентация. q = (0, 0, 0, 1): само q₄ е различен от нула, така че 4q₄² = 4 и всеки метод избира набор уравнения 1.',
      ),
  },
  {
    preset: 'z180',
    title: () => L('Half a turn: q₄ = 0', 'Половин оборот: q₄ = 0'),
    text: () =>
      L(
        'Try the 180° preset: q₄ = cos 90° = 0, so set 1 would divide by zero. Watch the satellite turn half way round the z axis, then see which set each method picks instead: all three choose set 4 (q₃ = 1).',
        'Примерът със 180°: q₄ = cos 90° = 0, така че набор 1 би делил на нула. Вижте как спътникът се завърта наполовина около оста z и кой набор избира всеки метод вместо това: и трите избират набор 4 (q₃ = 1).',
      ),
  },
  {
    preset: 'weak',
    title: () => L('A weak pivot', 'Слаб опорен компонент'),
    text: () =>
      L(
        'q₄ = 0.3 gives 4q₄² = 0.36, just above k = 0.25. The norm constraint accepts the small pivot q₄; max value and Shepperd take q₁ ≈ 0.95. Both answers are correct, but the norm constraint divides by 4 × 0.3 instead of 4 × 0.95. Move the k slider (Experiment section) above 0.36 and the norm constraint switches too.',
        'q₄ = 0.3 дава 4q₄² = 0.36, малко над k = 0.25. Ограничението по норма приема малкия опорен компонент q₄; максималната стойност и Шепърд вземат q₁ ≈ 0.95. И двата отговора са верни, но ограничението по норма дели на 4 × 0.3 вместо на 4 × 0.95. Преместете плъзгача за k (раздел „Експеримент“) над 0.36 и ограничението по норма също ще смени набора.',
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
        'Press "Random" a few times (after a run it draws from the generated batch). Max value and Shepperd always agree; the norm constraint usually picks set 1. Check the "vs. true q" error: it stays near 10⁻¹⁶.',
        'Натиснете „Случайно“ няколко пъти (след пускане завъртането се взема от генерираната извадка). Максималната стойност и Шепърд винаги съвпадат; ограничението по норма обикновено избира набор 1. Вижте грешката „спрямо истинския q“: тя остава около 10⁻¹⁶.',
      ),
  },
];
let tourStep = 0;
let view: AttitudeView | null = null;

let current: { dcm: Dcm; q: Quat | null } = PRESETS[1].make();
let activePreset = 'identity';
let getK: () => number = () => 0.25;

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

function renderShell(): string {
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
    <figure class="card attitude">
      <div class="card__head">
        <figcaption><h3 data-ex="view3d"></h3></figcaption>
        <button type="button" class="btn btn--small btn--ghost" id="attitude-replay" data-ex="replay"></button>
      </div>
      <canvas id="attitude" class="attitude__canvas" role="img" data-ex-label="canvas"></canvas>
      <p class="attitude__caption" id="attitude-caption"></p>
      <p class="muted attitude__legend" data-ex="legend"></p>
    </figure>
  </div>
  <div class="explorer-top">
    <div class="card">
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
      <div class="matrix" id="matrix" role="group" data-ex-label="matrix">
        ${Array.from({ length: 9 }, (_, i) => {
          const r = Math.floor(i / 3) + 1,
            c = (i % 3) + 1;
          return `<input type="text" inputmode="decimal" aria-label="c${r}${c}" data-i="${i}" class="${r === c ? 'is-diag' : ''}" spellcheck="false" />`;
        }).join('')}
      </div>
      <p class="matrix-meta" id="matrix-meta"></p>
      <div class="note preset-note"><span class="note__icon">i</span><p id="preset-note"></p></div>
    </div>
    <div class="card">
      <h3 style="margin-bottom:.25rem" data-ex="diagTitle"></h3>
      <p class="muted" style="font-size:.85rem" data-ex="diagText"></p>
      <div class="tbars" id="tbars"></div>
      <p class="tbars__legend" id="tbars-legend"></p>
    </div>
  </div>
  <div class="grid-3" id="traces" style="margin-top:1.25rem"></div>`;
}

const SHELL: Record<string, () => string> = {
  lede: () =>
    L(
      "Pick a matrix, or type your own, and follow each method's decision step by step. Each method's quaternion is converted back to a matrix to check the result.",
      'Изберете матрица или въведете своя и проследете решението на всеки метод стъпка по стъпка. Кватернионът от всеки метод се преобразува обратно в матрица за проверка.',
    ),
  tour: () => L('Guided tour', 'Обиколка с пояснения'),
  back: () => L('← Back', '← Назад'),
  next: () => L('Next →', 'Напред →'),
  view3d: () => L('The rotation in 3D', 'Завъртането в 3D'),
  replay: () => L('Replay', 'Повтори'),
  legend: () =>
    L(
      "Dashed grey: reference axes X, Y, Z. Coloured: the satellite's own axes x, y, z. Dotted: the rotation axis.",
      'Сив пунктир: осите на отправната система X, Y, Z. Цветни: собствените оси на спътника x, y, z. Точки: оста на завъртане.',
    ),
  axis: () => L('Axis', 'Ос'),
  angle: () => L('Angle', 'Ъгъл'),
  randomAxis: () => L('random', 'случайна'),
  diagTitle: () => L('Diagonal terms (18)–(21)', 'Диагонални членове (18)–(21)'),
  diagText: () =>
    L(
      `Each term equals 4 × the square of one component; the largest gives the safest ${term('pivot', 'pivot')}. The four always sum to 4.`,
      `Всеки член е 4 × квадрата на един компонент; най-големият дава най-сигурния ${term('pivot', 'опорен компонент')}. Сборът на четирите винаги е 4.`,
    ),
  ...Object.fromEntries(PRESETS.map((p) => [`preset-${p.id}`, p.label])),
};

const SHELL_LABELS: Record<string, () => string> = {
  presets: () => L('Example matrices', 'Примерни матрици'),
  axang: () => L('Build a rotation from an axis and an angle', 'Завъртане по ос и ъгъл'),
  matrix: () => L('Rotation matrix C, editable', 'Матрица на завъртане C, може да се редактира'),
  canvas: () =>
    L('Satellite turned to the attitude of the current matrix', 'Спътникът, завъртян според текущата матрица'),
};

function applyShellText(): void {
  $$('[data-ex]', $('#explorer-body')).forEach((el) => (el.innerHTML = SHELL[el.dataset.ex!]()));
  $$('[data-ex-label]', $('#explorer-body')).forEach((el) =>
    el.setAttribute('aria-label', SHELL_LABELS[el.dataset.exLabel!]()),
  );
}

/** The note under the matrix: a function, so it follows a language switch. */
let noteFn: () => string = () => '';
function setNote(fn: () => string): void {
  noteFn = fn;
  $('#preset-note').innerHTML = fn();
}

function readMatrix(): Dcm | null {
  const vals = $$('#matrix input').map((el) => Number((el as HTMLInputElement).value.replace(',', '.')));
  return vals.some((v) => !Number.isFinite(v)) ? null : (vals as unknown as Dcm);
}

function writeMatrix(m: Dcm): void {
  $$('#matrix input').forEach((el, i) => {
    const v = m[i];
    (el as HTMLInputElement).value = Number.isInteger(v) ? String(v) : fmtNum(v, 6);
  });
}

function renderBars(m: Dcm, k: number): void {
  const T = diagonalTerms(m[0], m[4], m[8]);
  const kPct = (k / 4) * 100;
  $('#tbars').innerHTML = T.map(
    (t, i) => `
    <div class="tbar" title="${SET_NAMES[i].replace(/[_^]/g, '')} = ${t.toFixed(6)}">
      <span class="tbar__label"><span class="swatch" data-set="${i + 1}"></span>${tex(SET_NAMES[i])}<span class="eq-num">(${18 + i})</span></span>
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

function stepClass(tr: Trace, i: number): string {
  const s = tr.steps[i];
  if (tr.method === 'max') return s.passed ? 'step--pass' : 'step--fail';
  return s.passed ? 'step--pass' : 'step--fail';
}

function renderTraces(m: Dcm, qTrue: Quat | null, k: number): void {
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
      const back = quatToDcm(q);
      const recon = dcmDistance(back, m);
      const pivot = q[[3, 0, 1, 2][tr.result - 1]];
      result = `
        <p style="margin:0"><span class="chip"><span class="swatch" data-set="${tr.result}"></span>${L('Equation set', 'Набор уравнения')} ${tr.result} · ${L(`${tex(PIVOT[tr.result])} first`, `първо ${tex(PIVOT[tr.result])}`)}</span></p>
        <dl>
          <dt>${L('pivot', 'опорен')}</dt><dd>${tex(PIVOT[tr.result])} = ${fmtNum(pivot, 4)}</dd>
          <dt>q (q₁, q₂, q₃, q₄)</dt><dd class="q">${q.map((v) => fmtNum(v, 4)).join(', ')}</dd>
          <dt>|q|</dt><dd>${fmtNum(quatNorm(q), 12)}</dd>
          <dt>max |M(q) − C|</dt><dd>${fmtSci(recon)}</dd>
          ${qTrue ? `<dt>${L('vs. true q', 'спрямо истинския q')}</dt><dd>${fmtSci(quatSignlessError(q, qTrue))}</dd>` : ''}
        </dl>`;
    }
    return `
      <article class="card trace-card" data-method="${method}">
        <h4><span class="swatch" data-method="${method}"></span> ${escapeHtml(methodLabel(method))}${method === 'norm' ? `, k = ${k}` : ''}</h4>
        <ol class="steps">${steps}</ol>
        <div class="trace-result">${result}</div>
      </article>`;
  }).join('');
}

function renderMeta(m: Dcm): void {
  const orth = orthogonalityError(m);
  const det = determinant(m);
  const ok = orth < 1e-6 && Math.abs(det - 1) < 1e-6;
  $('#matrix-meta').innerHTML = ok
    ? L(
        `Valid rotation: det C = ${fmtNum(det, 6)}, max |CᵀC − I| = ${fmtSci(orth)}`,
        `Валидно завъртане: det C = ${fmtNum(det, 6)}, max |CᵀC − I| = ${fmtSci(orth)}`,
      )
    : L(
        `<span class="bad">Not a proper rotation</span> (det C = ${fmtNum(det, 4)}, max |CᵀC − I| = ${fmtNum(orth, 4)}). The methods still run, but the quaternion will not reproduce C.`,
        `<span class="bad">Не е истинско завъртане</span> (det C = ${fmtNum(det, 4)}, max |CᵀC − I| = ${fmtNum(orth, 4)}). Методите пак работят, но кватернионът няма да възпроизведе C.`,
      );
}

function renderAttitudeCaption(m: Dcm): void {
  const el = $('#attitude-caption');
  if (orthogonalityError(m) > 1e-6 || Math.abs(determinant(m) - 1) > 1e-6) {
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
      `<span class="bad">${L('Enter a number in every cell.', 'Въведете число във всяка клетка.')}</span>`;
    return;
  }
  const k = getK();
  renderMeta(m);
  renderBars(m, k);
  renderAttitudeCaption(m);
  view?.show(m, animate);
  renderTraces(m, current.dcm === m ? current.q : matchesCurrent(m) ? current.q : null, k);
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
  $('#explorer-body').innerHTML = renderShell();
  applyShellText();
  view = new AttitudeView($('#attitude') as HTMLCanvasElement);
  onLangChange(() => {
    applyShellText();
    renderTour();
    $('#preset-note').innerHTML = noteFn();
    if (readMatrix()) update(false);
  });
  renderTour();
  $('#explorer-body').addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest<HTMLElement>('[data-preset]');
    if (btn) void applyPreset(btn.dataset.preset!);
    const nav = target.closest<HTMLElement>('[data-tour]');
    if (nav) {
      tourStep = Math.max(0, Math.min(TOUR.length - 1, tourStep + (nav.dataset.tour === 'next' ? 1 : -1)));
      renderTour();
      void applyPreset(TOUR[tourStep].preset);
    }
  });
  $('#attitude-replay').addEventListener('click', () => view?.replay());
  $('#axang-angle').addEventListener('input', onAxisAngle);
  $('#axang-axis').addEventListener('change', () => {
    if (($('#axang-axis') as HTMLSelectElement).value === 'random') randomAxis = null;
    onAxisAngle();
  });
  $('#matrix').addEventListener('input', () => {
    $$('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    setNote(() =>
      L(
        'Custom matrix. Values that are not a proper rotation are flagged above.',
        'Собствена матрица. Стойности, които не са истинско завъртане, се отбелязват по-горе.',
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
