import { $, dtex, tex } from '../util/dom';

/**
 * Static content: the assignment (Problem 12-2) and the theory from
 * Lecture 12, written for this site. Equation numbers follow the lecture.
 */

const pivotOf = { 1: 'q_4', 2: 'q_1', 3: 'q_2', 4: 'q_3' } as const;

const SETS: { set: 1 | 2 | 3 | 4; uses: string; pivot: string; rest: [string, string, string] }[] = [
  {
    set: 1,
    uses: '(18), (22), (23), (24)',
    pivot: 'q_4 = \\tfrac12\\sqrt{1 + c_{11} + c_{22} + c_{33}}',
    rest: [
      'q_1 = \\dfrac{c_{23} - c_{32}}{4q_4}',
      'q_2 = \\dfrac{c_{31} - c_{13}}{4q_4}',
      'q_3 = \\dfrac{c_{12} - c_{21}}{4q_4}',
    ],
  },
  {
    set: 2,
    uses: '(19), (22), (25), (26)',
    pivot: 'q_1 = \\tfrac12\\sqrt{1 + c_{11} - c_{22} - c_{33}}',
    rest: [
      'q_4 = \\dfrac{c_{23} - c_{32}}{4q_1}',
      'q_2 = \\dfrac{c_{12} + c_{21}}{4q_1}',
      'q_3 = \\dfrac{c_{31} + c_{13}}{4q_1}',
    ],
  },
  {
    set: 3,
    uses: '(20), (23), (25), (27)',
    pivot: 'q_2 = \\tfrac12\\sqrt{1 - c_{11} + c_{22} - c_{33}}',
    rest: [
      'q_4 = \\dfrac{c_{31} - c_{13}}{4q_2}',
      'q_1 = \\dfrac{c_{12} + c_{21}}{4q_2}',
      'q_3 = \\dfrac{c_{23} + c_{32}}{4q_2}',
    ],
  },
  {
    set: 4,
    uses: '(21), (24), (26), (27)',
    pivot: 'q_3 = \\tfrac12\\sqrt{1 - c_{11} - c_{22} + c_{33}}',
    rest: [
      'q_4 = \\dfrac{c_{12} - c_{21}}{4q_3}',
      'q_1 = \\dfrac{c_{31} + c_{13}}{4q_3}',
      'q_2 = \\dfrac{c_{23} + c_{32}}{4q_3}',
    ],
  },
];

function eqRow(latex: string, num: string): string {
  return `<div class="eq-row">${dtex(latex)}<span class="eq-num">(${num})</span></div>`;
}

function renderProblem(): string {
  return `
  <div class="grid-2" style="margin-top:0">
    <article class="card assignment">
      <h3>Assignment: Problem 12-2</h3>
      <p>
        Generate <strong>1,000,000 random 3×3 rotation matrices</strong> and test which first quaternion
        component gets picked by each of these methods:
      </p>
      <ul>
        <li>the maximum value of equations (18) to (21);</li>
        <li>Shepperd's selection algorithm (Algorithm 1);</li>
        <li>the norm constraint algorithm (Algorithm 2) with ${tex('k = 0.25')}.</li>
      </ul>
      <p>
        Compare the results in a table showing, for each method, the share of each equation set and
        the calculation time.
      </p>
      <p class="muted" style="font-size:.85rem;margin:0">The lecture suggests SciPy for the random matrices. This site generates them in the browser with the same method; see the Theory section.</p>
    </article>

    <div class="prose">
      <p>
        A rotation can be stored as a 3×3 direction cosine matrix (DCM) ${tex('C')} or as a unit quaternion
        ${tex('q')}. Going from ${tex('q')} to ${tex('C')} is direct: eq. (15). Going back is not.
      </p>
      <p>
        The diagonal of ${tex('C')} gives the <em>squares</em> of the quaternion components, so their signs are
        lost. The off-diagonal elements give <em>products</em> of pairs of components. The standard approach:
      </p>
      <ol>
        <li>pick one component (the <strong>pivot</strong>) and take it from its square root;</li>
        <li>get the other three by dividing off-diagonal combinations by ${tex('4\\times')} the pivot.</li>
      </ol>
      <p>
        If the pivot is close to zero, that division magnifies rounding errors. For a 180° rotation,
        ${tex('q_4 = \\cos 90^\\circ = 0')}, so starting from ${tex('q_4')} fails completely.
        <strong>Which component to pick first</strong> is the question this lab answers.
      </p>
      <div class="note">
        <span class="note__icon">±</span>
        <p>${tex('q')} and ${tex('-q')} describe the same rotation. Every DCM has two valid quaternions, so taking
        the pivot positive is always allowed.</p>
      </div>
    </div>
  </div>`;
}

function renderTheory(): string {
  const dcm = `C = \\begin{bmatrix}
    q_4^2 + q_1^2 - q_2^2 - q_3^2 & 2(q_1q_2 + q_4q_3) & 2(q_1q_3 - q_4q_2) \\\\
    2(q_1q_2 - q_4q_3) & q_4^2 - q_1^2 + q_2^2 - q_3^2 & 2(q_2q_3 + q_4q_1) \\\\
    2(q_1q_3 + q_4q_2) & 2(q_2q_3 - q_4q_1) & q_4^2 - q_1^2 - q_2^2 + q_3^2
  \\end{bmatrix}`;

  const setCards = SETS.map(
    (s) => `
    <article class="card set-card" data-set="${s.set}">
      <h4>Equation set ${s.set} <span>${tex(pivotOf[s.set])} first · ${s.uses}</span></h4>
      ${dtex(s.pivot)}
      ${s.rest.map((r) => dtex(r)).join('')}
    </article>`,
  ).join('');

  return `
  <div class="prose">
    <h3 class="subhead" style="margin-top:0">Quaternions</h3>
    <p>
      A rotation by angle ${tex('\\theta')} about the unit axis ${tex('\\mathbf{r} = (x_0, y_0, z_0)')} is the
      quaternion
    </p>
  </div>
  <div class="eq-block">
    ${eqRow('q = \\cos\\tfrac{\\theta}{2} + \\sin\\tfrac{\\theta}{2}\\,(x_0 i + y_0 j + z_0 k)', '5')}
    ${eqRow('q = q_4 + q_1 i + q_2 j + q_3 k', '7')}
    ${eqRow('q_1^2 + q_2^2 + q_3^2 + q_4^2 = 1, \\qquad i^2 = j^2 = k^2 = ijk = -1', '8')}
  </div>
  <div class="prose">
    <p>
      ${tex('q_4')} is the scalar part: it sets the angle. ${tex('(q_1, q_2, q_3)')} is the vector part: it sets the
      axis. The quaternion corresponds to the direction cosine matrix
    </p>
  </div>
  <div class="eq-block">${eqRow(dcm, '15')}</div>
  <div class="prose">
    <p>
      ${tex('C')} transforms <em>coordinates</em>: ${tex('C\\mathbf{r} = q^{-1}\\mathbf{r}\\,q')} gives the components of
      ${tex('\\mathbf{r}')} in a frame rotated by ${tex('q')}. Rotating the vector itself,
      ${tex('q\\,\\mathbf{r}\\,q^{-1}')} as in the lecture's worked example, uses the transpose:
      ${tex('C^{\\mathsf T}\\mathbf{r}')}. The example's ${tex('\\mathbf{p}_1 = (1.5, 1, 2.5)')} rotated by 60° gives
      ${tex("C^{\\mathsf T}\\mathbf{p}_1 = (2.082,\\ 0.633,\\ 2.183) = \\mathbf{p}_1'")}.
      Both matrices have the same diagonal, so the choice of first component is the same for either convention.
    </p>
  </div>

  <h3 class="subhead">From DCM back to quaternion</h3>
  <div class="prose">
    <p>The trace of ${tex('C')} (the sum of its diagonal) depends only on ${tex('q_4')}:</p>
  </div>
  <div class="eq-block">${eqRow('\\operatorname{Tr}(C) = c_{11} + c_{22} + c_{33} = 3q_4^2 - (q_1^2 + q_2^2 + q_3^2) = 4q_4^2 - 1', '17')}</div>
  <div class="prose">
    <p>Adding and subtracting the diagonal elements in the other three useful ways isolates each component's square:</p>
  </div>
  <div class="eq-block eq-grid">
    ${eqRow('4q_4^2 = 1 + c_{11} + c_{22} + c_{33}', '18')}
    ${eqRow('4q_1^2 = 1 + c_{11} - c_{22} - c_{33}', '19')}
    ${eqRow('4q_2^2 = 1 - c_{11} + c_{22} - c_{33}', '20')}
    ${eqRow('4q_3^2 = 1 - c_{11} - c_{22} + c_{33}', '21')}
  </div>
  <div class="prose">
    <p>Pairing ${tex('c_{mn}')} with ${tex('c_{nm}')} gives six products of two components:</p>
  </div>
  <div class="eq-block eq-grid">
    ${eqRow('4q_4q_1 = c_{23} - c_{32}', '22')}
    ${eqRow('4q_1q_2 = c_{12} + c_{21}', '25')}
    ${eqRow('4q_4q_2 = c_{31} - c_{13}', '23')}
    ${eqRow('4q_1q_3 = c_{31} + c_{13}', '26')}
    ${eqRow('4q_4q_3 = c_{12} - c_{21}', '24')}
    ${eqRow('4q_2q_3 = c_{23} + c_{32}', '27')}
  </div>

  <h3 class="subhead">The four equation sets</h3>
  <div class="prose"><p>Pick one pivot from (18)–(21); the other three follow from three of (22)–(27).
  The colors below are used for the equation sets throughout the site.</p></div>
  <div class="grid-4">${setCards}</div>

  <h3 class="subhead">Three ways to choose the pivot</h3>
  <div class="prose"><p>Every equation set fails when its pivot approaches zero. These are the three selection
  rules compared in Problem 12-2. The colors are used for the methods throughout the site.</p></div>
  <div class="grid-3">
    <article class="card algo" data-method="max">
      <h4>Max value</h4>
      <p class="algo__src">The direct approach</p>
<pre class="pseudo"><span class="cm"># evaluate all four of (18)–(21)</span>
T = [4q₄², 4q₁², 4q₂², 4q₃²]
<span class="kw">use</span> the set with the largest T</pre>
      <p class="muted" style="font-size:.85rem;margin-top:.75rem">Always picks the largest pivot, so ${tex('4q^2 \\ge 1')}.
      Costs four sums and three comparisons.</p>
    </article>
    <article class="card algo" data-method="shepperd">
      <h4>Algorithm 1: Shepperd's selection</h4>
      <p class="algo__src">Shepperd (1978)</p>
<pre class="pseudo"><span class="kw">if</span> Tr(C) > c₁₁ <span class="kw">and</span> Tr(C) > c₂₂
   <span class="kw">and</span> Tr(C) > c₃₃
  <span class="kw">use</span> set 1
<span class="kw">else if</span> c₁₁ > c₂₂ <span class="kw">and</span> c₁₁ > c₃₃
  <span class="kw">use</span> set 2
<span class="kw">else if</span> c₂₂ > c₃₃
  <span class="kw">use</span> set 3
<span class="kw">else</span>
  <span class="kw">use</span> set 4</pre>
      <p class="muted" style="font-size:.85rem;margin-top:.75rem">Uses only comparisons of the diagonal elements.</p>
    </article>
    <article class="card algo" data-method="norm">
      <h4>Algorithm 2: Norm constraint</h4>
      <p class="algo__src">Shuster &amp; Natanson (1993)</p>
<pre class="pseudo"><span class="cm"># k usually between 0.25 and 1.0</span>
<span class="cm"># 4q² terms from (18)–(21)</span>
<span class="kw">if</span>      4q₄² > k : <span class="kw">use</span> set 1
<span class="kw">else if</span> 4q₁² > k : <span class="kw">use</span> set 2
<span class="kw">else if</span> 4q₂² > k : <span class="kw">use</span> set 3
<span class="kw">else if</span> 4q₃² > k : <span class="kw">use</span> set 4
<span class="kw">else</span>
  error
<span class="cm"># pivot = √(4q²) / 2</span></pre>
      <p class="muted" style="font-size:.85rem;margin-top:.75rem">Takes the <em>first</em> pivot that is large enough, not the largest.
      The pivot is ${tex('\\sqrt{4q^2}/2 = |q|')}, as in eqs. (18)–(21).</p>
    </article>
  </div>

  <h3 class="subhead">Random rotation matrices</h3>
  <div class="prose">
    <p>
      "Uniformly random" means distributed according to the Haar measure on the rotation group SO(3): the
      distribution that does not change when every sample is rotated by the same fixed rotation. For unit
      quaternions this is the uniform distribution on the 3-sphere ${tex('S^3')}. Draw four independent standard
      normal numbers and normalise them. Their joint density depends only on the vector's length, so the direction
      is uniform on ${tex('S^3')}. SciPy's ${tex('\\texttt{Rotation.random()}')} uses the same construction; the
      SciPy cross-check in the project README gives the same percentages. Each quaternion is then turned into a
      matrix with eq. (15), and a seeded generator makes every run repeatable.
    </p>
  </div>

  <aside class="footnotes" aria-labelledby="notation-title">
    <h4 id="notation-title">Notation and corrections</h4>
    <ol>
      <li>Eq. (15), element ${tex('c_{23}')}: the slide prints ${tex('2q_3q_1 + 2q_4q_1')}. The site uses
        ${tex('2(q_2q_3 + q_4q_1)')}, which is what eqs. (22) and (27) require.</li>
      <li>Algorithm 2: the slide writes the pivot as ${tex('q_4 = tmp/4')}. With ${tex('tmp = 4q_4^2')} from eq. (18) the pivot is
        ${tex('\\sqrt{tmp}/2')}, which the site uses. The pseudocode above writes ${tex('tmp')} as ${tex('4q^2')}.</li>
      <li>Matrix convention: eq. (15) is the coordinate-transformation (passive) matrix, see the note under it.
        SciPy's ${tex('\\texttt{as\\_matrix()}')} returns the active matrix ${tex('C^{\\mathsf T}')} with the scalar last.</li>
    </ol>
  </aside>`;
}

export function mountTheory(): void {
  $('#problem-body').innerHTML = renderProblem();
  $('#theory-body').innerHTML = renderTheory();
}
