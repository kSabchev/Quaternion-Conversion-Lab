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
import { trace, type Trace } from '../core/selectors';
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

let current: { dcm: Dcm; q: Quat | null } = PRESETS[1].make();
let activePreset = 'identity';
let getK: () => number = () => 0.25;

const SET_NAMES = ['4q_4^2', '4q_1^2', '4q_2^2', '4q_3^2'];
const PIVOT: Record<EquationSet, string> = { 1: 'q_4', 2: 'q_1', 3: 'q_2', 4: 'q_3' };

function renderShell(): string {
  return `
  <p class="section-lede">Pick a matrix, or type your own, and follow each method's decision step by step.
  Each method's quaternion is converted back to a matrix to check the result.</p>
  <div class="explorer-top">
    <div class="card">
      <div class="presets" role="group" aria-label="Example matrices">
        ${PRESETS.map((p) => `<button type="button" class="btn btn--small btn--ghost" data-preset="${p.id}" aria-pressed="false">${p.label}</button>`).join('')}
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
      <p class="muted" style="font-size:.85rem">Each term equals 4 × the square of one component. The four always sum to 4.</p>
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

function update(): void {
  const m = readMatrix();
  if (!m) {
    $('#matrix-meta').innerHTML = '<span class="bad">Enter a number in every cell.</span>';
    return;
  }
  const k = getK();
  renderMeta(m);
  renderBars(m, k);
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
  update();
}

export function mountExplorer(kGetter: () => number): void {
  getK = kGetter;
  $('#explorer-body').innerHTML = renderShell();
  $('#explorer-body').addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-preset]');
    if (btn) void applyPreset(btn.dataset.preset!);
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
