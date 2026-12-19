import { eulerFromDcm } from '../core/euler';
import { axisAngleToQuat, quatNorm, quatToDcm } from '../core/rotation';
import type { Dcm, Quat } from '../core/types';
import { $ } from '../util/dom';
import { L } from '../i18n';
import { AttitudeView } from './attitude3d';

type AxisId = 'x' | 'y' | 'z';
const AXES: Record<AxisId, [number, number, number]> = {
  x: [1, 0, 0],
  y: [0, 1, 0],
  z: [0, 0, 1],
};
const DEG = Math.PI / 180;
const fmt = (n: number, digits = 4) => (Math.abs(n) < 0.00005 ? 0 : n).toFixed(digits);
const vec = (q: Quat) => `(${q.map((v) => fmt(v, 5)).join(', ')})`;

let attitude: AttitudeView | null = null;
let axis: AxisId = 'x';
let angle = 90;

/** Return the canonical representative with q4 >= 0. Both q and -q encode the same physical attitude. */
function canonical(q: Quat): Quat {
  return q[3] < 0 ? q.map((v) => -v) as unknown as Quat : q;
}

function matrixMarkup(m: Dcm): string {
  return [0, 1, 2]
    .map((r) => `<div class="playground__matrix-row">${[0, 1, 2].map((c) => `<span>${fmt(m[r * 3 + c], 4)}</span>`).join('')}</div>`)
    .join('');
}

function shell(): string {
  return `
    <div class="playground">
      <div class="card playground__controls">
        <div>
          <p class="eyebrow">${L('One attitude, four representations', 'Една ориентация, четири представяния')}</p>
          <h3>${L('Build a rotation', 'Задайте завъртане')}</h3>
          <p class="muted">${L('Choose a body axis and change the angle. Every representation below updates from the same unit quaternion.', 'Изберете ос и променете ъгъла. Всички представяния по-долу се обновяват от един и същ единичен кватернион.')}</p>
        </div>
        <label class="playground__field" for="play-axis">
          <span>${L('Rotation axis', 'Ос на завъртане')}</span>
          <select id="play-axis">
            <option value="x">X · (1, 0, 0)</option>
            <option value="y">Y · (0, 1, 0)</option>
            <option value="z">Z · (0, 0, 1)</option>
          </select>
        </label>
        <label class="playground__field" for="play-angle">
          <span>${L('Rotation angle', 'Ъгъл на завъртане')} <output id="play-angle-out">90°</output></span>
          <input id="play-angle" type="range" min="0" max="360" step="1" value="90" />
          <span class="field__scale"><span>0°</span><span>90°</span><span>180°</span><span>270°</span><span>360°</span></span>
        </label>
        <div class="playground__presets" role="group" aria-label="${L('Angle presets', 'Предварително зададени ъгли')}">
          <button type="button" class="btn btn--small btn--ghost" data-play-angle="0">0°</button>
          <button type="button" class="btn btn--small btn--ghost" data-play-angle="90">90°</button>
          <button type="button" class="btn btn--small btn--ghost" data-play-angle="180">180°</button>
          <button type="button" class="btn btn--small btn--ghost" data-play-angle="270">270°</button>
          <button type="button" class="btn btn--small btn--ghost" data-play-angle="360">360°</button>
        </div>
        <div class="callout">
          <strong>${L('Convention used here', 'Използвана конвенция')}</strong>
          <p>${L('Scalar-last quaternion q = (q₁, q₂, q₃, q₄). The displayed DCM is passive: it maps reference-frame coordinates into body-frame coordinates. The active vector rotation uses Cᵀ.', 'Кватернион със скаларна част последна q = (q₁, q₂, q₃, q₄). Показаната матрица е пасивна: преобразува координатите от отправната система към свързаната с тялото. Активното завъртане на вектор използва Cᵀ.')}</p>
        </div>
      </div>
      <div class="playground__visual">
        <figure class="card">
          <div class="card__head"><h3>${L('3D attitude', '3D ориентация')}</h3><span class="muted">${L('Reference axes: X Y Z · Body axes: x y z', 'Отправни оси: X Y Z · Оси на тялото: x y z')}</span></div>
          <canvas id="play-canvas" class="playground__canvas" role="img" aria-label="${L('Three-dimensional satellite attitude for the selected axis and angle', 'Триизмерна ориентация на спътник според избраната ос и ъгъл')}"></canvas>
        </figure>
        <div class="playground__readouts">
          <section class="playground__readout">
            <h3>${L('Quaternion · scalar last', 'Кватернион · скаларна част последна')}</h3>
            <p class="playground__values" id="play-q"></p>
            <p class="playground__foot" id="play-q-norm"></p>
          </section>
          <section class="playground__readout">
            <h3>${L('Euler 3–2–1', 'Ойлерови ъгли 3–2–1')}</h3>
            <p class="playground__values" id="play-euler"></p>
            <p class="playground__foot" id="play-lock"></p>
          </section>
          <section class="playground__readout playground__continuity">
            <h3>${L('Passive direction cosine matrix C', 'Пасивна матрица на косинусите на посоките C')}</h3>
            <div class="playground__matrix" id="play-matrix"></div>
            <p class="playground__foot">${L('Rows are shown in order. C transforms reference coordinates into body coordinates.', 'Редовете са показани по ред. C преобразува координатите от отправната система към координатите на тялото.')}</p>
          </section>
        </div>
      </div>
    </div>
    <section class="card playground__continuity">
      <div class="card__head">
        <div>
          <h3>${L('Quaternion sign continuity', 'Непрекъснатост на знака на кватерниона')}</h3>
          <p class="muted">${L('The physical attitude is unchanged by q → −q. A canonical rule (q₄ ≥ 0) can introduce a jump at 180°. A time series should instead choose the sign closest to the previous sample.', 'Физическата ориентация не се променя при q → −q. Каноничното правило (q₄ ≥ 0) може да създаде скок при 180°. При времеви ред трябва да се избира знакът, който е най-близък до предишната проба.')}</p>
        </div>
      </div>
      <canvas id="play-continuity-chart" class="playground__chart" role="img" aria-label="${L('Comparison of the selected-axis quaternion component with canonical sign and continuous sign across a full turn', 'Сравнение на компонента по избраната ос с каноничен и непрекъснат знак при пълен оборот')}"></canvas>
      <div class="playground__legend"><span><i class="playground__swatch playground__swatch--canonical"></i>${L('Canonical q (q₄ ≥ 0)', 'Каноничен q (q₄ ≥ 0)')}</span><span><i class="playground__swatch playground__swatch--continuous"></i>${L('Sign-continuous q', 'Кватернион с непрекъснат знак')}</span><span id="play-continuity-value"></span></div>
      <p class="playground__foot">${L('The chart follows the selected rotation axis from 0° to 360°. The marker tracks the current angle. The sign-continuous curve is the unwrapped axis-angle sequence; each adjacent pair has a positive dot product.', 'Графиката проследява избраната ос от 0° до 360°. Маркерът показва текущия ъгъл. Непрекъснатата крива е последователността от ъгъл-ос без увиване; скаларното произведение на всяка съседна двойка е положително.')}</p>
    </section>
    <section class="playground__question" aria-labelledby="play-question-title">
      <p id="play-question-title">${L('Predict before moving the slider: at 180° about the x-axis, which component has magnitude 1?', 'Предскажете преди да преместите плъзгача: при 180° около оста x кой компонент има модул 1?')}</p>
      <div class="playground__presets" role="group" aria-label="${L('Choose an answer', 'Изберете отговор')}">
        <button type="button" class="btn btn--small btn--ghost" data-play-answer="q₁">q₁</button>
        <button type="button" class="btn btn--small btn--ghost" data-play-answer="q₂">q₂</button>
        <button type="button" class="btn btn--small btn--ghost" data-play-answer="q₃">q₃</button>
        <button type="button" class="btn btn--small btn--ghost" data-play-answer="q₄">q₄</button>
      </div>
      <p class="playground__feedback" id="play-feedback" aria-live="polite"></p>
    </section>`;
}

function drawContinuity(currentAngle: number): void {
  const canvas = $('#play-continuity-chart') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const pad = { left: 36, right: 12, top: 10, bottom: 24 };
  const x = (deg: number) => pad.left + (deg / 360) * (width - pad.left - pad.right);
  const y = (v: number) => pad.top + ((1 - v) / 2) * (height - pad.top - pad.bottom);
  const style = getComputedStyle(document.documentElement);
  const grid = style.getPropertyValue('--border-strong').trim() || '#888';
  const text = style.getPropertyValue('--text-secondary').trim() || '#666';
  const canonicalColor = style.getPropertyValue('--m-shepperd').trim() || '#e87936';
  const continuousColor = style.getPropertyValue('--accent').trim() || '#1b4fa0';

  ctx.font = '11px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = text;
  [-1, 0, 1].forEach((v) => {
    ctx.strokeStyle = grid;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(pad.left, y(v));
    ctx.lineTo(width - pad.right, y(v));
    ctx.stroke();
    ctx.fillText(v.toFixed(0), pad.left - 8, y(v) + 4);
  });
  [0, 90, 180, 270, 360].forEach((v) => {
    ctx.textAlign = 'center';
    ctx.fillText(`${v}°`, x(v), height - 5);
  });

  const series = (canonicalMode: boolean, color: string) => {
    ctx.beginPath();
    for (let deg = 0; deg <= 360; deg += 2) {
      const q = axisAngleToQuat(AXES[axis], deg * DEG);
      const plotted = canonicalMode ? canonical(q) : q;
      const value = plotted[axis === 'x' ? 0 : axis === 'y' ? 1 : 2];
      if (deg === 0) ctx.moveTo(x(deg), y(value));
      else ctx.lineTo(x(deg), y(value));
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.3;
    ctx.lineJoin = 'round';
    ctx.stroke();
  };
  series(true, canonicalColor);
  series(false, continuousColor);

  const q = axisAngleToQuat(AXES[axis], currentAngle * DEG);
  const value = canonical(q)[axis === 'x' ? 0 : axis === 'y' ? 1 : 2];
  ctx.strokeStyle = text;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(x(currentAngle), pad.top);
  ctx.lineTo(x(currentAngle), height - pad.bottom);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = canonicalColor;
  ctx.beginPath();
  ctx.arc(x(currentAngle), y(value), 4, 0, 2 * Math.PI);
  ctx.fill();

  const raw = q[axis === 'x' ? 0 : axis === 'y' ? 1 : 2];
  $('#play-continuity-value').textContent = L(
    `At ${currentAngle}°: canonical ${fmt(value, 3)}, continuous ${fmt(raw, 3)}`,
    `При ${currentAngle}°: каноничен ${fmt(value, 3)}, непрекъснат ${fmt(raw, 3)}`,
  );
}

function update(): void {
  const q = axisAngleToQuat(AXES[axis], angle * DEG);
  const m = quatToDcm(q);
  const e = eulerFromDcm(m);
  attitude?.show(m, false);

  $('#play-angle-out').textContent = `${angle}°`;
  $('#play-q').textContent = `q = ${vec(q)}`;
  $('#play-q-norm').textContent = L(`‖q‖ = ${fmt(quatNorm(q), 8)} (unit quaternion)`, `‖q‖ = ${fmt(quatNorm(q), 8)} (единичен кватернион)`);
  $('#play-matrix').innerHTML = matrixMarkup(m);
  $('#play-euler').textContent = `ψ yaw = ${fmt(e.psi / DEG, 2)}°\nθ pitch = ${fmt(e.theta / DEG, 2)}°\nφ roll = ${fmt(e.phi / DEG, 2)}°`;
  $('#play-euler').style.whiteSpace = 'pre-line';
  $('#play-lock').textContent = e.locked
    ? L('Gimbal lock: yaw and roll are not separately determined.', 'Блокиране на кардана: курсът и кренът не са определени поотделно.')
    : L('No 3–2–1 gimbal lock at this attitude.', 'Няма блокиране на кардана при тази ориентация.');
  drawContinuity(angle);
}

function render(): void {
  const host = $('#playground-body');
  host.innerHTML = shell();
  ( $('#play-axis') as HTMLSelectElement ).value = axis;
  ( $('#play-angle') as HTMLInputElement ).value = String(angle);
  attitude = new AttitudeView($('#play-canvas') as HTMLCanvasElement);
  update();
}

export function mountPlayground(): void {
  const host = document.getElementById('playground-body');
  if (!host) return;
  render();
  host.addEventListener('input', (event) => {
    const target = event.target as HTMLElement;
    if (target.id === 'play-angle') {
      angle = Number((target as HTMLInputElement).value);
      update();
    }
    if (target.id === 'play-axis') {
      axis = (target as HTMLSelectElement).value as AxisId;
      update();
    }
  });
  host.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const preset = target.closest<HTMLElement>('[data-play-angle]');
    if (preset) {
      angle = Number(preset.dataset.playAngle);
      ($('#play-angle') as HTMLInputElement).value = String(angle);
      update();
      return;
    }
    const answer = target.closest<HTMLElement>('[data-play-answer]');
    if (answer) {
      $('#play-feedback').textContent =
        answer.dataset.playAnswer === 'q₁'
          ? L('Correct. At 180° about x, q = (1, 0, 0, 0): the scalar part q₄ is zero and the x-axis component carries the half-turn.', 'Правилно. При 180° около x, q = (1, 0, 0, 0): скаларната част q₄ е нула, а компонентът по оста x описва половин оборот.')
          : L('Not this time. For a half-turn about x, the quaternion vector part points along x and q₄ = cos(90°) = 0.', 'Не този път. При половин оборот около x векторната част на кватерниона сочи по x, а q₄ = cos(90°) = 0.');
    }
  });
  window.addEventListener('resize', () => drawContinuity(angle), { passive: true });
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!motion.matches) {
    // Redraw the small plot when a user changes browser zoom or moves the window between displays.
    const observer = new ResizeObserver(() => drawContinuity(angle));
    observer.observe(host);
  }
  // The page's language switch replaces static copy; rebuilding this isolated panel keeps all labels translated.
  // Importing the callback here avoids coupling the shared math model to the document frame.
  const languageEvents = document.documentElement;
  const observer = new MutationObserver(() => {
    const currentHost = document.getElementById('playground-body');
    if (currentHost && !currentHost.contains(document.getElementById('play-canvas'))) render();
  });
  observer.observe(languageEvents, { attributes: true, attributeFilter: ['lang'] });
}
