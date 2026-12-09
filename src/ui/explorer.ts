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
import { METHODS, METHOD_LABELS, type Dcm, type EquationSet, type Quat } from '../core/types';
import { $, $$, escapeHtml, tex } from '../util/dom';
import { fmtNum, fmtSci } from '../util/format';

interface Preset {
  id: string;
  label: string;
  note: string;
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
    label: 'Random',
    note: 'A uniformly random rotation. After a run, it is drawn from the current batch.',
    make: () => fromQ(randomQuaternion(localRng)),
  },
  {
    id: 'identity',
    label: 'Identity',
    note: 'No rotation: q = (0, 0, 0, 1). 4q₄² = 4 and the other terms are 0, so every method picks set 1.',
    make: () => ({ dcm: [1, 0, 0, 0, 1, 0, 0, 0, 1], q: [0, 0, 0, 1] }),
  },
  {
    id: 'x90',
    label: '90° about x',
    note: "q₄ = q₁ = 0.707, so 4q₄² = 4q₁² = 2: an exact tie. Max value keeps the first, set 1. Shepperd's first test is strict (Tr = 1 is not > c₁₁ = 1), so it picks set 2. Both pivots are equally good.",
    make: () => {
      const q = axisAngleToQuat([1, 0, 0], 90 * deg);
      return { dcm: snap(quatToDcm(q)), q };
    },
  },
  {
    id: 'z180',
    label: '180° about z',
    note: 'q₄ = cos 90° = 0, so set 1 would divide by zero. All three methods avoid it and pick set 4 (q₃ = 1).',
    make: () => {
      const q = axisAngleToQuat([0, 0, 1], 180 * deg);
      return { dcm: snap(quatToDcm(q)), q };
    },
  },
  {
    id: 'diag120',
    label: '120° about (1,1,1)',
    note: 'q = (½, ½, ½, ½): all four terms equal 1, a four-way tie. Max value picks set 1, Shepperd falls through every test to set 4, norm constraint picks set 1. Every pivot is 0.5, so all are fine.',
    make: () => ({ dcm: [0, 1, 0, 0, 0, 1, 1, 0, 0], q: [0.5, 0.5, 0.5, 0.5] }),
  },
  {
    id: 'weak',
    label: 'Weak pivot',
    note: 'q₄ = 0.3, so 4q₄² = 0.36, just above k = 0.25. Norm constraint accepts the small pivot q₄ = 0.3. Max value and Shepperd pick q₁ ≈ 0.95. With k above 0.36, norm constraint skips set 1 too.',
    make: () => fromQ(axisAngleToQuat([1, 0, 0], 2 * Math.acos(0.3))),
  },
];

/** Guided tour: each stop loads a preset and says what to look at. */
const TOUR: { preset: string; title: string; text: string }[] = [
  {
    preset: 'identity',
    title: 'Start: no rotation',
    text: 'The satellite is in the reference orientation. q = (0, 0, 0, 1): only q₄ is non-zero, so 4q₄² = 4 and every method picks equation set 1.',
  },
  {
    preset: 'z180',
    title: 'Half a turn: q₄ = 0',
    text: 'Try the 180° preset: q₄ = cos 90° = 0, so set 1 would divide by zero. Watch the satellite turn half way round the z axis, then see which set each method picks instead: all three choose set 4 (q₃ = 1).',
  },
  {
    preset: 'weak',
    title: 'A weak pivot',
    text: 'q₄ = 0.3 gives 4q₄² = 0.36, just above k = 0.25. The norm constraint accepts the small pivot q₄; max value and Shepperd take q₁ ≈ 0.95. Both answers are correct, but the norm constraint divides by 4 × 0.3 instead of 4 × 0.95. Move the k slider (Experiment section) above 0.36 and the norm constraint switches too.',
  },
  {
    preset: 'x90',
    title: 'An exact tie',
    text: "90° about x: q₄ = q₁ = 0.707. Max value keeps the first of two equal terms (set 1); Shepperd's strict test sends it to set 2. Both pivots are 0.707, so both are fine. Ties like this have probability zero for random rotations.",
  },
  {
    preset: 'diag120',
    title: 'A four-way tie',
    text: '120° about (1, 1, 1): all four components are ½, so every term equals 1. Each method breaks the tie its own way, and every pivot is 0.5, exactly the guaranteed minimum for max value.',
  },
  {
    preset: 'random',
    title: 'Your turn: random rotations',
    text: 'Press "Random" a few times (after a run it draws from the generated batch). Max value and Shepperd always agree; the norm constraint usually picks set 1. Check the "vs. true q" error: it stays near 10⁻¹⁶.',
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
    $('#preset-note').innerHTML = `${theta}° about ${name}: ${tex(`q_4 = \\cos(\\theta/2) = ${q[3].toFixed(3)}`)}.
      Drag slowly and watch the selected set change where two diagonal terms cross; about x the switches are at 90° and 270°.`;
    writeMatrix(current.dcm);
    update(false);
  });
}

const SET_NAMES = ['4q_4^2', '4q_1^2', '4q_2^2', '4q_3^2'];
const PIVOT: Record<EquationSet, string> = { 1: 'q_4', 2: 'q_1', 3: 'q_2', 4: 'q_3' };

function renderShell(): string {
  return `
  <p class="section-lede">Pick a matrix, or type your own, and follow each method's decision step by step.
  Each method's quaternion is converted back to a matrix to check the result.</p>
  <div class="explorer-top explorer-top--tour">
    <section class="card tour" aria-labelledby="tour-title" aria-live="polite">
      <div class="tour__head">
        <h3 id="tour-title">Guided tour</h3>
        <span class="tour__count" id="tour-count"></span>
      </div>
      <h4 id="tour-step-title"></h4>
      <p id="tour-text"></p>
      <div class="tour__nav">
        <button type="button" class="btn btn--small btn--ghost" data-tour="prev">← Back</button>
        <button type="button" class="btn btn--small btn--primary" data-tour="next">Next →</button>
      </div>
    </section>
    <figure class="card attitude">
      <div class="card__head">
        <figcaption><h3>The rotation in 3D</h3></figcaption>
        <button type="button" class="btn btn--small btn--ghost" id="attitude-replay">Replay</button>
      </div>
      <canvas id="attitude" class="attitude__canvas" role="img" aria-label="Satellite turned to the attitude of the current matrix"></canvas>
      <p class="attitude__caption" id="attitude-caption"></p>
      <p class="muted attitude__legend">Dashed grey: reference axes X, Y, Z. Coloured: the satellite's own axes x, y, z. Dotted: the rotation axis.</p>
    </figure>
  </div>
  <div class="explorer-top">
    <div class="card">
      <div class="presets" role="group" aria-label="Example matrices">
        ${PRESETS.map((p) => `<button type="button" class="btn btn--small btn--ghost" data-preset="${p.id}" aria-pressed="false">${p.label}</button>`).join('')}
      </div>
      <div class="axang" role="group" aria-label="Build a rotation from an axis and an angle">
        <label class="axang__axis">Axis
          <select id="axang-axis">
            ${AXES.map((a) => `<option value="${a.id}">${a.label}</option>`).join('')}
          </select>
        </label>
        <label class="axang__angle"><span>Angle θ = <output id="axang-out">0°</output></span>
          <input id="axang-angle" type="range" min="0" max="360" step="1" value="0" />
        </label>
      </div>
      <div class="matrix" id="matrix" role="group" aria-label="Rotation matrix C, editable">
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
      <h3 style="margin-bottom:.25rem">Diagonal terms (18)–(21)</h3>
      <p class="muted" style="font-size:.85rem">Each term equals 4 × the square of one component; the largest gives the safest ${term('pivot', 'pivot')}. The four always sum to 4.</p>
      <div class="tbars" id="tbars"></div>
      <p class="tbars__legend" id="tbars-legend"></p>
    </div>
  </div>
  <div class="grid-3" id="traces" style="margin-top:1.25rem"></div>`;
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
  $('#tbars-legend').innerHTML = `Scale 0 to 4. The black line marks the norm-constraint threshold k = ${k}.`;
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
        ? `<li class="step"><span class="step__mark">→</span><span>Compare all four terms; take the largest.</span></li>` +
          tr.steps
            .map(
              (s, i) =>
                `<li class="step ${stepClass(tr, i)}"><span class="step__mark">${s.passed ? '✓' : '·'}</span><span>${tex(s.evaluated)}</span></li>`,
            )
            .join('')
        : tr.steps
            .map(
              (s, i) => `<li class="step ${stepClass(tr, i)}"><span class="step__mark">${s.passed ? '✓' : '✗'}</span>
          <span>${tex(s.condition)}<br/><span class="muted">${tex(s.evaluated)}</span>${s.passed && s.leadsTo ? ` → set ${s.leadsTo}` : ''}</span></li>`,
            )
            .join('');

    let result: string;
    if (tr.result === 0) {
      result = `<p><strong>Error:</strong> no term exceeds k = ${k}. No quaternion is produced.</p>`;
    } else {
      const q = solveSet(tr.result, m);
      const back = quatToDcm(q);
      const recon = dcmDistance(back, m);
      const pivot = q[[3, 0, 1, 2][tr.result - 1]];
      result = `
        <p style="margin:0"><span class="chip"><span class="swatch" data-set="${tr.result}"></span>Equation set ${tr.result} · ${tex(PIVOT[tr.result])} first</span></p>
        <dl>
          <dt>pivot</dt><dd>${tex(PIVOT[tr.result])} = ${fmtNum(pivot, 4)}</dd>
          <dt>q (q₁, q₂, q₃, q₄)</dt><dd class="q">${q.map((v) => fmtNum(v, 4)).join(', ')}</dd>
          <dt>|q|</dt><dd>${fmtNum(quatNorm(q), 12)}</dd>
          <dt>max |M(q) − C|</dt><dd>${fmtSci(recon)}</dd>
          ${qTrue ? `<dt>vs. true q</dt><dd>${fmtSci(quatSignlessError(q, qTrue))}</dd>` : ''}
        </dl>`;
    }
    return `
      <article class="card trace-card" data-method="${method}">
        <h4><span class="swatch" data-method="${method}"></span> ${escapeHtml(METHOD_LABELS[method])}${method === 'norm' ? `, k = ${k}` : ''}</h4>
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
    ? `Valid rotation: det C = ${fmtNum(det, 6)}, max |CᵀC − I| = ${fmtSci(orth)}`
    : `<span class="bad">Not a proper rotation</span> (det C = ${fmtNum(det, 4)}, max |CᵀC − I| = ${fmtNum(orth, 4)}). The methods still run, but the quaternion will not reproduce C.`;
}

function renderAttitudeCaption(m: Dcm): void {
  const el = $('#attitude-caption');
  if (orthogonalityError(m) > 1e-6 || Math.abs(determinant(m) - 1) > 1e-6) {
    el.innerHTML = '<span class="bad">Not a proper rotation:</span> the drawing applies the matrix as it is.';
    return;
  }
  let q = solveSet(selectMax(m[0], m[4], m[8]), m);
  if (q[3] < 0) q = q.map((v) => -v) as unknown as Quat;
  const theta = 2 * Math.acos(Math.min(1, q[3]));
  const s = Math.sin(theta / 2);
  const axis =
    s > 1e-9 ? `axis (${[q[0], q[1], q[2]].map((v) => fmtNum(v / s, 3)).join(', ')})` : 'no axis (no rotation)';
  const warn =
    Math.abs(q[3]) < 0.05 ? ` <strong class="bad">q₄ ≈ 0: equation set 1 would divide by (almost) zero.</strong>` : '';
  el.innerHTML = `θ = ${fmtNum((theta * 180) / Math.PI, 1)}°, ${axis}. ${tex('q_4 = \\cos(\\theta/2)')} = ${fmtNum(q[3], 3)}.${warn}`;
}

function renderTour(): void {
  const t = TOUR[tourStep];
  $('#tour-count').textContent = `${tourStep + 1} / ${TOUR.length}`;
  $('#tour-step-title').textContent = t.title;
  $('#tour-text').textContent = t.text;
  ($('[data-tour="prev"]') as HTMLButtonElement).disabled = tourStep === 0;
  ($('[data-tour="next"]') as HTMLButtonElement).disabled = tourStep === TOUR.length - 1;
}

function update(animate = false): void {
  const m = readMatrix();
  if (!m) {
    $('#matrix-meta').innerHTML = '<span class="bad">Enter a number in every cell.</span>';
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
  $('#preset-note').textContent = p.note;
  writeMatrix(current.dcm);
  update(true);
}

export function mountExplorer(kGetter: () => number): void {
  getK = kGetter;
  $('#explorer-body').innerHTML = renderShell();
  view = new AttitudeView($('#attitude') as HTMLCanvasElement);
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
    $('#preset-note').textContent = 'Custom matrix. Values that are not a proper rotation are flagged above.';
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
