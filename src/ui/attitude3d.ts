import { selectMax } from '../core/selectors';
import { solveSet } from '../core/equations';
import { isRotation, quatToDcm } from '../core/rotation';
import type { Dcm, Quat } from '../core/types';
import { cssVar } from '../util/dom';

/**
 * A small satellite drawn on a 2D canvas (no 3D library), turned from the reference orientation to the
 * attitude described by the Explorer's matrix.
 *
 * The DCM (Theory, eq. 4) is passive (C r = q⁻¹ r q), so a point fixed on the body is at Cᵀ p in the reference frame.
 * The animation interpolates the quaternion (slerp) from identity to q.
 */

type V3 = [number, number, number];

interface Face {
  pts: V3[];
  color: string;
  twoSided?: boolean;
}

function box(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, color: string): Face[] {
  const v = (sx: number, sy: number, sz: number): V3 => [cx + sx * hx, cy + sy * hy, cz + sz * hz];
  return [
    { pts: [v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), v(1, -1, 1)], color },
    { pts: [v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1)], color },
    { pts: [v(-1, 1, -1), v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1)], color },
    { pts: [v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1)], color },
    { pts: [v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1)], color },
    { pts: [v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), v(1, -1, -1)], color },
  ];
}

const BODY = '#a7afba';
const PANEL = '#3d6fb0';
const DISH = '#d9dde3';

const panel = (y0: number, y1: number): Face => ({
  pts: [
    [-0.22, y0, 0],
    [0.22, y0, 0],
    [0.22, y1, 0],
    [-0.22, y1, 0],
  ],
  color: PANEL,
  twoSided: true,
});

function model(): Face[] {
  return [
    ...box(0, 0, 0, 0.42, 0.3, 0.3, BODY),
    panel(0.34, 1.15),
    panel(-1.15, -0.34),
    ...box(0, 0, 0.4, 0.12, 0.12, 0.1, DISH), // antenna on +z
  ];
}

const FACES = model();

function rotOf(q: Quat): Dcm {
  return quatToDcm(q);
}

/** Cᵀ p: body point → reference frame. */
function apply(C: Dcm, p: V3): V3 {
  return [
    C[0] * p[0] + C[3] * p[1] + C[6] * p[2],
    C[1] * p[0] + C[4] * p[1] + C[7] * p[2],
    C[2] * p[0] + C[5] * p[1] + C[8] * p[2],
  ];
}

function slerp(q: Quat, t: number): Quat {
  // from identity (0,0,0,1) to q, taking the short way
  const s = q[3] < 0 ? -1 : 1;
  const qq = q.map((x) => x * s) as unknown as Quat;
  const cosO = Math.min(1, qq[3]);
  const o = Math.acos(cosO);
  if (o < 1e-6) return qq;
  const a = Math.sin((1 - t) * o) / Math.sin(o),
    b = Math.sin(t * o) / Math.sin(o);
  return [b * qq[0], b * qq[1], b * qq[2], a + b * qq[3]];
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.round(Math.min(255, v * k));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

export class AttitudeView {
  private ctx: CanvasRenderingContext2D;
  private C: Dcm = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  private target: { q: Quat | null; dcm: Dcm } = { q: [0, 0, 0, 1], dcm: this.C };
  private anim = 0;
  private readonly az = (32 * Math.PI) / 180;
  private readonly el = (22 * Math.PI) / 180;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.draw()).observe(canvas);
  }

  /** Show the attitude of matrix m; animate from the reference orientation unless reduced motion is set. */
  show(m: Dcm, animate = true): void {
    cancelAnimationFrame(this.anim);
    const valid = isRotation(m, 1e-6);
    const q = valid ? solveSet(selectMax(m[0], m[4], m[8]), m) : null;
    this.target = { q, dcm: m };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!q || !animate || reduce) {
      this.C = m;
      this.draw();
      return;
    }
    const t0 = performance.now();
    const dur = 900;
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; // ease in-out
      this.C = rotOf(slerp(q, e));
      this.draw();
      if (t < 1) this.anim = requestAnimationFrame(step);
    };
    this.anim = requestAnimationFrame(step);
  }

  replay(): void {
    this.show(this.target.dcm, true);
  }

  private project(p: V3, w: number, h: number, scale: number): { x: number; y: number; depth: number } {
    const { az, el } = this;
    const v: V3 = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
    const r: V3 = [-Math.sin(az), Math.cos(az), 0];
    const u: V3 = [-Math.sin(el) * Math.cos(az), -Math.sin(el) * Math.sin(az), Math.cos(el)];
    const depth = p[0] * v[0] + p[1] * v[1] + p[2] * v[2];
    const f = 6 / (6 - depth);
    return {
      x: w / 2 + scale * f * (p[0] * r[0] + p[1] * r[1] + p[2] * r[2]),
      y: h / 2 - scale * f * (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]),
      depth,
    };
  }

  draw(): void {
    const { canvas, ctx } = this;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const scale = Math.min(w, h) * 0.33;
    const text = cssVar('--text-primary') || '#111';
    const muted = cssVar('--text-secondary') || '#666';
    const font = cssVar('--font-sans') || 'sans-serif';
    const axisColors = [cssVar('--s2'), cssVar('--s3'), cssVar('--s4')];
    const P = (p: V3) => this.project(p, w, h, scale);

    const arrow = (to: V3, color: string, label: string, dashed: boolean, width: number) => {
      const a = P([0, 0, 0]),
        b = P(to);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dashed ? [4, 4] : []);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - 8 * Math.cos(ang - 0.4), b.y - 8 * Math.sin(ang - 0.4));
      ctx.lineTo(b.x - 8 * Math.cos(ang + 0.4), b.y - 8 * Math.sin(ang + 0.4));
      ctx.closePath();
      ctx.fill();
      ctx.font = `600 12px ${font}`;
      ctx.fillStyle = dashed ? muted : text;
      ctx.fillText(label, b.x + 6 * Math.cos(ang) + 2, b.y + 6 * Math.sin(ang) + 4);
      ctx.restore();
    };

    // reference frame, behind everything
    (['X', 'Y', 'Z'] as const).forEach((l, i) => {
      const e: V3 = [0, 0, 0];
      e[i] = 1.3;
      arrow(e, muted, l, true, 1);
    });

    // rotation axis of the target attitude
    const q = this.target.q;
    if (q) {
      const s = Math.hypot(q[0], q[1], q[2]);
      if (s > 1e-9) {
        const ax: V3 = [q[0] / s, q[1] / s, q[2] / s];
        const a = P([-1.6 * ax[0], -1.6 * ax[1], -1.6 * ax[2]]),
          b = P([1.6 * ax[0], 1.6 * ax[1], 1.6 * ax[2]]);
        ctx.save();
        ctx.strokeStyle = muted;
        ctx.globalAlpha = 0.6;
        ctx.setLineDash([1, 4]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // body: painter's algorithm, far faces first
    const light: V3 = [0.45, 0.35, 0.82];
    const faces = FACES.map((f) => {
      const pts = f.pts.map((p) => apply(this.C, p));
      const [a, b, c] = pts;
      const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const nl = Math.hypot(...n) || 1;
      const lambert = (n[0] * light[0] + n[1] * light[1] + n[2] * light[2]) / nl;
      const proj = pts.map(P);
      return { f, proj, depth: proj.reduce((s, p) => s + p.depth, 0) / proj.length, lambert };
    }).sort((a, b) => a.depth - b.depth);
    for (const { f, proj, lambert } of faces) {
      // back-face culling for closed boxes (screen-space winding)
      const area = proj.reduce((s, p, i) => {
        const q2 = proj[(i + 1) % proj.length];
        return s + (p.x * q2.y - q2.x * p.y);
      }, 0);
      if (!f.twoSided && area > 0) continue;
      const k = 0.55 + 0.45 * (f.twoSided ? Math.abs(lambert) : Math.max(0, lambert));
      ctx.beginPath();
      proj.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = shade(f.color, k);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }

    // body frame on top
    (['x', 'y', 'z'] as const).forEach((l, i) => {
      const e: V3 = [0, 0, 0];
      e[i] = 1.15;
      arrow(apply(this.C, e), axisColors[i], l, false, 2);
    });
  }
}
