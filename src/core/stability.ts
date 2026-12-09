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
 */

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
  opts: { q4s?: number[]; trials?: number; seed?: number } = {},
): StabilityPoint[] {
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
        solveSetInto(set, c11, c12, c13, c21, c22, c23, c31, c32, c33, out);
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
