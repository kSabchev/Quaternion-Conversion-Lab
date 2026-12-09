import type { RunResult } from '../worker/protocol';
import { METHODS, METHOD_LABELS } from '../core/types';
import { chartPng } from './charts';

const SET_LABELS = ['Eq. set 1 (q4)', 'Eq. set 2 (q1)', 'Eq. set 3 (q2)', 'Eq. set 4 (q3)'];

const header = (r: RunResult) => [
  'Chosen equation set',
  ...METHODS.map((m) => (m === 'norm' ? `${METHOD_LABELS[m]}, k = ${r.k}` : METHOD_LABELS[m])),
];

function rows(r: RunResult, digits: number): string[][] {
  const out = [1, 2, 3, 4].map((s, i) => [
    SET_LABELS[i],
    ...METHODS.map((m) => `${((100 * r.methods[m].counts[s]) / r.n).toFixed(digits)} %`),
  ]);
  if (r.methods.norm.counts[0] > 0) {
    out.push(['Error branch', '-', '-', `${((100 * r.methods.norm.counts[0]) / r.n).toFixed(digits)} %`]);
  }
  out.push(['Calculation time [s], full conversion', ...METHODS.map((m) => (r.methods[m].convertMs.median / 1000).toFixed(5))]);
  out.push(['Calculation time [s], selection only', ...METHODS.map((m) => (r.methods[m].selectMs.median / 1000).toFixed(5))]);
  return out;
}

export function toMarkdown(r: RunResult): string {
  const h = header(r);
  const lines = [
    `| ${h.join(' | ')} |`,
    `|${h.map((_, i) => (i === 0 ? '---' : '---:')).join('|')}|`,
    ...rows(r, 2).map((row) => `| ${row.join(' | ')} |`),
  ];
  return `${lines.join('\n')}\n\nN = ${r.n.toLocaleString('en-US')} random rotations, seed ${r.seed}, median of ${r.reps} timed repetitions.\n`;
}

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function toCsv(r: RunResult): string {
  const lines: string[][] = [
    ['# Quaternion Conversion Lab, Problem 12-2'],
    [`# N=${r.n}`, `seed=${r.seed}`, `k=${r.k}`, `reps=${r.reps}`, `finished=${r.finishedAt}`],
    [],
    ['method', 'k', 'set1_q4_count', 'set2_q1_count', 'set3_q2_count', 'set4_q3_count', 'error_count',
      'set1_pct', 'set2_pct', 'set3_pct', 'set4_pct',
      'select_median_s', 'select_min_s', 'select_max_s', 'convert_median_s', 'convert_min_s', 'convert_max_s',
      'max_signless_error', 'max_norm_error'],
    ...METHODS.map((m) => {
      const x = r.methods[m];
      const c = x.counts;
      return [
        METHOD_LABELS[m], m === 'norm' ? String(r.k) : '',
        String(c[1]), String(c[2]), String(c[3]), String(c[4]), String(c[0]),
        ...[1, 2, 3, 4].map((s) => ((100 * c[s]) / r.n).toFixed(4)),
        ...[x.selectMs.median, x.selectMs.min, x.selectMs.max, x.convertMs.median, x.convertMs.min, x.convertMs.max].map((ms) => (ms / 1000).toFixed(6)),
        x.verification.maxSignlessError.toExponential(3), x.verification.maxNormError.toExponential(3),
      ];
    }),
  ];
  return lines.map((l) => l.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

function download(name: string, href: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadCsv(r: RunResult): void {
  const url = URL.createObjectURL(new Blob([toCsv(r)], { type: 'text/csv;charset=utf-8' }));
  download(`problem-12-2_N${r.n}_seed${r.seed}.csv`, url);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyMarkdown(r: RunResult): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(toMarkdown(r));
    return true;
  } catch {
    return false;
  }
}

export function downloadChart(id: string): boolean {
  const png = chartPng(id);
  if (!png) return false;
  download(`problem-12-2_${id}.png`, png);
  return true;
}
