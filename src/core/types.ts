/**
 * Shared types for the math core.
 *
 * Quaternion convention follows Lecture 12: q = q4 + q1·i + q2·j + q3·k,
 * with q4 the scalar part. Stored scalar-last, as [q1, q2, q3, q4].
 */

/** Unit quaternion, scalar-last: [q1, q2, q3, q4]. */
export type Quat = readonly [number, number, number, number];

/**
 * Direction cosine matrix, row-major:
 * [c11, c12, c13, c21, c22, c23, c31, c32, c33].
 */
export type Dcm = readonly [
  number, number, number,
  number, number, number,
  number, number, number,
];

/** Equation set from lecture page 17: 1 → q4 first, 2 → q1, 3 → q2, 4 → q3. */
export type EquationSet = 1 | 2 | 3 | 4;

/** Result of a selector: an equation set, or 0 when no set qualifies (norm-constraint error branch). */
export type Selection = EquationSet | 0;

export type MethodId = 'max' | 'shepperd' | 'norm';

export const METHODS: readonly MethodId[] = ['max', 'shepperd', 'norm'];

export const METHOD_LABELS: Record<MethodId, string> = {
  max: 'Max. value (18)–(21)',
  shepperd: "Algorithm 1: Shepperd's selection",
  norm: 'Algorithm 2: Norm constraint',
};

export const SET_PIVOT: Record<EquationSet, 'q4' | 'q1' | 'q2' | 'q3'> = {
  1: 'q4',
  2: 'q1',
  3: 'q2',
  4: 'q3',
};

export const EQUATION_SETS: readonly EquationSet[] = [1, 2, 3, 4];
