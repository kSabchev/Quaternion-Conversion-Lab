/**
 * Pearson's χ² goodness-of-fit test of the four equation-set counts against their predicted shares.
 * Four categories with fully specified probabilities give 3 degrees of freedom.
 */

/** Complementary error function (Numerical Recipes erfcc, relative error < 1.2e-7). */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

/** P(χ²₃ > x): the survival function for 3 degrees of freedom, 2(1 − Φ(√x)) + √(2x/π)·e^(−x/2). */
export function chi2Survival3(x: number): number {
  if (x <= 0) return 1;
  const s = Math.sqrt(x);
  return erfc(s / Math.SQRT2) + Math.sqrt((2 * x) / Math.PI) * Math.exp(-x / 2);
}

export interface Chi2Result {
  x2: number;
  p: number;
}

/** counts: the four observed counts; probs: the four predicted probabilities (summing to 1). */
export function chi2Test(counts: readonly number[], probs: readonly number[]): Chi2Result {
  const n = counts.reduce((a, b) => a + b, 0);
  let x2 = 0;
  for (let i = 0; i < 4; i++) {
    const e = n * probs[i];
    x2 += (counts[i] - e) ** 2 / e;
  }
  return { x2, p: chi2Survival3(x2) };
}
