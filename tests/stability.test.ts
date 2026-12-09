import { describe, expect, it } from 'vitest';
import { fitSet1Model, quatSignlessDistance, solveSetIntoF32, stabilityStudy } from '../src/core/stability';
import { solveSetInto } from '../src/core/equations';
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

describe('single precision', () => {
  const q4s = [1, 1e-1, 3e-2, 1e-2, 3e-3, 1e-3];
  const pts = stabilityStudy(0.25, { q4s, trials: 200, precision: 'single' });

  it('the float32 solver agrees with the double one to single precision', () => {
    const a = [0, 0, 0, 0],
      b = [0, 0, 0, 0];
    // 30° about (1, 2, 2)/3
    const m = [0.8813, 0.4553, -0.1265, -0.4108, 0.8813, 0.2333, 0.2178, -0.1265, 0.9678];
    solveSetInto(1, ...(m as [number, number, number, number, number, number, number, number, number]), a);
    solveSetIntoF32(1, ...(m as [number, number, number, number, number, number, number, number, number]), b);
    for (let i = 0; i < 4; i++) expect(Math.abs(a[i] - b[i])).toBeLessThan(1e-6);
  });

  const at = (q: number) => pts.find((p) => p.q4 === q)!;

  it('set 1 passes 1e-4 between q4 = 0.003 and 0.001 (worst case near 0.01); max value stays at float32 precision', () => {
    expect(at(1e-1).forced1).toBeLessThan(1e-5);
    expect(at(1e-2).forced1Worst).toBeGreaterThan(5e-5);
    expect(at(1e-3).forced1).toBeGreaterThan(1e-4);
    for (const p of pts) expect(p.max).toBeLessThan(1e-7);
  });

  it('the error still grows as 1/q4², and the fitted constant is of order 0.01–0.1', () => {
    const ratio = at(1e-3).forced1 / at(1e-2).forced1;
    expect(ratio).toBeGreaterThan(30);
    expect(ratio).toBeLessThan(300);
    const c = fitSet1Model(pts, 'single');
    expect(c).toBeGreaterThan(0.005);
    expect(c).toBeLessThan(0.1);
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
