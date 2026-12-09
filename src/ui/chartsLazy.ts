/**
 * Chart.js is about a third of the JavaScript. It is loaded as a separate chunk so
 * the page, its text and its equations render first. Calls made before it arrives
 * are queued on the same promise and run in order.
 */
type ChartsModule = typeof import('./charts');

let loading: Promise<ChartsModule> | null = null;

export function loadCharts(): Promise<ChartsModule> {
  loading ??= import('./charts');
  return loading;
}

export function withCharts(fn: (charts: ChartsModule) => void): void {
  void loadCharts().then(fn);
}
