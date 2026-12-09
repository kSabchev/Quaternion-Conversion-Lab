import { solveSet } from './equations';
import { axisAngleToQuat, quatToDcm } from './rotation';
import { select } from './selectors';
import type { EquationSet, MethodId, Quat } from './types';

/**
 * Sign continuity along a slew.
 *
 * Every conversion method takes its pivot positive, so the quaternion it returns is a valid one, but not
 * necessarily the one closest to the previous sample. When the selected equation set changes, the result can jump
 * from q to −q: the same attitude, but a filter, an interpolator or a controller that differences successive
 * quaternions sees a jump of length 2. The usual fix keeps the sign that is closest to the previous sample:
 * if q·q_prev < 0, use −q.
 */

export interface SlewPoint {
  deg: number;
  set: EquationSet;
  /** The conversion's output, pivot positive. */
  raw: Quat;
  /** After the continuity fix. */
  fixed: Quat;
  /** True where the raw output changed sign relative to the previous raw sample (q·q_prev < 0). */
  jump: boolean;
}

const dot = (a: Quat, b: Quat) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const neg = (q: Quat): Quat => [-q[0], -q[1], -q[2], -q[3]];

/** Keep each quaternion on the same side as its predecessor: negate where q·q_prev < 0. */
export function enforceContinuity(qs: readonly Quat[]): Quat[] {
  const out: Quat[] = [];
  for (const q of qs) {
    const prev = out[out.length - 1];
    out.push(prev && dot(q, prev) < 0 ? neg(q) : q);
  }
  return out;
}

/**
 * Convert a constant-rate slew about `axis` from 0° to `toDeg` with one method.
 * The default, 0–360° about x, crosses one sign jump at 270°, where max value switches from set 2 back to set 1.
 */
export function slewSeries(
  opts: {
    axis?: readonly [number, number, number];
    toDeg?: number;
    stepDeg?: number;
    method?: MethodId;
    k?: number;
  } = {},
): SlewPoint[] {
  const { axis = [1, 0, 0], toDeg = 360, stepDeg = 2, method = 'max', k = 0.25 } = opts;
  const raws: { deg: number; set: EquationSet; q: Quat }[] = [];
  for (let i = 0; i * stepDeg <= toDeg + 1e-9; i++) {
    const deg = i * stepDeg;
    const m = quatToDcm(axisAngleToQuat(axis, (deg * Math.PI) / 180));
    const set = (select(method, m, k) || 4) as EquationSet;
    raws.push({ deg, set, q: solveSet(set, m) });
  }
  const fixed = enforceContinuity(raws.map((r) => r.q));
  return raws.map((r, i) => ({
    deg: r.deg,
    set: r.set,
    raw: r.q,
    fixed: fixed[i],
    jump: i > 0 && dot(r.q, raws[i - 1].q) < 0,
  }));
}
