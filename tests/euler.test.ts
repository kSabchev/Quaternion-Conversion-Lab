import { describe, expect, it } from 'vitest';
import { eulerFromDcm, wrapAngle } from '../src/core/euler';
import { dcmDistance, yawPitchRoll } from '../src/core/rotation';
import { Rng } from '../src/core/rng';

const deg = Math.PI / 180;

describe('3-2-1 Euler angles', () => {
  it('recovers yaw, pitch and roll away from the lock', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 500; i++) {
      const psi = (rng.uniform() * 2 - 1) * Math.PI;
      const theta = (rng.uniform() * 2 - 1) * 85 * deg;
      const phi = (rng.uniform() * 2 - 1) * Math.PI;
      const e = eulerFromDcm(yawPitchRoll(psi, theta, phi).dcm);
      expect(e.locked).toBe(false);
      expect(Math.abs(wrapAngle(e.psi - psi))).toBeLessThan(1e-9);
      expect(Math.abs(e.theta - theta)).toBeLessThan(1e-9);
      expect(Math.abs(wrapAngle(e.phi - phi))).toBeLessThan(1e-9);
    }
  });

  it('matches the matrix entries of C = R1(φ) R2(θ) R3(ψ)', () => {
    const [psi, theta, phi] = [30 * deg, 20 * deg, 10 * deg];
    const m = yawPitchRoll(psi, theta, phi).dcm;
    expect(m[2]).toBeCloseTo(-Math.sin(theta), 14);
    expect(m[0]).toBeCloseTo(Math.cos(theta) * Math.cos(psi), 14);
    expect(m[5]).toBeCloseTo(Math.sin(phi) * Math.cos(theta), 14);
  });

  it('at θ = +90° only φ − ψ matters, and the recovered angles rebuild the same matrix', () => {
    const a = yawPitchRoll(40 * deg, 90 * deg, 70 * deg).dcm;
    const b = yawPitchRoll(10 * deg, 90 * deg, 40 * deg).dcm; // same φ − ψ = 30°
    expect(dcmDistance(a, b)).toBeLessThan(1e-12);
    const e = eulerFromDcm(a);
    expect(e.locked).toBe(true);
    expect(e.psi).toBe(0);
    expect(e.phi).toBeCloseTo(30 * deg, 6);
    expect(dcmDistance(yawPitchRoll(e.psi, e.theta, e.phi).dcm, a)).toBeLessThan(1e-6);
  });

  it('at θ = −90° only φ + ψ matters', () => {
    const a = yawPitchRoll(40 * deg, -90 * deg, 20 * deg).dcm;
    const b = yawPitchRoll(10 * deg, -90 * deg, 50 * deg).dcm; // same φ + ψ = 60°
    expect(dcmDistance(a, b)).toBeLessThan(1e-12);
    const e = eulerFromDcm(a);
    expect(e.locked).toBe(true);
    expect(e.phi).toBeCloseTo(60 * deg, 6);
    expect(dcmDistance(yawPitchRoll(e.psi, e.theta, e.phi).dcm, a)).toBeLessThan(1e-6);
  });

  it('wraps angles to (−π, π]', () => {
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngle(-Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapAngle(0.5)).toBeCloseTo(0.5, 12);
  });
});
