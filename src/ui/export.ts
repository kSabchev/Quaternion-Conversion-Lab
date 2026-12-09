import { BUILD } from '../build-info';
import type { RunResult } from '../worker/protocol';
import { METHODS, METHOD_LABELS } from '../core/types';
import { loadCharts } from './chartsLazy';
import type { Counts } from '../core/batch';
import type { StabilityPoint } from '../core/stability';
import { normConstraintShares } from '../core/theory';

export interface ExportExtras {
  sweep: { n: number; points: { k: number; counts: Counts }[] } | null;
  stability: { k: number; points: StabilityPoint[]; precision?: string } | null;
}

function environment(): string {
  const ua =
    navigator.userAgent.match(/(Firefox|Edg|Chrome|Safari)\/[\d.]+/)?.[0]?.replace('Edg', 'Edge') ?? 'unknown browser';
  const cores = navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} logical cores` : 'cores unknown';
  return `${ua}, ${navigator.platform || 'unknown platform'}, ${cores}`;
}

const ci95 = (p: number, n: number) => 1.96 * Math.sqrt((p * (1 - p)) / n);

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
  out.push([
    'Calculation time [s], full conversion',
    ...METHODS.map((m) => (r.methods[m].convertMs.median / 1000).toFixed(5)),
  ]);
  out.push([
    'Calculation time [s], selection only',
    ...METHODS.map((m) => (r.methods[m].selectMs.median / 1000).toFixed(5)),
  ]);
  return out;
}

export function toMarkdown(r: RunResult): string {
  const h = header(r);
  const lines = [
    `| ${h.join(' | ')} |`,
    `|${h.map((_, i) => (i === 0 ? '---' : '---:')).join('|')}|`,
    ...rows(r, 2).map((row) => `| ${row.join(' | ')} |`),
  ];
  return `${lines.join('\n')}

N = ${r.n.toLocaleString('en-US')} uniformly random rotations, seed ${r.seed}. Calculation time: median of ${r.reps} timed
repetitions after a warm-up, for all N matrices, excluding generating the matrices. Statistical uncertainty of a 25 %
share: ±${(100 * ci95(0.25, r.n)).toFixed(3)} % (95 % confidence). Environment: ${environment()}.
`;
}

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function toCsv(r: RunResult, extras: ExportExtras = { sweep: null, stability: null }): string {
  const lines: string[][] = [
    ['# Quaternion Conversion Lab: which quaternion component is picked first'],
    [`# N=${r.n}`, `seed=${r.seed}`, `k=${r.k}`, `reps=${r.reps}`, `finished=${r.finishedAt}`],
    [`# environment: ${environment()}`],
    [`# build: ${BUILD.sha} (${BUILD.date})`],
    [
      `# times exclude generating the matrices (generation took ${(r.generateMs / 1000).toFixed(4)} s); ci95 = 95 % confidence half-width of each share`,
    ],
    [],
    [
      'method',
      'k',
      'set1_q4_count',
      'set2_q1_count',
      'set3_q2_count',
      'set4_q3_count',
      'error_count',
      'set1_pct',
      'set2_pct',
      'set3_pct',
      'set4_pct',
      'set1_ci95_pct',
      'set2_ci95_pct',
      'set3_ci95_pct',
      'set4_ci95_pct',
      'select_median_s',
      'select_min_s',
      'select_max_s',
      'convert_median_s',
      'convert_min_s',
      'convert_max_s',
      'max_signless_error',
      'max_norm_error',
    ],
    ...METHODS.map((m) => {
      const x = r.methods[m];
      const c = x.counts;
      return [
        METHOD_LABELS[m],
        m === 'norm' ? String(r.k) : '',
        String(c[1]),
        String(c[2]),
        String(c[3]),
        String(c[4]),
        String(c[0]),
        ...[1, 2, 3, 4].map((s) => ((100 * c[s]) / r.n).toFixed(4)),
        ...[1, 2, 3, 4].map((s) => (100 * ci95(c[s] / r.n, r.n)).toFixed(4)),
        ...[
          x.selectMs.median,
          x.selectMs.min,
          x.selectMs.max,
          x.convertMs.median,
          x.convertMs.min,
          x.convertMs.max,
        ].map((ms) => (ms / 1000).toFixed(6)),
        x.verification.maxSignlessError.toExponential(3),
        x.verification.maxNormError.toExponential(3),
      ];
    }),
    [],
    ['# branch-prediction test: selection only, same matrices in random order vs sorted by chosen set'],
    ['method', 'random_order_median_s', 'sorted_median_s', 'speedup'],
    ...METHODS.map((m) => {
      const b = r.branchTest[m];
      return [
        METHOD_LABELS[m],
        (b.shuffledMs.median / 1000).toFixed(6),
        (b.sortedMs.median / 1000).toFixed(6),
        (b.shuffledMs.median / b.sortedMs.median).toFixed(3),
      ];
    }),
  ];
  if (extras.sweep) {
    const n = extras.sweep.n;
    lines.push(
      [],
      ['# norm-constraint k-sweep on the same batch, with the analytic prediction'],
      [
        'k',
        'set1_pct',
        'set2_pct',
        'set3_pct',
        'set4_pct',
        'error_pct',
        'theory_set1_pct',
        'theory_set2_pct',
        'theory_set3_pct',
        'theory_set4_pct',
      ],
      ...extras.sweep.points.map((p) => {
        const th = normConstraintShares(p.k);
        return [
          String(p.k),
          ...[1, 2, 3, 4, 0].map((s) => ((100 * p.counts[s]) / n).toFixed(4)),
          ...th.map((x) => (100 * x).toFixed(4)),
        ];
      }),
    );
  }
  if (extras.stability) {
    lines.push(
      [],
      [
        `# accuracy vs pivot size: median and worst error |q - q_true| over 400 random axes, norm constraint k = ${extras.stability.k}, ${extras.stability.precision ?? 'double'} precision`,
      ],
      [
        'q4',
        'always_set1_median',
        'always_set1_worst',
        'max_value_median',
        'max_value_worst',
        'norm_constraint_median',
        'norm_constraint_worst',
      ],
      ...extras.stability.points.map((p) =>
        [p.q4, p.forced1, p.forced1Worst, p.max, p.maxWorst, p.norm, p.normWorst].map((x) => x.toExponential(3)),
      ),
    );
  }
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

export function downloadCsv(r: RunResult, extras: ExportExtras): void {
  const url = URL.createObjectURL(new Blob([toCsv(r, extras)], { type: 'text/csv;charset=utf-8' }));
  download(`quaternion-lab_N${r.n}_seed${r.seed}.csv`, url);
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

export async function downloadChart(id: string): Promise<boolean> {
  const png = (await loadCharts()).chartPng(id);
  if (!png) return false;
  download(`quaternion-lab_${id}.png`, png);
  return true;
}
