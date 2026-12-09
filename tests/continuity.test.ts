import { describe, expect, it } from 'vitest';
import { enforceContinuity, slewSeries } from '../src/core/continuity';
import { quatSignlessError } from '../src/core/rotation';
import type { Quat } from '../src/core/types';

const dist = (a: Quat, b: Quat) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]);

describe('sign continuity along a slew', () => {
  const pts = slewSeries();

  it('a slew about x flips the raw sign once, at 270°, where max value returns to set 1', () => {
    const jumps = pts.filter((p) => p.jump);
    expect(jumps).toHaveLength(1);
    expect(jumps[0].deg).toBeGreaterThan(268);
    expect(jumps[0].deg).toBeLessThanOrEqual(272);
    expect(jumps[0].set).toBe(1);
    // the jump is a full sign change: about length 2·|q|·cos(step/4)
    const i = pts.indexOf(jumps[0]);
    expect(dist(pts[i].raw, pts[i - 1].raw)).toBeGreaterThan(1.9);
  });

  it('the fixed series has no jump and describes the same attitudes', () => {
    for (let i = 1; i < pts.length; i++) {
      expect(dist(pts[i].fixed, pts[i - 1].fixed)).toBeLessThan(0.02);
      expect(quatSignlessError(pts[i].fixed, pts[i].raw)).toBeLessThan(1e-12);
    }
    // after a full turn the fixed quaternion ends at −q(0): a 360° rotation is −1 in quaternions
    expect(pts[pts.length - 1].fixed[3]).toBeCloseTo(-1, 12);
  });

  it('enforceContinuity negates only where q·q_prev < 0', () => {
    const qs: Quat[] = [
      [0, 0, 0, 1],
      [0, 0, 0.1, -0.99],
      [0, 0, 0.2, -0.98],
    ];
    const f = enforceContinuity(qs);
    expect(f[0]).toEqual(qs[0]);
    expect(f[1][3]).toBeGreaterThan(0);
    expect(f[2][3]).toBeGreaterThan(0);
  });
});
