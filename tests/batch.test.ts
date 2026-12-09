import { describe, expect, it } from 'vitest';
import { benchmark, generateBatch, runSelection, sweepNorm } from '../src/core/batch';
import { normConstraintShares } from '../src/core/theory';

describe('batch engine', () => {
  const b = generateBatch(1_000_000, 12345);

  it('is reproducible from the seed', () => {
    const c = generateBatch(1000, 12345);
    expect(Array.from(c.c11)).toEqual(Array.from(b.c11.subarray(0, 1000)));
  });

  it('max value and Shepperd give ≈ 25 % each', () => {
    for (const m of ['max', 'shepperd'] as const) {
      const c = runSelection(b, m, 0.25);
      expect(c[0]).toBe(0);
      for (let s = 1; s <= 4; s++) expect(Math.abs(c[s] / b.n - 0.25)).toBeLessThan(0.002);
    }
  });

  it('norm constraint matches theory within ±0.2 %', () => {
    for (const { k, counts } of sweepNorm(b, [0.25, 0.5, 1])) {
      const p = normConstraintShares(k);
      for (let s = 1; s <= 4; s++) expect(Math.abs(counts[s] / b.n - p[s - 1])).toBeLessThan(0.002);
    }
  });

  it('benchmark verifies every method and Shepperd ≡ max', () => {
    const small = generateBatch(50_000, 9);
    const r = benchmark(small, 0.25, 3);
    expect(r.agreementShepperdMax).toBe(1);
    for (const m of ['max', 'shepperd', 'norm'] as const) {
      expect(r.methods[m].verification.maxSignlessError).toBeLessThan(1e-10);
      expect(r.methods[m].verification.maxNormError).toBeLessThan(1e-10);
      expect(r.methods[m].selectMs.samples).toHaveLength(3);
    }
  });
});
