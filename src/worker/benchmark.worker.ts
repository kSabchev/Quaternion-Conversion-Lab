/// <reference lib="webworker" />
import { benchmark, generateBatch, sweepNorm, type Batch, type BranchTest } from '../core/batch';
import { METHODS, type Dcm, type MethodId, type Quat } from '../core/types';
import type { BranchRequest, BranchResponse, WorkerRequest, WorkerResponse } from './protocol';

/**
 * Runs generation and benchmarking off the main thread.
 * The last batch is kept so the k-sweep and the explorer can reuse it.
 */

declare const self: DedicatedWorkerGlobalScope;

let batch: Batch | null = null;

const post = (msg: WorkerResponse) => self.postMessage(msg);

/** Branch-prediction test for one method in a fresh worker (see branch.worker.ts). */
function branchTestIsolated(b: Batch, method: MethodId, k: number, reps: number): Promise<BranchTest> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./branch.worker.ts', import.meta.url), { type: 'module' });
    const done = () => w.terminate();
    w.addEventListener('message', (e: MessageEvent<BranchResponse>) => {
      done();
      if (e.data.ok) resolve(e.data.test);
      else reject(new Error(e.data.message));
    });
    w.addEventListener('error', (e) => {
      done();
      reject(new Error(e.message || 'Branch-prediction worker failed'));
    });
    // copies, not transfers: the batch stays usable here
    const req: BranchRequest = { method, k, reps, c11: b.c11, c22: b.c22, c33: b.c33 };
    w.postMessage(req);
  });
}

async function handle(req: WorkerRequest): Promise<void> {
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
      const branchTest = {} as Record<MethodId, BranchTest>;
      for (const [i, m] of METHODS.entries()) {
        post({ type: 'progress', id: req.id, phase: 'branch', done: i, total: METHODS.length });
        branchTest[m] = await branchTestIsolated(batch, m, req.k, req.reps);
      }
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

self.addEventListener('message', async (e: MessageEvent<WorkerRequest>) => {
  try {
    await handle(e.data);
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
