import { describe, expect, it } from 'vitest';
import { plainAngle, plainScale } from '../src/ui/plain';

const deg = Math.PI / 180;

describe('plain words for an attitude error', () => {
  it('names the band of a small angle', () => {
    expect(plainAngle(0)).toBe('exact to the last digit');
    expect(plainAngle(5e-4 * deg)).toBe('off by less than a thousandth of a degree');
    expect(plainAngle(0.0018 * deg)).toBe('off by 0.0018°');
  });

  it('shows an angle as a 2.5 cm coin seen from far away', () => {
    // a thousandth of a degree: 0.025 m / 1.745e-5 rad = 1,432 m
    expect(plainScale(1e-3 * deg)).toBe('like a coin seen from 1.4 km');
    expect(plainScale(0.1 * deg)).toBe('like a coin seen from 14 m');
    // 3.7e-9° (the safe rule at 179.9° in 32-bit): about the distance to the Moon
    expect(plainScale(3.7e-9 * deg)).toBe('like a coin seen from the Moon');
    expect(plainScale(0)).toBe('');
    expect(plainScale(Infinity)).toBe('');
  });
});
