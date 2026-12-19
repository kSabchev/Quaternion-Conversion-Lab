import { describe, expect, it } from 'vitest';
import type { Dcm } from '../src/core/types';
import { Rng } from '../src/core/rng';
import {
  axisAngleToQuat,
  dcmDistanceF,
  determinant,
  isRotation,
  orthogonalityError,
  orthogonalityErrorF,
  quatMultiply,
  quatToDcm,
  randomQuaternion,
  yawPitchRoll,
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

  it('matches the worked example rotation (θ = 60°)', () => {
    const q = axisAngleToQuat([0.627507, 0.439385, 0.642788], Math.PI / 3);
    expect(q[3]).toBeCloseTo(0.86603, 4);
    expect(q[0]).toBeCloseTo(0.313754, 4);
    expect(isRotation(quatToDcm(q))).toBe(true);
  });


  it('preserves the double-cover sign ambiguity across a full turn', () => {
    const halfTurn = axisAngleToQuat([1, 0, 0], Math.PI);
    const opposite = halfTurn.map((v) => -v) as unknown as typeof halfTurn;
    expect(halfTurn[0]).toBeCloseTo(1, 14);
    expect(halfTurn[3]).toBeCloseTo(0, 14);
    expect(dcmDistanceF(quatToDcm(halfTurn), quatToDcm(opposite))).toBeLessThan(1e-14);

    const fullTurn = axisAngleToQuat([1, 0, 0], 2 * Math.PI);
    const identity: Dcm = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    expect(fullTurn[3]).toBeCloseTo(-1, 14);
    expect(dcmDistanceF(quatToDcm(fullTurn), identity)).toBeLessThan(1e-14);
  });

  it('rejects non-rotations', () => {
    expect(isRotation([1, 0, 0, 0, 1, 0, 0, 0, -1])).toBe(false); // reflection
    expect(isRotation([2, 0, 0, 0, 1, 0, 0, 0, 1])).toBe(false);
  });
});

const mul = (a: number[], b: number[]) =>
  Array.from({ length: 9 }, (_, i) => {
    const r = Math.floor(i / 3),
      k = i % 3;
    return a[r * 3] * b[k] + a[r * 3 + 1] * b[3 + k] + a[r * 3 + 2] * b[6 + k];
  });

describe('converter helpers', () => {
  it('builds the 3-2-1 attitude as R1(φ) R2(θ) R3(ψ) and a matching quaternion', () => {
    const d = Math.PI / 180;
    const [psi, theta, phi] = [30 * d, 20 * d, 10 * d];
    const { dcm, q } = yawPitchRoll(psi, theta, phi);
    const c = Math.cos,
      s = Math.sin;
    const R3 = [c(psi), s(psi), 0, -s(psi), c(psi), 0, 0, 0, 1];
    const R2 = [c(theta), 0, -s(theta), 0, 1, 0, s(theta), 0, c(theta)];
    const R1 = [1, 0, 0, 0, c(phi), s(phi), 0, -s(phi), c(phi)];
    const expected = mul(mul(R1, R2), R3);
    expected.forEach((v, i) => expect(dcm[i]).toBeCloseTo(v, 14));
    expect(quatToDcm(q)).toEqual(dcm);
  });
  it('measures the distance from a rotation in the Frobenius norm', () => {
    expect(orthogonalityErrorF(quatToDcm(axisAngleToQuat([1, 2, 3], 1)))).toBeLessThan(1e-15);
    // diag(1.1, 1, 1): CᵀC − I has one non-zero entry, 0.21
    expect(orthogonalityErrorF([1.1, 0, 0, 0, 1, 0, 0, 0, 1])).toBeCloseTo(0.21, 12);
    expect(dcmDistanceF([1, 0, 0, 0, 1, 0, 0, 0, 1], [1, 0, 0, 0, 1, 0, 0, 0, -1])).toBe(2);
  });
  it('multiplies quaternions in Hamilton order', () => {
    // i ⊗ j = k
    expect(quatMultiply([1, 0, 0, 0], [0, 1, 0, 0])).toEqual([0, 0, 1, 0]);
    expect(quatMultiply([0, 1, 0, 0], [1, 0, 0, 0])).toEqual([0, 0, -1, 0]);
  });
});
