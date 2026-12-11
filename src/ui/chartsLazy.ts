/**
 * Chart.js is about a third of the JavaScript. It is loaded as a separate chunk, and only
 * once the Experiment section (where every chart lives) comes within reach of the screen,
 * so a reader who stays at the top never downloads it. Calls made before it arrives are
 * queued on the same promise and run in order. loadCharts() loads it at once (export, print).
 */
type ChartsModule = typeof import('./charts');

let loading: Promise<ChartsModule> | null = null;
let near: Promise<void> | null = null;

export function loadCharts(): Promise<ChartsModule> {
  loading ??= import('./charts');
  return loading;
}

/** Resolves when the charts' section is within about two screens of the viewport. */
function chartsNear(): Promise<void> {
  near ??= new Promise<void>((resolve) => {
    const section = document.getElementById('experiment');
    if (!section || !('IntersectionObserver' in window)) return resolve();
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          resolve();
        }
      },
      { rootMargin: '200% 0px' },
    );
    io.observe(section);
    window.addEventListener('beforeprint', () => resolve(), { once: true });
  });
  return near;
}

export function withCharts(fn: (charts: ChartsModule) => void): void {
  void chartsNear().then(loadCharts).then(fn);
}
