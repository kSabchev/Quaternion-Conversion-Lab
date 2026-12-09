import { Rng } from './rng';
import { selectMax, selectNorm, selectShepperd } from './selectors';
import { solveSetInto } from './equations';
import type { MethodId } from './types';

/**
 * Batch generation and benchmarking on structure-of-arrays buffers.
 *
 * All three methods read the same matrices, so the comparison is fair.
 * Every hot loop accumulates a result (counts or a checksum), so the JIT
 * cannot remove the work it is timing.
 */

export interface Batch {
  n: number;
  seed: number;
  c11: Float64Array;
  c12: Float64Array;
  c13: Float64Array;
  c21: Float64Array;
  c22: Float64Array;
  c23: Float64Array;
  c31: Float64Array;
  c32: Float64Array;
  c33: Float64Array;
  /** True quaternions of the first `verifyCount` samples, interleaved [q1,q2,q3,q4,…]. */
  qTrue: Float64Array;
  verifyCount: number;
}

export const DEFAULT_VERIFY_COUNT = 20_000;

/** Counts per selection: index 0 = error branch, 1..4 = equation sets. */
export type Counts = [number, number, number, number, number];

export function generateBatch(
  n: number,
  seed: number,
  onProgress?: (done: number) => void,
  verifyCount = DEFAULT_VERIFY_COUNT,
): Batch {
  const rng = new Rng(seed);
  const mk = () => new Float64Array(n);
  const b: Batch = {
    n,
    seed,
    c11: mk(),
    c12: mk(),
    c13: mk(),
    c21: mk(),
    c22: mk(),
    c23: mk(),
    c31: mk(),
    c32: mk(),
    c33: mk(),
    verifyCount: Math.min(n, verifyCount),
    qTrue: new Float64Array(4 * Math.min(n, verifyCount)),
  };
  const chunk = 50_000;
  for (let i = 0; i < n; i++) {
    let q1: number, q2: number, q3: number, q4: number, norm: number;
    do {
      q1 = rng.gaussian();
      q2 = rng.gaussian();
      q3 = rng.gaussian();
      q4 = rng.gaussian();
      norm = Math.sqrt(q1 * q1 + q2 * q2 + q3 * q3 + q4 * q4);
    } while (norm < 1e-12);
    q1 /= norm;
    q2 /= norm;
    q3 /= norm;
    q4 /= norm;
    // eq. (15), corrected c23
    b.c11[i] = q4 * q4 + q1 * q1 - q2 * q2 - q3 * q3;
    b.c12[i] = 2 * (q1 * q2 + q4 * q3);
    b.c13[i] = 2 * (q1 * q3 - q4 * q2);
    b.c21[i] = 2 * (q1 * q2 - q4 * q3);
    b.c22[i] = q4 * q4 - q1 * q1 + q2 * q2 - q3 * q3;
    b.c23[i] = 2 * (q2 * q3 + q4 * q1);
    b.c31[i] = 2 * (q1 * q3 + q4 * q2);
    b.c32[i] = 2 * (q2 * q3 - q4 * q1);
    b.c33[i] = q4 * q4 - q1 * q1 - q2 * q2 + q3 * q3;
    if (i < b.verifyCount) {
      b.qTrue[4 * i] = q1;
      b.qTrue[4 * i + 1] = q2;
      b.qTrue[4 * i + 2] = q3;
      b.qTrue[4 * i + 3] = q4;
    }
    if (onProgress && (i + 1) % chunk === 0) onProgress(i + 1);
  }
  onProgress?.(n);
  return b;
}

/* ------------------------------ selection only ------------------------------ */

function countMax(b: Batch, out: Int32Array): void {
  const { n, c11, c22, c33 } = b;
  for (let i = 0; i < n; i++) out[selectMax(c11[i], c22[i], c33[i])]++;
}

function countShepperd(b: Batch, out: Int32Array): void {
  const { n, c11, c22, c33 } = b;
  for (let i = 0; i < n; i++) out[selectShepperd(c11[i], c22[i], c33[i])]++;
}

function countNorm(b: Batch, k: number, out: Int32Array): void {
  const { n, c11, c22, c33 } = b;
  for (let i = 0; i < n; i++) out[selectNorm(c11[i], c22[i], c33[i], k)]++;
}

/** Count how often each equation set is selected. */
export function runSelection(b: Batch, method: MethodId, k: number): Counts {
  const out = new Int32Array(5);
  if (method === 'max') countMax(b, out);
  else if (method === 'shepperd') countShepperd(b, out);
  else countNorm(b, k, out);
  return [out[0], out[1], out[2], out[3], out[4]];
}

/* --------------------------- selection + quaternion --------------------------- */

/** Full DCM → quaternion conversion for every sample. Returns a checksum. */
export function runConversion(b: Batch, method: MethodId, k: number): number {
  const { n, c11, c12, c13, c21, c22, c23, c31, c32, c33 } = b;
  const q = new Float64Array(4);
  let checksum = 0;
  if (method === 'max') {
    for (let i = 0; i < n; i++) {
      const s = selectMax(c11[i], c22[i], c33[i]);
      solveSetInto(s, c11[i], c12[i], c13[i], c21[i], c22[i], c23[i], c31[i], c32[i], c33[i], q);
      checksum += q[0] + q[1] + q[2] + q[3];
    }
  } else if (method === 'shepperd') {
    for (let i = 0; i < n; i++) {
      const s = selectShepperd(c11[i], c22[i], c33[i]);
      solveSetInto(s, c11[i], c12[i], c13[i], c21[i], c22[i], c23[i], c31[i], c32[i], c33[i], q);
      checksum += q[0] + q[1] + q[2] + q[3];
    }
  } else {
    for (let i = 0; i < n; i++) {
      const s = selectNorm(c11[i], c22[i], c33[i], k);
      if (s === 0) continue; // error branch: no quaternion
      solveSetInto(s, c11[i], c12[i], c13[i], c21[i], c22[i], c23[i], c31[i], c32[i], c33[i], q);
      checksum += q[0] + q[1] + q[2] + q[3];
    }
  }
  return checksum;
}

/* --------------------------------- verification --------------------------------- */

export interface Verification {
  /** max | |q·q_true| − 1 | over the verified subset. */
  maxSignlessError: number;
  /** max | ‖q‖ − 1 |. */
  maxNormError: number;
  checked: number;
}

export function verify(b: Batch, method: MethodId, k: number): Verification {
  const q = new Float64Array(4);
  let maxSignlessError = 0;
  let maxNormError = 0;
  let checked = 0;
  for (let i = 0; i < b.verifyCount; i++) {
    const c11 = b.c11[i],
      c22 = b.c22[i],
      c33 = b.c33[i];
    const s =
      method === 'max'
        ? selectMax(c11, c22, c33)
        : method === 'shepperd'
          ? selectShepperd(c11, c22, c33)
          : selectNorm(c11, c22, c33, k);
    if (s === 0) continue;
    solveSetInto(s, c11, b.c12[i], b.c13[i], b.c21[i], c22, b.c23[i], b.c31[i], b.c32[i], c33, q);
    const t = b.qTrue;
    const dot = q[0] * t[4 * i] + q[1] * t[4 * i + 1] + q[2] * t[4 * i + 2] + q[3] * t[4 * i + 3];
    const norm = Math.hypot(q[0], q[1], q[2], q[3]);
    maxSignlessError = Math.max(maxSignlessError, Math.abs(Math.abs(dot) - 1));
    maxNormError = Math.max(maxNormError, Math.abs(norm - 1));
    checked++;
  }
  return { maxSignlessError, maxNormError, checked };
}

/** Fraction of samples on which Shepperd and max value pick the same set. */
export function agreementShepperdMax(b: Batch): number {
  const { n, c11, c22, c33 } = b;
  let same = 0;
  for (let i = 0; i < n; i++) {
    if (selectMax(c11[i], c22[i], c33[i]) === selectShepperd(c11[i], c22[i], c33[i])) same++;
  }
  return n === 0 ? 1 : same / n;
}

/* ---------------------------------- benchmark ---------------------------------- */

export interface TimingStats {
  median: number;
  min: number;
  max: number;
  /** Every repetition, in ms. */
  samples: number[];
}

export interface MethodResult {
  counts: Counts;
  selectMs: TimingStats;
  convertMs: TimingStats;
  verification: Verification;
  checksum: number;
}

export interface BenchmarkResult {
  n: number;
  seed: number;
  k: number;
  reps: number;
  agreementShepperdMax: number;
  methods: Record<MethodId, MethodResult>;
}

function stats(samples: number[]): TimingStats {
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return { median, min: sorted[0], max: sorted[sorted.length - 1], samples };
}

const ORDER: readonly MethodId[] = ['max', 'shepperd', 'norm'];

/**
 * Time every method: one warm-up pass each, then `reps` timed passes.
 * Repetitions are interleaved across methods so slow drift (thermal, GC)
 * affects all methods equally.
 */
export function benchmark(
  b: Batch,
  k: number,
  reps: number,
  now: () => number = () => performance.now(),
  onProgress?: (done: number, total: number) => void,
): BenchmarkResult {
  const counts = {} as Record<MethodId, Counts>;
  const sel: Record<MethodId, number[]> = { max: [], shepperd: [], norm: [] };
  const conv: Record<MethodId, number[]> = { max: [], shepperd: [], norm: [] };
  const checksum: Record<MethodId, number> = { max: 0, shepperd: 0, norm: 0 };

  for (const m of ORDER) {
    counts[m] = runSelection(b, m, k); // warm-up + the counts we report
    checksum[m] = runConversion(b, m, k); // warm-up
  }

  const total = reps * ORDER.length;
  let done = 0;
  for (let r = 0; r < reps; r++) {
    for (const m of ORDER) {
      let t0 = now();
      const c = runSelection(b, m, k);
      sel[m].push(now() - t0);
      if (c[1] !== counts[m][1]) throw new Error('Non-deterministic selection'); // keeps result live

      t0 = now();
      const cs = runConversion(b, m, k);
      conv[m].push(now() - t0);
      if (cs !== checksum[m]) throw new Error('Non-deterministic conversion');
      onProgress?.(++done, total);
    }
  }

  const methods = {} as Record<MethodId, MethodResult>;
  for (const m of ORDER) {
    methods[m] = {
      counts: counts[m],
      selectMs: stats(sel[m]),
      convertMs: stats(conv[m]),
      verification: verify(b, m, k),
      checksum: checksum[m],
    };
  }
  return { n: b.n, seed: b.seed, k, reps, agreementShepperdMax: agreementShepperdMax(b), methods };
}

/* --------------------------- branch-prediction test --------------------------- */

/** A batch that holds only the diagonal, which is all the selection rules read. */
export function diagonalBatch(c11: Float64Array, c22: Float64Array, c33: Float64Array): Batch {
  const none = new Float64Array(0);
  return {
    n: c11.length,
    seed: 0,
    c11,
    c12: none,
    c13: none,
    c21: none,
    c22,
    c23: none,
    c31: none,
    c32: none,
    c33,
    verifyCount: 0,
    qTrue: none,
  };
}

export interface BranchTest {
  /** Median selection time on the batch in random order, ms. */
  shuffledMs: TimingStats;
  /** Median selection time on the same matrices sorted by the set this method picks, ms. */
  sortedMs: TimingStats;
}

/**
 * Hypothesis: max value and Shepperd are slow because the chosen set is random
 * (25 % each), so the processor mispredicts the branch often. If so, sorting the
 * matrices by chosen set (same work, predictable branches) should make them faster.
 * Only the diagonal is needed for selection, so only c11, c22, c33 are reordered.
 */
export function branchPredictionTest(
  b: Batch,
  k: number,
  reps: number,
  now: () => number = () => performance.now(),
  methods: readonly MethodId[] = ORDER,
): Record<MethodId, BranchTest> {
  const result = {} as Record<MethodId, BranchTest>;
  for (const m of methods) {
    // counting sort of sample indices by the set this method picks
    const { n, c11, c22, c33 } = b;
    const sel = new Uint8Array(n);
    const start = new Int32Array(6);
    for (let i = 0; i < n; i++) {
      const s =
        m === 'max'
          ? selectMax(c11[i], c22[i], c33[i])
          : m === 'shepperd'
            ? selectShepperd(c11[i], c22[i], c33[i])
            : selectNorm(c11[i], c22[i], c33[i], k);
      sel[i] = s;
      start[s + 1]++;
    }
    for (let s = 1; s < 6; s++) start[s] += start[s - 1];
    const s11 = new Float64Array(n),
      s22 = new Float64Array(n),
      s33 = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const j = start[sel[i]]++;
      s11[j] = c11[i];
      s22[j] = c22[i];
      s33[j] = c33[i];
    }
    const sorted = diagonalBatch(s11, s22, s33);

    // Warm-up on both orders. The site runs each method in its own fresh worker (branch.worker.ts):
    // in one shared engine the second method tested was sometimes compiled differently and showed
    // no speed-up (~0.96×), whichever method it was.
    for (let w = 0; w < 3; w++) {
      runSelection(b, m, k);
      runSelection(sorted, m, k);
    }
    const sh: number[] = [],
      so: number[] = [];
    for (let r = 0; r < reps; r++) {
      let t0 = now();
      runSelection(b, m, k);
      sh.push(now() - t0);
      t0 = now();
      runSelection(sorted, m, k);
      so.push(now() - t0);
    }
    result[m] = { shuffledMs: stats(sh), sortedMs: stats(so) };
  }
  return result;
}

/** Norm-constraint shares for several k values on an existing batch. */
export function sweepNorm(b: Batch, ks: readonly number[]): { k: number; counts: Counts }[] {
  return ks.map((k) => ({ k, counts: runSelection(b, 'norm', k) }));
}
