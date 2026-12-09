import type { Dcm, Quat } from './types';
import type { Rng } from './rng';

/**
 * Uniformly distributed random rotation, as a unit quaternion.
 * Four independent N(0,1) samples, normalised, are uniform on the 3-sphere,
 * which is the same distribution scipy's Rotation.random() produces.
 */
export function randomQuaternion(rng: Rng): Quat {
  for (;;) {
    const x = rng.gaussian();
    const y = rng.gaussian();
    const z = rng.gaussian();
    const w = rng.gaussian();
    const n = Math.sqrt(x * x + y * y + z * z + w * w);
    if (n > 1e-12) return [x / n, y / n, z / n, w / n];
  }
}

/**
 * DCM from quaternion, eq. (4) of the Theory section.
 *
 * Element c23 is 2q2q3 + 2q4q1, which is what eqs. (10) and (15) require
 * (a common transcription slip is 2q3q1 + 2q4q1).
 */
export function quatToDcm(q: Quat): Dcm {
  const [q1, q2, q3, q4] = q;
  return [
    q4 * q4 + q1 * q1 - q2 * q2 - q3 * q3,
    2 * (q1 * q2 + q4 * q3),
    2 * (q1 * q3 - q4 * q2),
    2 * (q1 * q2 - q4 * q3),
    q4 * q4 - q1 * q1 + q2 * q2 - q3 * q3,
    2 * (q2 * q3 + q4 * q1),
    2 * (q1 * q3 + q4 * q2),
    2 * (q2 * q3 - q4 * q1),
    q4 * q4 - q1 * q1 - q2 * q2 + q3 * q3,
  ];
}

/** Quaternion for a rotation of `angleRad` about `axis` (normalised here), eq. (1). */
export function axisAngleToQuat(axis: readonly [number, number, number], angleRad: number): Quat {
  const n = Math.hypot(axis[0], axis[1], axis[2]);
  if (n === 0) throw new Error('Rotation axis must be non-zero');
  const s = Math.sin(angleRad / 2) / n;
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angleRad / 2)];
}

export function determinant(m: Dcm): number {
  const [a, b, c, d, e, f, g, h, i] = m;
  return a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
}

/** Largest deviation of CᵀC from the identity. */
export function orthogonalityError(m: Dcm): number {
  let worst = 0;
  for (let r = 0; r < 3; r++) {
    for (let s = 0; s < 3; s++) {
      let dot = 0;
      for (let k = 0; k < 3; k++) dot += m[k * 3 + r] * m[k * 3 + s];
      worst = Math.max(worst, Math.abs(dot - (r === s ? 1 : 0)));
    }
  }
  return worst;
}

/** Orthogonality error in the Frobenius norm, ε_orth = ‖CᵀC − I‖_F. */
export function orthogonalityErrorF(m: Dcm): number {
  let sum = 0;
  for (let r = 0; r < 3; r++) {
    for (let s = 0; s < 3; s++) {
      let dot = 0;
      for (let k = 0; k < 3; k++) dot += m[k * 3 + r] * m[k * 3 + s];
      sum += (dot - (r === s ? 1 : 0)) ** 2;
    }
  }
  return Math.sqrt(sum);
}

/** Frobenius distance between two matrices, ‖A − B‖_F. */
export function dcmDistanceF(a: Dcm, b: Dcm): number {
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum);
}

/** Hamilton product p ⊗ q, both scalar-last. */
export function quatMultiply(p: Quat, q: Quat): Quat {
  const [px, py, pz, pw] = p;
  const [qx, qy, qz, qw] = q;
  return [
    pw * qx + qw * px + py * qz - pz * qy,
    pw * qy + qw * py + pz * qx - px * qz,
    pw * qz + qw * pz + px * qy - py * qx,
    pw * qw - px * qx - py * qy - pz * qz,
  ];
}

/**
 * Attitude from yaw ψ, pitch θ, roll φ (3-2-1 sequence, radians): the passive matrix C = R₁(φ) R₂(θ) R₃(ψ)
 * that maps reference-frame coordinates to body-frame coordinates, and its quaternion q_z(ψ) ⊗ q_y(θ) ⊗ q_x(φ).
 */
export function yawPitchRoll(psi: number, theta: number, phi: number): { dcm: Dcm; q: Quat } {
  const q = quatMultiply(
    quatMultiply(axisAngleToQuat([0, 0, 1], psi), axisAngleToQuat([0, 1, 0], theta)),
    axisAngleToQuat([1, 0, 0], phi),
  );
  return { dcm: quatToDcm(q), q };
}

/** True when m is orthonormal with determinant +1, within `tol`. */
export function isRotation(m: Dcm, tol = 1e-6): boolean {
  return orthogonalityError(m) <= tol && Math.abs(determinant(m) - 1) <= tol;
}

/** Largest absolute element-wise difference between two matrices. */
export function dcmDistance(a: Dcm, b: Dcm): number {
  let worst = 0;
  for (let i = 0; i < 9; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
  return worst;
}

/** How far q is from representing the same rotation as p (0 when q = ±p). */
export function quatSignlessError(q: Quat, p: Quat): number {
  const dot = q[0] * p[0] + q[1] * p[1] + q[2] * p[2] + q[3] * p[3];
  return Math.abs(Math.abs(dot) - 1);
}

export function quatNorm(q: Quat): number {
  return Math.hypot(q[0], q[1], q[2], q[3]);
}
