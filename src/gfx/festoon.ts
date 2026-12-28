/** Strings of small lights and the New Year tree, for the streets and for the halls. */
import * as THREE from 'three';
import type { Builder, P2 } from './Builder';
import { M, lamp } from './materials';
import { rng } from '../core/math';

export type RGB = [number, number, number];
export const WARM: RGB = [1, 0.66, 0.3], COLD: RGB = [0.55, 0.78, 1], WHITE: RGB = [0.95, 0.97, 1], RED: RGB = [1, 0.18, 0.1], GREEN: RGB = [0.25, 1, 0.42], BLUE: RGB = [0.16, 0.42, 1];

/** Small LEDs of one place, all drawn together. A phase of -1 is a steady light, others twinkle. */
export class Bulbs {
  private p: number[] = []; private c: number[] = []; private k: number[] = [];
  add(x: number, y: number, z: number, col: RGB, phase = -1, size = 1) { this.p.push(x, y, z); this.c.push(...col); this.k.push(phase, size); }
  /** Lights along a line, one every step metres. */
  line(a: [number, number, number], e: [number, number, number], step: number, col: RGB, phase = -1, size = 1) { const n = Math.max(1, Math.round(Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]) / step)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; this.add(a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t, col, phase, size); } }
  /** u: clock t and strength on. */
  build(group: THREE.Object3D, u: { t: { value: number }; on: { value: number } }) {
    if (!this.p.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(this.k, 2));
    const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 col; attribute vec2 k; uniform float t, on; varying vec4 v; void main(){ float tw = k.x < 0.0 ? 1.0 : 0.3 + 0.7 * smoothstep(-0.3, 0.5, sin(t * 1.9 + k.x * 6.2832));
vec4 q = modelViewMatrix * vec4(position, 1.0); float px = k.y * 95.0 / max(0.4, -q.z); gl_PointSize = clamp(px, 2.4, 30.0); v = vec4(col * tw * on, clamp(px / 2.4, 0.12, 1.0)); gl_Position = projectionMatrix * q; }`,
      fragmentShader: 'varying vec4 v; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, core = 1.0 - smoothstep(0.1, 0.36, d), halo = max(0.0, 1.0 - d); gl_FragColor = vec4(mix(v.rgb, vec3(dot(v.rgb, vec3(0.34))), core * 0.45) * (core * 5.0 + halo * halo * 0.8), v.a); }' });
    m.userData.own = true; const q = new THREE.Points(g, m); q.renderOrder = 7; group.add(q); this.p = []; this.c = []; this.k = [];
  }
}

/** New Year tree with a star, toys and strings of lights. */
export function fir(b: Builder, bulbs: Bulbs, x: number, z: number, h: number, y0: number, lights = Math.round(180 + h * 32)) {
  const PI2 = Math.PI / 2, green = M('snow', 0x1b4a2f, { rough: 0.95, snow: 0.1 }), r = rng(31), R = (t: number) => (1 - t) * h * 0.24 + 0.012 * h;
  b.cyl(M('wood', 0x5a4030), x, y0 + h * 0.04, z, h * 0.02, h * 0.018, h * 0.08, 10); const T = 17; for (let i = 0; i < T; i++) { const t = i / T, q = R(t), y = y0 + h * 0.05 + t * h * 0.9, S = 30; // tiers with a ragged edge
    for (let k = 0; k < S; k++) { const a = (k / S) * 6.283 + i * 0.4, a2 = a + 6.283 / S, m = a + 3.1416 / S, e = 0.93 + 0.12 * r(), p = (w: number, d: number, v: number): [number, number, number] => [x + Math.cos(w) * d, y + v, z + Math.sin(w) * d]; b.quad(green, p(m, q * e, -h * 0.012 * r()), p(a, q * 0.86, h * 0.012), p(a, q * 0.3, h * 0.085), p(m, q * 0.3, h * 0.085)); b.quad(green, p(a2, q * 0.86, h * 0.012), p(m, q * e, -h * 0.006), p(m, q * 0.3, h * 0.085), p(a2, q * 0.3, h * 0.085)); } }
  const toy = [0xd9302a, 0xe8b13a, 0x2f6fd0, 0xe9edf0].map((q) => M(null, q, { rough: 0.18, metal: 0.55, env: 1.4 })), n = lights / 2, pal = [WARM, RED, BLUE, GREEN, WHITE], up = (t: number) => y0 + h * (0.065 + t * 0.885);
  for (let i = 0; i < lights; i++) { const t = i / lights, a = t * (lights < 40 ? 19 : 64) + r() * 0.2, q = R(t) * 1.02; bulbs.add(x + Math.cos(a) * q, up(t), z + Math.sin(a) * q, pal[i % 5], r(), h > 8 ? 2 : h < 1 ? 0.28 : 0.8); }
  for (let i = 0; i < n / 3; i++) { const t = (i * 3) / n, a = i * 2.4, q = R(t) * 0.99; b.sphere(toy[i % 4], x + Math.cos(a) * q, up(t) - h * 0.012, z + Math.sin(a) * q, h * (h > 8 ? 0.011 : 0.016), 10); }
  const star: P2[] = Array.from({ length: 10 }, (_, i) => { const a = PI2 + (i * Math.PI) / 5, q = h * (i % 2 ? 0.018 : 0.045); return [Math.cos(a) * q, Math.sin(a) * q]; });
  b.shape(lamp(0xff3322, 4), star, h * 0.011, x - h * 0.005, y0 + h * 1.032, z, { ry: PI2 });
}
