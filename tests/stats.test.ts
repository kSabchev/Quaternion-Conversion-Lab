import { describe, expect, it } from 'vitest';
import { chi2Survival3, chi2Test, erfc } from '../src/core/stats';
import { generateBatch, runSelection } from '../src/core/batch';
import { normConstraintShares, UNIFORM_SHARE } from '../src/core/theory';

describe('χ² test with 3 degrees of freedom', () => {
  it('erfc matches known values', () => {
    expect(erfc(0)).toBeCloseTo(1, 6);
    expect(erfc(1)).toBeCloseTo(0.157299207, 6);
    expect(erfc(-1)).toBeCloseTo(1.842700793, 6);
  });

  it('the survival function matches the χ²₃ table', () => {
    expect(chi2Survival3(0)).toBe(1);
    expect(chi2Survival3(7.815)).toBeCloseTo(0.05, 4);
    expect(chi2Survival3(11.345)).toBeCloseTo(0.01, 4);
    expect(chi2Survival3(16.266)).toBeCloseTo(0.001, 5);
  });

  it('exact counts give x² = 0; a 1 % shift on 1M samples is rejected', () => {
    expect(chi2Test([250, 250, 250, 250], UNIFORM_SHARE).x2).toBe(0);
    expect(chi2Test([260_000, 240_000, 250_000, 250_000], UNIFORM_SHARE).p).toBeLessThan(1e-10);
  });

  it('a simulated batch passes for every method', () => {
    const b = generateBatch(200_000, 11);
    for (const m of ['max', 'shepperd'] as const) {
      const c = runSelection(b, m, 0.25);
      expect(chi2Test(c.slice(1), UNIFORM_SHARE).p).toBeGreaterThan(0.001);
    }
    const c = runSelection(b, 'norm', 0.25);
    expect(chi2Test(c.slice(1), normConstraintShares(0.25)).p).toBeGreaterThan(0.001);
  });
});
