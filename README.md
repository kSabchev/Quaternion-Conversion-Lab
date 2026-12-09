# Quaternion Conversion Lab

Problem 12-2 from Lecture 12, *Attitude control 3 – Quaternions*
(S. Ivanov, *Orbital Dynamics and Orbital Design*, Sofia, 2025).

Converting a direction cosine matrix (DCM) to a quaternion starts by solving one component (the pivot) and
deriving the other three from it. This site generates random rotation matrices and compares three ways of
choosing the pivot:

- the maximum of eqs. (18)–(21),
- Algorithm 1: Shepperd's selection,
- Algorithm 2: norm constraint with threshold *k*.

It reports the share of each equation set and the calculation time, and explains the results.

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
deploys `main` to GitHub Pages (set *Settings → Pages → Source* to *GitHub Actions*). To build for Pages by hand:
`BASE_PATH=/<repository-name>/ npm run build`.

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
in random order and sorted by chosen set. In one run (Chrome), sorting made max value 2.3× and norm constraint 2.6×
faster, while Shepperd did not change (0.99×). So branch mispredictions cost max value and norm constraint a large
share of their time, but they do not explain Shepperd's time. Compare methods within one implementation, not across
them.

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

MIT for the code (see `LICENSE`). The lecture itself is not included and is not covered by the license.
