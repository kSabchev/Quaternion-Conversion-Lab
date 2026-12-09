import { describe, expect, it } from 'vitest';
import { expectedTests, normConstraintSet1, normConstraintShares } from '../src/core/theory';
import { Rng } from '../src/core/rng';
import { randomQuaternion, quatToDcm } from '../src/core/rotation';
import { selectNorm } from '../src/core/selectors';

describe('analytic norm-constraint shares', () => {
  it('k = 0.25 gives ≈ 68.50 / 23.54 / 6.65 / 1.31 %', () => {
    const p = normConstraintShares(0.25);
    expect(p[0]).toBeCloseTo(0.685, 4);
    expect(p[1]).toBeCloseTo(0.2354, 4);
    expect(p[2]).toBeCloseTo(0.0665, 3);
    expect(p[3]).toBeCloseTo(0.0131, 3);
  });

  it('shares sum to 1 for k in (0, 1]', () => {
    for (const k of [0.05, 0.25, 0.5, 0.75, 1]) {
      const p = normConstraintShares(k);
      expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
      expect(Math.min(...p)).toBeGreaterThanOrEqual(0);
    }
  });

  it('closed form for set 1 agrees', () => {
    expect(normConstraintShares(0.6)[0]).toBeCloseTo(normConstraintSet1(0.6), 12);
  });
});

describe('expected number of norm-constraint tests', () => {
  it('is 1.41 at k = 0.25 and matches a simulation', () => {
    expect(expectedTests(0.25)).toBeCloseTo(1.41, 2);
    const rng = new Rng(7);
    let tests = 0;
    const n = 200_000;
    for (let i = 0; i < n; i++) {
      const m = quatToDcm(randomQuaternion(rng));
      tests += selectNorm(m[0], m[4], m[8], 0.25);
    }
    expect(tests / n).toBeCloseTo(expectedTests(0.25), 2);
  });

  it('grows with k', () => {
    expect(expectedTests(0.75)).toBeGreaterThan(expectedTests(0.25));
  });
});
