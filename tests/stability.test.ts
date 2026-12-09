import { describe, expect, it } from 'vitest';
import { quatSignlessDistance, stabilityStudy } from '../src/core/stability';
import { branchPredictionTest, generateBatch } from '../src/core/batch';

describe('signless quaternion distance', () => {
  it('is zero for q and −q', () => {
    expect(quatSignlessDistance([0.5, 0.5, 0.5, 0.5], [-0.5, -0.5, -0.5, -0.5])).toBe(0);
  });
});

describe('stability study', () => {
  const pts = stabilityStudy(0.25, { q4s: [1, 1e-2, 1e-4, 1e-6, 1e-8], trials: 200 });

  it('forced set 1 loses accuracy roughly as 1/q4²', () => {
    expect(pts[0].forced1).toBeLessThan(1e-15);
    // each factor 100 smaller q4 → roughly 10⁴× larger error
    for (let i = 2; i < pts.length; i++) {
      const ratio = pts[i].forced1 / pts[i - 1].forced1;
      expect(ratio).toBeGreaterThan(2e3);
      expect(ratio).toBeLessThan(5e4);
    }
    expect(pts[4].forced1).toBeGreaterThan(1e-10);
  });

  it('max value and norm constraint stay at machine precision', () => {
    for (const p of pts) {
      expect(p.max).toBeLessThan(1e-15);
      expect(p.norm).toBeLessThan(1e-15);
    }
  });
});

describe('branch-prediction test', () => {
  it('returns timings for every method on the same data', () => {
    const b = generateBatch(20_000, 3);
    const r = branchPredictionTest(b, 0.25, 3);
    for (const m of ['max', 'shepperd', 'norm'] as const) {
      expect(r[m].shuffledMs.samples).toHaveLength(3);
      expect(r[m].sortedMs.samples).toHaveLength(3);
    }
  });
});
