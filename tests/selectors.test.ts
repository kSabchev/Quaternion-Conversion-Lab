import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { axisAngleToQuat, quatToDcm, randomQuaternion } from '../src/core/rotation';
import { selectMax, selectNorm, selectShepperd, traceMax, traceNorm, traceShepperd } from '../src/core/selectors';

const I = [1, 0, 0, 0, 1, 0, 0, 0, 1] as const;

describe('known matrices', () => {
  it('identity → set 1 for every method', () => {
    expect(selectMax(1, 1, 1)).toBe(1);
    expect(selectShepperd(1, 1, 1)).toBe(1);
    expect(selectNorm(1, 1, 1, 0.25)).toBe(1);
  });

  it('180° about x, y, z → sets 2, 3, 4 (q4 = 0 avoided)', () => {
    const axes = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ] as const;
    axes.forEach((axis, i) => {
      const m = quatToDcm(axisAngleToQuat(axis, Math.PI));
      expect(selectMax(m[0], m[4], m[8])).toBe(i + 2);
      expect(selectShepperd(m[0], m[4], m[8])).toBe(i + 2);
      expect(selectNorm(m[0], m[4], m[8], 0.25)).toBe(i + 2);
    });
  });

  it('90° about x is a tie: max picks set 1, Shepperd picks set 2', () => {
    const m = quatToDcm(axisAngleToQuat([1, 0, 0], Math.PI / 2));
    // Exact tie only in exact arithmetic; use the exact matrix.
    const exact = [1, 0, 0, 0, 0, 1, 0, -1, 0] as const;
    expect(m.every((v, i) => Math.abs(v - exact[i]) < 1e-15)).toBe(true);
    expect(selectMax(exact[0], exact[4], exact[8])).toBe(1);
    expect(selectShepperd(exact[0], exact[4], exact[8])).toBe(2);
  });
});

describe('random rotations', () => {
  it('Shepperd agrees with max value', () => {
    const r = new Rng(4);
    for (let i = 0; i < 100_000; i++) {
      const m = quatToDcm(randomQuaternion(r));
      expect(selectShepperd(m[0], m[4], m[8])).toBe(selectMax(m[0], m[4], m[8]));
    }
  });

  it('norm constraint never hits the error branch for k < 1', () => {
    const r = new Rng(5);
    for (let i = 0; i < 100_000; i++) {
      const m = quatToDcm(randomQuaternion(r));
      expect(selectNorm(m[0], m[4], m[8], 0.99)).not.toBe(0);
    }
  });

  it('norm constraint can error at k = 4 (impossible threshold)', () => {
    expect(selectNorm(1, 1, 1, 4)).toBe(0);
  });
});

describe('traces', () => {
  it('match the plain selectors', () => {
    const r = new Rng(6);
    for (let i = 0; i < 2000; i++) {
      const m = quatToDcm(randomQuaternion(r));
      expect(traceMax(m).result).toBe(selectMax(m[0], m[4], m[8]));
      expect(traceShepperd(m).result).toBe(selectShepperd(m[0], m[4], m[8]));
      expect(traceNorm(m, 0.5).result).toBe(selectNorm(m[0], m[4], m[8], 0.5));
    }
    expect(traceShepperd(I).steps).toHaveLength(1);
  });
});
