/** City pigeons: they peck on the pavement, step out of the way and take off when somebody comes too close. */
import * as THREE from 'three';
import { rng, clamp, smooth } from '../core/math';
import { GROUND as G } from '../world/layout';
import type { P2 } from '../gfx/Builder';

interface Bird { x: number; y: number; z: number; ry: number; pitch: number; tone: number; /** Time left on the spot or on the way. */ t: number; act: 'peck' | 'walk' | 'fly' | 'stand'; from: P2; to: P2; way: number; phase: number }
const paint = (g: THREE.BufferGeometry, color: number, k = 1): THREE.BufferGeometry => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, c = new THREE.Color(color).multiplyScalar(k), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
const join = (list: THREE.BufferGeometry[]): THREE.BufferGeometry => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const o = new Float32Array(list.reduce((s, q) => s + q.attributes[k].array.length, 0)); let at = 0; for (const q of list) { o.set(q.attributes[k].array, at); at += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(o, 3)); } return g; };
const ball = (x: number, y: number, z: number, rx: number, ry: number, rz: number, tilt = 0) => new THREE.SphereGeometry(1, 10, 8).scale(rx, ry, rz).rotateX(tilt).translate(x, y, z);

/** One wing folded out along +x; the other is its mirror image. */
function wing(side: 1 | -1): THREE.BufferGeometry {
  const p = [[0, 0.07], [0.12, 0.075], [0.27, -0.02], [0.24, -0.055], [0.1, -0.075], [0, -0.07]], g: number[] = [], c: number[] = []; for (let i = 1; i < 5; i++) for (const q of side > 0 ? [0, i, i + 1] : [0, i + 1, i]) { g.push(p[q][0] * side, 0, p[q][1]); const dark = q === 2 || q === 3 ? 0.12 : 0.42; c.push(dark, dark * 1.03, dark * 1.1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.computeVertexNormals(); return geo;
}

export class Pigeons {
  readonly group = new THREE.Group();
  private birds: Bird[] = []; private body: THREE.InstancedMesh; private wings: THREE.InstancedMesh[]; private r = rng(91); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private p = new THREE.Vector3(); private s = new THREE.Vector3(1, 1, 1); private calm = 0;
  /** spots: free places on the pavement; startle is called when the flock takes off. */
  constructor(private spots: P2[], n: number, private startle: (x: number, z: number) => void) {
    const { r } = this, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), legs = [-0.02, 0.02].map((x) => paint(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 5).translate(x, 0.03, 0.005), 0xb8503e));
    const g = join([paint(ball(0, 0.105, -0.01, 0.058, 0.06, 0.112, 0.16), 0x7d848f), paint(ball(0, 0.112, -0.03, 0.062, 0.042, 0.088, 0.16), 0x9098a3), paint(ball(0, 0.155, 0.075, 0.034, 0.055, 0.038, -0.35), 0x3f5a57), paint(ball(0, 0.202, 0.098, 0.027, 0.027, 0.031), 0x5a626e), paint(new THREE.ConeGeometry(0.007, 0.026, 5).rotateX(Math.PI / 2).translate(0, 0.199, 0.137), 0x2b2a2c), paint(new THREE.BoxGeometry(0.052, 0.01, 0.1).rotateX(-0.12).translate(0, 0.088, -0.148), 0x5b626d), paint(new THREE.BoxGeometry(0.056, 0.011, 0.024).rotateX(-0.12).translate(0, 0.082, -0.196), 0x202327), ...legs, ...[-0.026, 0.026].map((x) => paint(ball(x, 0.207, 0.107, 0.004, 0.005, 0.005), 0xd8671e))]);
    this.body = new THREE.InstancedMesh(g, mat, n); this.wings = [wing(1), wing(-1)].map((w) => new THREE.InstancedMesh(w, mat, n)); const c = new THREE.Color();
    for (const k of [this.body, ...this.wings]) { k.frustumCulled = false; k.castShadow = true; k.receiveShadow = true; this.group.add(k); }
    const home = spots[Math.floor(r() * spots.length)] ?? [0, 0]; for (let i = 0; i < n; i++) { const [x, z] = this.near(home, 3.2), tone = r(); this.birds.push({ x, y: G, z, ry: r() * 6.283, pitch: 0, tone, t: r() * 4, act: 'peck', from: [x, z], to: [x, z], way: 1, phase: r() * 10 }); c.setScalar(tone > 0.85 ? 0.32 : 0.8 + tone * 0.4); if (tone > 0.72 && tone < 0.85) c.setRGB(1.35, 1.05, 0.9); if (tone < 0.08) c.setScalar(2.1); for (const k of [this.body, ...this.wings]) k.setColorAt(i, c); }
  }
  private near([x, z]: P2, R: number): P2 { const { r } = this; for (let i = 0; i < 14; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, q: P2 = [x + Math.cos(a) * d, z + Math.sin(a) * d]; if (this.spots.some((s) => Math.hypot(s[0] - q[0], s[1] - q[1]) < 0.8)) return q; } return [x, z]; }
  update(t: number, dt: number, px: number, pz: number, run: boolean) {
    const { birds, r } = this; this.group.visible = Math.abs(px - (birds[0]?.x ?? 0)) < 90; if (!this.group.visible) return; this.calm -= dt; const scare = run ? 5 : 2.1;
    if (this.calm <= 0 && birds.some((b) => b.act !== 'fly' && Math.hypot(b.x - px, b.z - pz) < scare)) {
      const far = this.spots.filter((s) => Math.hypot(s[0] - px, s[1] - pz) > 13), goal = far[Math.floor(r() * far.length)]; if (goal) { this.calm = 3; this.startle(px, pz); for (const b of birds) if (Math.hypot(b.x - px, b.z - pz) < 9) { b.act = 'fly'; b.from = [b.x, b.z]; b.to = this.near(goal, 3.2); b.way = -r() * 0.22; b.t = 3.4 + r() * 1.3; } }
    }
    birds.forEach((b, i) => {
      let flap = 0;
      if (b.act === 'fly') {
        b.way += dt / b.t; const k = clamp(b.way, 0, 1), u = smooth(0, 1, k), dx = b.to[0] - b.from[0], dz = b.to[1] - b.from[1], l = Math.hypot(dx, dz) || 1, side = Math.sin(k * Math.PI) * 5 * (b.tone - 0.5); b.x = b.from[0] + dx * u - (dz / l) * side; b.z = b.from[1] + dz * u + (dx / l) * side; b.y = G + Math.sin(k * Math.PI) ** 0.8 * (3.4 + b.tone * 2.4); if (b.way > 0) { b.ry = Math.atan2(dx, dz) + Math.cos(k * Math.PI) * (b.tone - 0.5); b.pitch = k < 0.5 ? -0.5 * (1 - k * 2) : 0.25 * (k * 2 - 1); flap = k < 0.55 ? 1 : k < 0.82 ? 0.25 : 1; }
        if (b.way >= 1) { b.act = 'stand'; b.t = 0.6 + r(); b.y = G; b.pitch = 0; }
      } else {
        b.t -= dt; if (b.t <= 0) { const q = r(); if (q < 0.55) { b.act = 'peck'; b.t = 1.2 + r() * 2.8; } else if (q < 0.85) { b.act = 'walk'; const [x, z] = this.near([b.x, b.z], 1.6), d = Math.hypot(x - b.x, z - b.z); b.from = [b.x, b.z]; b.to = [x, z]; b.ry = Math.atan2(x - b.x, z - b.z); b.t = Math.max(0.3, d / 0.45); b.way = 0; } else { b.act = 'stand'; b.t = 0.8 + r() * 2; b.ry += (r() - 0.5) * 1.6; } }
        if (b.act === 'walk') { b.x += Math.sin(b.ry) * 0.45 * dt; b.z += Math.cos(b.ry) * 0.45 * dt; b.pitch = 0.05 + 0.07 * Math.sin((t + b.phase) * 11); } else if (b.act === 'peck') { const s = Math.sin((t + b.phase) * 5.2); b.pitch = s > 0.1 ? 0.85 * smooth(0.1, 0.8, s) : 0.12; } else b.pitch = 0;
      }
      this.e.set(b.pitch, b.ry, 0); this.q.setFromEuler(this.e); this.p.set(b.x, b.y, b.z); this.m.compose(this.p, this.q, this.s); this.body.setMatrixAt(i, this.m);
      const beat = flap * Math.sin((t + b.phase) * 30) * 0.95; this.wings.forEach((w, j) => { const s = j ? -1 : 1; this.p.set(s * 0.045, 0.135, -0.01).applyQuaternion(this.q).add(new THREE.Vector3(b.x, b.y, b.z)); const f = this.f.set(b.pitch, b.ry, flap ? s * (0.15 + beat) : -s * 1.35), k = flap ? 1 : 0.0001; this.m.compose(this.p, this.w.setFromEuler(f), this.k.set(k, k, k)); w.setMatrixAt(i, this.m); });
    });
    for (const k of [this.body, ...this.wings]) k.instanceMatrix.needsUpdate = true;
  }
  private f = new THREE.Euler(0, 0, 0, 'YXZ'); private w = new THREE.Quaternion(); private k = new THREE.Vector3();
  dispose() { for (const k of [this.body, ...this.wings]) { k.geometry.dispose(); k.dispose(); } (this.body.material as THREE.Material).dispose(); }
}
