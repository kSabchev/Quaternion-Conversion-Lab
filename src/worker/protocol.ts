import type { BenchmarkResult, BranchTest, Counts } from '../core/batch';
import type { MethodId } from '../core/types';
import type { Dcm, Quat } from '../core/types';

export type WorkerRequest =
  | { type: 'run'; id: number; n: number; seed: number; k: number; reps: number }
  | { type: 'sweep'; id: number; ks: number[] }
  | { type: 'sample'; id: number; index: number };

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
  | { type: 'sample'; id: number; dcm: Dcm; q: Quat | null }
  | { type: 'error'; id: number; message: string };
