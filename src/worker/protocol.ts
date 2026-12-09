import type { BenchmarkResult, Counts } from '../core/batch';
import type { Dcm, Quat } from '../core/types';

export type WorkerRequest =
  | { type: 'run'; id: number; n: number; seed: number; k: number; reps: number }
  | { type: 'sweep'; id: number; ks: number[] }
  | { type: 'sample'; id: number; index: number };

export interface RunResult extends BenchmarkResult {
  generateMs: number;
  finishedAt: string;
}

export type WorkerResponse =
  | { type: 'progress'; id: number; phase: 'generate' | 'benchmark'; done: number; total: number }
  | { type: 'result'; id: number; result: RunResult }
  | { type: 'sweep'; id: number; n: number; points: { k: number; counts: Counts }[] }
  | { type: 'sample'; id: number; dcm: Dcm; q: Quat | null }
  | { type: 'error'; id: number; message: string };
