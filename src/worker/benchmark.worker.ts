/// <reference lib="webworker" />
import { benchmark, branchPredictionTest, generateBatch, sweepNorm, type Batch } from '../core/batch';
import type { Dcm, Quat } from '../core/types';
import type { WorkerRequest, WorkerResponse } from './protocol';

/**
 * Runs generation and benchmarking off the main thread.
 * The last batch is kept so the k-sweep and the explorer can reuse it.
 */

declare const self: DedicatedWorkerGlobalScope;

let batch: Batch | null = null;

const post = (msg: WorkerResponse) => self.postMessage(msg);

function handle(req: WorkerRequest): void {
  switch (req.type) {
    case 'run': {
      batch = null; // release the old buffers before allocating new ones
      const t0 = performance.now();
      let lastPost = 0;
      batch = generateBatch(req.n, req.seed, (done) => {
        const t = performance.now();
        if (t - lastPost > 50 || done === req.n) {
          lastPost = t;
          post({ type: 'progress', id: req.id, phase: 'generate', done, total: req.n });
        }
      });
      const generateMs = performance.now() - t0;
      const result = benchmark(
        batch,
        req.k,
        req.reps,
        () => performance.now(),
        (done, total) => post({ type: 'progress', id: req.id, phase: 'benchmark', done, total }),
      );
      post({ type: 'progress', id: req.id, phase: 'branch', done: 0, total: 1 });
      const branchTest = branchPredictionTest(batch, req.k, req.reps);
      post({
        type: 'result',
        id: req.id,
        result: { ...result, generateMs, branchTest, finishedAt: new Date().toISOString() },
      });
      return;
    }
    case 'sweep': {
      if (!batch) throw new Error('Run the experiment first');
      post({ type: 'sweep', id: req.id, n: batch.n, points: sweepNorm(batch, req.ks) });
      return;
    }
    case 'sample': {
      if (!batch) throw new Error('Run the experiment first');
      const i = Math.max(0, Math.min(batch.n - 1, req.index | 0));
      const b = batch;
      const dcm: Dcm = [b.c11[i], b.c12[i], b.c13[i], b.c21[i], b.c22[i], b.c23[i], b.c31[i], b.c32[i], b.c33[i]];
      const q: Quat | null =
        i < b.verifyCount ? [b.qTrue[4 * i], b.qTrue[4 * i + 1], b.qTrue[4 * i + 2], b.qTrue[4 * i + 3]] : null;
      post({ type: 'sample', id: req.id, dcm, q });
      return;
    }
  }
}

self.addEventListener('message', (e: MessageEvent<WorkerRequest>) => {
  try {
    handle(e.data);
  } catch (err) {
    const message =
      err instanceof RangeError
        ? 'Not enough memory for this many samples. Try a smaller N.'
        : err instanceof Error
          ? err.message
          : String(err);
    post({ type: 'error', id: e.data.id, message });
  }
});
