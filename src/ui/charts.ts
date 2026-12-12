import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LogarithmicScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
  type ChartConfiguration,
  type Plugin,
} from 'chart.js';
import type { RunResult } from '../worker/protocol';
import type { Counts } from '../core/batch';
import { METHODS, type MethodId } from '../core/types';
import { L } from '../i18n';
import { normConstraintShares, UNIFORM_SHARE } from '../core/theory';
import { cssVar } from '../util/dom';
import { UNIT_ROUNDOFF, type Precision, type StabilityPoint } from '../core/stability';
import type { SlewPoint } from '../core/continuity';
import type { NoisyPoint } from '../core/noisy';
import { fmtPct } from '../util/format';

declare module 'chart.js' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface PluginOptionsByType<TType extends import('chart.js').ChartType> {
    surface?: { color?: string };
    barValues?: { enabled?: boolean; color?: string; format?: (v: number) => string };
    endLabels?: { enabled?: boolean; color?: string };
    kMarker?: { k?: number; color?: string; label?: string };
    crosshair?: { color?: string };
  }
}

Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  LogarithmicScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
  Legend,
  Filler,
);

/* ------------------------------------------------------------------ */
/* Theme                                                                */
/* ------------------------------------------------------------------ */

interface Theme {
  surface: string;
  text: string;
  text2: string;
  grid: string;
  axis: string;
  method: Record<MethodId, string>;
  set: [string, string, string, string];
  naive: string;
  font: string;
}

function readTheme(): Theme {
  return {
    surface: cssVar('--surface-1'),
    text: cssVar('--text-primary'),
    text2: cssVar('--text-secondary'),
    grid: cssVar('--grid'),
    axis: cssVar('--axis'),
    method: { max: cssVar('--m-max'), shepperd: cssVar('--m-shepperd'), norm: cssVar('--m-norm') },
    set: [cssVar('--s1'), cssVar('--s2'), cssVar('--s3'), cssVar('--s4')],
    naive: cssVar('--naive'),
    font: cssVar('--font-sans'),
  };
}

const SHORT_METHOD: Record<MethodId, string> = { max: 'Max value', shepperd: 'Shepperd', norm: 'Norm constraint' };
// Every chart follows the language switch (redrawAll runs on a change).
const setLabelsL = () =>
  L('Set 1 (q4)|Set 2 (q1)|Set 3 (q2)|Set 4 (q3)', 'Набор 1 (q4)|Набор 2 (q1)|Набор 3 (q2)|Набор 4 (q3)').split('|');
const shortMethodL = (m: MethodId) =>
  L(SHORT_METHOD[m], { max: 'Макс. стойност', shepperd: 'Шепърд', norm: 'Ограничение по норма' }[m]);

/* ------------------------------------------------------------------ */
/* Plugins                                                              */
/* ------------------------------------------------------------------ */

/** Paint the chart surface so exported PNGs are not transparent. */
const surfacePlugin: Plugin = {
  id: 'surface',
  beforeDraw(chart, _args, opts: { color?: string }) {
    const { ctx, width, height } = chart;
    ctx.save();
    ctx.fillStyle = opts.color ?? '#fff';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  },
};

/** On line charts, a vertical rule at the hovered x, so the tooltip can be read against every series. */
const crosshairPlugin: Plugin = {
  id: 'crosshair',
  afterDatasetsDraw(chart, _args, opts: { color?: string }) {
    if ((chart.config as { type?: string }).type === 'bar') return;
    const active = chart.tooltip?.getActiveElements() ?? [];
    if (!active.length) return;
    const x = active[0].element.x;
    const { top, bottom } = chart.chartArea;
    const { ctx } = chart;
    ctx.save();
    ctx.strokeStyle = opts.color ?? '#888';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.restore();
  },
};

/** Value label at the tip of each bar, in text ink (never the series color). */
const barValuePlugin: Plugin = {
  id: 'barValues',
  afterDatasetsDraw(chart, _args, opts: { enabled?: boolean; color?: string; format?: (v: number) => string }) {
    if (!opts.enabled) return;
    const { ctx } = chart;
    ctx.save();
    ctx.fillStyle = opts.color ?? '#333';
    ctx.font = `600 11px ${readTheme().font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    chart.data.datasets.forEach((ds, di) => {
      const meta = chart.getDatasetMeta(di);
      if (meta.hidden) return;
      meta.data.forEach((el, i) => {
        const v = ds.data[i] as number;
        if (v == null) return;
        const { x, y } = el.getProps(['x', 'y'], true) as { x: number; y: number };
        ctx.fillText(opts.format ? opts.format(v) : String(v), x, y - 4);
      });
    });
    ctx.restore();
  },
};

/** Name each line at its right end, with a short colored key beside the text. */
const endLabelPlugin: Plugin = {
  id: 'endLabels',
  afterDatasetsDraw(chart, _args, opts: { enabled?: boolean; color?: string }) {
    if (!opts.enabled) return;
    const { ctx, chartArea } = chart;
    ctx.save();
    ctx.font = `600 11px ${readTheme().font}`;
    ctx.textBaseline = 'middle';
    chart.data.datasets.forEach((ds, di) => {
      const meta = chart.getDatasetMeta(di);
      if (meta.hidden || meta.type !== 'line' || !meta.data.length) return;
      const last = meta.data[meta.data.length - 1];
      const { y } = last.getProps(['y'], true) as { y: number };
      const x = chartArea.right + 8;
      ctx.fillStyle = ds.borderColor as string;
      ctx.fillRect(x, y - 1, 10, 2);
      ctx.fillStyle = opts.color ?? '#333';
      ctx.fillText(
        String(ds.label)
          .replace(' (theory)', '')
          .replace(/ \(.*\)$/, ''),
        x + 14,
        y,
      );
    });
    ctx.restore();
  },
};

/** Vertical marker at the k used for the results table. */
const kMarkerPlugin: Plugin = {
  id: 'kMarker',
  afterDatasetsDraw(chart, _args, opts: { k?: number; color?: string; label?: string }) {
    if (opts.k == null) return;
    const x = chart.scales.x.getPixelForValue(opts.k);
    const { ctx, chartArea } = chart;
    ctx.save();
    ctx.strokeStyle = opts.color ?? '#333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.fillStyle = opts.color ?? '#333';
    ctx.font = `600 11px ${readTheme().font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(opts.label ?? `k = ${opts.k}`, x + 5, chartArea.top + 2);
    ctx.restore();
  },
};

/** A #rrggbb colour at the given opacity, for canvas fills (which do not take color-mix()). */
function translucent(hex: string, alpha: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})` : hex;
}

/** A shaded band from x = `from` to the right edge (the axis is reversed): where q4 first loses the rotation. */
const failBandPlugin: Plugin = {
  id: 'failBand',
  beforeDatasetsDraw(chart, _args, opts: { from?: number; color?: string; ink?: string; label?: string }) {
    if (opts.from == null) return;
    const { ctx, chartArea } = chart;
    const x0 = Math.max(chartArea.left, Math.min(chartArea.right, chart.scales.x.getPixelForValue(opts.from)));
    const x1 = chartArea.right;
    if (x1 - x0 < 2) return;
    ctx.save();
    ctx.fillStyle = opts.color ?? 'rgba(220, 60, 60, 0.12)';
    ctx.fillRect(x0, chartArea.top, x1 - x0, chartArea.bottom - chartArea.top);
    if (opts.label) {
      ctx.fillStyle = opts.ink ?? '#333';
      ctx.font = `600 11px ${readTheme().font}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(opts.label, x1 - 6, chartArea.bottom - 6);
    }
    ctx.restore();
  },
};

Chart.register(surfacePlugin, barValuePlugin, endLabelPlugin, kMarkerPlugin, crosshairPlugin, failBandPlugin);

/* ------------------------------------------------------------------ */
/* Shared options                                                       */
/* ------------------------------------------------------------------ */

function baseOptions(t: Theme) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500 },
    font: { family: t.font },
    interaction: { mode: 'nearest' as const, intersect: true },
    plugins: {
      surface: { color: t.surface },
      crosshair: { color: t.axis },
      legend: {
        position: 'top' as const,
        align: 'start' as const,
        labels: {
          color: t.text2,
          boxWidth: 10,
          boxHeight: 10,
          useBorderRadius: true,
          borderRadius: 3,
          font: { family: t.font, size: 12 },
          padding: 14,
        },
      },
      tooltip: {
        backgroundColor: t.surface,
        titleColor: t.text,
        bodyColor: t.text,
        footerColor: t.text2,
        borderColor: t.axis,
        borderWidth: 1,
        padding: 10,
        boxPadding: 4,
        usePointStyle: true,
        titleFont: { family: t.font, weight: 'bold' as const },
        bodyFont: { family: t.font },
        footerFont: { family: t.font, weight: 'normal' as const },
      },
    },
  };
}

function axisStyle(t: Theme) {
  return {
    grid: { color: t.grid, lineWidth: 1, drawTicks: false },
    border: { color: t.axis },
    ticks: { color: t.text2, font: { family: t.font, size: 11 }, padding: 6 },
  };
}

const barMark = (color: string) => ({
  backgroundColor: color,
  hoverBackgroundColor: color,
  borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
  borderSkipped: false as const,
  maxBarThickness: 24,
  categoryPercentage: 0.7,
  barPercentage: 0.88,
});

/* ------------------------------------------------------------------ */
/* Charts                                                               */
/* ------------------------------------------------------------------ */

const charts = new Map<string, Chart>();
let lastResult: RunResult | null = null;
let lastSweep: { n: number; points: { k: number; counts: Counts }[] } | null = null;

function replace(id: string, canvasId: string, config: ChartConfiguration): void {
  charts.get(id)?.destroy();
  const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
  charts.set(id, new Chart(canvas, config));
}

function expectedShare(m: MethodId, k: number): readonly number[] {
  return m === 'norm' ? normConstraintShares(Math.min(1, k)) : UNIFORM_SHARE;
}

function drawShares(r: RunResult, t: Theme): void {
  const base = baseOptions(t);
  replace('shares', 'chart-shares', {
    type: 'bar',
    data: {
      labels: setLabelsL(),
      datasets: METHODS.map((m) => ({
        label: shortMethodL(m) + (m === 'norm' ? ` (k = ${r.k})` : ''),
        data: [1, 2, 3, 4].map((s) => (100 * r.methods[m].counts[s]) / r.n),
        ...barMark(t.method[m]),
      })),
    },
    options: {
      ...base,
      onHover: (_e, els) =>
        markTableCells(els.length ? els[0].index + 1 : null, els.length ? METHODS[els[0].datasetIndex] : null),
      scales: {
        x: { ...axisStyle(t), grid: { display: false } },
        y: {
          ...axisStyle(t),
          beginAtZero: true,
          suggestedMax: 70,
          ticks: { ...axisStyle(t).ticks, callback: (v: string | number) => `${v} %` },
        },
      },
      plugins: {
        ...base.plugins,
        tooltip: {
          ...base.plugins.tooltip,
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${(ctx.parsed.y ?? 0).toFixed(2)} %`,
            footer: (items) => {
              const it = items[0];
              const m = METHODS[it.datasetIndex];
              const exp = expectedShare(m, r.k)[it.dataIndex];
              const count = r.methods[m].counts[it.dataIndex + 1].toLocaleString('en-US');
              return L(`Theory: ${fmtPct(exp)} · ${count} samples`, `Теория: ${fmtPct(exp)} · ${count} извадки`);
            },
          },
        },
      },
    },
  });
}

export { SWEEP_KS } from './constants';

function drawSweep(t: Theme): void {
  const base = baseOptions(t);
  const theoryKs = Array.from({ length: 96 }, (_, i) => 0.05 + (0.95 * i) / 95);
  const theory = theoryKs.map((k) => normConstraintShares(k));
  const datasets: ChartConfiguration<'line' | 'scatter'>['data']['datasets'] = [];
  for (let s = 0; s < 4; s++) {
    datasets.push({
      type: 'line',
      label: `${setLabelsL()[s]} (${L('theory', 'теория')})`,
      data: theoryKs.map((k, i) => ({ x: k, y: 100 * theory[i][s] })),
      borderColor: t.set[s],
      backgroundColor: t.set[s],
      borderWidth: 2,
      pointRadius: 0,
      pointHitRadius: 0,
      tension: 0,
      borderCapStyle: 'round',
      borderJoinStyle: 'round',
    });
  }
  if (lastSweep) {
    const n = lastSweep.n;
    for (let s = 0; s < 4; s++) {
      datasets.push({
        type: 'scatter',
        label: `${setLabelsL()[s]} (${L('simulated', 'симулация')})`,
        data: lastSweep.points.map((p) => ({ x: p.k, y: (100 * p.counts[s + 1]) / n })),
        backgroundColor: t.set[s],
        borderColor: t.surface,
        borderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
        pointHitRadius: 10,
      });
    }
  }
  replace('sweep', 'chart-sweep', {
    type: 'line',
    data: { datasets },
    options: {
      ...base,
      layout: { padding: { right: 96 } },
      interaction: { mode: 'nearest', intersect: false, axis: 'xy' },
      scales: {
        x: {
          ...axisStyle(t),
          type: 'linear',
          min: 0.05,
          max: 1,
          title: {
            display: true,
            text: L('threshold k', 'праг k'),
            color: t.text2,
            font: { family: t.font, size: 11 },
          },
          ticks: {
            ...axisStyle(t).ticks,
            stepSize: 0.05,
            callback: (v: string | number) => ((+v * 100) % 25 === 0 || +v === 0.05 ? (+v).toFixed(2) : ''),
          },
        },
        y: {
          ...axisStyle(t),
          min: 0,
          max: 100,
          ticks: { ...axisStyle(t).ticks, callback: (v: string | number) => `${v} %` },
        },
      },
      plugins: {
        ...base.plugins,
        legend: {
          ...base.plugins.legend,
          labels: {
            ...base.plugins.legend.labels,
            // one legend entry per equation set (the theory lines); dots share the color
            filter: (item) => String(item.text).endsWith('(theory)'),
            generateLabels: (chart) =>
              Chart.defaults.plugins.legend.labels
                .generateLabels(chart)
                .filter((l) => String(l.text).endsWith('(theory)'))
                .map((l) => ({
                  ...l,
                  text: String(l.text).replace(' (theory)', ''),
                  fillStyle: l.strokeStyle,
                  lineWidth: 0,
                })),
          },
        },
        endLabels: { enabled: true, color: t.text2 },
        kMarker: { k: lastResult?.k ?? 0.25, color: t.text2 },
        tooltip: {
          ...base.plugins.tooltip,
          filter: (item) => item.dataset.type === 'scatter' || !lastSweep,
          callbacks: {
            title: (items) => `k = ${(items[0].parsed.x ?? 0).toFixed(2)}`,
            label: (ctx) => {
              const s = ctx.datasetIndex % 4;
              const k = ctx.parsed.x ?? 0;
              const th = normConstraintShares(k)[s] * 100;
              return ` ${setLabelsL()[s]}: ${(ctx.parsed.y ?? 0).toFixed(2)} % (${L('theory', 'теория')} ${th.toFixed(2)} %)`;
            },
          },
        },
      },
    },
  } as ChartConfiguration);
}

/* ------------------------------------------------------------------ */
/* Public API                                                           */
/* ------------------------------------------------------------------ */

/** Mark the results-table cells for one equation set (and one rule, or all three). */
function markTableCells(set: number | null, method: MethodId | null): void {
  document
    .querySelectorAll<HTMLElement>('#results-table td[data-set]')
    .forEach((td) =>
      td.classList.toggle(
        'is-linked',
        set !== null && Number(td.dataset.set) === set && (method === null || td.dataset.method === method),
      ),
    );
}

/**
 * Linked hover from the results table: highlight the bars of one equation set (all rules, or one) and open their
 * tooltip. null clears it.
 */
export function highlightShares(set: number | null, method: MethodId | null): void {
  const chart = charts.get('shares');
  if (!chart) return;
  const els =
    set === null
      ? []
      : METHODS.map((m, i) => ({ datasetIndex: i, index: set - 1, m }))
          .filter((e) => method === null || e.m === method)
          .map(({ datasetIndex, index }) => ({ datasetIndex, index }));
  chart.setActiveElements(els);
  chart.tooltip?.setActiveElements(els, { x: 0, y: 0 });
  chart.update('none');
  markTableCells(set, method);
}

export function showResults(r: RunResult): void {
  lastResult = r;
  const t = readTheme();
  drawShares(r, t);
  drawSweep(t);
}

export function showSweep(sweep: { n: number; points: { k: number; counts: Counts }[] }): void {
  lastSweep = sweep;
  drawSweep(readTheme());
}

/** Draw the sweep chart with theory only (before any run). */
export function initCharts(): void {
  drawSweep(readTheme());
}

/* ------------------------------------------------------------------ */
/* Numerical stability: error vs pivot size                             */
/* ------------------------------------------------------------------ */

let lastStability: { points: StabilityPoint[]; k: number; precision: Precision; c: number } | null = null;
const FLOOR = 1e-17; // errors of exactly 0 are drawn at this floor on the log axis

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** "10⁻⁸" for exact powers of ten whose exponent is a multiple of `every`, else no label. */
function powerLabel(v: number, every: number): string {
  const e = Math.round(Math.log10(v));
  if (Math.abs(v / 10 ** e - 1) > 1e-6 || e % every !== 0) return '';
  if (e === 0) return '1';
  return '10' + (e < 0 ? '⁻' : '') + String(Math.abs(e)).replace(/\d/g, (d) => SUP[+d]);
}

function drawStability(t: Theme): void {
  if (!lastStability) return;
  const { points, k, precision, c: modelC } = lastStability;
  const u = UNIT_ROUNDOFF[precision];
  const base = baseOptions(t);
  // the largest q4 at which "always set 1" loses the rotation (median error at the ceiling of 2, or at least 1)
  const lostFrom = points
    .filter((p) => p.forced1 >= 1)
    .reduce<number | undefined>((a, p) => Math.max(a ?? 0, p.q4), undefined);
  const series = [
    {
      key: 'forced1' as const,
      label: L('Always set 1 (q4 first)', 'Винаги набор 1 (първо q4)'),
      color: t.naive,
      style: 'triangle' as const,
    },
    {
      key: 'max' as const,
      label: L('Max value / Shepperd', 'Макс. стойност / Шепърд'),
      color: t.method.max,
      style: 'circle' as const,
    },
    {
      key: 'norm' as const,
      label: `${L('Norm constraint', 'Ограничение по норма')} (k = ${k})`,
      color: t.method.norm,
      style: 'rect' as const,
    },
  ];
  replace('stability', 'chart-stability', {
    type: 'line',
    data: {
      datasets: series
        .map((sr) => ({
          label: sr.label,
          data: points.map((p) => ({ x: p.q4, y: Math.max(FLOOR, p[sr.key]) })),
          borderColor: sr.color,
          backgroundColor: sr.color,
          borderWidth: 2,
          pointStyle: sr.style,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBorderColor: t.surface,
          pointBorderWidth: 1.5,
          pointHitRadius: 8,
          tension: 0,
        }))
        .concat(
          Number.isFinite(modelC)
            ? [
                {
                  label: `${L('Model', 'Модел')} ${modelC.toFixed(precision === 'double' ? 2 : 3)}·u/q4²`,
                  data: points.map((p) => ({ x: p.q4, y: Math.min(2, Math.max(FLOOR, (modelC * u) / (p.q4 * p.q4))) })),
                  borderColor: t.text2,
                  backgroundColor: t.text2,
                  borderWidth: 1.5,
                  borderDash: [5, 4],
                  pointStyle: 'line',
                  pointRadius: 0,
                  pointHoverRadius: 0,
                  pointBorderColor: t.text2,
                  pointBorderWidth: 2,
                  pointHitRadius: 0,
                  tension: 0,
                } as never,
              ]
            : [],
        ),
    },
    options: {
      ...base,
      interaction: { mode: 'index', intersect: false, axis: 'x' },
      scales: {
        x: {
          ...axisStyle(t),
          type: 'logarithmic',
          min: 1e-10,
          max: 1,
          reverse: true,
          grid: {
            ...axisStyle(t).grid,
            color: (c: { tick?: { value: number } }) =>
              c.tick && powerLabel(c.tick.value, 2) ? t.grid : 'transparent',
          },
          title: {
            display: true,
            text: L(
              'scalar part q4, log scale  →  smaller to the right: the rotation is closer to half a turn (180°)',
              'скаларна част q4, логаритмична скала  →  по-малка вдясно: завъртането е по-близо до половин оборот (180°)',
            ),
            color: t.text2,
            font: { family: t.font, size: 11 },
          },
          ticks: {
            ...axisStyle(t).ticks,
            maxRotation: 0,
            autoSkip: false,
            callback: (v: string | number) => powerLabel(+v, 2),
          },
        },
        y: {
          ...axisStyle(t),
          type: 'logarithmic',
          min: FLOOR,
          max: 10,
          grid: {
            ...axisStyle(t).grid,
            color: (c: { tick?: { value: number } }) =>
              c.tick && powerLabel(c.tick.value, 4) ? t.grid : 'transparent',
          },
          title: {
            display: true,
            text: L(
              'error ‖q − q_true‖ of the components (median, log scale)',
              'грешка ‖q − q_true‖ на компонентите (медиана, логаритмична скала)',
            ),
            color: t.text2,
            font: { family: t.font, size: 11 },
          },
          ticks: { ...axisStyle(t).ticks, autoSkip: false, callback: (v: string | number) => powerLabel(+v, 4) },
        },
      },
      plugins: {
        ...base.plugins,
        // two lines run together at machine precision, so end labels would collide: legend + marker shapes identify them
        legend: { ...base.plugins.legend, labels: { ...base.plugins.legend.labels, usePointStyle: true } },
        failBand: {
          from: lostFrom,
          color: translucent(t.naive, 0.14),
          ink: t.text2,
          label: L('q4 first: rotation lost', 'първо q4: завъртането е загубено'),
        },
        tooltip: {
          ...base.plugins.tooltip,
          callbacks: {
            title: (items) => `q4 = ${(items[0].parsed.x ?? 0).toExponential(1)}`,
            label: (ctx) => {
              if (ctx.datasetIndex >= series.length)
                return ` ${ctx.dataset.label}: ${(ctx.parsed.y ?? 0).toExponential(2)}`;
              const raw = points[ctx.dataIndex][series[ctx.datasetIndex].key];
              return ` ${ctx.dataset.label}: ${raw === 0 ? L('0 (exact)', '0 (точно)') : raw.toExponential(2)}`;
            },
          },
        },
      },
    },
  } as ChartConfiguration);
}

export function showStability(
  points: StabilityPoint[],
  k: number,
  model: { precision: Precision; c: number } = { precision: 'double', c: NaN },
): void {
  lastStability = { points, k, ...model };
  drawStability(readTheme());
}

let lastSlew: { points: SlewPoint[]; mode: 'raw' | 'fixed' } | null = null;

function drawSlew(t: Theme): void {
  if (!lastSlew) return;
  const { points, mode } = lastSlew;
  const base = baseOptions(t);
  const comps = [
    { i: 3, label: L('q4 (scalar)', 'q4 (скаларна част)'), color: t.set[0] },
    { i: 0, label: 'q1', color: t.set[1] },
  ];
  const jump = points.find((p) => p.jump);
  replace('slew', 'chart-slew', {
    type: 'line',
    data: {
      datasets: comps.map((c) => ({
        label: c.label,
        data: points.map((p) => ({ x: p.deg, y: p[mode][c.i] })),
        borderColor: c.color,
        backgroundColor: c.color,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHitRadius: 6,
        tension: 0,
        segment: {
          borderDash: (ctx: { p1DataIndex: number }) =>
            mode === 'raw' && points[ctx.p1DataIndex].jump ? [4, 4] : undefined,
        },
      })),
    },
    options: {
      ...base,
      interaction: { mode: 'index', intersect: false, axis: 'x' },
      scales: {
        x: {
          ...axisStyle(t),
          type: 'linear',
          min: 0,
          max: 360,
          ticks: { ...axisStyle(t).ticks, stepSize: 45, callback: (v: string | number) => `${v}°` },
          title: {
            display: true,
            text: L('slew angle about x', 'ъгъл на завъртане около x'),
            color: t.text2,
            font: { family: t.font, size: 11 },
          },
        },
        y: {
          ...axisStyle(t),
          min: -1.05,
          max: 1.05,
          ticks: {
            ...axisStyle(t).ticks,
            stepSize: 0.5,
            callback: (v: string | number) => (Math.abs(+v * 2 - Math.round(+v * 2)) < 1e-9 ? String(+v) : ''),
          },
          title: {
            display: true,
            text: L('quaternion component', 'компонент на кватерниона'),
            color: t.text2,
            font: { family: t.font, size: 11 },
          },
        },
      },
      plugins: {
        ...base.plugins,
        kMarker: jump
          ? {
              k: jump.deg,
              color: t.text2,
              label: mode === 'raw' ? L('sign jump', 'скок на знака') : L('fixed here', 'поправено тук'),
            }
          : {},
        tooltip: {
          ...base.plugins.tooltip,
          callbacks: {
            title: (items) =>
              `${items[0].parsed.x}° · ${L('equation set', 'набор уравнения')} ${points[items[0].dataIndex].set}`,
            label: (ctx) => ` ${ctx.dataset.label}: ${(ctx.parsed.y ?? 0).toFixed(3)}`,
          },
        },
      },
    },
  } as ChartConfiguration);
}

export function showSlew(points: SlewPoint[], mode: 'raw' | 'fixed'): void {
  lastSlew = { points, mode };
  drawSlew(readTheme());
}

let lastNoisy: { points: NoisyPoint[]; k: number } | null = null;

function drawNoisy(t: Theme): void {
  if (!lastNoisy) return;
  const { points, k } = lastNoisy;
  const base = baseOptions(t);
  const series = [
    {
      key: 'max' as const,
      label: L('Max value / Shepperd', 'Макс. стойност / Шепърд'),
      color: t.method.max,
      style: 'circle' as const,
      dash: [],
    },
    {
      key: 'norm' as const,
      label: `${L('Norm constraint', 'Ограничение по норма')} (k = ${k})`,
      color: t.method.norm,
      style: 'rect' as const,
      dash: [],
    },
    {
      key: 'markley' as const,
      label: L('Markley (= max value, normalised)', 'Маркли (= макс. стойност, нормализирана)'),
      color: t.text2,
      style: 'line' as const,
      dash: [5, 4],
    },
    {
      key: 'optimal' as const,
      label: L('Optimal (eigenvector)', 'Оптимален (собствен вектор)'),
      color: t.text,
      style: 'triangle' as const,
      dash: [],
    },
  ];
  replace('noisy', 'chart-noisy', {
    type: 'line',
    data: {
      datasets: series.map((sr) => ({
        label: sr.label,
        data: points.map((p) => ({ x: p.sigma, y: p.angle[sr.key] / p.sigma })),
        borderColor: sr.color,
        backgroundColor: sr.color,
        borderWidth: sr.dash.length ? 1.5 : 2,
        borderDash: sr.dash,
        pointStyle: sr.style,
        pointRadius: sr.dash.length ? 0 : 4,
        pointHoverRadius: sr.dash.length ? 0 : 6,
        pointBorderColor: sr.dash.length ? sr.color : t.surface,
        pointBorderWidth: sr.dash.length ? 2 : 1.5,
        pointHitRadius: 8,
        tension: 0,
      })),
    },
    options: {
      ...base,
      interaction: { mode: 'index', intersect: false, axis: 'x' },
      scales: {
        x: {
          ...axisStyle(t),
          type: 'logarithmic',
          min: 1e-8,
          max: 1e-2,
          title: {
            display: true,
            text: L('noise σ per matrix element (log scale)', 'шум σ във всеки елемент (логаритмична скала)'),
            color: t.text2,
            font: { family: t.font, size: 11 },
          },
          ticks: {
            ...axisStyle(t).ticks,
            maxRotation: 0,
            autoSkip: false,
            callback: (v: string | number) => powerLabel(+v, 1),
          },
          grid: {
            ...axisStyle(t).grid,
            color: (c: { tick?: { value: number } }) =>
              c.tick && powerLabel(c.tick.value, 1) ? t.grid : 'transparent',
          },
        },
        y: {
          ...axisStyle(t),
          min: 0,
          suggestedMax: 2.5,
          title: {
            display: true,
            text: L('median attitude error ÷ σ', 'медианна грешка в ориентацията ÷ σ'),
            color: t.text2,
            font: { family: t.font, size: 11 },
          },
          ticks: { ...axisStyle(t).ticks, stepSize: 0.5 },
        },
      },
      plugins: {
        ...base.plugins,
        legend: { ...base.plugins.legend, labels: { ...base.plugins.legend.labels, usePointStyle: true } },
        tooltip: {
          ...base.plugins.tooltip,
          callbacks: {
            title: (items) => `σ = ${(items[0].parsed.x ?? 0).toExponential(1)}`,
            label: (ctx) =>
              ` ${ctx.dataset.label}: ${(ctx.parsed.y ?? 0).toFixed(2)}·σ = ${((ctx.parsed.y ?? 0) * (ctx.parsed.x ?? 0)).toExponential(2)} rad`,
          },
        },
      },
    },
  } as ChartConfiguration);
}

export function showNoisy(points: NoisyPoint[], k: number): void {
  lastNoisy = { points, k };
  drawNoisy(readTheme());
}

/** Re-read CSS colors and redraw everything (theme or presentation-mode change). */
export function redrawAll(): void {
  const t = readTheme();
  if (lastResult) {
    drawShares(lastResult, t);
  }
  drawSweep(t);
  drawStability(t);
  drawSlew(t);
  drawNoisy(t);
}

export function chartPng(id: string): string | null {
  return charts.get(id)?.toBase64Image('image/png', 1) ?? null;
}
