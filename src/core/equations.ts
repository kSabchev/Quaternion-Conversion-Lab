import type { Dcm, EquationSet, Quat } from './types';

/**
 * Diagonal terms, eqs. (18)–(21), indexed by equation set:
 *   T[0] = 4q4² = 1 + c11 + c22 + c33   (18) → set 1
 *   T[1] = 4q1² = 1 + c11 − c22 − c33   (19) → set 2
 *   T[2] = 4q2² = 1 − c11 + c22 − c33   (20) → set 3
 *   T[3] = 4q3² = 1 − c11 − c22 + c33   (21) → set 4
 */
export function diagonalTerms(c11: number, c22: number, c33: number): [number, number, number, number] {
  return [1 + c11 + c22 + c33, 1 + c11 - c22 - c33, 1 - c11 + c22 - c33, 1 - c11 - c22 + c33];
}

/** Diagonal term T for one equation set. */
export function pivotTerm(set: EquationSet, c11: number, c22: number, c33: number): number {
  switch (set) {
    case 1:
      return 1 + c11 + c22 + c33;
    case 2:
      return 1 + c11 - c22 - c33;
    case 3:
      return 1 - c11 + c22 - c33;
    case 4:
      return 1 - c11 - c22 + c33;
  }
}

/**
 * Solve the quaternion with one equation set (lecture page 17), writing
 * [q1, q2, q3, q4] into `out`. The pivot is taken positive: ½√T.
 * The other three components come from the off-diagonal eqs. (22)–(27).
 *
 * Takes the nine elements as scalars so the batch loops allocate nothing.
 */
export function solveSetInto(
  set: EquationSet,
  c11: number,
  c12: number,
  c13: number,
  c21: number,
  c22: number,
  c23: number,
  c31: number,
  c32: number,
  c33: number,
  out: Float64Array | number[],
): void {
  const t = pivotTerm(set, c11, c22, c33);
  const p = 0.5 * Math.sqrt(t > 0 ? t : 0);
  const f = 1 / (4 * p);
  switch (set) {
    case 1: // q4 first; (22), (23), (24)
      out[3] = p;
      out[0] = (c23 - c32) * f;
      out[1] = (c31 - c13) * f;
      out[2] = (c12 - c21) * f;
      return;
    case 2: // q1 first; (22), (25), (26)
      out[0] = p;
      out[3] = (c23 - c32) * f;
      out[1] = (c12 + c21) * f;
      out[2] = (c31 + c13) * f;
      return;
    case 3: // q2 first; (23), (25), (27)
      out[1] = p;
      out[3] = (c31 - c13) * f;
      out[0] = (c12 + c21) * f;
      out[2] = (c23 + c32) * f;
      return;
    case 4: // q3 first; (24), (26), (27)
      out[2] = p;
      out[3] = (c12 - c21) * f;
      out[0] = (c31 + c13) * f;
      out[1] = (c23 + c32) * f;
      return;
  }
}

/** Convenience wrapper over solveSetInto for a whole matrix. */
export function solveSet(set: EquationSet, m: Dcm): Quat {
  const out = [0, 0, 0, 0];
  solveSetInto(set, m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], out);
  return [out[0], out[1], out[2], out[3]];
}
