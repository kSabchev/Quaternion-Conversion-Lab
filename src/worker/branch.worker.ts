/// <reference lib="webworker" />
import { branchPredictionTest, diagonalBatch } from '../core/batch';
import type { BranchRequest, BranchResponse } from './protocol';

/**
 * Runs the branch-prediction test for ONE method in a fresh JavaScript engine.
 *
 * In one shared worker, Chrome compiled the selection loop of the second method tested differently
 * depending on what it had run before. Sorting then seemed not to help that method (~0.96× instead
 * of ~2.3×), whichever method came second. A new worker per method starts with no compiled code,
 * so every method is measured under the same conditions.
 */

declare const self: DedicatedWorkerGlobalScope;

self.addEventListener('message', (e: MessageEvent<BranchRequest>) => {
  const { method, k, reps, c11, c22, c33 } = e.data;
  let msg: BranchResponse;
  try {
    const b = diagonalBatch(c11, c22, c33);
    msg = { ok: true, test: branchPredictionTest(b, k, reps, undefined, [method])[method] };
  } catch (err) {
    msg = { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
  self.postMessage(msg);
});
