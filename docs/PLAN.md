# Quaternion Conversion Lab — Development Plan

**Problem 12-2, Lecture 12 "Attitude control 3 – Quaternions", ODOD 2026**
Stack: TypeScript + Vite, static site, no backend.

## Status (9 December 2026)

M0–M7 are done. `.github/workflows/deploy.yml` checks every push and deploys `develop` (the default branch) to
https://ksabchev.github.io/Quaternion-Conversion-Lab/.
Beyond the original plan, the site also has:

- **Accuracy study** (was a stretch goal): error against q4 from 1 to 10⁻¹⁰ when always starting from q4 versus
  the three selection rules. Set 1's error grows as 1/q4², not 1/q4, because the pivot comes from the cancelling sum
  `1 + c11 + c22 + c33`.
- **Branch-prediction test**: the same matrices timed in random order and sorted by chosen set. Sorting speeds up
  all three methods: max value ~2.4×, Shepperd ~2.3×, norm constraint ~2.8× (Chrome 158, 8 runs). An earlier
  "Shepperd ~1.0×" was a measurement artefact: it hit whichever of max value and Shepperd was tested second in the
  shared worker. Each method now runs in its own fresh worker (see README).
- **Statistics**: 95 % confidence of every share, a 3σ theory check, and "fastest" named only when ranges do not overlap.
- **SciPy cross-check** (`python/reference.py`): same percentages; vectorised NumPy ranks Shepperd fastest.
- **Stale-results banner**, a "Notation and corrections" footnote, the matrix-convention note (C is passive;
  rotating a vector uses Cᵀ), complete CSV export, Chart.js loaded lazily.
- **Tooling**: oxlint + Prettier, 27 Vitest tests, 7 Playwright browser tests, CI workflow.
- **License**: MIT for the code (`LICENSE`, `package.json`), a common default for course projects; the lecture is
  excluded. Change both files if the course requires other terms.
- **Teaching additions** (after the first deployment): why-it-matters intro, results summary, glossary tooltips,
  3D attitude view and guided tour, pivot guarantees, derivations, worked 60° example, predict-then-run questions,
  pitfalls box, selector source next to the pseudocode, Bulgarian for hero, Problem, questions and Results.
- **Line endings**: `.gitattributes` keeps LF everywhere, so Prettier's check passes on fresh Windows clones.

Sections below are the original plan; where the implementation differs, the text says so.

---

## 1. Goal

A single-page web app that answers Problem 12-2 and can be shown during a presentation:

1. Generate N (default 1 000 000) uniformly random 3×3 rotation matrices.
2. For each matrix, record which equation set (first quaternion component) each of three methods picks:
   - **Max value** of equations (18)–(21)
   - **Algorithm 1: Shepperd's selection**
   - **Algorithm 2: Norm constraint**, k = 0.25
3. Present the results in the table format required by the problem (percent per equation set + calculation time).
4. Explain *why* the results look the way they do, with interactive visuals.

### Success criteria

- The results table matches the format on lecture page 19 and can be copied or exported for the protocol.
- 1M samples complete in a few seconds without freezing the UI.
- Every quaternion produced is verified: `|q| = 1` and `q ≈ ±q_true`.
- The page works when projected (large type, high contrast) and when printed to PDF.

### Expected results (verified with a 1M-sample simulation)

| Equation set | Max value | Shepperd | Norm constraint, k = 0.25 |
|---|---|---|---|
| Set 1 (q4) | ≈ 25 % | ≈ 25 % | ≈ 68.5 % |
| Set 2 (q1) | ≈ 25 % | ≈ 25 % | ≈ 23.6 % |
| Set 3 (q2) | ≈ 25 % | ≈ 25 % | ≈ 6.7 % |
| Set 4 (q3) | ≈ 25 % | ≈ 25 % | ≈ 1.3 % |
| Error branch | — | — | 0 % |

Shepperd agrees with max value on 100 % of samples. These are the main findings the site has to present (see §6.4).

---

## 2. Math specification (source of truth)

Quaternion convention from the lecture: `q = q4 + q1 i + q2 j + q3 k`, with q4 the scalar part. In code it is stored as `[q1, q2, q3, q4]`, scalar last (the same order as SciPy).

### 2.1 DCM from quaternion — eq. (15), corrected

```
c11 = q4² + q1² − q2² − q3²    c12 = 2(q1q2 + q4q3)     c13 = 2(q1q3 − q4q2)
c21 = 2(q1q2 − q4q3)           c22 = q4² − q1² + q2² − q3²   c23 = 2(q2q3 + q4q1)
c31 = 2(q1q3 + q4q2)           c32 = 2(q2q3 − q4q1)     c33 = q4² − q1² − q2² + q3²
```

> **Erratum:** the slide prints c23 as `2q3q1 + 2q4q1`. The correct element is `2q2q3 + 2q4q1`, as eqs. (22) and (27) require. The site lists this in a "Notation and corrections" footnote at the end of Theory.

### 2.2 Diagonal equations (18)–(21)

```
T4 = 4q4² = 1 + c11 + c22 + c33     (18)
T1 = 4q1² = 1 + c11 − c22 − c33     (19)
T2 = 4q2² = 1 − c11 + c22 − c33     (20)
T3 = 4q3² = 1 − c11 − c22 + c33     (21)
```

### 2.3 Off-diagonal equations (22)–(27)

```
4q4q1 = c23 − c32   (22)    4q1q2 = c12 + c21   (25)
4q4q2 = c31 − c13   (23)    4q1q3 = c31 + c13   (26)
4q4q3 = c12 − c21   (24)    4q2q3 = c23 + c32   (27)
```

### 2.4 Equation sets (lecture page 17)

| Set | Pivot | Pivot formula | Other components |
|---|---|---|---|
| 1 | q4 | `½√T4` | q1=(c23−c32)/4q4, q2=(c31−c13)/4q4, q3=(c12−c21)/4q4 |
| 2 | q1 | `½√T1` | q4=(c23−c32)/4q1, q2=(c12+c21)/4q1, q3=(c31+c13)/4q1 |
| 3 | q2 | `½√T2` | q4=(c31−c13)/4q2, q1=(c12+c21)/4q2, q3=(c23+c32)/4q2 |
| 4 | q3 | `½√T3` | q4=(c12−c21)/4q3, q1=(c31+c13)/4q3, q2=(c23+c32)/4q3 |

The pivot is always taken positive, so the result can equal −q_true. That is valid because q and −q describe the same rotation.

### 2.5 Selection rules

- **Max value:** `argmax(T4, T1, T2, T3)`. On a tie, the lower set number wins (ties have probability zero).
- **Shepperd (Algorithm 1):**
  ```
  if Tr>c11 && Tr>c22 && Tr>c33 → set 1
  else if c11>c22 && c11>c33     → set 2
  else if c22>c33                → set 3
  else                           → set 4
  ```
- **Norm constraint (Algorithm 2, k):** the first set in the order 1→2→3→4 whose `T > k`. If none passes, the result is counted as **error**.

> **Note:** the extracted slide text reads `q4 = tmp/4`. By eq. (18) the correct formula is `q4 = √tmp / 2`, and the implementation uses that. Also listed in the "Notation and corrections" footnote.

### 2.6 Analytic results (shown on the site as "theory" overlays)

- **Shepperd ≡ max value.** From eq. (15), `Tr − c11 = c22 + c33 = 2(q4² − q1²)` and `c11 − c22 = 2(q1² − q2²)`, so each Shepperd comparison is a comparison of squared components. By symmetry of the uniform distribution on S³, each set gets 25 %.
- **Norm constraint, set 1.** Set 1 is picked when `T4 > k`, i.e. `|q4| > a` with `a = √k / 2`. For uniform q on S³ a single component has density `(2/π)√(1−x²)`, so

  `P(set 1) = 1 − (2/π)·(a√(1−a²) + asin a)`

  For k = 0.25 (a = 0.25) this gives **68.50 %**. The site plots this curve against the simulated results while k is swept.
- **Error branch.** `T1+T2+T3+T4 = 4`, so at least one `T ≥ 1 > k` whenever k < 1. The error branch can only be reached when k ≥ 1.

### 2.7 Random rotations

Uniform random rotations are generated as uniform unit quaternions: draw four independent N(0,1) values (Box–Muller), then normalise. This is the standard method and gives the same distribution as `scipy.spatial.transform.Rotation.random`. A seeded PRNG (`sfc32`, seeded via `splitmix32`) makes every run reproducible from its seed.

---

## 3. Architecture

```
quaternion-conversion-lab/
├─ index.html
├─ vite.config.ts            # base path for GitHub Pages
├─ tsconfig.json             # strict mode
├─ package.json
├─ public/
│  └─ favicon.svg
├─ src/
│  ├─ main.ts                # bootstraps sections, wires events
│  ├─ styles/
│  │  ├─ tokens.css          # colors, type scale, spacing, light/dark
│  │  ├─ layout.css
│  │  ├─ components.css
│  │  └─ print.css
│  ├─ core/                  # pure math, no DOM — 100 % unit-tested
│  │  ├─ types.ts            # Quat, Dcm, EquationSet (1|2|3|4), MethodId, results
│  │  ├─ rng.ts              # splitmix32, sfc32, gaussian()
│  │  ├─ rotation.ts         # randomQuaternion(), quatToDcm() (eq. 15), isRotation()
│  │  ├─ equations.ts        # diagonalTerms() (18–21), solveSet(set, dcm) (page 17)
│  │  ├─ selectors.ts        # selectMax, selectShepperd, selectNorm(k) + traced variants
│  │  ├─ theory.ts           # analytic P(set 1 | k), expected percentages
│  │  └─ batch.ts            # SoA buffers, generateBatch(), runSelection(), runConversion()
│  ├─ worker/
│  │  ├─ benchmark.worker.ts # runs batch jobs off the main thread
│  │  └─ protocol.ts         # typed message contracts
│  ├─ ui/
│  │  ├─ hero.ts
│  │  ├─ theory.ts           # KaTeX equations + algorithm pseudocode cards
│  │  ├─ controls.ts         # N, seed, k, run, progress
│  │  ├─ resultsTable.ts     # Problem 12-2 table
│  │  ├─ charts.ts           # Chart.js wrappers
│  │  ├─ kSweep.ts           # k slider + theory vs simulation plot
│  │  ├─ explorer.ts         # single-DCM step-by-step walkthrough
│  │  ├─ rotationView.ts     # (stretch) 3D body-axes view
│  │  └─ export.ts           # CSV, PNG, Markdown table, print
│  └─ util/
│     ├─ format.ts           # %, seconds, matrix formatting
│     └─ dom.ts
└─ tests/
   ├─ rotation.test.ts
   ├─ equations.test.ts
   ├─ selectors.test.ts
   ├─ theory.test.ts
   └─ batch.test.ts
```

### Dependencies

| Package | Purpose |
|---|---|
| `vite`, `typescript` | build tool and language |
| `vitest` | unit tests |
| `katex` | equation rendering |
| `chart.js` | bar and line charts (canvas, so PNG export is direct) |
| `three` *(stretch)* | 3D rotation view in the explorer |

There is no UI framework. The page is a handful of static sections, and plain TypeScript modules keep the bundle small and the code easy to read.

### Data layout and performance

- **Structure of arrays:** nine `Float64Array(N)` buffers (`c11`…`c33`) plus four for the true quaternion. For 1M samples that is about 104 MB, allocated inside the worker. Only the summary results are sent back to the page.
- **Same input for all methods:** the matrices are generated once per run, and every method reads the same buffers, so the comparison is fair.
- **Hot loops are monomorphic:** no closures or object allocation per sample, and methods are written as separate functions, not one function with a `switch` inside the loop.
- **Timing method:**
  - one warm-up pass so the JIT optimises the code
  - then R = 5 timed repetitions per method, with `performance.now()`
  - report the **median** and the min–max range
  - the selection counts are accumulated, so the JIT can't optimise the work away
- **Two times per method:**
  1. *selection only*: decide which equation set to use
  2. *full conversion*: selection plus solving the quaternion
- **Progress:** the worker posts progress during generation (it is the slowest step) so the UI shows a real progress bar.

### Worker protocol (typed)

```ts
type Request =
  | { type: 'run'; n: number; seed: number; k: number; reps: number }
  | { type: 'sweep'; ks: number[] }            // reuses last generated batch
  | { type: 'sample'; index: number };         // fetch one DCM for the explorer

type Response =
  | { type: 'progress'; phase: 'generate' | 'benchmark'; done: number; total: number }
  | { type: 'result'; result: RunResult }
  | { type: 'sweep'; points: { k: number; pct: [number, number, number, number]; errors: number }[] }
  | { type: 'sample'; dcm: Dcm; q: Quat }
  | { type: 'error'; message: string };

interface MethodResult {
  counts: [number, number, number, number];
  errors: number;
  selectMs: { median: number; min: number; max: number };
  convertMs: { median: number; min: number; max: number };
  maxError: number;                       // max | |dot(q, q_true)| − 1 |
}
interface RunResult {
  n: number; seed: number; k: number;
  generateMs: number;
  agreementShepperdMax: number;           // fraction of samples
  methods: Record<'max' | 'shepperd' | 'norm', MethodResult>;
  env: { userAgent: string; cores: number };
}
```

---

## 4. Page design

### 4.1 Design direction

- **Look:** clean and academic, like a well-made lecture handout. White or off-white page, one serif for display headings, a sans-serif for body text, monospace for matrices.
- **Method colors:** each method keeps one color everywhere, in table column headers, chart bars, legends and explorer badges. The palette must be colorblind-safe and readable in both light and dark mode.
- **Motion:** only where it explains something, e.g. bars grow when results arrive, or the explorer highlights the branch taken.
- **Presentation mode:** a toggle that sets the base font size to 20 px, hides the controls, and lets ←/→ step through sections like slides.
- **Printing:** the print stylesheet produces a clean protocol: results table, charts, method description and run metadata (N, seed, k, browser, date).

### 4.2 Sections

```
┌──────────────────────────────────────────────────────────────┐
│ HERO                                                         │
│ Quaternion Conversion Lab                                    │
│ Problem 12-2 · Which quaternion component gets picked first? │
│ [ Run 1,000,000 rotations ]   [ How it works ↓ ]             │
├──────────────────────────────────────────────────────────────┤
│ 1 · THE PROBLEM — why a "first component" must be chosen     │
│   one DCM → two quaternions (±q); dividing by a small pivot  │
│   is unstable (e.g. 90° rotation → q4 = 0)                   │
├──────────────────────────────────────────────────────────────┤
│ 2 · THEORY — eqs (18)–(27) in KaTeX, 4 equation-set cards,   │
│   Algorithm 1 & 2 pseudocode, notation footnote              │
├──────────────────────────────────────────────────────────────┤
│ 3 · EXPERIMENT                                               │
│   N [1M ▾]  seed [12345]  k [0.25 ━━○━━]  reps [5]  [ Run ]  │
│   ▓▓▓▓▓▓▓▓░░░░ generating 620,000 / 1,000,000                │
├──────────────────────────────────────────────────────────────┤
│ 4 · RESULTS                                                  │
│   Table (Problem 12-2 format) + calculation time row         │
│   Grouped bar chart: % per equation set × method             │
│   Timing chart: selection-only vs full conversion            │
│   Verification badges: max error, |q|=1, Shepperd≡Max 100 %  │
│   [CSV] [PNG] [Copy Markdown] [Print protocol]               │
├──────────────────────────────────────────────────────────────┤
│ 5 · INSIGHTS                                                 │
│   a) Why Shepperd = Max (3-line derivation, highlighted)     │
│   b) Why norm constraint favours q4 (order-of-checks)        │
│   c) k-sweep: simulated % (points) vs analytic curve         │
│   d) Why the error branch never fires for k < 1              │
├──────────────────────────────────────────────────────────────┤
│ 6 · EXPLORER — one matrix, step by step                      │
│   [Random] [90° about x] [180° about z] [Identity] [Edit…]   │
│   C (3×3)  →  T4 T1 T2 T3 bars (k threshold line)            │
│   Max: picks set 2 ✓ │ Shepperd: Tr>c11? no → c11>c22? yes … │
│   Norm: T4=0.12 ≤ k → T1=1.98 > k → set 2                    │
│   Resulting q per method, |q|, reconstruction error ‖M(q)−C‖ │
│   (stretch) 3D view of body axes before/after                │
├──────────────────────────────────────────────────────────────┤
│ FOOTER — references [6], [8], [10] from the lecture, repo    │
└──────────────────────────────────────────────────────────────┘
```

### 4.3 Results table (the deliverable)

| Chosen equation set | Max. value (18)–(21) | Algorithm 1: Shepperd's selection | Algorithm 2: Norm constraint, k = 0.25 |
|---|---|---|---|
| Eq. set 1 (q4) | xx.xx % | xx.xx % | xx.xx % |
| Eq. set 2 (q1) | xx.xx % | xx.xx % | xx.xx % |
| Eq. set 3 (q2) | xx.xx % | xx.xx % | xx.xx % |
| Eq. set 4 (q3) | xx.xx % | xx.xx % | xx.xx % |
| Calculation time [s] | x.xxx | x.xxx | x.xxx |

The table shows the times for **full conversion**, which is what the problem means by "calculation time". A toggle switches to selection-only times. A footnote states N, seed, repetitions, browser and the timing method.

### 4.4 Explorer edge-case presets

| Preset | Why it matters |
|---|---|
| Identity | T4 = 4, all methods choose set 1 |
| 90° about x | q4 = q1 ≈ 0.707, so T4 = T1 = 2, a tie. Max picks set 1 (lower set number wins), but Shepperd picks **set 2** because `Tr > c11` is strict (1 > 1 is false). This is the one place where the two methods differ. Both answers are numerically fine |
| 180° about z | q4 = 0, so set 1 would divide by zero; all methods avoid it |
| Small k vs large k | With k close to 1, norm constraint can pick a weak pivot |
| User matrix | Checked for orthonormality and det = +1; a warning appears if it is not a rotation |

---

## 5. Testing

**Unit tests (Vitest), `core/` only:**
- `quatToDcm` produces orthonormal matrices with det = +1 (10k random samples, tolerance 1e-12).
- Every `solveSet(s)` recovers ±q_true whenever its pivot T is above 1e-6.
- On known matrices, all selectors match hand-worked answers, including identity and 180° rotations.
- `selectShepperd === selectMax` on 100k random samples.
- `selectNorm(k)` never returns error for k < 1. For k = 1.0 the error rate is greater than zero.
- The analytic `P(set1 | k=0.25)` equals 0.6850 ± 1e-4, and simulation with N = 1M is within ±0.2 %.
- Fixed seeds give the same batch on every run.

**Manual check:** the k-sweep points lie on the analytic curve. This is the visual proof the site is correct.

**External check (done):** `python/reference.py` repeats the experiment with SciPy and compares with the site's CSV;
all twelve shares agree within 2.2 standard errors. It is not part of the build.

**Browser tests (done):** `e2e/site.spec.ts` (Playwright, local Chrome) covers the 1M run, the stale banner, the
hero run, the Explorer presets, the CSV sections, the mobile layout and presentation mode at 1280×720.

---

## 6. Milestones

Each milestone ends in a working state that could be shown on its own.

### M0 — Scaffold
- `npm create vite@latest` (vanilla-ts), strict tsconfig, Vitest, linting and Prettier
- *Implemented with oxlint instead of ESLint: typescript-eslint does not support TypeScript 7 yet.*
- Folder structure from §3, design tokens, empty sections
- **Done when:** `npm run dev`, `npm test` and `npm run build` all succeed

### M1 — Math core
- `rng.ts`, `rotation.ts`, `equations.ts`, `selectors.ts`, `theory.ts` with full unit tests
- **Done when:** all §5 unit tests pass

### M2 — Batch engine + worker
- SoA generation, benchmark loop with warm-up and median of R repetitions, progress messages
- **Done when:** a 1M run finishes in a few seconds in Chrome with no UI jank, and the percentages match §1

### M3 — Results UI
- Controls, progress bar, results table, the two charts, verification badges
- **Done when:** one click produces the full Problem 12-2 table

### M4 — Theory + Insights
- KaTeX equations, equation-set cards, algorithm pseudocode, notation footnote
- Shepperd ≡ max derivation, k-sweep chart with the analytic curve
- **Done when:** someone can follow the full argument without the lecture open

### M5 — Explorer
- Presets, matrix editor with validation, step-by-step branch trace per method, T-bar chart with the k line
- **Done when:** all presets in §4.4 behave as described

### M6 — Export + presentation polish
- CSV, PNG per chart, "Copy as Markdown", print stylesheet
- Presentation mode and keyboard navigation
- Responsive layout down to 375 px, dark mode, accessibility pass (contrast, focus, ARIA on charts, table semantics)
- **Done when:** the printed protocol fits on 2 A4 pages, and the presentation mode works on a projector at 1280×720
- *Result: the protocol prints on 3 A4 pages (assignment, results, insights; Theory and Explorer stay on the web).
  Presentation mode is tested at 1280×720; → pages through sections taller than the screen.*

### M7 — Deploy
- GitHub Actions workflow → GitHub Pages, `base` set in `vite.config.ts`
- README: what it is, how to run, screenshots, link to the live site, expected results
- **Done when:** a public URL serves the built site
- *Status: `.github/workflows/deploy.yml` runs lint, format check, type check, unit and browser tests, then deploys
  `develop` (the default branch) to GitHub Pages: https://ksabchev.github.io/Quaternion-Conversion-Lab/*

### Stretch
- 3D rotation view (three.js) in the explorer
- ~~Numerical-stability panel~~ (done, see Status)
- A shareable URL that holds N, seed and k

---

## 7. Risks and decisions

| Risk | Mitigation |
|---|---|
| 1M × 13 Float64 buffers ≈ 104 MB on low-end devices | Store the true quaternion only for a 10k verification subset (→ 72 MB). Default to 1M with a 100k fallback offered if allocation fails |
| Browser timings are noisy and differ between browsers | Warm-up pass, median of R reps, report the range and browser. The *relative* cost between methods is the main finding |
| The JIT removes work it thinks is unused | Accumulate counts or a checksum from every result and show them in the UI |
| Lecture typos (eq. 15 c23, Algorithm 2 `tmp/4`) | Implement the mathematically correct form, list each correction in the site's notation footnote, test against independent reconstruction |
| Lecture's eq. (10)/(15) describe C as rotating a vector, but C is the passive matrix | The site states `C r = q⁻¹ r q` and checks Cᵀ against the lecture's worked example; the selection results do not depend on it |
| typescript-eslint does not support TypeScript 7 | oxlint for linting; `tsc --noEmit` remains the type check |
| Tie-breaking differs between max value and Shepperd | Document "lowest set number wins" for max value. Ties have probability zero for random data, so the 100 % agreement still holds. The 90° preset shows the difference explicitly |
