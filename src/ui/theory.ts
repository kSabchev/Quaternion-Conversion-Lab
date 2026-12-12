import { $ } from '../util/dom';
import { onLangChange } from '../i18n';
import { renderMoreMath } from '../prose/background';
import { renderProblem } from '../prose/problem';
import { renderLibraries, renderWhere } from '../prose/beyond';
import { renderAlgorithms } from '../prose/algorithms';
import { calculatorHtml, methodPanel, sharesDerivation } from '../prose/experiment';

/**
 * Mounts the prose of the problem and rules sections, the mathematics under Beyond the main question and the theory
 * parts of the experiment (the text lives in src/prose), and keeps it in the current language.
 */

/** Live share calculator in the shares panel. */
function wireCalculator(): void {
  const input = document.getElementById('share-calc-k') as HTMLInputElement | null;
  if (!input) return;
  input.addEventListener('input', () => {
    const k = Number(input.value);
    $('#share-calc-out').textContent = k.toFixed(2);
    $('#share-calc-result').innerHTML = calculatorHtml(k);
  });
}

/* ------------------------------------------------------------------ */
/* the theory parts of the experiment                                   */
/* ------------------------------------------------------------------ */

function renderMethodPanels(): string {
  return methodPanel();
}

/** Re-render a container, keeping which panels were open. */
function rerender(el: HTMLElement, html: string): void {
  const open = [...el.querySelectorAll('details')].map((d) => d.open);
  el.innerHTML = html;
  el.querySelectorAll('details').forEach((d, i) => {
    if (open[i] !== undefined) d.open = open[i];
  });
}

const VIEWS: [string, () => string][] = [
  ['#problem-body', renderProblem],
  ['#algorithms-body', renderAlgorithms],
  ['#beyond-context', () => renderWhere() + renderLibraries()],
  ['#beyond-math', renderMoreMath],
  ['#cost-derivation', sharesDerivation],
  ['#method-panels', renderMethodPanels],
];

/** Fill the problem and rules sections, the mathematics under Beyond and the theory parts of the experiment. `afterRender` runs after every render. */
export function mountTheory(afterRender: () => void = () => {}): void {
  for (const [sel, fn] of VIEWS) $(sel).innerHTML = fn();
  wireCalculator();
  afterRender();
  onLangChange(() => {
    // Keep the calculator's threshold across the re-render.
    const k = (document.getElementById('share-calc-k') as HTMLInputElement | null)?.value;
    for (const [sel, fn] of VIEWS) rerender($(sel), fn());
    const input = document.getElementById('share-calc-k') as HTMLInputElement | null;
    if (input && k) {
      input.value = k;
      $('#share-calc-out').textContent = Number(k).toFixed(2);
      $('#share-calc-result').innerHTML = calculatorHtml(Number(k));
    }
    wireCalculator();
    afterRender();
  });
}
