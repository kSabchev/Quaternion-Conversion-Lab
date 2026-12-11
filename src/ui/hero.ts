import { axisAngleToQuat, quatToDcm } from '../core/rotation';
import { selectMax } from '../core/selectors';
import { solveSetIntoF32 } from '../core/stability';
import { attitudeAngle } from '../core/noisy';
import type { Dcm, EquationSet, Quat } from '../core/types';
import { $ } from '../util/dom';
import { L, getLang, onLangChange } from '../i18n';
import { AttitudeView } from './attitude3d';
import { plainAngle, plainScale } from './plain';

/**
 * The hero's demo: one angle slider turns the satellite about x. Two readouts compare the obvious method (always
 * q₄ first) with the safe one (the largest component first), both in 32-bit arithmetic as on a small onboard
 * computer, so the whole argument of the site fits one gesture: near half a turn the obvious method loses accuracy,
 * and at exactly 180° it divides by zero.
 */

const DEG = Math.PI / 180;
const START = 170;
/** Components in display order, with their index in q = (q1, q2, q3, q4) and their equation set. */
const PARTS: { name: string; i: number; set: EquationSet }[] = [
  { name: 'q₄', i: 3, set: 1 },
  { name: 'q₁', i: 0, set: 2 },
  { name: 'q₂', i: 1, set: 3 },
  { name: 'q₃', i: 2, set: 4 },
];

let view: AttitudeView | null = null;
let frame = 0;

function solveF32(set: EquationSet, m: Dcm): Quat {
  const o = [0, 0, 0, 0];
  solveSetIntoF32(set, m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], o);
  return o as unknown as Quat;
}

/** A large ratio to two significant digits, with the language's digit grouping: 470,000 / 470 000. */
const fmtRatio = (x: number) =>
  Number(x.toPrecision(2)).toLocaleString(getLang() === 'bg' ? 'bg-BG' : 'en-US', { maximumFractionDigits: 0 });

const angle = () => Number(($('#demo-angle') as HTMLInputElement).value);

function shell(): string {
  return `
    <div class="card__head">
      <figcaption><h3 id="demo-title">${L('Try it: turn the satellite', 'Опитайте: завъртете спътника')}</h3></figcaption>
    </div>
    <div class="hero-demo__view">
      <canvas id="demo-canvas" class="hero-demo__canvas" role="img" aria-label="${L(
        'Satellite turned about the x axis by the chosen angle',
        'Спътник, завъртян около оста x на избрания ъгъл',
      )}"></canvas>
      <div>
        <div class="hero-demo__bars" id="demo-bars"></div>
        <p class="hero-demo__hint">${L(
          'Bar: the size of each number. The safe rule starts from the longest.',
          'Лента: големината на всяко число. Сигурното правило започва от най-дългата.',
        )}</p>
      </div>
    </div>
    <div class="hero-demo__row">
      <label for="demo-angle">${L('Turn about x', 'Завъртане около x')}: <output id="demo-out"></output></label>
      <span class="hero-demo__jumps">
        ${[90, 179, 179.9, 180].map((a) => `<button type="button" class="btn btn--small btn--ghost" data-demo-angle="${a}">${a}°</button>`).join('')}
      </span>
    </div>
    <input id="demo-angle" class="hero-demo__range" type="range" min="0" max="360" step="0.1" value="${START}" />
    <dl class="hero-demo__out" aria-live="polite">
      <dt>${L('The obvious way', 'Очевидният начин')}<small>${L('always q₄ first', 'винаги първо q₄')}</small></dt>
      <dd><span id="demo-naive"></span><small class="hero-demo__scale" id="demo-naive-scale"></small></dd>
      <dt>${L('The safe way', 'Сигурният начин')}<small>${L('the biggest number first', 'първо най-голямото число')}</small></dt>
      <dd><span id="demo-safe"></span><small class="hero-demo__scale" id="demo-safe-scale"></small></dd>
    </dl>
    <p class="hero-demo__verdict" id="demo-verdict"></p>
    <p class="hero-demo__foot">${L(
      '32-bit arithmetic, as on a small onboard computer. A space telescope has to point to better than a thousandth of a degree.',
      '32-битова аритметика, както на малък бордови компютър. Космическият телескоп трябва да сочи с точност по-добра от хилядна от градуса.',
    )}</p>`;
}

function update(): void {
  frame = 0;
  const a = angle();
  const q = axisAngleToQuat([1, 0, 0], a * DEG);
  const m = quatToDcm(q);
  view?.show(m, false);
  $('#demo-out').textContent = `${a.toFixed(1)}°`;

  const big = selectMax(m[0], m[4], m[8]);
  $('#demo-bars').innerHTML = PARTS.map(({ name, i, set }) => {
    const v = Math.abs(q[i]);
    return `<div class="hero-demo__bar${set === big ? ' is-first' : ''}">
      <span class="hero-demo__name">${name}</span>
      <span class="hero-demo__track"><span class="hero-demo__fill" data-set="${set}" style="width:${(v * 100).toFixed(1)}%"></span></span>
      <span class="hero-demo__tag">${set === big ? L('first', 'първо') : ''}</span>
    </div>`;
  }).join('');

  const naive = solveF32(1, m);
  const failed = !naive.every(Number.isFinite);
  const eNaive = failed ? Infinity : attitudeAngle(naive, q);
  const eSafe = attitudeAngle(solveF32(big, m), q);
  const naiveEl = $('#demo-naive');
  naiveEl.textContent = failed ? L('fails: divides by zero', 'проваля се: дели на нула') : plainAngle(eNaive);
  naiveEl.classList.toggle('bad', failed || eNaive > 1e3 * Math.max(eSafe, 1e-12));
  $('#demo-safe').textContent = plainAngle(eSafe);
  $('#demo-naive-scale').textContent = failed ? '' : plainScale(eNaive);
  $('#demo-safe-scale').textContent = plainScale(eSafe);

  const ratio = eNaive / Math.max(eSafe, 1e-15);
  $('#demo-verdict').innerHTML = failed
    ? L(
        'At exactly half a turn q₄ = 0, so the obvious method divides by zero. The safe rule starts from q₁ instead.',
        'При точно половин оборот q₄ = 0, така че очевидният метод дели на нула. Сигурното правило започва от q₁.',
      )
    : big === 1
      ? L(
          'Here q₄ is at least as large as the others, so both methods start from it. Drag towards 180°.',
          'Тук q₄ е поне колкото другите, така че и двата метода започват от него. Плъзнете към 180°.',
        )
      : ratio > 10
        ? L(
            `Here the obvious method is <strong>${fmtRatio(ratio)} times</strong> less accurate. Drag closer to 180°.`,
            `Тук очевидният метод е <strong>${fmtRatio(ratio)} пъти</strong> по-неточен. Плъзнете по-близо до 180°.`,
          )
        : L(
            'q₁ is now the largest; q₄ is smaller but not yet small, so both are still accurate. Drag towards 180°.',
            'Сега q₁ е най-голямото; q₄ е по-малко, но още не е малко, така че и двата метода са точни. Плъзнете към 180°.',
          );
}

const schedule = () => {
  if (!frame) frame = requestAnimationFrame(update);
};

export function mountHeroDemo(): void {
  const host = document.getElementById('hero-demo');
  if (!host) return;
  const draw = () => {
    const a = (document.getElementById('demo-angle') as HTMLInputElement | null)?.value;
    host.innerHTML = shell();
    if (a) ($('#demo-angle') as HTMLInputElement).value = a;
    view = new AttitudeView($('#demo-canvas') as HTMLCanvasElement);
    update();
  };
  draw();
  onLangChange(draw);
  host.addEventListener('input', (e) => {
    if ((e.target as HTMLElement).id === 'demo-angle') schedule();
  });
  host.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-demo-angle]');
    if (!b) return;
    ($('#demo-angle') as HTMLInputElement).value = b.dataset.demoAngle!;
    update();
  });
}
