import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { diagonalTerms, solveSet } from '../src/core/equations';
import { quatSignlessError, quatToDcm, randomQuaternion } from '../src/core/rotation';
import type { EquationSet } from '../src/core/types';

describe('diagonal terms (18)–(21)', () => {
  it('equal 4q4², 4q1², 4q2², 4q3² and sum to 4', () => {
    const r = new Rng(2);
    for (let i = 0; i < 1000; i++) {
      const q = randomQuaternion(r);
      const m = quatToDcm(q);
      const T = diagonalTerms(m[0], m[4], m[8]);
      expect(T[0]).toBeCloseTo(4 * q[3] ** 2, 12);
      expect(T[1]).toBeCloseTo(4 * q[0] ** 2, 12);
      expect(T[2]).toBeCloseTo(4 * q[1] ** 2, 12);
      expect(T[3]).toBeCloseTo(4 * q[2] ** 2, 12);
      expect(T[0] + T[1] + T[2] + T[3]).toBeCloseTo(4, 12);
    }
  });
});

describe('equation sets 1–4 (page 17)', () => {
  it('each set recovers ±q whenever its pivot is not tiny', () => {
    const r = new Rng(3);
    for (let i = 0; i < 10_000; i++) {
      const q = randomQuaternion(r);
      const m = quatToDcm(q);
      const T = diagonalTerms(m[0], m[4], m[8]);
      for (const s of [1, 2, 3, 4] as EquationSet[]) {
        if (T[s - 1] < 1e-3) continue;
        expect(quatSignlessError(solveSet(s, m), q)).toBeLessThan(1e-10);
      }
    }
  });

  it('returns a positive pivot', () => {
    const m = quatToDcm([-0.5, -0.5, -0.5, -0.5]);
    expect(solveSet(1, m)[3]).toBeGreaterThan(0);
    expect(solveSet(2, m)[0]).toBeGreaterThan(0);
  });
});
