/** Winter weather: light snow, hard frost with pillars of light over the lamps, or a blizzard. */
import * as THREE from 'three';
import { rng } from '../core/math';

export type Weather = 'snow' | 'frost' | 'storm';
export const WEATHERS: [Weather, string][] = [['snow', 'Снежок'], ['frost', 'Мороз'], ['storm', 'Метель']];
export interface Air {
  /** Share of the flakes that fall, how fast they do, and the wind, m/s. */
  flakes: number; fall: number; wind: [number, number];
  /** 1 hides the sky behind falling snow; crystal is ice dust that hangs and glitters in still air. */
  veil: number; crystal: number;
  /** Times the usual fog, sunlight and light of the sky. */
  fog: number; sun: number; sky: number;
  /** Strength of the rings around the sun; degrees on the thermometers. */
  halo: number; degrees: number;
}
export const AIR: Record<Weather, Air> = {
  snow: { flakes: 0.55, fall: 1, wind: [0.35, 0.05], veil: 0, crystal: 0, fog: 1, sun: 1, sky: 1, halo: 0.45, degrees: -9 },
  frost: { flakes: 0.2, fall: 0.16, wind: [0.08, 0.02], veil: 0, crystal: 1, fog: 1.25, sun: 1.04, sky: 1, halo: 1.35, degrees: -28 },
  storm: { flakes: 1, fall: 1.7, wind: [5.2, 1.8], veil: 1, crystal: 0, fog: 5, sun: 0.1, sky: 1.35, halo: 0, degrees: -14 },
};
/** Snow that creeps over the ground: amount and way it has come, metres. Shared with the ground. */
export const drift = { value: new THREE.Vector3() };

/** Falling snow around the camera; the wind may change without a jump. */
export class Snowfall {
  readonly points: THREE.Points;
  private m: THREE.ShaderMaterial; private off = new THREE.Vector3(); private air: Air = AIR.snow; private n: number;
  constructor(n = 9000) {
    this.n = n; const p = new Float32Array(n * 3), r = rng(77); for (let i = 0; i < p.length; i++) p[i] = r();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, off: { value: this.off }, cam: { value: new THREE.Vector3() }, col: { value: new THREE.Color(1, 1, 1) }, floorY: { value: 16 }, gust: { value: 0 }, ice: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: `uniform float t, floorY, gust, ice; uniform vec3 cam, off; varying float a;
void main(){ vec3 b = vec3(44.0, 22.0, 44.0); vec3 q = position * b; float s = 0.7 + position.x * 0.9, k = 0.75 + position.y * 0.5;
q += vec3(off.x * k, off.y * s, off.z * k); q.x += sin(t * 0.6 + position.z * 30.0) * 0.6; q.z += cos(t * 0.5 + position.x * 30.0) * 0.6; q.y += sin(t * 2.3 + position.z * 50.0) * 0.35 * gust;
vec3 w = cam + mod(q - cam, b) - b * 0.5; a = smoothstep(floorY, floorY + 0.3, w.y); vec4 v = viewMatrix * vec4(w, 1.0); float d = -v.z; a *= smoothstep(0.3, 1.2, d) * (1.0 - smoothstep(14.0, 23.0, length(w - cam)));
a *= mix(1.0, 0.2 + 2.6 * pow(0.5 + 0.5 * sin(t * (3.0 + position.y * 5.0) + position.z * 90.0), 14.0), ice);
gl_PointSize = clamp((11.0 + position.y * 12.0) / d * mix(1.6, 0.55, ice), 1.4, 16.0); gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform vec3 col; varying float a; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(col, (1.0 - smoothstep(0.1, 0.5, d)) * min(1.0, a * 0.75)); }',
    });
    this.points = new THREE.Points(g, this.m); this.points.frustumCulled = false; this.points.renderOrder = 8; this.set('snow');
  }
  set(w: Weather) { this.air = AIR[w]; this.points.geometry.setDrawRange(0, Math.round(this.n * this.air.flakes)); this.m.uniforms.gust.value = w === 'storm' ? 1 : 0; this.m.uniforms.ice.value = this.air.crystal; }
  update(t: number, dt: number, cam: THREE.Vector3, color: THREE.Color) {
    const { wind, fall, veil } = this.air, u = this.m.uniforms, puff = 1 + veil * (0.35 * Math.sin(t * 0.47) + 0.2 * Math.sin(t * 1.31)); this.off.x = (this.off.x + wind[0] * puff * dt) % 4400; this.off.z = (this.off.z + wind[1] * puff * dt) % 4400; this.off.y = (this.off.y - fall * dt) % 2200;
    drift.value.set(veil * puff, drift.value.y + Math.hypot(...wind) * puff * dt * 1.3, 0); u.t.value = t; u.cam.value.copy(cam); u.col.value.copy(color);
  }
}

export interface Halo { x: number; y: number; z: number; c: THREE.Color; s: number }
/** Pillars of light that ice crystals draw above every lamp in hard frost; the farther the lamp, the clearer. */
export function pillars(halos: Halo[]): THREE.Mesh {
  const list = halos.filter((h) => h.s > 2.4), g = new THREE.InstancedBufferGeometry(); g.instanceCount = list.length;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((h) => [h.x, h.y, h.z])), 3)); g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((h) => [h.c.r, h.c.g, h.c.b])), 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 1 } },
    vertexShader: `attribute vec3 at, tint; varying vec2 q; varying vec3 v; void main(){ q = vec2(position.x * 2.0, position.y); vec4 c = viewMatrix * vec4(at, 1.0); float d = length(c.xyz); vec4 p = viewMatrix * vec4(at + vec3(0.0, position.y * (3.0 + d * 0.3) - 0.2, 0.0), 1.0);
p.x += position.x * (0.35 + d * 0.011); v = tint * smoothstep(9.0, 55.0, d) * (1.0 - smoothstep(170.0, 330.0, d) * 0.6); gl_Position = projectionMatrix * p; }`,
    fragmentShader: 'uniform float k; varying vec2 q; varying vec3 v; void main(){ float e = max(0.0, 1.0 - q.y), s = max(0.0, 1.0 - abs(q.x)); gl_FragColor = vec4(v * k * 0.75 * e * e * s * s * smoothstep(0.0, 0.03, q.y), 1.0); }' });
  m.userData.own = true; const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 7; q.visible = false; return q;
}
