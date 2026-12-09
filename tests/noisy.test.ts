import { describe, expect, it } from 'vitest';
import {
  attitudeAngle,
  estimate,
  jacobiEigen4,
  markleyQuat,
  noisyStudy,
  optimalQuat,
  NOISY_METHODS,
} from '../src/core/noisy';
import { Rng } from '../src/core/rng';
import { quatToDcm, randomQuaternion } from '../src/core/rotation';
import type { Dcm, Quat } from '../src/core/types';

describe('Jacobi eigen solver', () => {
  it('diagonalises a symmetric 4×4 matrix', () => {
    const m = [
      [4, 1, 0, 2],
      [1, 3, 1, 0],
      [0, 1, 2, 1],
      [2, 0, 1, 1],
    ];
    const { values, vectors } = jacobiEigen4(m);
    for (let j = 0; j < 4; j++) {
      const v = [0, 1, 2, 3].map((i) => vectors[i][j]);
      const mv = m.map((row) => row.reduce((s, x, i) => s + x * v[i], 0));
      for (let i = 0; i < 4; i++) expect(mv[i]).toBeCloseTo(values[j] * v[i], 10);
    }
    expect(values.reduce((a, b) => a + b, 0)).toBeCloseTo(10, 10); // trace
  });
});

describe('estimators on exact and noisy matrices', () => {
  const rng = new Rng(5);

  it('every estimator recovers an exact rotation', () => {
    for (let t = 0; t < 50; t++) {
      const q = randomQuaternion(rng);
      const c = quatToDcm(q);
      for (const m of NOISY_METHODS) expect(attitudeAngle(estimate(m, c, 0.25), q)).toBeLessThan(1e-7);
    }
  });

  it('Markley has the direction of max value and unit length', () => {
    for (let t = 0; t < 50; t++) {
      const q = randomQuaternion(rng);
      const c = quatToDcm(q).map((x) => x + 1e-3 * rng.gaussian()) as unknown as Dcm;
      const a = estimate('max', c, 0.25);
      const b = markleyQuat(c);
      expect(Math.hypot(...b)).toBeCloseTo(1, 14);
      expect(attitudeAngle(a, b)).toBeLessThan(1e-7);
    }
  });

  it('the optimal quaternion is unit length and maximises Σ C_ij C(q)_ij', () => {
    const q = randomQuaternion(rng);
    const c = quatToDcm(q).map((x) => x + 1e-2 * rng.gaussian()) as unknown as Dcm;
    const opt = optimalQuat(c);
    expect(Math.hypot(...opt)).toBeCloseTo(1, 12);
    const score = (p: readonly number[]) => {
      const n = Math.hypot(...p);
      const m = quatToDcm(p.map((x) => x / n) as unknown as Quat);
      return m.reduce((s, x, i) => s + x * c[i], 0);
    };
    for (const m of ['max', 'markley'] as const)
      expect(score(opt)).toBeGreaterThanOrEqual(score(estimate(m, c, 0.25)) - 1e-12);
  });
});

describe('noise study', () => {
  const pts = noisyStudy({ sigmas: [1e-6, 1e-4], trials: 300 });

  it('the attitude error grows in proportion to σ', () => {
    for (const m of NOISY_METHODS) {
      const r = pts[1].angle[m] / pts[0].angle[m];
      expect(r).toBeGreaterThan(50);
      expect(r).toBeLessThan(200);
    }
  });

  it('optimal ≤ max value = Markley ≤ norm constraint (median)', () => {
    for (const p of pts) {
      expect(p.angle.optimal).toBeLessThan(p.angle.max);
      expect(Math.abs(p.angle.markley / p.angle.max - 1)).toBeLessThan(1e-6);
      expect(p.angle.norm).toBeGreaterThanOrEqual(p.angle.max);
    }
  });

  it('only max value and the norm constraint drift from |q| = 1', () => {
    for (const p of pts) {
      expect(p.normErr.max).toBeGreaterThan(p.sigma / 10);
      expect(p.normErr.markley).toBeLessThan(1e-14);
      expect(p.normErr.optimal).toBeLessThan(1e-12);
    }
  });
});

describe('noisy study: distance from a rotation', () => {
  it('grows with σ, and the optimal quaternion is the closest rotation to the noisy matrix', () => {
    const pts = noisyStudy({ sigmas: [1e-6, 1e-3], trials: 200, seed: 3 });
    expect(pts[0].orth).toBeLessThan(1e-4);
    // ε_orth is linear in σ for small noise: 1000× more noise, about 1000× larger error
    expect(pts[1].orth / pts[0].orth).toBeGreaterThan(500);
    expect(pts[1].orth / pts[0].orth).toBeLessThan(2000);
    expect(pts[1].det).toBeGreaterThan(pts[0].det);
    for (const p of pts) {
      expect(p.recon.optimal).toBeLessThanOrEqual(p.recon.max * (1 + 1e-9));
      expect(p.recon.optimal).toBeLessThanOrEqual(p.recon.norm * (1 + 1e-9));
    }
  });
});
