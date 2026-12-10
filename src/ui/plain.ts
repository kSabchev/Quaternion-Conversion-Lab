import { L } from '../i18n';

const STEPS: [limit: number, en: string, bg: string][] = [
  [1e-12, 'a trillionth', 'трилионна'],
  [1e-9, 'a billionth', 'милиардна'],
  [1e-6, 'a millionth', 'милионна'],
  [1e-3, 'a thousandth', 'хилядна'],
];

/** An attitude error in words a non-specialist can read: "off by less than a billionth of a degree", "off by 0.0018°". */
export function plainAngle(rad: number): string {
  const d = (Math.abs(rad) * 180) / Math.PI;
  if (d === 0) return L('exact to the last digit', 'точно до последната цифра');
  for (const [limit, en, bg] of STEPS)
    if (d < limit) return L(`off by less than ${en} of a degree`, `грешка под една ${bg} от градуса`);
  const s = d < 1 ? String(Number(d.toPrecision(2))) : d.toFixed(1);
  return L(`off by ${s}°`, `грешка ${s}°`);
}
