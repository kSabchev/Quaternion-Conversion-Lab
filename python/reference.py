"""
Problem 12-2 reference implementation with SciPy (independent cross-check of the website).

Generates N random rotations with scipy.spatial.transform.Rotation.random, then counts
which equation set (first quaternion component) each method picks:

  - max value of eqs. (18)-(21)
  - Algorithm 1: Shepperd's selection
  - Algorithm 2: norm constraint with threshold k

and times each method (vectorised NumPy, selection only and full conversion).

Convention: SciPy's as_matrix() returns the active rotation matrix. The lecture's eq. (15)
is its transpose (coordinate transformation), so C = R.T. The diagonal is the same either
way, so the selection percentages do not depend on this; the recovered quaternion does.

Usage:
    python python/reference.py                     # N = 1,000,000, seed 12345, k = 0.25
    python python/reference.py --n 100000 --k 0.5
    python python/reference.py --compare site.csv  # compare with the website's CSV export
"""

from __future__ import annotations

import argparse
import csv
import math
import time

import numpy as np
import scipy
from scipy.spatial.transform import Rotation

METHODS = ("max", "shepperd", "norm")
LABELS = {
    "max": "Max. value (18)-(21)",
    "shepperd": "Algorithm 1: Shepperd's selection",
    "norm": "Algorithm 2: Norm constraint",
}


def diagonal_terms(c11, c22, c33):
    """Eqs. (18)-(21): T[0] = 4q4^2, T[1] = 4q1^2, T[2] = 4q2^2, T[3] = 4q3^2."""
    return np.stack(
        [1 + c11 + c22 + c33, 1 + c11 - c22 - c33, 1 - c11 + c22 - c33, 1 - c11 - c22 + c33]
    )


def select_max(c11, c22, c33):
    """Equation set 1..4 with the largest diagonal term (ties: lowest set)."""
    return np.argmax(diagonal_terms(c11, c22, c33), axis=0) + 1


def select_shepperd(c11, c22, c33):
    tr = c11 + c22 + c33
    return np.where(
        (tr > c11) & (tr > c22) & (tr > c33), 1,
        np.where((c11 > c22) & (c11 > c33), 2, np.where(c22 > c33, 3, 4)),
    )


def select_norm(c11, c22, c33, k):
    """First set whose diagonal term exceeds k; 0 = error branch."""
    t = diagonal_terms(c11, c22, c33)
    return np.where(t[0] > k, 1, np.where(t[1] > k, 2, np.where(t[2] > k, 3, np.where(t[3] > k, 4, 0))))


def solve(sets, C):
    """Equation sets 1-4 (lecture p. 17), vectorised. Returns q as (N, 4), scalar last."""
    c = {f"c{i + 1}{j + 1}": C[:, i, j] for i in range(3) for j in range(3)}
    q = np.full((len(sets), 4), np.nan)
    for s in (1, 2, 3, 4):
        m = sets == s
        if not m.any():
            continue
        g = {key: v[m] for key, v in c.items()}
        t = diagonal_terms(g["c11"], g["c22"], g["c33"])[s - 1]
        p = 0.5 * np.sqrt(np.maximum(t, 0))
        f = 1 / (4 * p)
        a = g["c23"] - g["c32"]  # 4 q4 q1   (22)
        b = g["c31"] - g["c13"]  # 4 q4 q2   (23)
        d = g["c12"] - g["c21"]  # 4 q4 q3   (24)
        e = g["c12"] + g["c21"]  # 4 q1 q2   (25)
        h = g["c31"] + g["c13"]  # 4 q1 q3   (26)
        i = g["c23"] + g["c32"]  # 4 q2 q3   (27)
        if s == 1:
            q[m] = np.stack([a * f, b * f, d * f, p], axis=1)
        elif s == 2:
            q[m] = np.stack([p, e * f, h * f, a * f], axis=1)
        elif s == 3:
            q[m] = np.stack([e * f, p, i * f, b * f], axis=1)
        else:
            q[m] = np.stack([h * f, i * f, p, d * f], axis=1)
    return q


def timed(fn, reps):
    fn()  # warm-up
    times = []
    for _ in range(reps):
        t0 = time.perf_counter()
        fn()
        times.append(time.perf_counter() - t0)
    return float(np.median(times)), min(times), max(times)


def main() -> None:
    import sys
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--n", type=int, default=1_000_000)
    ap.add_argument("--seed", type=int, default=12345)
    ap.add_argument("--k", type=float, default=0.25)
    ap.add_argument("--reps", type=int, default=5)
    ap.add_argument("--compare", metavar="CSV", help="website CSV export to compare against")
    args = ap.parse_args()

    t0 = time.perf_counter()
    rot = Rotation.random(args.n, random_state=args.seed)
    q_true = rot.as_quat()  # (x, y, z, w) = (q1, q2, q3, q4)
    C = np.transpose(rot.as_matrix(), (0, 2, 1))  # lecture convention, eq. (15)
    gen_s = time.perf_counter() - t0
    c11, c22, c33 = C[:, 0, 0], C[:, 1, 1], C[:, 2, 2]

    selectors = {
        "max": lambda: select_max(c11, c22, c33),
        "shepperd": lambda: select_shepperd(c11, c22, c33),
        "norm": lambda: select_norm(c11, c22, c33, args.k),
    }
    sets = {m: f() for m, f in selectors.items()}
    shares = {m: np.array([(sets[m] == s).mean() for s in (1, 2, 3, 4)]) for m in METHODS}
    errors = int((sets["norm"] == 0).sum())

    sel_t = {m: timed(f, args.reps) for m, f in selectors.items()}
    conv_t = {m: timed(lambda f=f: solve(f(), C), args.reps) for m, f in selectors.items()}

    # verification: recovered quaternion equals ±q_true
    worst = 0.0
    for m in METHODS:
        q = solve(sets[m], C)
        ok = ~np.isnan(q[:, 0])
        dot = np.abs(np.einsum("ij,ij->i", q[ok], q_true[ok]))
        worst = max(worst, float(np.max(np.abs(dot - 1))))

    ci = 1.96 * math.sqrt(0.25 * 0.75 / args.n) * 100
    print(f"N = {args.n:,} rotations (SciPy {scipy.__version__}), seed {args.seed}, k = {args.k}, "
          f"generation {gen_s:.3f} s, median of {args.reps} timed repetitions after a warm-up\n")
    head = ["Chosen equation set"] + [LABELS[m] + (f", k = {args.k}" if m == "norm" else "") for m in METHODS]
    print("| " + " | ".join(head) + " |")
    print("|---|" + "---:|" * len(METHODS))
    for s, name in enumerate(["Eq. set 1 (q4)", "Eq. set 2 (q1)", "Eq. set 3 (q2)", "Eq. set 4 (q3)"]):
        print(f"| {name} | " + " | ".join(f"{100 * shares[m][s]:.2f} %" for m in METHODS) + " |")
    print("| Calculation time [s], full conversion | " + " | ".join(f"{conv_t[m][0]:.4f}" for m in METHODS) + " |")
    print("| Calculation time [s], selection only | " + " | ".join(f"{sel_t[m][0]:.4f}" for m in METHODS) + " |")
    print(f"\nError branch (norm constraint): {errors}")
    print(f"Shepperd agrees with max value on {100 * (sets['max'] == sets['shepperd']).mean():.4f} % of samples")
    print(f"Recovered q = ±q_true: max error {worst:.1e}")
    print(f"95 % uncertainty of a 25 % share: ±{ci:.3f} %")

    if args.compare:
        compare(args.compare, shares, args.n)


def compare(path: str, shares: dict, n_py: int) -> None:
    """Compare percentages with the website's CSV export (different random numbers, same distribution)."""
    with open(path, newline="", encoding="utf-8") as fh:
        rows = [r for r in csv.reader(fh) if r and not r[0].startswith("#")]
    header, data = rows[0], rows[1:]
    idx = {h: i for i, h in enumerate(header)}
    n_site = sum(int(data[0][idx[f"set{s}_{p}_count"]]) for s, p in ((1, "q4"), (2, "q1"), (3, "q2"), (4, "q3")))
    n_site += int(data[0][idx["error_count"]])
    print(f"\nComparison with {path} (site N = {n_site:,}, Python N = {n_py:,})")
    print("method / set: site % vs Python %, difference in standard errors")
    worst = 0.0
    for row, m in zip(data, METHODS):
        for s, key in enumerate(("set1_pct", "set2_pct", "set3_pct", "set4_pct")):
            a = float(row[idx[key]]) / 100
            b = shares[m][s]
            p = (a + b) / 2
            se = math.sqrt(p * (1 - p) * (1 / n_site + 1 / n_py)) or 1
            z = (a - b) / se
            worst = max(worst, abs(z))
            print(f"  {m:9s} set {s + 1}: {100 * a:6.2f} % vs {100 * b:6.2f} %   z = {z:+.2f}")
    print(f"Largest |z| = {worst:.2f}: " + ("consistent (below 3)" if worst < 3 else "INCONSISTENT (3 or more)"))


if __name__ == "__main__":
    main()
