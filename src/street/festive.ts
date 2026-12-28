/** New Year in the city: lights on posts, trees and strings over the road, fireworks far behind the roofs. */
import * as THREE from 'three';
import { archPts, type P2 } from '../gfx/Builder';
import { M } from '../gfx/materials';
import { BLUE, COLD, GREEN, RED, WARM, WHITE, fir, type RGB } from '../gfx/festoon';
import { rng } from '../core/math';
import { GROUND as G } from '../world/layout';
import type { StreetCtx } from './Street';
import type { Spot } from './trees';
import { PI2, letters, stone } from './pieces';
import { wireMat } from './furniture';

export type Motif = 'flake' | 'star' | 'burst';
/** Clock of the lights and how much of them is seen: little by day, all of it at night. */
export const festive = { t: { value: 0 }, on: { value: 1 } };

/** Lit figure on a frame of thin bars; it is seen from both ends of the street. */
function motif(c: StreetCtx, kind: Motif, x: number, y: number, z: number, R: number) {
  const { b, bulbs } = c, m = M('metal', 0xd6dde4, { rough: 0.45, metal: 0.4 });
  const bar = (u0: number, v0: number, u1: number, v1: number, col: RGB, phase = -1) => { b.tube(m, [x + u0 * R, y + v0 * R, z], [x + u1 * R, y + v1 * R, z], 0.012, 4); bulbs.line([x + u0 * R, y + v0 * R, z], [x + u1 * R, y + v1 * R, z], 0.075, col, phase); };
  if (kind === 'flake') for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + PI2, p = (d: number, q: number): P2 => [Math.cos(a) * d - Math.sin(a) * q, Math.sin(a) * d + Math.cos(a) * q]; bar(...p(0.1, 0), ...p(1, 0), COLD); for (const [d, l] of [[0.42, 0.3], [0.7, 0.2]]) for (const s of [-1, 1]) bar(...p(d, 0), ...p(d + l * 0.62, s * l * 0.8), WHITE, 0.15); }
  else if (kind === 'star') { const q = (r: number) => Array.from({ length: 10 }, (_, i): P2 => { const a = PI2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.42 : r; return [Math.cos(a) * k, Math.sin(a) * k]; }); for (const [r, col, f] of [[1, WARM, -1], [0.55, RED, 0.4]] as const) { const p = q(r); p.forEach((v, i) => bar(...v, ...p[(i + 1) % 10], col, f)); } }
  else for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 0.72 : 1, col = i % 2 ? WARM : i % 4 ? RED : WHITE; bar(Math.cos(a) * 0.16, Math.sin(a) * 0.16, Math.cos(a) * r, Math.sin(a) * r, col, i % 2 ? 0.5 : 0); bulbs.add(x + Math.cos(a) * r * R, y + Math.sin(a) * r * R, z, col, -1, 2.4); }
}

/** Curtain of light across the avenue: a cable with threads of different length. */
function curtain(c: StreetCtx, z: number, x0: number, x1: number, y: number, col: RGB) {
  const { b, bulbs, r } = c, n = Math.round(Math.abs(x1 - x0) / 0.55), at = (t: number): [number, number, number] => [x0 + (x1 - x0) * t, y - 0.8 * (1 - (2 * t - 1) ** 2), z];
  for (let i = 0; i < 12; i++) b.tube(wireMat(), at(i / 12), at((i + 1) / 12), 0.012, 4);
  for (let i = 1; i < n; i++) { const [x, h] = at(i / n), l = 0.45 + 0.75 * Math.abs(Math.sin(i * 0.42)) + r() * 0.12; bulbs.line([x, h, z], [x, h - l, z], 0.14, i % 7 ? col : WHITE, i % 3 ? -1 : r()); }
}

/** Lit tree of a square. */
export function newYearTree(c: StreetCtx, x: number, z: number, h: number, y0 = G) {
  fir(c.b, c.bulbs, x, z, h, y0); c.halo(x, y0 + h * 1.03, z, 0xff5030, h * 0.36); c.halo(x, y0 + h * 0.4, z, 0x7a5a2a, h * 1.15); c.ground.lamp(x, z, h * 0.8, 0.3, [1, 0.6, 0.42]); c.solid(x - h * 0.2, z - h * 0.2, x + h * 0.2, z + h * 0.2, 4);
}

/** The year that is about to begin, or the one that has just begun. */
export const newYear = (d = new Date()) => d.getFullYear() + (d.getMonth() > 5 ? 1 : 0);
/** Big figures of the year on a stand of snow, facing the avenue. */
export function yearSign(c: StreetCtx, x: number, z: number, ry: number) {
  c.b.at(x, G, z, ry, () => { c.b.box(stone(), 0, 0.2, 0, 7.4, 0.4, 1.4, { bevel: 0.05 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) c.b.box(M('metal', 0x43484d, { rough: 0.5, metal: 0.8 }), -2.6 + i * 2.6, 0.95, -0.18, 0.06, 1.3, 0.06, { rx: s * 0.02 }); });
  letters(c, String(newYear()), x, G + 1.65, z, 7, 2.5, ry, '#fff0cf', 2.4); c.ground.lamp(x + Math.sin(ry) * 1.6, z + Math.cos(ry) * 1.6, 7, 0.5, [1, 0.8, 0.52]); c.solid(x - (Math.abs(Math.cos(ry)) * 3.7 + 0.7), z - (Math.abs(Math.sin(ry)) * 3.7 + 0.7), x + (Math.abs(Math.cos(ry)) * 3.7 + 0.7), z + (Math.abs(Math.sin(ry)) * 3.7 + 0.7), 3);
}
/** Arches of lights one after another over an alley; ry looks along the way. */
export function lightTunnel(c: StreetCtx, x: number, z: number, ry: number, n: number, step = 2.6) {
  for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * step; lightArch(c, x + Math.sin(ry) * d, z + Math.cos(ry) * d, ry, 5.6, 4.6, i % 2 ? COLD : WARM); }
}
function lightArch(c: StreetCtx, x: number, z: number, ry: number, w: number, h: number, col: RGB) {
  const { b, bulbs } = c, m = M('metal', 0xd6dde4, { rough: 0.45, metal: 0.4 }), cs = Math.cos(ry), sn = Math.sin(ry); for (const d of [-0.35, 0.35]) { const p: P2[] = [[-w / 2, 0], ...archPts(-w / 2, w / 2, h - w / 2, h, 16), [w / 2, 0]], at = ([u, v]: P2, k = d): [number, number, number] => [x + u * cs + k * sn, G + v, z - u * sn + k * cs], out = d * 1.13; for (let i = 1; i < p.length; i++) { b.tube(m, at(p[i - 1]), at(p[i]), 0.025, 6); bulbs.line(at(p[i - 1], out), at(p[i], out), 0.13, i % 4 ? col : WHITE, i % 4 ? -1 : 0.3, 1.25); } }
  for (const s of [-1, 1]) { const X = x + s * (w / 2) * cs, Z = z - s * (w / 2) * sn; c.solid(X - 0.18 - Math.abs(sn) * 0.24, Z - 0.18 - Math.abs(cs) * 0.24, X + 0.18 + Math.abs(sn) * 0.24, Z + 0.18 + Math.abs(cs) * 0.24, 3); }
  c.ground.lamp(x, z, 5, 0.4, [1, 0.76, 0.48]);
}

/** Dresses the avenue: figures on the lamp posts, threads round the trunks, curtains over the road. */
export function dress(c: StreetCtx, kind: Motif, posts: P2[], trees: Spot[]) {
  const { b, bulbs } = c, arm = M('metal', 0x5a6066, { rough: 0.5, metal: 0.6 });
  posts.forEach(([x, z], i) => { if (z < -150 || z > 12 || i % 2 && Math.abs(z + 80) > 60) return; const s = Math.sign(x), X = x + s * 1.02; for (const y of [4.7, 5.6]) b.tube(arm, [x, G + y, z], [X, G + y, z], 0.018, 5); motif(c, kind, X, G + 5.15, z, 0.8); c.halo(X, G + 5.15, z, kind === 'flake' ? 0x5f86c8 : 0xc87a34, 2.6); });
  for (const t of trees) { if (Math.abs(t.x) > 20 || t.z < -140 || t.z > 10 || t.kind === 'bush' || t.kind === 'spruce' || t.kind === 'pine') continue; const thick = (y: number) => 0.006 + (t.kind === 'pruned' ? Math.max(0.156, y < 0.7 ? 0.228 - y * 0.07 : 0.191 - y * 0.018) : t.kind === 'birch' ? 0.182 - y * 0.016 : t.kind === 'poplar' ? 0.335 - y * 0.027 : 0.205 - y * 0.027); for (let i = 0; i < 64; i++) { const y = 0.25 + (i / 64) * 1.95, a = i * 0.62, d = thick(y) * t.s; bulbs.add(t.x + Math.cos(a) * d, G - 0.02 + y * t.s, t.z + Math.sin(a) * d, WARM, i % 9 ? -1 : (i * 0.37) % 1, 0.8); } }
  const pair = (z0: number) => { const f = (s: number) => posts.filter((q) => Math.sign(q[0]) === s).sort((p, q) => Math.abs(p[1] - z0) - Math.abs(q[1] - z0))[0]; const l = f(-1), r = f(1); return l && r && Math.abs(l[1] - r[1]) < 14 ? { l, r } : null; };
  for (const z0 of [-24, -106]) { const p = pair(z0); if (p) curtain(c, (p.l[1] + p.r[1]) / 2, p.l[0], p.r[0], G + 8.6, kind === 'flake' ? COLD : WARM); }
}

/** Salute behind the roofs: at most three shells at a time, drawn as one cloud of sparks. */
export class Fireworks {
  readonly points: THREE.Points; private m: THREE.ShaderMaterial; private next = 7; private left = 0; private slot = 0; private due: { at: number; d: number }[] = []; private r = rng(5);
  constructor() {
    const S = 230, p = new Float32Array(S * 9), k = new Float32Array(S * 9), { r } = this; for (let i = 0; i < S * 3; i++) { const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u); p.set([Math.cos(a) * q, u, Math.sin(a) * q], i * 3); k.set([Math.floor(i / S), 0.55 + 0.45 * Math.sqrt(r()), r()], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 3));
    this.m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, at: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -999, 0, -99)) }, col: { value: [0, 1, 2].map(() => new THREE.Vector3(1, 1, 1)) } }, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 k; uniform float t; uniform vec4 at[3]; uniform vec3 col[3]; varying vec4 v; void main(){ int i = int(k.x + 0.5); vec4 b = i == 0 ? at[0] : i == 1 ? at[1] : at[2]; vec3 c = i == 0 ? col[0] : i == 1 ? col[1] : col[2];
float age = t - b.w; vec3 p = b.xyz; float a = 0.0; if (age > 0.0 && age < 4.0) { p += position * k.y * 34.0 * (1.0 - exp(-age * 1.9)) - vec3(0.0, 1.5 * age * age, 0.0); a = (1.0 - smoothstep(1.1, 3.4, age + k.z * 0.9)) * (age < 1.4 ? 1.0 : 0.45 + 0.55 * step(0.5, fract(t * 9.0 + k.z * 17.0))); c = mix(vec3(1.0, 0.95, 0.85), c, smoothstep(0.0, 0.35, age)); }
else if (age > -1.5 && age <= 0.0) { float q = max(-1.5, age - k.z * 0.16); p.y -= 90.0 * pow(-q / 1.5, 1.7); p.x += sin(k.y * 90.0) * 0.25; a = (1.0 - k.z) * 0.5; c = vec3(1.0, 0.62, 0.3); }
vec4 q = viewMatrix * vec4(p, 1.0); gl_PointSize = clamp(560.0 / -q.z, 2.0, 7.0); v = vec4(c * 3.4, a); gl_Position = projectionMatrix * q; }`,
      fragmentShader: 'varying vec4 v; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(v.rgb * max(0.0, 1.0 - d), v.a); }' });
    this.m.userData.own = true; this.points = new THREE.Points(g, this.m); this.points.frustumCulled = false; this.points.renderOrder = -5; this.points.visible = false;
  }
  /** Calls back with the distance when the sound of a shell arrives. */
  update(t: number, on: boolean, px: number, pz: number, boom: (d: number) => void) {
    this.m.uniforms.t.value = t; this.points.visible = on; this.due = this.due.filter((q) => { if (t < q.at) return true; if (on) boom(q.d); return false; }); if (!on) { this.next = t + 6; return; } if (t < this.next) return; const { r } = this;
    if (!this.left) { this.left = 3 + Math.floor(r() * 5); this.a = r() * 6.283; } const a = this.a + (r() - 0.5) * 0.35, d = 190 + r() * 60, at = this.m.uniforms.at.value[this.slot] as THREE.Vector4; at.set(px + Math.cos(a) * d, G + 82 + r() * 34, pz + Math.sin(a) * d, t + 1.5);
    (this.m.uniforms.col.value[this.slot] as THREE.Vector3).set(...([WARM, RED, GREEN, BLUE, WHITE, [1, 0.3, 0.8]] as RGB[])[Math.floor(r() * 6)]); this.due.push({ at: t + 1.5 + d / 340, d }); this.slot = (this.slot + 1) % 3; this.left--; this.next = t + (this.left ? 1.35 + r() * 0.9 : 26 + r() * 40);
  }
  private a = 0;
}
