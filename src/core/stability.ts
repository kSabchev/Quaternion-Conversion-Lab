import { solveSetInto } from './equations';
import { Rng } from './rng';
import { selectMax, selectNorm } from './selectors';
import type { EquationSet } from './types';

/**
 * Numerical stability study: why the choice of first component matters.
 *
 * For a sweep of scalar parts q4 from 1e-10 to 1, build rotations with exactly
 * that q4 (random axis), form C with eq. (15) in double precision, and recover q
 *   - always with equation set 1 (divide by 4q4, the naive choice),
 *   - with the max-value pivot (Shepperd gives the same pivot),
 *   - with the norm-constraint pivot.
 * The pivot comes from T = 1 + c11 + c22 + c33 = 4q4², a sum that cancels down to a
 * tiny number. A rounding error δ ≈ 1e-16 in T gives the pivot a relative error of
 * about δ/(8q4²), which the other three components inherit, so the error of set 1
 * grows as 1/q4². Below q4 ≈ 1e-8 the result is meaningless.
 *
 * With `precision: 'single'` the matrix is rounded to float32 and every operation of the solve is rounded with
 * Math.fround, which emulates IEEE single precision exactly for +, −, ×, ÷ and √ (double rounding is harmless for
 * these). The median error of set 1 then reaches 1e-4 near q4 ≈ 0.003 (within about 0.4° of a 180° turn), and the
 * worst of 400 random axes already near q4 ≈ 0.01 (about 1.1°). The constant c in error ≈ c·u/q4² differs between the
 * precisions (about 0.16 in double, 0.02 in single here): it depends on how C itself was rounded, so it is fitted.
 */

export type Precision = 'double' | 'single';

/** Unit roundoff of each precision: 2⁻⁵³ and 2⁻²⁴. */
export const UNIT_ROUNDOFF: Record<Precision, number> = { double: 2 ** -53, single: 2 ** -24 };

const fr = Math.fround;

/** solveSetInto in emulated float32: inputs and every intermediate are rounded to single precision. */
export function solveSetIntoF32(
  set: EquationSet,
  c11: number,
  c12: number,
  c13: number,
  c21: number,
  c22: number,
  c23: number,
  c31: number,
  c32: number,
  c33: number,
  out: Float64Array | number[],
): void {
  [c11, c12, c13, c21, c22, c23, c31, c32, c33] = [c11, c12, c13, c21, c22, c23, c31, c32, c33].map(fr);
  const t =
    set === 1
      ? fr(fr(fr(1 + c11) + c22) + c33)
      : set === 2
        ? fr(fr(fr(1 + c11) - c22) - c33)
        : set === 3
          ? fr(fr(fr(1 - c11) + c22) - c33)
          : fr(fr(fr(1 - c11) - c22) + c33);
  const p = fr(0.5 * fr(Math.sqrt(t > 0 ? t : 0)));
  const d = fr(4 * p);
  const q = (a: number, b: number, sign: 1 | -1) => fr(fr(sign === 1 ? a + b : a - b) / d);
  switch (set) {
    case 1:
      out[3] = p;
      out[0] = q(c23, c32, -1);
      out[1] = q(c31, c13, -1);
      out[2] = q(c12, c21, -1);
      return;
    case 2:
      out[0] = p;
      out[3] = q(c23, c32, -1);
      out[1] = q(c12, c21, 1);
      out[2] = q(c31, c13, 1);
      return;
    case 3:
      out[1] = p;
      out[3] = q(c31, c13, -1);
      out[0] = q(c12, c21, 1);
      out[2] = q(c23, c32, 1);
      return;
    case 4:
      out[2] = p;
      out[3] = q(c12, c21, -1);
      out[0] = q(c31, c13, 1);
      out[1] = q(c23, c32, 1);
      return;
  }
}

/**
 * Fit c in the model error ≈ c·u/q4² for "always set 1", with u the unit roundoff, on the points where the error
 * is clearly above the floor and not yet saturated. Returns the median ratio.
 */
export function fitSet1Model(points: StabilityPoint[], precision: Precision): number {
  const u = UNIT_ROUNDOFF[precision];
  const r = points.filter((p) => p.forced1 > 100 * u && p.forced1 < 1e-2).map((p) => (p.forced1 * p.q4 * p.q4) / u);
  return r.length ? median(r) : NaN;
}

export interface StabilityPoint {
  /** The scalar part q4 used for this group of rotations. */
  q4: number;
  /** Median error over the trials, per strategy. */
  forced1: number;
  max: number;
  norm: number;
  /** Worst error over the trials, per strategy. */
  forced1Worst: number;
  maxWorst: number;
  normWorst: number;
}

/** Distance between two quaternions that represent the same rotation: min(‖a − b‖, ‖a + b‖). */
export function quatSignlessDistance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dm = 0,
    dp = 0;
  for (let i = 0; i < 4; i++) {
    dm += (a[i] - b[i]) ** 2;
    dp += (a[i] + b[i]) ** 2;
  }
  return Math.sqrt(Math.min(dm, dp));
}

function worst(xs: number[]): number {
  return xs.reduce((a, b) => (b > a ? b : a), 0);
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function logspace(fromExp: number, toExp: number, perDecade: number): number[] {
  const n = Math.round((toExp - fromExp) * perDecade);
  return Array.from({ length: n + 1 }, (_, i) => 10 ** (fromExp + i / perDecade));
}

export function stabilityStudy(
  k: number,
  opts: { q4s?: number[]; trials?: number; seed?: number; precision?: Precision } = {},
): StabilityPoint[] {
  const solve = opts.precision === 'single' ? solveSetIntoF32 : solveSetInto;
  const q4s = opts.q4s ?? logspace(-10, 0, 4);
  const trials = opts.trials ?? 400;
  const rng = new Rng(opts.seed ?? 2026);
  const out = new Float64Array(4);
  const truth = new Float64Array(4);

  return q4s.map((q4) => {
    const e1: number[] = [],
      eMax: number[] = [],
      eNorm: number[] = [];
    const v = Math.sqrt(Math.max(0, 1 - q4 * q4));
    for (let t = 0; t < trials; t++) {
      // random unit axis
      let x: number, y: number, z: number, n: number;
      do {
        x = rng.gaussian();
        y = rng.gaussian();
        z = rng.gaussian();
        n = Math.hypot(x, y, z);
      } while (n < 1e-12);
      const q1 = (v * x) / n,
        q2 = (v * y) / n,
        q3 = (v * z) / n;
      truth[0] = q1;
      truth[1] = q2;
      truth[2] = q3;
      truth[3] = q4;
      // eq. (15), corrected c23
      const c11 = q4 * q4 + q1 * q1 - q2 * q2 - q3 * q3,
        c12 = 2 * (q1 * q2 + q4 * q3),
        c13 = 2 * (q1 * q3 - q4 * q2);
      const c21 = 2 * (q1 * q2 - q4 * q3),
        c22 = q4 * q4 - q1 * q1 + q2 * q2 - q3 * q3,
        c23 = 2 * (q2 * q3 + q4 * q1);
      const c31 = 2 * (q1 * q3 + q4 * q2),
        c32 = 2 * (q2 * q3 - q4 * q1),
        c33 = q4 * q4 - q1 * q1 - q2 * q2 + q3 * q3;

      const run = (set: EquationSet) => {
        solve(set, c11, c12, c13, c21, c22, c23, c31, c32, c33, out);
        const d = quatSignlessDistance(out, truth);
        // A pivot that rounds to zero gives Infinity/NaN: count it as a total loss (distance 2).
        return Number.isFinite(d) ? Math.min(d, 2) : 2;
      };
      e1.push(run(1));
      eMax.push(run(selectMax(c11, c22, c33)));
      const sn = selectNorm(c11, c22, c33, k);
      eNorm.push(sn === 0 ? NaN : run(sn));
    }
    return {
      q4,
      forced1: median(e1),
      max: median(eMax),
      norm: median(eNorm),
      forced1Worst: worst(e1),
      maxWorst: worst(eMax),
      normWorst: worst(eNorm),
    };
  });
}
