import { getLang } from '../i18n';

const intFmt = new Intl.NumberFormat('en-US');

/**
 * Whole numbers: 1,000,000 in English, 1 000 000 in Bulgarian. Decimals keep the point in both languages, as in the
 * formulas, tables and charts.
 */
export const fmtInt = (n: number) => (getLang() === 'bg' ? intFmt.format(n).replace(/,/g, '\u00a0') : intFmt.format(n));

export const fmtPct = (x: number, digits = 2) => `${(x * 100).toFixed(digits)}\u00a0%`;

/** Milliseconds → seconds with enough digits to be meaningful. */
export function fmtSeconds(ms: number): string {
  const s = ms / 1000;
  if (s >= 1) return s.toFixed(3);
  if (s >= 0.01) return s.toFixed(4);
  return s.toFixed(5);
}

export function fmtMs(ms: number): string {
  if (ms >= 100) return ms.toFixed(0);
  if (ms >= 10) return ms.toFixed(1);
  return ms.toFixed(2);
}

/** Scientific notation for small errors, e.g. 2.2e-16 → "2.2 × 10⁻¹⁶". */
export function fmtSci(x: number): string {
  if (x === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(x)));
  const mant = x / 10 ** exp;
  const sup = String(exp).replace(/[-0-9]/g, (c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]);
  return `${mant.toFixed(1)}\u00a0×\u00a010${sup}`;
}

export function fmtNum(x: number, digits = 4): string {
  if (Math.abs(x) < 0.5 * 10 ** -digits) return (0).toFixed(digits);
  return x.toFixed(digits);
}
