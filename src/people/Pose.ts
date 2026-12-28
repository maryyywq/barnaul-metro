/** Skeleton of a passenger: gait, standing, sitting and whatever the hands are busy with. Runs on the CPU, writes bone matrices. */
import { BONES, Bone, PARENT, type Model } from './Model';
import { clamp, damp, lerp, smooth } from '../core/math';

/** What the arms and the head are doing. */
export const enum Act { Free, Phone, Pockets, Cross, Strap, Rail, Touch, Tap, Talk, Sit, Clerk, Guard }

export interface Posed {
  model: Model; scale: number;
  x: number; y: number; z: number; ry: number;
  /** Where the figure is shown relative to its place on the plan. */
  dy: number; dz: number;
  /** Walking speed that the legs show, m/s. */
  pace: number;
  /** 1 while sitting; seat is the height of the seat above the feet. */
  sit: number; seat: number;
  act: Act;
  /** Point to look at in the world, if any. */
  look: { x: number; y: number; z: number } | null;
  /** Where the right hand goes in the world for Rail, Strap, Touch and Tap. */
  reach: { x: number; y: number; z: number } | null;
  talking: boolean; bag: boolean;
  /** Height of the ground under a foot, for stairs. */
  step: ((x: number, z: number) => number) | null;
}

// Joint angles over one stride, degrees, starting when the left heel lands: average adult walk.
const curve = (k: [number, number][]) => {
  const n = k.length - 1, out = new Float32Array(65), at = (i: number): [number, number] => { const w = Math.floor(i / n), q = k[i - w * n]; return [q[0] + w, q[1]]; };
  for (let j = 0; j <= 64; j++) {
    const t = j / 64; let i = 0; while (i < n - 1 && k[i + 1][0] <= t) i++;
    const [t0, a] = at(i), [t1, b] = at(i + 1), p = at(i - 1), q = at(i + 2), h = t1 - t0, u = (t - t0) / h, m0 = ((b - p[1]) / (t1 - p[0])) * h, m1 = ((q[1] - a) / (q[0] - t0)) * h, u2 = u * u, u3 = u2 * u;
    out[j] = ((2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * m1) * (Math.PI / 180);
  }
  return out;
};
const HIP = curve([[0, 27], [0.12, 23], [0.3, 6], [0.5, -11], [0.6, -5], [0.75, 21], [0.87, 31], [1, 27]]);
const KNEE = curve([[0, 5], [0.13, 17], [0.3, 8], [0.42, 6], [0.52, 14], [0.62, 38], [0.72, 60], [0.85, 30], [0.95, 5], [1, 5]]);
/** Pitch of the sole against the ground: toes up is positive. */
const SOLE = curve([[0, 21], [0.07, 5], [0.14, 0], [0.38, 0], [0.5, -20], [0.62, -58], [0.75, -28], [0.88, 10], [1, 21]]);
const sample = (c: Float32Array, t: number) => { const q = (t - Math.floor(t)) * 64, i = Math.floor(q); return c[i] + (c[Math.min(64, i + 1)] - c[i]) * (q - i); };

type Q = Float32Array;
type V = [number, number, number];
const quat = (): Q => new Float32Array([0, 0, 0, 1]);
const euler = (o: Q, x: number, y: number, z: number) => {
  // Yaw, then pitch, then roll.
  const a = Math.cos(x / 2), b = Math.sin(x / 2), c = Math.cos(y / 2), d = Math.sin(y / 2), e = Math.cos(z / 2), f = Math.sin(z / 2);
  o[0] = b * c * e + a * d * f; o[1] = a * d * e - b * c * f; o[2] = a * c * f - b * d * e; o[3] = a * c * e + b * d * f; return o;
};
const mul = (o: Q, a: Q, b: Q) => {
  const [ax, ay, az, aw] = a, [bx, by, bz, bw] = b;
  o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o;
};
const inv = (o: Q, a: Q) => { o[0] = -a[0]; o[1] = -a[1]; o[2] = -a[2]; o[3] = a[3]; return o; };
const turn = (o: V, q: Q, x: number, y: number, z: number) => {
  const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o;
};
/** Move a towards b by k. */
const ease = (a: Q, b: Q, k: number) => {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; let l = 0;
  for (let i = 0; i < 4; i++) { a[i] += (b[i] * s - a[i]) * k; l += a[i] * a[i]; }
  l = 1 / Math.sqrt(l); for (let i = 0; i < 4; i++) a[i] *= l;
};
const cross = (o: V, a: V, b: V) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };
const norm = (a: V) => { const l = 1 / (Math.hypot(a[0], a[1], a[2]) || 1); a[0] *= l; a[1] *= l; a[2] *= l; return a; };
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const c1: V = [0, 0, 0], c2: V = [0, 0, 0];
/** Rotation that carries one pair of perpendicular directions onto another. */
const align = (o: Q, d0: V, h0: V, d: V, h: V) => {
  cross(c1, d0, h0); cross(c2, d, h);
  const m = (i: number, j: number) => d[i] * d0[j] + h[i] * h0[j] + c2[i] * c1[j];
  const a = m(0, 0), b = m(1, 1), c = m(2, 2), t = a + b + c; let s: number;
  if (t > 0) { s = Math.sqrt(t + 1) * 2; o[3] = s / 4; o[0] = (m(2, 1) - m(1, 2)) / s; o[1] = (m(0, 2) - m(2, 0)) / s; o[2] = (m(1, 0) - m(0, 1)) / s; }
  else if (a > b && a > c) { s = Math.sqrt(1 + a - b - c) * 2; o[3] = (m(2, 1) - m(1, 2)) / s; o[0] = s / 4; o[1] = (m(0, 1) + m(1, 0)) / s; o[2] = (m(0, 2) + m(2, 0)) / s; }
  else if (b > c) { s = Math.sqrt(1 + b - a - c) * 2; o[3] = (m(0, 2) - m(2, 0)) / s; o[0] = (m(0, 1) + m(1, 0)) / s; o[1] = s / 4; o[2] = (m(1, 2) + m(2, 1)) / s; }
  else { s = Math.sqrt(1 + c - a - b) * 2; o[3] = (m(1, 0) - m(0, 1)) / s; o[0] = (m(0, 2) + m(2, 0)) / s; o[1] = (m(1, 2) + m(2, 1)) / s; o[2] = s / 4; }
  return o;
};

/** Two-bone limb at rest: lengths, directions, hinge. */
interface Limb { l1: number; l2: number; d1: V; d2: V; h1: V; h2: V }
const limb = (j: Float32Array, a: number, b: number, c: number, hinge: number): Limb => {
  const d = (p: number, q: number): V => [j[q * 3] - j[p * 3], j[q * 3 + 1] - j[p * 3 + 1], j[q * 3 + 2] - j[p * 3 + 2]], d1 = d(a, b), d2 = d(b, c), l1 = Math.hypot(...d1), l2 = Math.hypot(...d2);
  norm(d1); norm(d2); const across = (v: V): V => { const k = v[0] * hinge; return norm([hinge - k * v[0], -k * v[1], -k * v[2]]); };
  return { l1, l2, d1, d2, h1: across(d1), h2: across(d2) };
};
const u: V = [0, 0, 0], e1: V = [0, 0, 0], e2: V = [0, 0, 0], hg: V = [0, 0, 0];
/** Rotations of both bones that bring the end of the limb from s to t, bending towards the pole. */
function solve(L: Limb, s: V, t: V, pole: V, q1: Q, q2: Q) {
  u[0] = t[0] - s[0]; u[1] = t[1] - s[1]; u[2] = t[2] - s[2]; const far = Math.hypot(u[0], u[1], u[2]) || 1e-3, d = clamp(far, Math.abs(L.l1 - L.l2) + 0.02, (L.l1 + L.l2) * 0.9995); norm(u);
  const p = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L.l1 * L.l1 - p * p)), k = dot(pole, u), n: V = norm([pole[0] - k * u[0], pole[1] - k * u[1], pole[2] - k * u[2]]);
  for (let i = 0; i < 3; i++) { e1[i] = (u[i] * p + n[i] * h) / L.l1; e2[i] = (u[i] * (d - p) - n[i] * h) / L.l2; }
  norm(e1); norm(e2); cross(hg, n, u); norm(hg); // the bones turn from the pole side towards the target
  align(q1, L.d1, L.h1, e1, hg); align(q2, L.d2, L.h2, e2, hg);
}

const t1: V = [0, 0, 0], t2: V = [0, 0, 0], q1 = quat(), q2 = quat(), q3 = quat(), q4 = quat(), qi = quat(), qc = quat(), yaw = quat();

export class Rig {
  /** Rotations in the character's own frame and joint positions. */
  private w: Q[] = Array.from({ length: BONES }, quat);
  private p = new Float32Array(BONES * 3);
  /** Arms relative to the chest, eased between activities: upper arm, forearm, hand. */
  private arm = [quat(), quat(), quat(), quat(), quat(), quat()];
  private leg: [Limb, Limb]; private reachL: [Limb, Limb];
  private walk = 0; private sit = 0; private swing: [number, number] = [1, 1];
  private yawH = 0; private pitchH = 0; private lean = 0; private shift = 0; private shiftTo = 0; private shiftIn = 0; private side = 1;
  private t: number; private fresh = true; private wander: [number, number] = [0, 0]; private wanderIn = 0;
  phase: number;
  /** Stable differences between people. */
  private s: number;
  blink = 0; mouth = 0; private blinkIn: number;

  constructor(readonly model: Model, seed: number) {
    const j = model.joints; this.s = seed; this.t = seed * 100; this.phase = seed; this.blinkIn = seed * 4; this.side = seed > 0.5 ? 1 : -1;
    this.leg = [limb(j, Bone.ThighL, Bone.ShinL, Bone.FootL, 1), limb(j, Bone.ThighR, Bone.ShinR, Bone.FootR, 1)];
    this.reachL = [limb(j, Bone.ArmL, Bone.ForeL, Bone.HandL, -1), limb(j, Bone.ArmR, Bone.ForeR, Bone.HandR, -1)];
  }

  /** One arm to a wrist position given in the resting frame of the chest. */
  private hold(i: 0 | 1, x: number, y: number, z: number, pole: V, along: V | null, palm: V | null, k: number) {
    const j = this.model.joints, b = i ? Bone.ArmR : Bone.ArmL, s: V = [j[b * 3], j[b * 3 + 1], j[b * 3 + 2]], h = this.model.hand[i];
    solve(this.reachL[i], s, [x, y, z], pole, q1, q2);
    ease(this.arm[i * 3], q1, k); mul(q3, inv(qi, q1), q2); ease(this.arm[i * 3 + 1], q3, k);
    if (along && palm) {
      norm(along); const d = dot(palm, along), pl: V = norm([palm[0] - d * along[0], palm[1] - d * along[1], palm[2] - d * along[2]]);
      const a0: V = [h.along.x, h.along.y, h.along.z], p0: V = [h.palm.x, h.palm.y, h.palm.z], d0 = dot(a0, p0); for (let n = 0; n < 3; n++) p0[n] -= d0 * a0[n]; norm(p0);
      align(q4, a0, p0, along, pl); mul(q3, inv(qi, q2), q4);
    } else euler(q3, 0, 0, 0);
    ease(this.arm[i * 3 + 2], q3, k); this.swing[i] = Math.max(0, this.swing[i] - k);
  }
  private hang(i: 0 | 1, k: number, bend = 0.2) {
    ease(this.arm[i * 3], euler(q1, 0.04, 0, 0), k); ease(this.arm[i * 3 + 1], euler(q1, -bend, 0, 0), k); ease(this.arm[i * 3 + 2], euler(q1, -0.05, 0, 0), k); this.swing[i] = Math.min(1, this.swing[i] + k);
  }

  /** Advance and write 17 rows of 3x4 matrices. */
  update(o: Posed, dt: number, out: Float32Array, at: number) {
    const M = this.model, j = M.joints, w = this.w, P = this.p, S = o.scale, snap = this.fresh; this.fresh = false;
    const f = (a: number, b: number, k: number) => (snap ? b : damp(a, b, k, dt));
    this.t += dt; const t = this.t, s = this.s;
    this.walk = f(this.walk, clamp(o.pace / 0.55, 0, 1), 7); this.sit = f(this.sit, o.sit, 3.6);
    const wk = this.walk * (1 - this.sit), st = smooth(0, 1, this.sit), pace = Math.max(0.5, o.pace), old = M.stoop;

    // ---- stride
    const amp = clamp(0.5 + 0.42 * pace, 0.55, 1.22) * (1 - old * 0.7), legLen = (this.leg[0].l1 + this.leg[0].l2) * S;
    this.phase = (this.phase + (o.pace * dt) / (1.62 * legLen * amp)) % 1; const ph = this.phase, tau = Math.PI * 2;
    // Standing: the weight goes from leg to leg now and then.
    this.shiftIn -= dt; if (this.shiftIn < 0) { this.shiftIn = 4 + 9 * Math.abs(Math.sin(t * 7.7 + s * 40)); this.side = -this.side; this.shiftTo = this.side * (0.35 + 0.65 * Math.abs(Math.sin(t * 3.1))); }
    this.shift = f(this.shift, this.shiftTo, 1.6); const sh = this.shift * (1 - wk) * (1 - st);

    // ---- torso
    const hy = j[1], breath = Math.sin(t * 1.5) * 0.008;
    const roll = wk * 0.045 * amp * Math.sin(ph * tau + 0.5) + sh * 0.05, twist = -wk * 0.09 * amp * Math.cos(ph * tau);
    const act = o.act, down = act === Act.Phone ? (o.sit ? 0.5 : 0.42) : 0;
    this.lean = f(this.lean, (act === Act.Touch ? 0.13 : act === Act.Clerk ? 0.12 : act === Act.Phone ? 0.05 : 0) + wk * 0.035 * pace + old * 0.42 - o.sit * 0.04, 4);
    euler(w[Bone.Hips], old * 0.25 * (1 - st) - st * 0.12, twist, roll);
    const lean = this.lean + breath;
    mul(w[Bone.Spine], w[Bone.Hips], euler(q1, lean * 0.45 + st * 0.12, -twist * 0.9, -roll * 0.9));
    mul(w[Bone.Chest], w[Bone.Spine], euler(q1, lean * 0.55, -twist * 1.0 + this.yawH * 0.16, -roll * 0.6 - sh * 0.02));

    // ---- head: looks at a point, at the phone or idly around
    this.wanderIn -= dt; if (this.wanderIn < 0) { this.wanderIn = 1.5 + 4 * Math.abs(Math.sin(t * 5.3 + s * 9)); this.wander = [Math.sin(t * 12.9 + s * 78) * (wk > 0.5 ? 0.25 : 0.6), Math.sin(t * 7.1) * 0.07 + 0.03]; }
    let ty = this.wander[0], tp = this.wander[1];
    if (down) { ty = 0.04; tp = down; } else if (o.look) {
      const dx = o.look.x - o.x, dz = o.look.z - o.z, d = Math.hypot(dx, dz) || 1; let a = (Math.atan2(dx, dz) - o.ry) % tau; if (a > Math.PI) a -= tau; if (a < -Math.PI) a += tau;
      ty = Math.abs(a) > 2.1 ? 0 : clamp(a, -1.25, 1.25); tp = clamp(-Math.atan2(o.look.y - (o.y + (hy + 0.62) * S * (1 - 0.25 * o.sit)), d), -0.5, 0.6);
    }
    if (o.talking) { tp += Math.sin(t * 3.7 + s * 5) * 0.05; ty += Math.sin(t * 1.9) * 0.07; }
    this.yawH = f(this.yawH, ty, 4.5); this.pitchH = f(this.pitchH, tp, 4.5);
    const back = -(lean + old * 0.25) * 0.85;
    mul(w[Bone.Neck], w[Bone.Chest], euler(q1, this.pitchH * 0.4 + back * 0.4, this.yawH * 0.34, roll * 0.3));
    mul(w[Bone.Head], w[Bone.Neck], euler(q1, this.pitchH * 0.6 + back * 0.6, this.yawH * 0.5, roll * 0.2 + Math.sin(t * 0.31 + s * 20) * 0.03));

    // ---- legs: ankles from the gait, from the stance and from the seat, then solved back
    const feet: V[] = [[0, 0, 0], [0, 0, 0]], pitch = [0, 0]; let low = 1e9; const seatY = o.seat / S + 0.1;
    for (const i of [0, 1] as const) {
      const T = i ? Bone.ThighR : Bone.ThighL, F = i ? Bone.FootR : Bone.FootL, L = this.leg[i], pp = ph + i * 0.5, k = i ? -1 : 1, ay = j[F * 3 + 1];
      const h = sample(HIP, pp) * amp, kn = sample(KNEE, pp) * lerp(0.7, 1, amp), so = sample(SOLE, pp) * amp;
      const gz = j[T * 3 + 2] + Math.sin(h) * L.l1 - Math.sin(kn - h) * L.l2 + 0.01, gy = j[T * 3 + 1] - Math.cos(h) * L.l1 - Math.cos(kn - h) * L.l2, gx = lerp(j[F * 3], j[T * 3] * 0.55, 0.75);
      const relax = clamp(-sh * k, 0, 1), sx = j[F * 3] + k * (0.015 + 0.03 * s) + k * relax * 0.03, sz = j[F * 3 + 2] + (s - 0.5) * 0.08 * k + relax * 0.07;
      const cz = j[T * 3 + 2] + L.l1 * (0.93 + 0.1 * Math.sin(s * 50 + i * 2)), cx = j[T * 3] * (M.male ? 1.25 : 0.95);
      feet[i] = [lerp(lerp(sx, gx, wk), cx, st), lerp(lerp(ay, gy, wk), ay, st), lerp(lerp(sz, gz, wk), cz, st)]; pitch[i] = so * wk * (1 - st);
      // Lowest point of the sole for this pitch.
      const c = Math.cos(pitch[i]), sn = Math.sin(pitch[i]); low = Math.min(low, feet[i][1] - ay * c - 0.045 * Math.max(0, sn) * 1.0 + Math.min(0, sn) * 0.165);
    }
    // Hips ride at the height that leaves the lower foot on the ground.
    const rise = lerp(-low * wk, 0, st), hx = sh * 0.032, hipY = lerp(hy + rise - Math.abs(sh) * 0.006, seatY, st);
    P[0] = hx; P[1] = hipY; P[2] = j[2];
    const joint = (b: Bone) => { const a = PARENT[b]; turn(t1, w[a], j[b * 3] - j[a * 3], j[b * 3 + 1] - j[a * 3 + 1], j[b * 3 + 2] - j[a * 3 + 2]); P[b * 3] = P[a * 3] + t1[0]; P[b * 3 + 1] = P[a * 3 + 1] + t1[1]; P[b * 3 + 2] = P[a * 3 + 2] + t1[2]; };
    const cy = Math.cos(o.ry), sy = Math.sin(o.ry);
    for (const i of [0, 1] as const) {
      const T = i ? Bone.ThighR : Bone.ThighL, F = i ? Bone.FootR : Bone.FootL, k = i ? -1 : 1; joint(T);
      const g = feet[i]; g[1] += rise * (1 - st);
      if (o.step) { const wx = o.x + (g[0] * cy + g[2] * sy) * S, wz = o.z + (-g[0] * sy + g[2] * cy) * S, up = (o.step(wx, wz) - o.y) / S; g[1] = Math.max(g[1] + Math.min(0, up) * (pitch[i] < -0.05 ? 0.3 : 1), up + j[F * 3 + 1]); }
      const out_ = 0.12 + 0.1 * s; t2[0] = k * (0.1 + 0.25 * st * (M.male ? 1 : 0.2)); t2[1] = 0; t2[2] = 1;
      solve(this.leg[i], [P[T * 3], P[T * 3 + 1], P[T * 3 + 2]], g, t2, w[T], w[T + 1]); joint(T + 1); joint(F);
      euler(w[F], -pitch[i], k * out_ * (1 - wk * 0.6), 0);
    }

    // ---- arms, relative to the chest at rest
    for (const b of [Bone.Spine, Bone.Chest, Bone.Neck, Bone.Head, Bone.ArmL, Bone.ArmR]) joint(b);
    this.arms(o, snap ? 1 : 1 - Math.exp(-6.5 * dt), t);
    for (const i of [0, 1] as const) {
      const A = i ? Bone.ArmR : Bone.ArmL, k = i ? 1 : -1, sw = this.swing[i] * wk * amp * (o.bag && !i ? 0.35 : 1) * (1 - old), c = Math.cos((ph + 0.02) * tau) * k;
      mul(q1, w[Bone.Chest], euler(q2, -(c * 0.36 - 0.03) * sw, 0, 0)); mul(w[A], q1, this.arm[i * 3]);
      mul(q1, w[A], euler(q2, -(0.16 + 0.2 * Math.max(0, c)) * sw, 0, 0)); mul(w[A + 1], q1, this.arm[i * 3 + 1]); joint(A + 1); joint(A + 2);
      if (o.bag && !i && o.sit < 0.5) { ease(w[A + 2], euler(q2, 0, 0, 0), 1); } else mul(w[A + 2], w[A + 1], this.arm[i * 3 + 2]);
    }

    // ---- face
    this.blinkIn -= dt; if (this.blinkIn < 0) this.blinkIn = 1.6 + 4.2 * Math.abs(Math.sin(t * 9.1 + s * 31)); this.blink = this.blinkIn < 0.16 ? Math.sin((this.blinkIn / 0.16) * Math.PI) : 0; this.blink = Math.max(this.blink, down ? 0.4 : 0.13 + 0.12 * s);
    this.mouth = damp(this.mouth, o.talking && Math.sin(t * 1.1 + s * 7) > -0.7 ? Math.max(0, Math.sin(t * 19 + Math.sin(t * 5.3 + s * 9) * 2.4)) * (0.14 + 0.3 * Math.abs(Math.sin(t * 2.3 + s * 4))) : 0, 22, dt);

    // ---- to the world
    euler(yaw, 0, o.ry, 0);
    for (let b = 0; b < BONES; b++) {
      const [x, y, z, q] = mul(qc, yaw, w[b]), r = at + b * 12, X = j[b * 3], Y = j[b * 3 + 1], Z = j[b * 3 + 2], px = P[b * 3] * S, py = P[b * 3 + 1] * S, pz = P[b * 3 + 2] * S;
      const m = [1 - 2 * (y * y + z * z), 2 * (x * y - z * q), 2 * (x * z + y * q), 2 * (x * y + z * q), 1 - 2 * (x * x + z * z), 2 * (y * z - x * q), 2 * (x * z - y * q), 2 * (y * z + x * q), 1 - 2 * (x * x + y * y)], T = [o.x + px * cy + pz * sy, o.y + o.dy + py, o.z + o.dz - px * sy + pz * cy];
      for (let a = 0; a < 3; a++) { const A = m[a * 3] * S, B = m[a * 3 + 1] * S, C = m[a * 3 + 2] * S; out[r + a * 4] = A; out[r + a * 4 + 1] = B; out[r + a * 4 + 2] = C; out[r + a * 4 + 3] = T[a] - A * X - B * Y - C * Z; }
    }
  }

  /** World point in the resting frame of the chest. */
  private toChest(o: Posed, q: { x: number; y: number; z: number }): V {
    const c = Math.cos(o.ry), s = Math.sin(o.ry), dx = q.x - o.x, dz = q.z - o.z, S = o.scale, b = Bone.Chest * 3, j = this.model.joints, r: V = [0, 0, 0];
    turn(r, inv(qi, this.w[Bone.Chest]), (dx * c - dz * s) / S - this.p[b], (q.y - o.y) / S - this.p[b + 1], (dx * s + dz * c) / S - this.p[b + 2]);
    return [r[0] + j[b], r[1] + j[b + 1], r[2] + j[b + 2]];
  }

  private arms(o: Posed, k: number, t: number) {
    const j = this.model.joints, ny = j[Bone.Neck * 3 + 1], cz = j[Bone.Chest * 3 + 2], hy = j[1], sx = Math.abs(j[Bone.ArmL * 3]), H = this.model.height / 1.75, s = this.s, sit = o.sit > 0.5, bag = o.bag && !sit;
    const left = () => { if (bag) this.hang(0, k, 0.1); else if (sit) lap(0); else if (s > 0.55) pocket(0); else this.hang(0, k); };
    const lap = (i: 0 | 1) => { const q = i ? -1 : 1; this.hold(i, q * (0.1 + 0.05 * s), hy + 0.135 * H, cz + 0.27 * H, [q * 0.8, -0.5, -0.5], [-q * 0.35, -0.25, 0.9], [0, -1, -0.2], k); };
    const pocket = (i: 0 | 1) => { const q = i ? -1 : 1; this.hold(i, q * 0.212 * H, hy + 0.125 * H, cz + 0.095 * H, [q * 0.5, -0.1, -1], [-q * 0.5, -0.8, -0.2], [-q * 0.8, 0.3, -0.5], k); };
    switch (o.act) {
      case Act.Phone:
        this.hold(1, -0.07 * H, ny - (sit ? 0.27 : 0.21) * H, cz + 0.29 * H, [-0.6, -1, -0.1], [0.32, 0.72, 0.42], [0.1, 0.5, -0.85], k); left(); break;
      case Act.Pockets: pocket(1); if (bag) this.hang(0, k, 0.1); else pocket(0); break;
      case Act.Cross:
        this.hold(1, 0.035 * H, ny - 0.27 * H, cz + 0.27 * H, [-1, -0.6, 0], [0.9, 0.3, -0.3], [-0.2, -0.2, -1], k);
        if (bag) this.hang(0, k, 0.1); else this.hold(0, -0.02 * H, ny - 0.31 * H, cz + 0.245 * H, [1, -0.6, 0], [-0.9, 0.05, -0.45], [0.3, -0.2, -1], k); break;
      case Act.Strap: { const r = o.reach ? this.toChest(o, o.reach) : ([-sx - 0.02, ny + 0.38 * H, cz + 0.12] as V); this.hold(1, r[0], r[1] - 0.09, r[2], [-1, -0.3, 0.3], [0.1, 1, 0.12], [0.1, -0.1, 1], k); left(); break; }
      case Act.Rail: { const r = o.reach ? this.toChest(o, o.reach) : ([-sx - 0.2, hy + 0.16, cz + 0.2] as V); this.hold(1, r[0], r[1] + 0.045, r[2] - 0.08, [-0.6, -0.4, -1], [0, -0.2, 1], [0, -1, -0.1], k); left(); break; }
      case Act.Touch: { const r = o.reach ? this.toChest(o, o.reach) : ([-0.08, ny - 0.12, cz + 0.45] as V), a = Math.floor(t * 0.9), q = smooth(0, 0.35, t * 0.9 - a), dx = Math.sin(a * 5.1) * 0.09, dy = Math.sin(a * 3.7) * 0.08; this.hold(1, r[0] + dx, r[1] + dy - 0.06, r[2] - 0.17 - 0.05 * (1 - Math.sin(q * Math.PI)), [-0.7, -1, 0], [0.05, 0.35, 0.95], [0.3, -0.85, 0.3], k); left(); break; }
      case Act.Tap: { const r = o.reach ? this.toChest(o, o.reach) : ([-0.45, hy + 0.15, cz + 0.4] as V); this.hold(1, r[0] + 0.02, r[1] + 0.1, r[2] - 0.09, [-0.7, -0.6, -0.4], [0, -0.35, 0.95], [0, -1, -0.2], k * 1.3 > 1 ? 1 : k * 1.3); left(); break; }
      case Act.Talk: {
        const g = o.talking ? 1 : 0, a = Math.sin(t * 2.3 + s * 9) * 0.05 * g, b = Math.sin(t * 3.4) * 0.05 * g;
        if (g && Math.sin(t * 0.7 + s * 30) > -0.3) this.hold(1, -0.17 * H + a, ny - 0.3 * H + b, cz + (0.27 + a * 0.6) * H, [-0.7, -1, -0.3], [0.25 + a * 4, 0.35 + b * 3, 0.9], [0.75, 0.6, 0.1], k * 0.7); else if (s > 0.3) pocket(1); else this.hang(1, k); left(); break;
      }
      case Act.Sit: lap(1); lap(0); break;
      case Act.Clerk: { const b = Math.sin(t * 6 + s) * 0.012 * (Math.sin(t * 0.6) > 0 ? 1 : 0); for (const i of [0, 1] as const) { const q = i ? -1 : 1; this.hold(i, q * 0.13, ny - 0.27 * H + b * q, cz + 0.36 * H, [q, -0.8, -0.2], [-q * 0.25, -0.05, 1], [0, -1, 0], k); } break; }
      case Act.Guard: for (const i of [0, 1] as const) { const q = i ? -1 : 1; this.hold(i, q * 0.05 * H, hy + 0.03 * H + i * 0.02, cz - 0.2 * H, [q, -0.2, -0.9], [-q * 0.7, -0.7, 0], [0, 0.2, -1], k); } break;
      default: if (sit) { lap(1); lap(0); } else { this.hang(1, k); if (bag) this.hang(0, k, 0.1); else this.hang(0, k); }
    }
  }
  /** Direction of the eyes, for whoever wants to know. */
  get gaze() { return this.yawH; }
}
