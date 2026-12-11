import { L } from '../i18n';

const STEPS: [limit: number, en: string, bg: string][] = [
  [1e-12, 'a trillionth', 'трилионна'],
  [1e-9, 'a billionth', 'милиардна'],
  [1e-6, 'a millionth', 'милионна'],
  [1e-3, 'a thousandth', 'хилядна'],
];

const COIN = 0.025; // m, the width of a coin
const MOON = 3.844e8; // m
const SUN = 1.496e11; // m

const lang = (en: string, bg: string) => L(`like a coin seen from ${en}`, `като монета, гледана от ${bg}`);
const num = (x: number) => Number(x.toPrecision(2)).toLocaleString(L('en-US', 'bg-BG'));

/** The same angle as a picture: the width of a coin seen from far away ("like a coin seen from 1.4 km"). */
export function plainScale(rad: number): string {
  const r = Math.abs(rad);
  if (!(r > 0) || !Number.isFinite(r)) return '';
  const d = COIN / r; // metres at which a coin covers this angle
  if (d < 1) return '';
  if (d < 1e3) return lang(`${num(d)} m`, `${num(d)} m`);
  if (d < 1e8) return lang(`${num(d / 1e3)} km`, `${num(d / 1e3)} km`);
  if (d < 2e9) {
    const m = d / MOON;
    return m > 0.7 && m < 1.4
      ? lang('the Moon', 'Луната')
      : lang(`${num(m)} times the distance to the Moon`, `${num(m)} пъти разстоянието до Луната`);
  }
  if (d < 5e10) return lang(`${num(d / 1e9)} million km`, `${num(d / 1e9)} милиона km`);
  return lang(`${num(d / SUN)} times the distance to the Sun`, `${num(d / SUN)} пъти разстоянието до Слънцето`);
}

/** An attitude error in words a non-specialist can read: "off by less than a billionth of a degree", "off by 0.0018°". */
export function plainAngle(rad: number): string {
  const d = (Math.abs(rad) * 180) / Math.PI;
  if (d === 0) return L('exact to the last digit', 'точно до последната цифра');
  for (const [limit, en, bg] of STEPS)
    if (d < limit) return L(`off by less than ${en} of a degree`, `грешка под една ${bg} от градуса`);
  const s = d < 1 ? String(Number(d.toPrecision(2))) : d.toFixed(1);
  return L(`off by ${s}°`, `грешка ${s}°`);
}
