import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/print.css';

import { BenchmarkClient } from './worker/client';
import type { RunResult } from './worker/protocol';
import { mountTheory } from './ui/theory';
import { initCharts, redrawAll, setTimeMode, showResults, showSweep, SWEEP_KS } from './ui/charts';
import { renderInsights, renderSweepTable, setTableTimeMode, showResultsTable } from './ui/results';
import { connectBatch, mountExplorer, refreshExplorer } from './ui/explorer';
import { copyMarkdown, downloadChart, downloadCsv } from './ui/export';
import { $, $$ } from './util/dom';
import { fmtInt } from './util/format';

const client = new BenchmarkClient();
let lastResult: RunResult | null = null;
let running = false;

/* ---------------- controls ---------------- */

const form = $('#controls') as HTMLFormElement;
const nSel = $('#ctl-n') as HTMLSelectElement;
const seedIn = $('#ctl-seed') as HTMLInputElement;
const kIn = $('#ctl-k') as HTMLInputElement;
const kOut = $('#ctl-k-out') as HTMLOutputElement;
const repsSel = $('#ctl-reps') as HTMLSelectElement;
const runBtn = $('#ctl-run') as HTMLButtonElement;

const currentK = () => Number(kIn.value);

function readSeed(): number {
  const v = Math.floor(Number(seedIn.value));
  return Number.isFinite(v) && v >= 0 ? v >>> 0 : 12345;
}

kIn.addEventListener('input', () => {
  kOut.value = currentK().toFixed(2);
  refreshExplorer();
});

$('#ctl-reseed').addEventListener('click', () => {
  seedIn.value = String(Math.floor(Math.random() * 1e9));
});

function setProgress(fraction: number, label: string): void {
  $('#progress').hidden = false;
  $('#progress-fill').style.width = `${(fraction * 100).toFixed(1)}%`;
  $('#progress-label').textContent = label;
}

async function run(): Promise<void> {
  if (running) return;
  running = true;
  const n = Number(nSel.value);
  const seed = readSeed();
  const k = currentK();
  const reps = Number(repsSel.value);
  const runButtons = [runBtn, ...$$('[data-action="quick-run"]')] as HTMLButtonElement[];
  runButtons.forEach((b) => (b.disabled = true));
  $('#run-error').hidden = true;
  setProgress(0, `Generating ${fmtInt(n)} rotations…`);

  try {
    const result = await client.run(n, seed, k, reps, (phase, done, total) => {
      if (phase === 'generate') setProgress(0.6 * (done / total), `Generating rotations: ${fmtInt(done)} / ${fmtInt(total)}`);
      else setProgress(0.6 + 0.4 * (done / total), `Timing the methods: pass ${done} of ${total}`);
    });
    lastResult = result;
    setProgress(1, `Done: ${fmtInt(n)} rotations, seed ${seed}.`);
    showResultsTable(result);
    showResults(result);
    connectBatch((i) => client.sample(i), result.n, result.seed);
    const sweep = await client.sweep(SWEEP_KS);
    showSweep(sweep);
    renderSweepTable(sweep, SWEEP_KS);
    if (!document.body.classList.contains('present')) $('#results').scrollIntoView({ block: 'start' });
  } catch (err) {
    const el = $('#run-error');
    el.textContent = err instanceof Error ? err.message : String(err);
    el.hidden = false;
    $('#progress').hidden = true;
  } finally {
    running = false;
    runButtons.forEach((b) => (b.disabled = false));
  }
}


form.addEventListener('submit', (e) => {
  e.preventDefault();
  void run();
});

document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-action="quick-run"]')) {
    nSel.value = '1000000';
    kIn.value = '0.25';
    kOut.value = '0.25';
    $('#experiment').scrollIntoView({ block: 'start' });
    void run();
  }
});

/* ---------------- results: time toggle & export ---------------- */

$$('[data-time]').forEach((btn) =>
  btn.addEventListener('click', () => {
    const mode = btn.dataset.time as 'convert' | 'select';
    $$('[data-time]').forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
    setTableTimeMode(mode);
    setTimeMode(mode);
  }),
);

function flash(msg: string): void {
  const el = $('#export-status');
  el.textContent = msg;
  setTimeout(() => (el.textContent = ''), 2500);
}

document.addEventListener('click', async (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-export],[data-png]');
  if (!t) return;
  if (t.dataset.png) {
    downloadChart(t.dataset.png);
    return;
  }
  if (!lastResult) return;
  switch (t.dataset.export) {
    case 'csv': downloadCsv(lastResult); flash('CSV downloaded'); break;
    case 'markdown': flash((await copyMarkdown(lastResult)) ? 'Markdown table copied' : 'Clipboard not available'); break;
    case 'print': window.print(); break;
  }
});

/* ---------------- theme ---------------- */

$('#theme-toggle').addEventListener('click', () => {
  const root = document.documentElement;
  const isDark = root.dataset.theme
    ? root.dataset.theme === 'dark'
    : window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = isDark ? 'light' : 'dark';
  try { localStorage.setItem('qcl-theme', root.dataset.theme); } catch { /* private mode */ }
  redrawAll();
});
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => redrawAll());

/* ---------------- presentation mode ---------------- */

const sections = () => $$('main > section.slide');

function togglePresent(force?: boolean): void {
  const on = document.body.classList.toggle('present', force);
  $('#present-toggle').setAttribute('aria-pressed', String(on));
  requestAnimationFrame(() => redrawAll());
}

function currentSectionIndex(): number {
  const list = sections();
  const mid = window.innerHeight * 0.35;
  let idx = 0;
  list.forEach((s, i) => { if (s.getBoundingClientRect().top <= mid) idx = i; });
  return idx;
}

$('#present-toggle').addEventListener('click', () => togglePresent());

document.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName;
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'p' || e.key === 'P') { togglePresent(); return; }
  if (!document.body.classList.contains('present')) return;
  const list = sections();
  const i = currentSectionIndex();
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) {
    e.preventDefault();
    list[Math.min(list.length - 1, i + 1)].scrollIntoView({ block: 'start' });
  } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
    e.preventDefault();
    list[Math.max(0, i - 1)].scrollIntoView({ block: 'start' });
  } else if (e.key === 'Escape') {
    togglePresent(false);
  }
});

/* ---------------- active nav link ---------------- */

const navLinks = $$('.topnav a');
const observer = new IntersectionObserver((entries) => {
  entries.forEach((en) => {
    if (!en.isIntersecting) return;
    navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${en.target.id}`));
  });
}, { rootMargin: '-40% 0px -55% 0px' });
sections().forEach((s) => observer.observe(s));

/* ---------------- mount ---------------- */

mountTheory();
renderInsights(null);
renderSweepTable(null, SWEEP_KS);
initCharts();
mountExplorer(currentK);

window.addEventListener('beforeprint', () => {
  const d = document.querySelector<HTMLDetailsElement>('.table-toggle');
  if (d) d.open = true;
});
