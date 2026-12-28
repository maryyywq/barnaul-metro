/** First-person controller: walking, running, sitting, riding belts and trains. */
import * as THREE from 'three';
import type { Body, Box, Surface, World } from './Physics';
import { clamp, damp } from './math';

export const EYE = 1.66;
export interface SeatPose { x: number; y: number; z: number; ry: number }

export class Player implements Body {
  x = 0; y = 0; z = 0;
  yaw = 0; pitch = 0;
  seat: SeatPose | null = null;
  locked = false;
  surface: Surface = 'stone';
  onStep: (s: Surface, run: boolean) => void = () => {};
  sensitivity = 1;
  private vy = 0; private eye = 0; private eyeH = EYE; private bob = 0; private bobK = 0; private vx = 0; private vz = 0; private stride = 0;
  readonly keys = new Set<string>();

  look(dx: number, dy: number) {
    const k = 0.0021 * this.sensitivity;
    this.yaw -= dx * k; this.pitch = clamp(this.pitch - dy * k, -1.45, 1.45);
  }
  place(x: number, y: number, z: number, yaw: number) { this.x = x; this.y = this.eye = y; this.z = z; this.yaw = yaw; this.pitch = 0; this.vx = this.vz = this.vy = 0; this.seat = this.chute = null; this.eyeH = EYE; }
  /** Way down an ice slide: points from the top to the end, metres done and speed. */
  private chute: { p: [number, number, number][]; d: number; v: number } | null = null;
  get sliding() { return !!this.chute; }
  /** Sit down on the ice and go; the way starts at the point next to the feet. */
  glide(p: [number, number, number][]) {
    let d = 0, best = 1e9, at = 0; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(b[0] - a[0], b[2] - a[2]), t = clamp(((this.x - a[0]) * (b[0] - a[0]) + (this.z - a[2]) * (b[2] - a[2])) / (h * h), 0, 1), q = Math.hypot(a[0] + (b[0] - a[0]) * t - this.x, a[2] + (b[2] - a[2]) * t - this.z); if (q < best) { best = q; at = d + l * t; } d += l; }
    this.seat = null; this.chute = { p, d: at, v: 1.1 }; this.yaw = Math.atan2(p[0][0] - p[p.length - 1][0], p[0][2] - p[p.length - 1][2]); this.pitch = -0.12;
  }
  private slip(dt: number) {
    const c = this.chute!, { p } = c; let d = c.d, i = 1, l = 0; for (; i < p.length; i++) { const a = p[i - 1], b = p[i]; l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (d <= l) break; d -= l; }
    if (i === p.length) { const e = p[i - 1]; this.x = e[0]; this.y = this.eye = e[1]; this.z = e[2]; this.chute = null; return; }
    const a = p[i - 1], b = p[i], t = d / l, drop = (a[1] - b[1]) / l; c.v = clamp(c.v + (9.8 * (drop - 0.05) - (drop < 0.12 ? 1.35 : 0)) * dt, 0.9, 9); c.d += c.v * dt;
    this.x = a[0] + (b[0] - a[0]) * t; this.y = a[1] + (b[1] - a[1]) * t; this.z = a[2] + (b[2] - a[2]) * t; this.vx = this.vz = this.vy = 0; this.eyeH = damp(this.eyeH, 0.92, 9, dt); this.eye = damp(this.eye, this.y, 24, dt); this.bobK = damp(this.bobK, c.v * 0.05, 8, dt); this.bob += dt * 9; this.surface = 'snow';
  }
  /** Standing on something that carries people. */
  belt = false;
  get moving() { return Math.hypot(this.vx, this.vz) > 0.4; }

  /** only: collide with these boxes alone (inside a moving train). */
  update(dt: number, world: World, only: Box[] | null, frozen: boolean) {
    const k = this.keys, f = frozen ? 0 : (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0), s = frozen ? 0 : (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    if (this.chute) { this.slip(dt); return; }
    if (this.seat) {
      if (f || s) { this.stand(); } else { this.x = this.seat.x; this.z = this.seat.z; this.y = this.seat.y; this.eyeH = damp(this.eyeH, 1.18, 6, dt); this.eye = this.y; this.bobK = damp(this.bobK, 0, 8, dt); return; }
    }
    this.eyeH = damp(this.eyeH, EYE, 7, dt);
    const run = k.has('ShiftLeft') || k.has('ShiftRight'), sp = run ? 6.2 : 3.1, l = Math.hypot(f, s) || 1;
    // yaw 0 looks along -Z, like the three.js camera.
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), tx = ((-sn * f + cs * s) / l) * sp, tz = ((-cs * f - sn * s) / l) * sp, a = f || s ? 11 : 14;
    this.vx = damp(this.vx, tx, a, dt); this.vz = damp(this.vz, tz, a, dt);
    const g0 = world.ground(this.x, this.z, this.y);
    // Move in short steps so that thin walls hold at low frame rates.
    const on = g0 && Math.abs(g0.y - this.y) < 0.1 ? g0.floor : null, bx = on?.axis === 'x', mx = (this.vx + (on && bx ? on.belt : 0)) * dt, mz = (this.vz / (on?.k ?? 1) + (on && !bx ? on.belt : 0)) * dt, n = Math.max(1, Math.ceil(Math.hypot(mx, mz) / 0.12));
    for (let i = 0; i < n; i++) { this.x += mx / n; this.z += mz / n; if (only) resolveOnly(world, only, this); else world.resolve(this, 0.28); }
    const g = world.ground(this.x, this.z, this.y); this.belt = !!g?.floor.belt;
    if (g && this.y - g.y < 0.35) { this.y = g.y; this.vy = 0; this.surface = g.floor.surface; } else if (g) { this.vy -= 15 * dt; this.y = Math.max(g.y, this.y + this.vy * dt); }
    this.eye = damp(this.eye, this.y, 16, dt); if (Math.abs(this.eye - this.y) > 0.8) this.eye = this.y;
    const v = Math.hypot(this.vx, this.vz); this.bobK = damp(this.bobK, Math.min(1, v / 3), 8, dt); this.bob += v * dt * 2.15; this.stride += v * dt;
    if (this.stride > (run ? 1.25 : 0.82)) { this.stride = 0; if (v > 0.6) this.onStep(this.surface, run); }
  }
  stand() { if (!this.seat) return; const s = this.seat; this.seat = null; this.x = s.x + Math.sin(s.ry) * 0.52; this.z = s.z + Math.cos(s.ry) * 0.52; }
  sit(p: SeatPose) { this.seat = p; this.vx = this.vz = 0; this.yaw = p.ry + Math.PI; this.pitch = 0; }

  camera(cam: THREE.PerspectiveCamera, sway: number, t: number) {
    const b = this.bobK; cam.rotation.order = 'YXZ';
    cam.position.set(this.x + Math.cos(this.yaw) * Math.sin(this.bob) * 0.018 * b, this.eye + this.eyeH + Math.sin(this.bob * 2) * 0.022 * b + Math.sin(t * 13.7) * 0.0022 * sway, this.z - Math.sin(this.yaw) * Math.sin(this.bob) * 0.018 * b);
    cam.rotation.set(this.pitch + Math.sin(t * 9.1) * 0.0011 * sway, this.yaw, Math.sin(t * 2.3) * 0.003 * sway + Math.sin(this.bob) * 0.0016 * b);
  }
}
function resolveOnly(w: World, boxes: Box[], p: Body) { const b = w.boxes, d = w.dynamic; w.boxes = boxes; w.dynamic = []; w.resolve(p, 0.28); w.boxes = b; w.dynamic = d; }
