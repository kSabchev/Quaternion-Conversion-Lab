import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import {
  axisAngleToQuat,
  determinant,
  isRotation,
  orthogonalityError,
  quatToDcm,
  randomQuaternion,
} from '../src/core/rotation';

describe('rng', () => {
  it('is reproducible from its seed', () => {
    const a = new Rng(42),
      b = new Rng(42),
      c = new Rng(43);
    const xs = Array.from({ length: 5 }, () => a.uniform());
    expect(Array.from({ length: 5 }, () => b.uniform())).toEqual(xs);
    expect(Array.from({ length: 5 }, () => c.uniform())).not.toEqual(xs);
  });

  it('gaussian has mean ≈ 0 and variance ≈ 1', () => {
    const r = new Rng(7);
    let s = 0,
      s2 = 0;
    const n = 200_000;
    for (let i = 0; i < n; i++) {
      const g = r.gaussian();
      s += g;
      s2 += g * g;
    }
    expect(Math.abs(s / n)).toBeLessThan(0.01);
    expect(Math.abs(s2 / n - 1)).toBeLessThan(0.01);
  });
});

describe('quatToDcm (eq. 15, corrected)', () => {
  it('produces proper rotations (orthonormal, det = +1)', () => {
    const r = new Rng(1);
    for (let i = 0; i < 10_000; i++) {
      const m = quatToDcm(randomQuaternion(r));
      expect(orthogonalityError(m)).toBeLessThan(1e-12);
      expect(Math.abs(determinant(m) - 1)).toBeLessThan(1e-12);
    }
  });

  it('identity quaternion gives the identity matrix', () => {
    expect(quatToDcm([0, 0, 0, 1])).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('matches the lecture example rotation (θ = 60°)', () => {
    const q = axisAngleToQuat([0.627507, 0.439385, 0.642788], Math.PI / 3);
    expect(q[3]).toBeCloseTo(0.86603, 4);
    expect(q[0]).toBeCloseTo(0.313754, 4);
    expect(isRotation(quatToDcm(q))).toBe(true);
  });

  it('rejects non-rotations', () => {
    expect(isRotation([1, 0, 0, 0, 1, 0, 0, 0, -1])).toBe(false); // reflection
    expect(isRotation([2, 0, 0, 0, 1, 0, 0, 0, 1])).toBe(false);
  });
});
