/**
 * Analytic selection probabilities for uniformly random rotations.
 *
 * A uniform rotation is a uniform unit quaternion on the 3-sphere S³ ⊂ R⁴.
 * Useful marginals of a uniform point (x, y, z, w) on S³:
 *   - one coordinate x has density (2/π)·√(1 − x²) on [−1, 1];
 *   - two coordinates (x, y) are uniform on the unit disk;
 *   - three coordinates (x, y, z) have density 1 / (π²·√(1 − r²)) on the unit ball.
 *
 * Max value and Shepperd: each set is picked with probability ¼ by symmetry
 * (Shepperd's tests reduce to comparisons of squared components).
 *
 * Norm constraint with threshold k: set s is picked when 4q² > k for its pivot,
 * checked in the order q4, q1, q2, q3. With a = √k / 2 that means |q| > a, so
 *   P(set 1) = P(|q4| > a)
 *   P(set 2) = P(|q4| ≤ a, |q1| > a)
 *   P(set 3) = P(|q4|, |q1| ≤ a, |q2| > a)
 *   P(set 4) = P(|q4|, |q1|, |q2| ≤ a, |q3| > a)
 *   P(error) = P(all four ≤ a) = 0 for k < 1, since Σ 4q² = 4.
 */

export const UNIFORM_SHARE: readonly [number, number, number, number] = [0.25, 0.25, 0.25, 0.25];

/** ∫₋ₐᵃ 2√(1 − x²) dx: area of the disk strip |x| ≤ a. */
function stripArea(a: number): number {
  return 2 * (a * Math.sqrt(1 - a * a) + Math.asin(a));
}

/** P(|x|, |y|, |z| ≤ a) for the 3-coordinate marginal, by midpoint rule over one octant. */
function cubeProbability(a: number, n = 72): number {
  const h = a / n;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * h;
    for (let j = 0; j < n; j++) {
      const y = (j + 0.5) * h;
      const xy = x * x + y * y;
      for (let l = 0; l < n; l++) {
        const z = (l + 0.5) * h;
        sum += 1 / Math.sqrt(1 - xy - z * z);
      }
    }
  }
  return (8 * sum * h * h * h) / (Math.PI * Math.PI);
}

const shareCache = new Map<number, [number, number, number, number]>();

/**
 * Probability that the norm-constraint algorithm picks each equation set,
 * for 0 < k ≤ 1. Returns [P(set 1), P(set 2), P(set 3), P(set 4)].
 * Each evaluation integrates numerically (about 1 ms), so results are cached by k.
 */
export function normConstraintShares(k: number): [number, number, number, number] {
  const cached = shareCache.get(k);
  if (cached) return [...cached];
  const value = computeShares(k);
  if (shareCache.size > 2000) shareCache.clear();
  shareCache.set(k, value);
  return [...value];
}

function computeShares(k: number): [number, number, number, number] {
  if (!(k > 0 && k <= 1)) throw new RangeError('k must be in (0, 1]');
  const a = Math.sqrt(k) / 2; // ≤ 0.5, so the square and cube below stay inside the disk/ball
  const pNot1 = stripArea(a) / Math.PI; // P(|q4| ≤ a)
  const pSquare = (4 * a * a) / Math.PI; // P(|q4|, |q1| ≤ a)
  const pCube = cubeProbability(a); // P(|q4|, |q1|, |q2| ≤ a)
  return [1 - pNot1, pNot1 - pSquare, pSquare - pCube, pCube];
}

/** Expected number of threshold tests of the norm constraint: 1·P1 + 2·P2 + 3·P3 + 4·P4. */
export function expectedTests(k: number): number {
  const p = normConstraintShares(Math.min(k, 1));
  return p[0] + 2 * p[1] + 3 * p[2] + 4 * p[3];
}

/** Closed form for set 1 only: 1 − (2/π)(a√(1 − a²) + asin a), a = √k / 2. */
export function normConstraintSet1(k: number): number {
  const a = Math.sqrt(k) / 2;
  return 1 - (2 / Math.PI) * (a * Math.sqrt(1 - a * a) + Math.asin(a));
}
