# Quaternion Conversion Lab

Which quaternion component should be computed first when converting a rotation matrix to a quaternion?
Based on Lecture 12, *Attitude control 3 – Quaternions*
(S. Ivanov, *Orbital Dynamics and Orbital Design*, Sofia, 2025).

Converting a direction cosine matrix (DCM) to a quaternion starts by solving one component (the pivot) and
deriving the other three from it. This site generates random rotation matrices and compares three ways of
choosing the pivot:

- the maximum of eqs. (18)–(21),
- Algorithm 1: Shepperd's selection,
- Algorithm 2: norm constraint with threshold *k*.

It reports the share of each equation set and the calculation time, and explains the results.

Live site: https://ksabchev.github.io/Quaternion-Conversion-Lab/

For readers new to the topic or taking the course, the site also has:

- why the conversion matters, a three-line summary above the results table, and hover definitions for the jargon;
- a 3D view of each rotation, an axis-and-angle slider and a guided tour of the Explorer (identity, 180°, weak pivot, ties);
- the pivot guarantee of each method (≥ ½ for max value and Shepperd, > √k/2 for the norm constraint);
- derivations of eqs. (17)–(27), of the 25 % shares and of the analytic 68.50 %, with a calculator for any k;
- the lecture's 60° example worked by hand, "predict, then run" questions and a pitfalls box;
- the real selector code next to each algorithm's pseudocode;
- a full Bulgarian version of the site (БГ button).

The main path (Problem → Results) stays short. Everything else is a folded panel labelled by its reader:
**Enthusiast** (intuition, no background), **Student** (derivations, worked example, code, at course level) and
**Expert** (numerics and engineering beyond the assignment). A filter under the title hides a level; the choice is
remembered.

For engineers and lecturers, the Expert panels add:

- sign jumps along a slew (q → −q where the selected set changes) and the q·q_prev continuity fix;
- the accuracy study in single precision (float32) and a fitted error model c·u/q4² on the chart;
- a cost model: operation counts, expected and worst-case tests of the norm constraint, and the choice of k;
- the branch-prediction speed test.

Every run checks all four shares of each method against theory with a χ² test (3 degrees of freedom). The footer
and the CSV name the commit the site was built from; `CITATION.cff` gives the citation.

## Run it

```bash
npm install
npm run dev        # development server
npm test           # unit tests (Vitest)
npm run test:e2e   # browser tests (Playwright, uses the installed Google Chrome)
npm run lint       # oxlint
npm run format     # Prettier
npm run build      # type check + static site in dist/
```

The site is static: `dist/` can be hosted anywhere. `.github/workflows/deploy.yml` runs every check on each push and
deploys `develop` (the default branch) to GitHub Pages (set *Settings → Pages → Source* to *GitHub Actions*). To build for Pages by hand:
`BASE_PATH=/<repository-name>/ npm run build`.

**Line endings.** `.gitattributes` keeps every text file in LF, also in Windows checkouts. Without it Git converts
files to CRLF on Windows and `npm run format:check` fails (Prettier expects LF) on a fresh clone. If an old
clone still has CRLF files, run `git add --renormalize .` once.

## Results

N = 1,000,000 uniformly random rotations, seed 12345, k = 0.25.

| Chosen equation set | Max. value (18)–(21) | Algorithm 1: Shepperd | Algorithm 2: Norm constraint, k = 0.25 | Theory |
|---|---:|---:|---:|---:|
| Eq. set 1 (q4) | 24.99 % | 24.99 % | 68.54 % | 25 % / 68.50 % |
| Eq. set 2 (q1) | 25.00 % | 25.00 % | 23.49 % | 25 % / 23.54 % |
| Eq. set 3 (q2) | 24.99 % | 24.99 % | 6.65 % | 25 % / 6.65 % |
| Eq. set 4 (q3) | 25.02 % | 25.02 % | 1.32 % | 25 % / 1.31 % |

The 95 % statistical uncertainty of a 25 % share at N = 1,000,000 is ±0.085 %. Calculation times depend on the
machine and the implementation; see below.

## Independent check with SciPy

`python/reference.py` repeats the experiment with `scipy.spatial.transform.Rotation.random` and vectorised
NumPy, and can compare its percentages with the website's CSV export:

```bash
pip install numpy scipy
python python/reference.py                      # N = 1,000,000, seed 12345, k = 0.25
python python/reference.py --compare site.csv   # site CSV from "Download CSV"
```

Output (SciPy 1.18.1):

| Chosen equation set | Max. value (18)–(21) | Algorithm 1: Shepperd | Algorithm 2: Norm constraint, k = 0.25 |
|---|---:|---:|---:|
| Eq. set 1 (q4) | 25.04 % | 25.04 % | 68.55 % |
| Eq. set 2 (q1) | 25.05 % | 25.05 % | 23.51 % |
| Eq. set 3 (q2) | 25.02 % | 25.02 % | 6.64 % |
| Eq. set 4 (q3) | 24.89 % | 24.89 % | 1.29 % |
| Calculation time [s], full conversion | 0.3982 | 0.3403 | 0.3192 |
| Calculation time [s], selection only | 0.0892 | 0.0350 | 0.0718 |

Comparing the two runs (different random numbers, same distribution): all twelve percentages agree, the largest
difference is 2.16 standard errors. Shepperd agrees with max value on 100 % of samples in both, and every
recovered quaternion equals ±q_true to within 2 × 10⁻¹⁵.

**Timing depends on the implementation.** In vectorised NumPy, Shepperd's selection is fastest: it uses only
comparisons, and NumPy evaluates every branch for every sample anyway. In the website's per-sample JavaScript
loop, norm constraint is fastest. The site tests whether branch prediction explains this by timing the same matrices
in random order and sorted by chosen set. Over 8 runs in Chrome 158, sorting made max value 2.3–2.5×, Shepperd
2.2–2.4× and norm constraint 2.5–3.3× faster, with identical work. So branch mispredictions cost all three methods a
large share of their time. Max value and Shepperd always pick the same set, so they gain about the same. Norm
constraint is fastest in random order because it takes its first branch 68.5 % of the time.

An earlier version of the test reported Shepperd at about 1.0×, as if sorting did not help it. That was a measurement
artefact, not a property of Shepperd's algorithm:

- With Shepperd tested first, the flat result moved to max value. With norm constraint first, it did not appear.
- A standalone copy of the same loops, outside the site, gave Shepperd ~2.3× in Chrome and in Node.
- Adding unrelated code to the test (logging) made the effect disappear.

So when all methods ran one after another in one worker, Chrome sometimes compiled the second method's loop
differently, depending on what it had run before. More warm-up passes did not remove it. The test now runs each
method in its own fresh worker (`src/worker/branch.worker.ts`), so every method starts with no compiled code, and
the flat result has not appeared since. The exact machine code Chrome generated for the slow case was not inspected.

Compare methods within one implementation, not across them.

## Conventions and corrections

- Quaternions are scalar-last, `q = q4 + q1 i + q2 j + q3 k`, as in the lecture and in SciPy.
- Eq. (15) is the coordinate-transformation (passive) matrix: `C r = q⁻¹ r q`. Rotating a vector,
  `q r q⁻¹`, uses `Cᵀ`. SciPy's `as_matrix()` returns `Cᵀ`. The diagonal is the same, so the selection
  results do not depend on the convention.
- Eq. (15), element c23: the slide prints `2q3q1 + 2q4q1`; the site uses `2(q2q3 + q4q1)`, as eqs. (22) and (27)
  require.
- Algorithm 2: the slide writes the pivot as `tmp/4`; with `tmp = 4q4²` from eq. (18) the pivot is `√tmp / 2`.

## Project layout

```
src/core/      math: RNG, rotations, eqs. (18)–(27), selectors, theory, batch benchmark, stability study
src/worker/    web worker that runs the 1M-sample benchmark off the main thread
src/ui/        page sections: theory, results, charts, explorer, export
tests/         Vitest unit tests, including simulation vs analytic predictions
e2e/           Playwright browser tests
python/        SciPy reference implementation
docs/PLAN.md   development plan
```

## License

MIT for the code (see `LICENSE`). MIT is a common default for course projects: anyone may reuse the code with
attribution, without warranty. Change `LICENSE` and the `license` field in `package.json` together if the course or
university requires different terms. The lecture itself is not included and is not covered by the license.
