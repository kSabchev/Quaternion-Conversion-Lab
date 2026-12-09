/** k values for the norm-constraint sweep (0.05 … 1.00). */
export const SWEEP_KS: number[] = Array.from({ length: 20 }, (_, i) => +(0.05 * (i + 1)).toFixed(2));
