import type { BenchmarkResult, BranchTest, Counts } from '../core/batch';
import type { MethodId } from '../core/types';

export type WorkerRequest =
  | { type: 'run'; id: number; n: number; seed: number; k: number; reps: number }
  | { type: 'sweep'; id: number; ks: number[] };

export interface RunResult extends BenchmarkResult {
  generateMs: number;
  finishedAt: string;
  /** Selection time on random vs sorted order (branch-prediction test). */
  branchTest: Record<MethodId, BranchTest>;
}

export type WorkerResponse =
  | { type: 'progress'; id: number; phase: 'generate' | 'benchmark' | 'branch'; done: number; total: number }
  | { type: 'result'; id: number; result: RunResult }
  | { type: 'sweep'; id: number; n: number; points: { k: number; counts: Counts }[] }
  | { type: 'error'; id: number; message: string };

/** To branch.worker.ts: one method's branch-prediction test on the diagonal of the batch. */
export interface BranchRequest {
  method: MethodId;
  k: number;
  reps: number;
  c11: Float64Array;
  c22: Float64Array;
  c33: Float64Array;
}

export type BranchResponse = { ok: true; test: BranchTest } | { ok: false; message: string };
