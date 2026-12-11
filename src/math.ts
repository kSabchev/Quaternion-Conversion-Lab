import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/sections.css';

import { eulerFromDcm, wrapAngle } from './core/euler';
import { dcmDistance, yawPitchRoll } from './core/rotation';
import { selectMax } from './core/selectors';
import { solveSet } from './core/equations';
import type { Dcm, EquationSet } from './core/types';
import { AttitudeView } from './ui/attitude3d';
import { $ } from './util/dom';
import { dtex, tex } from './util/tex';
import { L, applyStatic, onLangChange } from './i18n';
import { mountLangToggle, mountThemeToggle } from './ui/chrome';
import { fmtNum, fmtSci } from './util/format';

/**
 * Further mathematics: Euler angles and gimbal lock. A separate page so the main page stays on its question,
 * which component of the quaternion to compute first. The point made here: Euler angles have a true
 * singularity, the quaternion conversion only has a choice with a safe answer.
 */

const deg = Math.PI / 180;
const HOAG_1963 = 'https://www.nasa.gov/wp-content/uploads/static/history/alsj/e-1344.htm';
/** Apollo Lunar Surface Journal: "Gimbal Angles, Gimbal Lock, and a Fourth Gimbal for Christmas". */
const ALSJ_GIMBALS = 'https://www.nasa.gov/history/alsj/sd.html';
const PIVOT: Record<EquationSet, [string, number]> = { 1: ['q_4', 3], 2: ['q_1', 0], 3: ['q_2', 1], 4: ['q_3', 2] };

const angles = { psi: 30, theta: 20, phi: 10 };
let view: AttitudeView | null = null;

const matrixTex = (m: Dcm) =>
  `\\begin{bmatrix} ${[0, 1, 2].map((r) => [0, 1, 2].map((c) => fmtNum(m[r * 3 + c], 4)).join(' & ')).join(' \\\\ ')} \\end{bmatrix}`;

const slider = (id: 'psi' | 'theta' | 'phi', sym: string, en: string, bg: string, min: number, max: number) => `
  <label class="euler__slider">
    <span>${L(en, bg)} ${tex(sym)} = <output id="out-${id}">${angles[id]}°</output></span>
    <input type="range" id="in-${id}" min="${min}" max="${max}" step="1" value="${angles[id]}" />
  </label>`;

function page(): string {
  return `
  <p class="eyebrow">${L('Further mathematics', 'Допълнителна математика')}</p>
  <h1 id="euler-title" class="math-title">${L('Euler angles and gimbal lock', 'Ойлерови ъгли и блокиране на кардана')}</h1>
  <p class="section-lede">${L(
    `Three angles are the most intuitive way to describe an attitude, and their weakness is the main reason quaternions are
    used instead. This page shows where the angles break down, and why converting a rotation matrix to a quaternion only
    has a <em>choice</em> to make: which component to compute first.`,
    `Три ъгъла са най-нагледният начин да се опише ориентация, а тяхната слабост е основната причина вместо тях да се
    използват кватерниони. Страницата показва къде ъглите се провалят и защо при преобразуването на матрица на
    завъртане в кватернион има само <em>избор</em>: кой компонент да се изчисли първи.`,
  )}</p>

  <h2 class="subhead" id="e-angles">${L('Yaw, pitch and roll', 'Курс, тангаж и крен')}</h2>
  <div class="prose"><p>${L(
    `The 3-2-1 sequence turns the reference frame by yaw ${tex('\\psi')} about z, then pitch ${tex('\\theta')} about the
    new y, then roll ${tex('\\phi')} about the newest x. With the conventions of the main page (passive matrix, reference to
    body coordinates) the matrix is`,
    `Последователността 3-2-1 завърта отправната система на курс ${tex('\\psi')} около z, после на тангаж
    ${tex('\\theta')} около новата y и накрая на крен ${tex('\\phi')} около най-новата x. С конвенциите от основната
    страница (пасивна матрица, от отправни към свързани с тялото координати) матрицата е`,
  )}</p></div>
  <div class="eq-block">${dtex(
    'C = R_1(\\phi) R_2(\\theta) R_3(\\psi) = \\begin{bmatrix} c_\\theta c_\\psi & c_\\theta s_\\psi & -s_\\theta \\\\ s_\\phi s_\\theta c_\\psi - c_\\phi s_\\psi & s_\\phi s_\\theta s_\\psi + c_\\phi c_\\psi & s_\\phi c_\\theta \\\\ c_\\phi s_\\theta c_\\psi + s_\\phi s_\\psi & c_\\phi s_\\theta s_\\psi - s_\\phi c_\\psi & c_\\phi c_\\theta \\end{bmatrix}',
  )}</div>
  <div class="prose"><p>${L(
    'Reading the angles back uses the first row and the last column:',
    'Ъглите се възстановяват от първия ред и последния стълб:',
  )}</p></div>
  <div class="eq-block">${dtex(
    '\\theta = -\\arcsin c_{13}, \\qquad \\psi = \\operatorname{atan2}(c_{12},\\, c_{11}), \\qquad \\phi = \\operatorname{atan2}(c_{23},\\, c_{33})',
  )}</div>
  <div class="prose"><p>${L(
    `Both atan2 calls take arguments scaled by ${tex('\\cos\\theta')}. At ${tex('\\theta = \\pm 90^\\circ')} all four are
    zero and the formulas give nothing: that is gimbal lock.`,
    `И двете извиквания на atan2 получават аргументи, умножени по ${tex('\\cos\\theta')}. При
    ${tex('\\theta = \\pm 90^\\circ')} и четирите са нула и формулите не дават нищо: това е блокирането на кардана.`,
  )}</p></div>

  <h2 class="subhead" id="e-try">${L('Turn the angles', 'Завъртете ъглите')}</h2>
  <div class="euler">
    <div class="card euler__controls">
      ${slider('psi', '\\psi', 'Yaw', 'Курс', -180, 180)}
      ${slider('theta', '\\theta', 'Pitch', 'Тангаж', -90, 90)}
      ${slider('phi', '\\phi', 'Roll', 'Крен', -180, 180)}
      <div class="euler__actions">
        <button type="button" class="btn btn--small btn--ghost" data-euler="lock">${L('Pitch to 90°', 'Тангаж 90°')}</button>
        <button type="button" class="btn btn--small btn--ghost" data-euler="both">${L('Turn yaw and roll together', 'Завърти курса и крена заедно')}</button>
        <button type="button" class="btn btn--small btn--ghost" data-euler="reset">${L('Reset', 'Начало')}</button>
      </div>
      <div class="euler__matrix" id="euler-matrix"></div>
    </div>
    <figure class="card euler__view">
      <canvas id="euler-canvas" class="attitude__canvas" role="img" aria-label="${L('Satellite turned by the three angles', 'Спътникът, завъртян на трите ъгъла')}"></canvas>
      <p class="muted attitude__legend">${L(
        "Dashed grey: reference axes X, Y, Z. Coloured: the satellite's own axes x, y, z.",
        'Сив пунктир: осите на отправната система X, Y, Z. Цветни: собствените оси на спътника x, y, z.',
      )}</p>
    </figure>
  </div>
  <div class="euler__out">
    <div class="card" id="euler-angles"></div>
    <div class="card" id="euler-quat"></div>
  </div>
  <div class="callout" id="euler-status" aria-live="polite"></div>

  <h2 class="subhead" id="e-apollo">${L('Apollo flew with the lock', '„Аполо“ лети с блокирането')}</h2>
  <div class="prose"><p>${L(
    `Apollo's inertial platform had exactly these three gimbals. A fourth, redundant gimbal would have kept the middle one
    away from 90°; the MIT designers judged three simpler, smaller and more reliable
    (<a href="${HOAG_1963}">Hoag 1963, E-1344</a>). The lunar module's computer warned at a middle-gimbal angle of 70° and
    froze the platform at 85°, and the crews flew around those attitudes. Two hours after the Apollo 11 landing Michael
    Collins radioed, joking: “How about sending me a fourth gimbal for Christmas?”
    (<a href="${ALSJ_GIMBALS}">Apollo Lunar Surface Journal</a>). A quaternion needs no fourth gimbal: its only
    weak spot is a small pivot in the conversion, and choosing the largest component removes it.`,
    `Инерциалната платформа на „Аполо“ има точно тези три кардана. Четвърти, излишен кардан би държал средния далеч от
    90°; проектантите от MIT преценяват, че три са по-прости, по-малки и по-надеждни
    (<a href="${HOAG_1963}">Хоуг 1963, E-1344</a>). Компютърът на лунния модул предупреждава при ъгъл на средния кардан
    70° и замразява платформата при 85°, а екипажите заобикалят тези ориентации. Два часа след кацането на „Аполо 11“
    Майкъл Колинс казва по радиото на шега: „Какво ще кажете да ми пратите четвърти кардан за Коледа?“
    (<a href="${ALSJ_GIMBALS}">Apollo Lunar Surface Journal</a>). Кватернионът не се нуждае от четвърти кардан:
    единственото му слабо място е малък опорен компонент при преобразуването, а изборът на най-големия компонент го
    премахва.`,
  )}</p></div>

  <h2 class="subhead" id="e-compare">${L('Two different difficulties', 'Две различни трудности')}</h2>
  <div class="table-wrap"><table class="data data--text">
    <thead><tr><th></th><th>${L('Euler angles', 'Ойлерови ъгли')}</th><th>${L('Quaternion from a matrix', 'Кватернион от матрица')}</th></tr></thead>
    <tbody>
      <tr><th scope="row">${L('Numbers', 'Числа')}</th><td>${L('three angles', 'три ъгъла')}</td><td>${L('four components, one constraint', 'четири компонента, едно ограничение')}</td></tr>
      <tr><th scope="row">${L('Where it fails', 'Къде се проваля')}</th><td>${L('at θ = ±90°, for every method', 'при θ = ±90°, при всеки метод')}</td><td>${L('only if the computed-first component is near 0', 'само ако първият изчислен компонент е близо до 0')}</td></tr>
      <tr><th scope="row">${L('What goes wrong', 'Какво се обърква')}</th><td>${L('ψ and φ merge: the matrix has no unique answer', 'ψ и φ се сливат: матрицата няма единствен отговор')}</td><td>${L('division by a small pivot magnifies rounding', 'делението на малък опорен компонент усилва закръглянето')}</td></tr>
      <tr><th scope="row">${L('Remedy', 'Решение')}</th><td>${L('another sequence moves the lock elsewhere; it cannot remove it', 'друга последователност мести блокирането другаде, но не може да го премахне')}</td><td>${L('choose the largest component: always at least ½', 'избор на най-големия компонент: винаги поне ½')}</td></tr>
    </tbody>
  </table></div>
  <p class="more-math"><a href="./#algorithms">${L(
    '← Back to the main question: which component to compute first',
    '← Обратно към основния въпрос: кой компонент да се изчисли първи',
  )}</a></p>`;
}

function update(animate = false): void {
  const { psi, theta, phi } = angles;
  for (const k of ['psi', 'theta', 'phi'] as const) {
    ($(`#in-${k}`) as HTMLInputElement).value = String(angles[k]);
    $(`#out-${k}`).textContent = `${angles[k]}°`;
  }
  const m = yawPitchRoll(psi * deg, theta * deg, phi * deg).dcm;
  const e = eulerFromDcm(m);
  const rebuilt = yawPitchRoll(e.psi, e.theta, e.phi).dcm;
  $('#euler-matrix').innerHTML = dtex(`C = ${matrixTex(m)}`);

  const row = (sym: string, set: number, got: number) =>
    `<tr><th scope="row">${tex(sym)}</th><td>${set}°</td><td>${fmtNum(got / deg, 2)}°</td></tr>`;
  $('#euler-angles').innerHTML = `
    <h3>${L('Angles read back from C', 'Ъгли, прочетени обратно от C')}</h3>
    <table class="data"><thead><tr><th></th><th>${L('set', 'зададен')}</th><th>${L('read back', 'прочетен')}</th></tr></thead>
    <tbody>${row('\\psi', psi, e.psi)}${row('\\theta', theta, e.theta)}${row('\\phi', phi, e.phi)}</tbody></table>
    <p class="muted">${L('max |C(read back) − C|', 'max |C(прочетени) − C|')} = ${fmtSci(dcmDistance(rebuilt, m))}</p>`;

  const set = selectMax(m[0], m[4], m[8]);
  const q = solveSet(set, m);
  const [pSym, pIdx] = PIVOT[set];
  $('#euler-quat').innerHTML = `
    <h3>${L('The same attitude as a quaternion', 'Същата ориентация като кватернион')}</h3>
    ${dtex(`q = (${q.map((v) => fmtNum(v, 4)).join(',\\ ')})`)}
    <p class="muted">${L(
      `Max value computes ${tex(pSym)} = ${fmtNum(q[pIdx], 4)} first (equation set ${set}). Its largest candidate is never below ½, at this attitude or any other.`,
      `Максималната стойност изчислява първо ${tex(pSym)} = ${fmtNum(q[pIdx], 4)} (набор уравнения ${set}). Най-големият кандидат никога не е под ½, при тази или при всяка друга ориентация.`,
    )}</p>`;

  const cosT = Math.cos(theta * deg);
  const st = $('#euler-status');
  if (e.locked) {
    const comb = theta > 0 ? 'φ − ψ' : 'φ + ψ';
    const val = wrapAngle(((theta > 0 ? phi - psi : phi + psi) * Math.PI) / 180) / deg;
    st.className = 'callout callout--bad';
    st.innerHTML = L(
      `<strong>Gimbal lock.</strong> At θ = ${theta}° the roll axis lines up with the yaw axis, so C depends only on
      ${comb} = ${fmtNum(val, 0)}°. Any ψ and φ with that ${theta > 0 ? 'difference' : 'sum'} give the same matrix: press
      “Turn yaw and roll together” and the matrix and the picture stay where they are. Reading the angles back has to
      pick one: ψ = 0. The quaternion on the right is unaffected.`,
      `<strong>Блокиране на кардана.</strong> При θ = ${theta}° оста на крена съвпада с оста на курса, така че C зависи
      само от ${comb} = ${fmtNum(val, 0)}°. Всички ψ и φ с ${theta > 0 ? 'тази разлика' : 'този сбор'} дават една и съща
      матрица: натиснете „Завърти курса и крена заедно“ и матрицата и картината остават на място. Обратното
      прочитане трябва да избере едно: ψ = 0. Кватернионът вдясно не е засегнат.`,
    );
  } else {
    st.className = 'callout';
    st.innerHTML = L(
      `cos θ = ${fmtNum(cosT, 3)}. The atan2 arguments are scaled by it, so an error ε in C moves ψ and φ by up to about
      ε / cos θ = ${fmtNum(1 / cosT, 3)} ε. Move pitch towards ±90° and watch the factor grow.`,
      `cos θ = ${fmtNum(cosT, 3)}. Аргументите на atan2 са умножени по него, така че грешка ε в C мести ψ и φ с до около
      ε / cos θ = ${fmtNum(1 / cosT, 3)} ε. Придвижете тангажа към ±90° и вижте как множителят расте.`,
    );
  }
  view?.show(m, animate);
}

function render(): void {
  $('#math-body').innerHTML = page();
  view = new AttitudeView($('#euler-canvas') as HTMLCanvasElement);
  update();
}

function renderTitle(): void {
  document.title = L(
    'Euler angles and gimbal lock · Quaternion Conversion Lab',
    'Ойлерови ъгли и блокиране на кардана · Quaternion Conversion Lab',
  );
}

$('#math-body').addEventListener('input', (e) => {
  const t = e.target as HTMLInputElement;
  const k = t.id.replace('in-', '') as keyof typeof angles;
  if (k in angles) {
    angles[k] = Number(t.value);
    update();
  }
});
/** Wrap whole degrees to (−180°, 180°]. */
const wrap = (a: number) => Math.round(wrapAngle(a * deg) / deg);

$('#math-body').addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-euler]');
  if (!b) return;
  if (b.dataset.euler === 'lock') angles.theta = 90;
  else if (b.dataset.euler === 'both') {
    // Keep φ − ψ (pitch ≥ 0) or φ + ψ (pitch < 0) fixed: at the lock the matrix does not change.
    angles.psi = wrap(angles.psi + 30);
    angles.phi = wrap(angles.phi + (angles.theta < 0 ? -30 : 30));
  } else Object.assign(angles, { psi: 30, theta: 20, phi: 10 });
  update(true);
});

applyStatic();
mountLangToggle();
mountThemeToggle(() => update());
renderTitle();
render();
onLangChange(() => {
  renderTitle();
  render();
});
