import type { Dcm, EquationSet, MethodId, Selection } from './types';
import { diagonalTerms } from './equations';

/**
 * The three selection rules. Each only needs the diagonal of C.
 * They take scalars so the batch loops allocate nothing.
 */

/** Largest of the four diagonal terms 4q². On a tie the lower set number wins. */
export function selectMax(c11: number, c22: number, c33: number): EquationSet {
  const t1 = 1 + c11 + c22 + c33;
  const t2 = 1 + c11 - c22 - c33;
  const t3 = 1 - c11 + c22 - c33;
  const t4 = 1 - c11 - c22 + c33;
  let best: EquationSet = 1;
  let bestT = t1;
  if (t2 > bestT) {
    best = 2;
    bestT = t2;
  }
  if (t3 > bestT) {
    best = 3;
    bestT = t3;
  }
  if (t4 > bestT) {
    best = 4;
  }
  return best;
}

/** Shepperd's selection (Shepperd 1978). */
export function selectShepperd(c11: number, c22: number, c33: number): EquationSet {
  const tr = c11 + c22 + c33;
  if (tr > c11 && tr > c22 && tr > c33) return 1;
  if (c11 > c22 && c11 > c33) return 2;
  if (c22 > c33) return 3;
  return 4;
}

/** Norm constraint selection (Shuster & Natanson 1993). Returns 0 for the error branch. */
export function selectNorm(c11: number, c22: number, c33: number, k: number): Selection {
  if (1 + c11 + c22 + c33 > k) return 1;
  if (1 + c11 - c22 - c33 > k) return 2;
  if (1 - c11 + c22 - c33 > k) return 3;
  if (1 - c11 - c22 + c33 > k) return 4;
  return 0;
}

export function select(method: MethodId, m: Dcm, k: number): Selection {
  switch (method) {
    case 'max':
      return selectMax(m[0], m[4], m[8]);
    case 'shepperd':
      return selectShepperd(m[0], m[4], m[8]);
    case 'norm':
      return selectNorm(m[0], m[4], m[8], k);
  }
}

/* ------------------------------------------------------------------ */
/* Traced variants for the explorer: the same rules, step by step.     */
/* ------------------------------------------------------------------ */

export interface TraceStep {
  /** Condition as LaTeX, e.g. "\\operatorname{Tr}(C) > c_{11}". */
  condition: string;
  /** Condition with numbers substituted, as LaTeX. */
  evaluated: string;
  passed: boolean;
  /** Set chosen if this step passed (or for the final else). */
  leadsTo?: Selection;
}

export interface Trace {
  method: MethodId;
  steps: TraceStep[];
  result: Selection;
}

const fmt = (x: number) => (Math.abs(x) < 5e-13 ? '0' : x.toFixed(4));

export function traceMax(m: Dcm): Trace {
  const T = diagonalTerms(m[0], m[4], m[8]);
  const result = selectMax(m[0], m[4], m[8]);
  const names = ['4q_4^2', '4q_1^2', '4q_2^2', '4q_3^2'];
  const steps: TraceStep[] = T.map((t, i) => ({
    condition: `${names[i]} \\;(${18 + i})`,
    evaluated: `${names[i]} = ${fmt(t)}`,
    passed: i + 1 === result,
    leadsTo: (i + 1) as EquationSet,
  }));
  return { method: 'max', steps, result };
}

export function traceShepperd(m: Dcm): Trace {
  const c11 = m[0],
    c22 = m[4],
    c33 = m[8];
  const tr = c11 + c22 + c33;
  const steps: TraceStep[] = [];
  const s1 = tr > c11 && tr > c22 && tr > c33;
  steps.push({
    condition: '\\operatorname{Tr}(C) > c_{11},\\ c_{22},\\ c_{33}',
    evaluated: `${fmt(tr)} > ${fmt(c11)},\\ ${fmt(c22)},\\ ${fmt(c33)}`,
    passed: s1,
    leadsTo: 1,
  });
  if (s1) return { method: 'shepperd', steps, result: 1 };
  const s2 = c11 > c22 && c11 > c33;
  steps.push({
    condition: 'c_{11} > c_{22},\\ c_{33}',
    evaluated: `${fmt(c11)} > ${fmt(c22)},\\ ${fmt(c33)}`,
    passed: s2,
    leadsTo: 2,
  });
  if (s2) return { method: 'shepperd', steps, result: 2 };
  const s3 = c22 > c33;
  steps.push({
    condition: 'c_{22} > c_{33}',
    evaluated: `${fmt(c22)} > ${fmt(c33)}`,
    passed: s3,
    leadsTo: 3,
  });
  if (s3) return { method: 'shepperd', steps, result: 3 };
  steps.push({ condition: '\\text{else}', evaluated: '\\text{else}', passed: true, leadsTo: 4 });
  return { method: 'shepperd', steps, result: 4 };
}

export function traceNorm(m: Dcm, k: number): Trace {
  const T = diagonalTerms(m[0], m[4], m[8]);
  const names = ['4q_4^2', '4q_1^2', '4q_2^2', '4q_3^2'];
  const steps: TraceStep[] = [];
  for (let i = 0; i < 4; i++) {
    const passed = T[i] > k;
    steps.push({
      condition: `${names[i]} > k`,
      evaluated: `${fmt(T[i])} > ${k}`,
      passed,
      leadsTo: (i + 1) as EquationSet,
    });
    if (passed) return { method: 'norm', steps, result: (i + 1) as EquationSet };
  }
  steps.push({ condition: '\\text{else}', evaluated: '\\text{error}', passed: true, leadsTo: 0 });
  return { method: 'norm', steps, result: 0 };
}

export function trace(method: MethodId, m: Dcm, k: number): Trace {
  switch (method) {
    case 'max':
      return traceMax(m);
    case 'shepperd':
      return traceShepperd(m);
    case 'norm':
      return traceNorm(m, k);
  }
}
