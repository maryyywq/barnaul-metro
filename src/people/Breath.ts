/** Breath in the frosty air: small puffs before the faces nearby and before the player. */
import * as THREE from 'three';
import { GROUND } from '../world/layout';
import type { Person } from './Crowd';

const N = 220;
export class Breath {
  readonly points: THREE.Points;
  private at = new Float32Array(N * 4); private go = new Float32Array(N * 4); private next = 0; private m: THREE.ShaderMaterial; private p = new THREE.Vector3(); private d = new THREE.Vector3();
  constructor() {
    const g = new THREE.BufferGeometry(); this.at.fill(-99); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('at', new THREE.BufferAttribute(this.at, 4)); g.setAttribute('go', new THREE.BufferAttribute(this.go, 4));
    this.m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, h: { value: 900 }, col: { value: new THREE.Color() } }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 at, go; uniform float t, h; varying float a; void main(){ float age = t - at.w; vec3 p = at.xyz + go.xyz * (1.0 - exp(-age * 1.7)) * 0.6 + vec3(age * 0.05, age * age * 0.05 + age * 0.03, 0.0);
vec4 v = viewMatrix * vec4(p, 1.0); a = age < 0.0 || age > 2.4 ? 0.0 : smoothstep(0.0, 0.12, age) * pow(1.0 - age / 2.4, 2.0) * go.w; gl_PointSize = a > 0.0 ? min(260.0, (0.07 + age * 0.17) * h / max(0.15, -v.z)) : 0.0; gl_Position = projectionMatrix * v; }`,
      fragmentShader: 'uniform vec3 col; varying float a; void main(){ vec2 q = gl_PointCoord - 0.5; float d = dot(q, q) * 4.0; gl_FragColor = vec4(col, max(0.0, exp(-d * 3.0) - 0.05) * a); }' });
    this.m.userData.own = true; this.points = new THREE.Points(g, this.m); this.points.frustumCulled = false; this.points.renderOrder = 9;
  }
  private puff(t: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, k: number) { const i = this.next++ % N, j = () => (Math.random() - 0.5) * 0.16; this.at.set([x, y, z, t], i * 4); this.go.set([vx + j(), vy + j(), vz + j(), k], i * 4); }
  /** cold: 0..1, how thick the breath is; col: light on it. */
  update(t: number, dt: number, cam: THREE.PerspectiveCamera, people: Iterable<Person>, cold: number, col: THREE.Color, height: number, walking: boolean) {
    this.points.visible = cold > 0; if (!cold) return; const out = (id: number, every: number) => ((t / every + id * 0.377) % 1) < 0.26 && Math.random() < dt / 0.07, { p, d } = this;
    for (const q of people) { if (q.y < GROUND - 1 || Math.abs(q.x - cam.position.x) > 13 || Math.abs(q.z - cam.position.z) > 13 || !out(q.id, q.pace > 0.3 ? 2.7 : 3.9)) continue; const s = Math.sin(q.ry), c = Math.cos(q.ry), up = (1.52 - q.model.stoop * 0.2 - q.sit * 0.42) * q.scale; this.puff(t, q.x + s * (0.17 + q.model.stoop * 0.5), q.y + q.dy + up, q.z + c * (0.17 + q.model.stoop * 0.5), s * 0.75, -0.1, c * 0.75, 0.3 * cold); }
    if (out(0, walking ? 2.4 : 3.8)) { cam.getWorldDirection(d); p.copy(cam.position).addScaledVector(d, 0.42); this.puff(t, p.x, p.y - 0.24, p.z, d.x * 0.9, d.y * 0.9 - 0.02, d.z * 0.9, 0.045 * cold); }
    this.m.uniforms.t.value = t; this.m.uniforms.h.value = height / (2 * Math.tan((cam.fov * Math.PI) / 360)); this.m.uniforms.col.value.copy(col); this.points.geometry.attributes.at.needsUpdate = true; this.points.geometry.attributes.go.needsUpdate = true;
  }
}
