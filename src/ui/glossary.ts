import { L } from '../i18n';
import { escapeHtml } from '../util/dom';

/**
 * Short definitions for jargon, shown on hover, keyboard focus or tap.
 * One floating tooltip is shared by every term so it can be kept inside the viewport.
 */

type TermId = 'quaternion' | 'dcm' | 'pivot' | 'trace' | 'eqset' | 'haar' | 'scalar' | 'passive' | 'branch' | 'median';

const DEFS: Record<TermId, () => string> = {
  quaternion: () =>
    L(
      'Four numbers (q₁, q₂, q₃, q₄) with length 1 that describe a rotation: q₄ = cos(θ/2) sets the angle, (q₁, q₂, q₃) = sin(θ/2)·axis sets the axis.',
      'Четири числа (q₁, q₂, q₃, q₄) с дължина 1, които описват завъртане: q₄ = cos(θ/2) задава ъгъла, (q₁, q₂, q₃) = sin(θ/2)·ос задава оста.',
    ),
  dcm: () =>
    L(
      'Direction cosine matrix: a 3×3 rotation matrix. Its entries are the cosines of the angles between the axes of two coordinate frames.',
      'Матрица на направляващите косинуси: матрица на завъртане 3×3. Елементите ѝ са косинусите на ъглите между осите на две координатни системи.',
    ),
  pivot: () =>
    L(
      'The quaternion component computed first, from a square root. The other three are divided by 4 × the pivot, so a pivot near zero ruins the result.',
      'Компонентът на кватерниона, който се изчислява първи, чрез корен квадратен. Другите три се делят на 4 × този компонент, затова стойност близо до нула разваля резултата.',
    ),
  trace: () =>
    L(
      'Tr(C): the sum of the diagonal elements c₁₁ + c₂₂ + c₃₃. For a rotation it equals 1 + 2 cos θ.',
      'Tr(C): сумата от диагоналните елементи c₁₁ + c₂₂ + c₃₃. За завъртане е равна на 1 + 2 cos θ.',
    ),
  eqset: () =>
    L(
      'One of four recipes for the conversion. Set 1 starts from q₄, set 2 from q₁, set 3 from q₂, set 4 from q₃; each takes its first component from one diagonal term and the other three from off-diagonal pairs.',
      'Една от четирите рецепти за преобразуването. Набор 1 започва от q₄, набор 2 от q₁, набор 3 от q₂, набор 4 от q₃; всеки взема първия компонент от един диагонален член, а другите три от извъндиагонални двойки.',
    ),
  haar: () =>
    L(
      'The only probability distribution on rotations that looks the same after rotating every sample by one fixed rotation: "uniformly random" for rotations.',
      'Единственото вероятностно разпределение на завъртанията, което не се променя, ако всички извадки се завъртят с едно и също фиксирано завъртане: „равномерно случайно“ за завъртания.',
    ),
  scalar: () =>
    L(
      'q₄, the part of the quaternion without i, j or k. It equals cos(θ/2), so it is 0 for a 180° rotation.',
      'q₄, частта на кватерниона без i, j или k. Равна е на cos(θ/2), затова е 0 при завъртане на 180°.',
    ),
  passive: () =>
    L(
      'A passive matrix changes coordinates (the same vector seen from a rotated frame); an active matrix moves the vector. One is the transpose of the other.',
      'Пасивната матрица сменя координатите (същият вектор, гледан от завъртяна система); активната матрица премества вектора. Едната е транспонираната на другата.',
    ),
  branch: () =>
    L(
      'The processor guesses which way an "if" goes before it knows. A wrong guess costs about 15–20 clock cycles, so unpredictable "if"s are slow.',
      'Процесорът предполага накъде ще тръгне едно „if“, преди да е сигурен. Грешно предположение струва около 15–20 такта, затова непредсказуемите „if“ са бавни.',
    ),
  median: () =>
    L(
      'The middle value after sorting. Unlike the mean, one unusually slow repetition does not move it.',
      'Стойността по средата след сортиране. За разлика от средноаритметичното, едно необичайно бавно повторение не я променя.',
    ),
};

/** Inline term with a definition, e.g. term('dcm', 'direction cosine matrix (DCM)'). */
export function term(id: TermId, text: string): string {
  return `<span class="term" tabindex="0" data-term="${id}">${text}</span>`;
}

/** Plain-text definition, for tests and exports. */
export function definition(id: TermId): string {
  return DEFS[id]();
}

let tip: HTMLElement | null = null;
let owner: HTMLElement | null = null;

function show(el: HTMLElement): void {
  const id = el.dataset.term as TermId | undefined;
  if (!id || !DEFS[id]) return;
  tip ??= Object.assign(document.createElement('div'), { className: 'term-tip', id: 'term-tip', role: 'tooltip' });
  if (!tip.isConnected) document.body.append(tip);
  tip.innerHTML = escapeHtml(DEFS[id]());
  tip.hidden = false;
  owner?.removeAttribute('aria-describedby');
  owner = el;
  el.setAttribute('aria-describedby', 'term-tip');
  // place below the term, kept inside the viewport
  const r = el.getBoundingClientRect();
  const w = Math.min(320, window.innerWidth - 16);
  tip.style.width = `${w}px`;
  const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8));
  tip.style.left = `${left}px`;
  const below = r.bottom + 8;
  const h = tip.offsetHeight;
  tip.style.top = `${below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 8) : below}px`;
}

function hide(): void {
  if (tip) tip.hidden = true;
  owner?.removeAttribute('aria-describedby');
  owner = null;
}

/** Wire the shared tooltip once; works for terms added later. */
const find = (e: Event) => (e.target as HTMLElement).closest?.<HTMLElement>('.term') ?? null;

export function mountGlossary(): void {
  document.addEventListener('mouseover', (e) => {
    const el = find(e);
    if (el) show(el);
  });
  document.addEventListener('mouseout', (e) => {
    if (find(e) && find(e) === owner && document.activeElement !== owner) hide();
  });
  document.addEventListener('focusin', (e) => {
    const el = find(e);
    if (el) show(el);
    else hide();
  });
  document.addEventListener('focusout', (e) => {
    if (find(e)) hide();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && owner) hide();
  });
  // keep the tooltip attached to its term while the page scrolls (focusing a term scrolls it into view)
  let frame = 0;
  window.addEventListener(
    'scroll',
    () => {
      if (!owner || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (owner) show(owner);
      });
    },
    { passive: true },
  );
}
