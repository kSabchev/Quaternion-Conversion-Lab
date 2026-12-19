import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/sections.css';
import './styles/print.css';

import { BenchmarkClient } from './worker/client';
import type { RunResult } from './worker/protocol';
import { mountTheory } from './ui/theory';
import { withCharts } from './ui/chartsLazy';
import { SWEEP_KS } from './ui/constants';
import { mountLinkedHover, renderInsights, renderSweepTable, setTableTimeMode, showResultsTable } from './ui/results';
import { mountPresentation } from './ui/present';
import { mountExplorer, refreshExplorer } from './ui/explorer';
import { mountHeroDemo } from './ui/hero';
import { getStability, mountPrecisionToggle, updateStability } from './ui/stability';
import type { Counts } from './core/batch';
import { copyMarkdown, downloadChart, downloadCsv } from './ui/export';
import { $, $$ } from './util/dom';
import { L, applyStatic, onLangChange } from './i18n';
import { mountLangToggle, mountThemeToggle } from './ui/chrome';
import { mountGlossary } from './ui/glossary';
import { mountQuiz, showQuizResults } from './ui/quiz';
import { mountLevelFilter, mountPanelLinks, refreshLevelFilter, upgradeStaticExtras } from './ui/extra';
import { mountSlew } from './ui/slew';
import { mountNoisy, refreshNoisy } from './ui/noisy';
import { BUILD, buildLink } from './build-info';
import { fmtInt } from './util/format';
import { mountNav } from './ui/nav';
import { mountCopy } from './ui/copy';
import { mountSortable } from './ui/sortable';
import { mountFindings, updateFindings } from './ui/findings';
import { mountPlayground } from './ui/playground';

const client = new BenchmarkClient();
let lastResult: RunResult | null = null;
let lastSweep: { n: number; points: { k: number; counts: Counts }[] } | null = null;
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

// Devices that report less than 4 GB of memory (Chrome's navigator.deviceMemory) do not get the 2M option.
const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
if (deviceMemory !== undefined && deviceMemory < 4) {
  nSel.querySelectorAll('option[data-heavy]').forEach((o) => o.remove());
}

function readSeed(): number {
  const v = Math.floor(Number(seedIn.value));
  return Number.isFinite(v) && v >= 0 ? v >>> 0 : 12345;
}

/** One line under the Run button that says what a run will do; the settings themselves are folded away. */
function updateSummary(): void {
  $('#ctl-summary').textContent = L(
    `${fmtInt(Number(nSel.value))} rotations · seed ${readSeed()} · k = ${currentK()} · ${repsSel.value} timed repetitions`,
    `${fmtInt(Number(nSel.value))} завъртания · начално число ${readSeed()} · k = ${currentK()} · ${repsSel.value} измерени повторения`,
  );
}
updateSummary();
onLangChange(updateSummary);
$('#controls').addEventListener('input', updateSummary);
$('#controls').addEventListener('change', updateSummary);

kIn.addEventListener('input', () => {
  kOut.value = currentK().toFixed(2);
  refreshExplorer();
  updateStability(currentK());
  refreshNoisy();
  if (!lastResult) updateFindings();
  checkStale();
});
nSel.addEventListener('change', () => checkStale());
seedIn.addEventListener('input', () => checkStale());
repsSel.addEventListener('change', () => checkStale());

/** Mark the results as out of date when the controls no longer match the last run. */
function checkStale(): void {
  if (!lastResult) return;
  const diffs: string[] = [];
  if (currentK() !== lastResult.k) diffs.push(`k = ${lastResult.k} → ${currentK()}`);
  if (Number(nSel.value) !== lastResult.n) diffs.push(`N = ${fmtInt(lastResult.n)} → ${fmtInt(Number(nSel.value))}`);
  if (readSeed() !== lastResult.seed) diffs.push(`${L('seed', 'начално число')} ${lastResult.seed} → ${readSeed()}`);
  if (Number(repsSel.value) !== lastResult.reps)
    diffs.push(`${L('repetitions', 'повторения')} ${lastResult.reps} → ${repsSel.value}`);
  const stale = diffs.length > 0;
  $('#stale-banner').hidden = !stale;
  $('#results-body').classList.toggle('is-stale', stale);
  if (stale)
    $('#stale-text').textContent = L(
      `Settings changed since this run (${diffs.join(', ')}). The table, charts and insights below still show the previous run.`,
      `Настройките са променени след това пускане (${diffs.join(', ')}). Таблицата, графиките и изводите по-долу все още показват предишното пускане.`,
    );
}

$('#stale-run').addEventListener('click', () => void run());

$('#ctl-reseed').addEventListener('click', () => {
  seedIn.value = String(Math.floor(Math.random() * 1e9));
});

/** The label is a function so the last message follows a language switch. */
let progressLabel: (() => string) | null = null;

function setProgress(fraction: number, label: () => string): void {
  $('#progress').hidden = false;
  $('#progress-fill').style.width = `${(fraction * 100).toFixed(1)}%`;
  progressLabel = label;
  $('#progress-label').textContent = label();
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
  setProgress(0, () => L(`Generating ${fmtInt(n)} rotations…`, `Генериране на ${fmtInt(n)} завъртания…`));

  try {
    const result = await client.run(n, seed, k, reps, (phase, done, total) => {
      if (phase === 'generate')
        setProgress(0.6 * (done / total), () =>
          L(
            `Generating rotations: ${fmtInt(done)} / ${fmtInt(total)}`,
            `Генериране: ${fmtInt(done)} / ${fmtInt(total)}`,
          ),
        );
      else if (phase === 'benchmark')
        setProgress(0.6 + 0.3 * (done / total), () =>
          L(`Timing the methods: pass ${done} of ${total}`, `Измерване на методите: изпълнение ${done} от ${total}`),
        );
      else
        setProgress(0.9 + 0.1 * (done / total), () =>
          L(
            `Branch-prediction test, method ${done + 1} of ${total}: timing sorted vs random order…`,
            `Тест за предсказване на разклонения, метод ${done + 1} от ${total}: подреден срещу случаен ред…`,
          ),
        );
    });
    lastResult = result;
    setProgress(1, () =>
      L(`Done: ${fmtInt(n)} rotations, seed ${seed}.`, `Готово: ${fmtInt(n)} завъртания, начално число ${seed}.`),
    );
    showResultsTable(result);
    showQuizResults(result);
    updateFindings(result);
    refreshLevelFilter();
    withCharts((c) => c.showResults(result));
    checkStale();
    const sweep = await client.sweep(SWEEP_KS);
    lastSweep = sweep;
    withCharts((c) => c.showSweep(sweep));
    renderSweepTable(sweep, SWEEP_KS);
    if (!document.body.classList.contains('present')) $('#results-body').scrollIntoView({ block: 'start' });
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
    // The hero button runs the standard case: N = 1,000,000 and k = 0.25. Route the change through
    // the same input event as the slider so the Explorer and accuracy chart follow.
    nSel.value = '1000000';
    updateSummary();
    if (kIn.value !== '0.25') {
      kIn.value = '0.25';
      kIn.dispatchEvent(new Event('input', { bubbles: true }));
    }
    $('#x-run').scrollIntoView({ block: 'start' });
    void run();
  }
});

/* ---------------- results: time toggle & export ---------------- */

$$('[data-time]').forEach((btn) =>
  btn.addEventListener('click', () => {
    const mode = btn.dataset.time as 'convert' | 'select';
    $$('[data-time]').forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
    setTableTimeMode(mode);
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
    void downloadChart(t.dataset.png);
    return;
  }
  if (!lastResult) return;
  switch (t.dataset.export) {
    case 'csv':
      downloadCsv(lastResult, { sweep: lastSweep, stability: getStability() });
      flash(L('CSV downloaded', 'CSV файлът е изтеглен'));
      break;
    case 'markdown':
      flash(
        (await copyMarkdown(lastResult))
          ? L('Markdown table copied', 'Таблицата е копирана като Markdown')
          : L('Clipboard not available', 'Клипбордът не е достъпен'),
      );
      break;
    case 'print':
      window.print();
      break;
  }
});

/* ---------------- theme ---------------- */

mountThemeToggle(() => withCharts((c) => c.redrawAll()));

/* ---------------- presentation mode ---------------- */

mountPresentation();

/* ---------------- language ---------------- */

mountLangToggle();
onLangChange(() => {
  if (progressLabel && !$('#progress').hidden) $('#progress-label').textContent = progressLabel();
  refreshLevelFilter();
  checkStale();
  withCharts((c) => c.redrawAll());
});

/* ---------------- mount ---------------- */

upgradeStaticExtras();
applyStatic();
mountGlossary();
mountQuiz();
mountTheory();
renderInsights(null);
renderSweepTable(null, SWEEP_KS);
withCharts((c) => c.initCharts());
mountExplorer(currentK);
mountHeroDemo();
mountPlayground();
updateStability(currentK(), true);
mountPrecisionToggle(currentK);
mountNoisy(currentK);
mountFindings(currentK);
mountNav();
mountCopy();
mountSortable();
mountLinkedHover();
{
  const link = buildLink();
  const stamp = () =>
    ($('#build-stamp').innerHTML =
      `${L('Build', 'Версия')} ${link ? `<a href="${link}">${BUILD.sha}</a>` : BUILD.sha} · ${BUILD.date} ·
    ${L('cite with', 'за цитиране:')} <a href="https://github.com/kSabchev/Quaternion-Conversion-Lab/blob/develop/CITATION.cff">CITATION.cff</a>`);
  stamp();
  onLangChange(stamp);
}
mountSlew();
mountLevelFilter();
// The background section is gone: its first half opens the rules, the rest is under Beyond the main question.
if (location.hash === '#theory') {
  history.replaceState(null, '', '#problem');
  document.getElementById('problem')!.scrollIntoView();
}
mountPanelLinks();

// A chart inside a panel that was closed has no size yet: redraw when a panel opens.
document.addEventListener(
  'toggle',
  (e) => {
    const d = e.target as HTMLDetailsElement;
    if (d.open && d.querySelector('canvas')) withCharts((c) => c.redrawAll());
  },
  true,
);

window.addEventListener('beforeprint', () => {
  const d = document.querySelector<HTMLDetailsElement>('.table-toggle');
  if (d) d.open = true;
});
