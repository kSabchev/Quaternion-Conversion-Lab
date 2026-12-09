import { solveSet } from './equations';
import { Rng } from './rng';
import { dcmDistanceF, determinant, orthogonalityErrorF, quatToDcm, randomQuaternion } from './rotation';
import { selectMax, selectNorm } from './selectors';
import type { Dcm, EquationSet, Quat } from './types';

/**
 * Noisy matrices: what happens when C is not exactly a rotation.
 *
 * A measured or propagated attitude matrix carries noise, so it is only nearly orthogonal. Four estimators:
 *   - max value (= Shepperd): pivot ½√T, the rest from three off-diagonal sums; |q| drifts from 1;
 *   - the norm constraint: the same with the first pivot above √k/2, so a smaller pivot is possible;
 *   - Markley (2008): the same four candidate vectors 4·q_pivot·q, the one with the largest diagonal term,
 *     normalised. Its direction is exactly that of max value, so the attitude error is identical; only |q| = 1;
 *   - optimal (Bar-Itzhack 2000): the unit q that maximises Σ C_ij·C(q)_ij, i.e. the eigenvector of the largest
 *     eigenvalue of a symmetric 4×4 matrix K. It uses all nine elements and gives the closest rotation.
 */

export type NoisyMethod = 'max' | 'norm' | 'markley' | 'optimal';
export const NOISY_METHODS: readonly NoisyMethod[] = ['max', 'norm', 'markley', 'optimal'];

/* ------------------------------ optimal ------------------------------ */

type M4 = number[][];

/**
 * Each element of eq. (4) is a quadratic form C(q)_ij = qᵀ A_ij q. Recover A_ij by polarisation,
 * A_ab = (Q(e_a + e_b) − Q(e_a − e_b)) / 4, so K = Σ C_ij A_ij follows the convention exactly.
 */
const unit = (i: number) => [0, 1, 2, 3].map((j) => (j === i ? 1 : 0));

const A: M4[] = (() => {
  const out: M4[] = Array.from({ length: 9 }, () => [0, 1, 2, 3].map(() => [0, 0, 0, 0]));
  for (let a = 0; a < 4; a++)
    for (let b = 0; b < 4; b++) {
      const p = unit(a).map((v, i) => v + unit(b)[i]) as unknown as Quat;
      const m = unit(a).map((v, i) => v - unit(b)[i]) as unknown as Quat;
      const cp = quatToDcm(p),
        cm = quatToDcm(m);
      for (let e = 0; e < 9; e++) out[e][a][b] = (cp[e] - cm[e]) / 4;
    }
  return out;
})();

/** Eigen-decomposition of a symmetric 4×4 matrix by cyclic Jacobi rotations. Returns eigenvalues and column eigenvectors. */
export function jacobiEigen4(input: M4): { values: number[]; vectors: M4 } {
  const a = input.map((r) => [...r]);
  const v: M4 = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 50; sweep++) {
    let off = 0;
    for (let p = 0; p < 3; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] * a[p][q];
    if (off < 1e-30) break;
    for (let p = 0; p < 3; p++)
      for (let q = p + 1; q < 4; q++) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1),
          s = t * c;
        for (let k = 0; k < 4; k++) {
          const akp = a[k][p],
            akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < 4; k++) {
          const apk = a[p][k],
            aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < 4; k++) {
          const vkp = v[k][p],
            vkq = v[k][q];
          v[k][p] = c * vkp - s * vkq;
          v[k][q] = s * vkp + c * vkq;
        }
      }
  }
  return { values: [0, 1, 2, 3].map((i) => a[i][i]), vectors: v };
}

/** The unit quaternion whose matrix is closest to C: the top eigenvector of K = Σ C_ij A_ij. */
export function optimalQuat(c: Dcm): Quat {
  const K: M4 = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
  for (let e = 0; e < 9; e++) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) K[a][b] += c[e] * A[e][a][b];
  const { values, vectors } = jacobiEigen4(K);
  let best = 0;
  for (let i = 1; i < 4; i++) if (values[i] > values[best]) best = i;
  const q = [0, 1, 2, 3].map((r) => vectors[r][best]);
  const s = q[3] < 0 ? -1 : 1;
  return q.map((x) => x * s) as unknown as Quat;
}

/* ------------------------------ Markley ------------------------------ */

/** Markley: the candidate vector 4·q_pivot·q for the largest diagonal term, normalised. */
export function markleyQuat(c: Dcm): Quat {
  const [c11, c12, c13, c21, c22, c23, c31, c32, c33] = c;
  const set: EquationSet = selectMax(c11, c22, c33);
  const v =
    set === 1
      ? [c23 - c32, c31 - c13, c12 - c21, 1 + c11 + c22 + c33]
      : set === 2
        ? [1 + c11 - c22 - c33, c12 + c21, c31 + c13, c23 - c32]
        : set === 3
          ? [c12 + c21, 1 - c11 + c22 - c33, c23 + c32, c31 - c13]
          : [c31 + c13, c23 + c32, 1 - c11 - c22 + c33, c12 - c21];
  const n = Math.hypot(v[0], v[1], v[2], v[3]);
  return v.map((x) => x / n) as unknown as Quat;
}

/* ------------------------------ study ------------------------------ */

export function estimate(method: NoisyMethod, c: Dcm, k: number): Quat {
  switch (method) {
    case 'max':
      return solveSet(selectMax(c[0], c[4], c[8]), c);
    case 'norm':
      return solveSet((selectNorm(c[0], c[4], c[8], k) || selectMax(c[0], c[4], c[8])) as EquationSet, c);
    case 'markley':
      return markleyQuat(c);
    case 'optimal':
      return optimalQuat(c);
  }
}

/** Rotation angle between the attitude of q̂ (normalised) and the true unit q, in radians. Accurate for tiny angles. */
export function attitudeAngle(qHat: Quat, q: Quat): number {
  const n = Math.hypot(qHat[0], qHat[1], qHat[2], qHat[3]);
  let dm = 0,
    dp = 0;
  for (let i = 0; i < 4; i++) {
    dm += (qHat[i] / n - q[i]) ** 2;
    dp += (qHat[i] / n + q[i]) ** 2;
  }
  return 4 * Math.asin(Math.min(1, Math.sqrt(Math.min(dm, dp)) / 2));
}

export interface NoisyPoint {
  sigma: number;
  /** Median attitude error in radians, per method. */
  angle: Record<NoisyMethod, number>;
  /** Median | |q̂| − 1 |, per method. */
  normErr: Record<NoisyMethod, number>;
  /** Median ‖C(q̂/|q̂|) − C‖_F: how far the estimated rotation is from the noisy matrix, per method. */
  recon: Record<NoisyMethod, number>;
  /** Median distance of the noisy matrices from a rotation: ε_orth = ‖CᵀC − I‖_F and ε_det = |det C − 1|. */
  orth: number;
  det: number;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * For each noise level σ: random rotations, C + σ·N with independent N(0, 1) in every element, and the median
 * attitude error and norm error of each estimator. The same noisy matrices are used for every method.
 */
export function noisyStudy(opts: { sigmas: number[]; trials?: number; k?: number; seed?: number }): NoisyPoint[] {
  const { sigmas, trials = 300, k = 0.25, seed = 12 } = opts;
  const rng = new Rng(seed);
  return sigmas.map((sigma) => {
    const ang = Object.fromEntries(NOISY_METHODS.map((m) => [m, [] as number[]])) as Record<NoisyMethod, number[]>;
    const nrm = Object.fromEntries(NOISY_METHODS.map((m) => [m, [] as number[]])) as Record<NoisyMethod, number[]>;
    const rec = Object.fromEntries(NOISY_METHODS.map((m) => [m, [] as number[]])) as Record<NoisyMethod, number[]>;
    const orth: number[] = [];
    const det: number[] = [];
    for (let t = 0; t < trials; t++) {
      const q = randomQuaternion(rng);
      const c = quatToDcm(q).map((x) => x + sigma * rng.gaussian()) as unknown as Dcm;
      orth.push(orthogonalityErrorF(c));
      det.push(Math.abs(determinant(c) - 1));
      for (const m of NOISY_METHODS) {
        const e = estimate(m, c, k);
        const n = Math.hypot(e[0], e[1], e[2], e[3]);
        ang[m].push(attitudeAngle(e, q));
        nrm[m].push(Math.abs(n - 1));
        rec[m].push(dcmDistanceF(quatToDcm([e[0] / n, e[1] / n, e[2] / n, e[3] / n]), c));
      }
    }
    const pick = (r: Record<NoisyMethod, number[]>) =>
      Object.fromEntries(NOISY_METHODS.map((m) => [m, median(r[m])])) as Record<NoisyMethod, number>;
    return { sigma, angle: pick(ang), normErr: pick(nrm), recon: pick(rec), orth: median(orth), det: median(det) };
  });
}
