import type { Dcm } from './types';

/**
 * Euler angles in the 3-2-1 (yaw, pitch, roll) sequence, for the passive matrix
 *
 *   C = R₁(φ) R₂(θ) R₃(ψ) =
 *     [ cθcψ              cθsψ              −sθ   ]
 *     [ sφsθcψ − cφsψ     sφsθsψ + cφcψ     sφcθ  ]
 *     [ cφsθcψ + sφsψ     cφsθsψ − sφcψ     cφcθ  ]
 *
 * which is what yawPitchRoll() in rotation.ts builds.
 */
export interface Euler321 {
  /** yaw ψ, rad */
  psi: number;
  /** pitch θ, rad, in [−π/2, π/2] */
  theta: number;
  /** roll φ, rad */
  phi: number;
  /** True at θ = ±90°, where ψ and φ cannot be separated and ψ is set to 0. */
  locked: boolean;
}

/** Below this cos θ the angles are treated as locked: about 0.006° from ±90°. */
export const LOCK_COS = 1e-4;

/**
 * Recover the 3-2-1 angles from a rotation matrix.
 *
 * Away from the lock: θ = −asin c₁₃, ψ = atan2(c₁₂, c₁₁), φ = atan2(c₂₃, c₃₃).
 * At θ = +90°, c₂₁ = sin(φ − ψ) and c₂₂ = cos(φ − ψ); at θ = −90°, c₂₁ = −sin(φ + ψ) and c₂₂ = cos(φ + ψ).
 * Only the difference or the sum is determined, so ψ = 0 and φ = atan2(sin θ · c₂₁, c₂₂).
 */
export function eulerFromDcm(m: Dcm): Euler321 {
  const c13 = Math.max(-1, Math.min(1, m[2]));
  const theta = -Math.asin(c13);
  const cosTheta = Math.hypot(m[0], m[1]);
  if (cosTheta < LOCK_COS) {
    const s = Math.sign(-c13) || 1;
    return { psi: 0, theta: (s * Math.PI) / 2, phi: Math.atan2(s * m[3], m[4]), locked: true };
  }
  return { psi: Math.atan2(m[1], m[0]), theta, phi: Math.atan2(m[5], m[8]), locked: false };
}

/** Wrap an angle to (−π, π]. */
export function wrapAngle(a: number): number {
  const w = a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));
  return w === -Math.PI ? Math.PI : w;
}
