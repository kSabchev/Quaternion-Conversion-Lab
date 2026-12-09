import type { Counts } from '../core/batch';
import type { Dcm, Quat } from '../core/types';
import type { RunResult, WorkerRequest, WorkerResponse } from './protocol';

type Progress = (phase: 'generate' | 'benchmark' | 'branch', done: number, total: number) => void;

type Pending = {
  resolve: (msg: WorkerResponse) => void;
  reject: (err: Error) => void;
  onProgress?: Progress;
};

// Distributes `Omit` over the union so each request variant keeps its own fields.
type RequestBody = WorkerRequest extends infer R ? (R extends WorkerRequest ? Omit<R, 'id'> : never) : never;

/** Promise-based wrapper around the benchmark worker. */
export class BenchmarkClient {
  private worker = new Worker(new URL('./benchmark.worker.ts', import.meta.url), { type: 'module' });
  private nextId = 1;
  private pending = new Map<number, Pending>();

  constructor() {
    this.worker.addEventListener('message', (e: MessageEvent<WorkerResponse>) => {
      const msg = e.data;
      const p = this.pending.get(msg.id);
      if (!p) return;
      if (msg.type === 'progress') {
        p.onProgress?.(msg.phase, msg.done, msg.total);
        return;
      }
      this.pending.delete(msg.id);
      if (msg.type === 'error') p.reject(new Error(msg.message));
      else p.resolve(msg);
    });
  }

  private request(body: RequestBody, onProgress?: Progress): Promise<WorkerResponse> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onProgress });
      this.worker.postMessage({ ...body, id } as WorkerRequest);
    });
  }

  async run(n: number, seed: number, k: number, reps: number, onProgress?: Progress): Promise<RunResult> {
    const msg = await this.request({ type: 'run', n, seed, k, reps }, onProgress);
    if (msg.type !== 'result') throw new Error('Unexpected worker reply');
    return msg.result;
  }

  async sweep(ks: number[]): Promise<{ n: number; points: { k: number; counts: Counts }[] }> {
    const msg = await this.request({ type: 'sweep', ks });
    if (msg.type !== 'sweep') throw new Error('Unexpected worker reply');
    return { n: msg.n, points: msg.points };
  }

  async sample(index: number): Promise<{ dcm: Dcm; q: Quat | null }> {
    const msg = await this.request({ type: 'sample', index });
    if (msg.type !== 'sample') throw new Error('Unexpected worker reply');
    return { dcm: msg.dcm, q: msg.q };
  }
}
