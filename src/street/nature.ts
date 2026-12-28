/** Smoke and sky. */
import * as THREE from 'three';

/** Slow smoke column: chimneys and the ship's funnel. */
export function smoke(x: number, y: number, z: number, size: number, height: number, uniforms: { t: { value: number }; col: { value: THREE.Color } }): THREE.Points {
  const n = 70, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([i / n, (i * 0.618) % 1, (i * 0.37) % 1], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, o: { value: new THREE.Vector3(x, y, z) }, s: { value: size }, h: { value: height } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float t, s, h; uniform vec3 o; varying float a; void main(){ float k = fract(position.x + t * 0.035); vec3 w = o + vec3(k * k * h * 0.7 + sin(k * 9.0 + position.y * 6.0) * s * 0.4 * k, k * h, (position.z - 0.5) * s * k * 1.6); a = smoothstep(0.0, 0.05, k) * (1.0 - k) * (1.0 - k); vec4 v = viewMatrix * vec4(w, 1.0); gl_PointSize = min(420.0, s * (0.6 + k * 2.8) * 620.0 / -v.z); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'uniform vec3 col; varying float a; void main(){ vec2 q = gl_PointCoord - 0.5; float d = dot(q, q) * 4.0; gl_FragColor = vec4(col, max(0.0, exp(-d * 3.2) - 0.04) * a * 0.3); }',
  });
  const q = new THREE.Points(g, m); q.frustumCulled = false; q.renderOrder = 6;
  return q;
}

export interface SkyColors { top: number; mid: number; horizon: number; glow: number; stars: number; cloud: number; /** Halo and false suns in frosty air, 0..1. */ frost: number; /** Sunset in the west, shadow of the Earth in the east, 0..1. */ belt: number; /** Falling snow that hides the sky, 0..1. */ veil?: number }
/** Share of the lunar month that has passed: 0 is the new moon, 0.5 the full one. */
export const moonPhase = (d = new Date()) => { const k = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 / 29.530588853) % 1; return k < 0 ? k + 1 : k; };
export class Sky {
  readonly mesh: THREE.Mesh;
  readonly m: THREE.ShaderMaterial;
  constructor() {
    this.m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, stars: { value: 0 }, cloud: { value: new THREE.Color() }, frost: { value: 0 }, belt: { value: 0 }, moon: { value: 0 }, phase: { value: moonPhase() }, t: { value: 0 }, veil: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 top, mid, hor, glow, sun, cloud; uniform float stars, t, frost, belt, moon, phase, veil; varying vec3 d;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 q){ return n(q) * 0.5 + n(q * 2.1 + 7.0) * 0.25 + n(q * 4.3 + 3.0) * 0.125 + n(q * 8.7) * 0.0625 + n(q * 17.3) * 0.031; }
void main(){ vec3 v = normalize(d); float y = max(v.y, 0.0), s = max(dot(v, sun), 0.0), th = acos(min(s, 1.0)), side = dot(normalize(v.xz + 1e-5), normalize(sun.xz + 1e-5));
vec3 c = mix(hor, mid, smoothstep(0.0, 0.2, y)); c = mix(c, top, smoothstep(0.12, 0.8, y));
c += glow * (pow(s, 6.0) * 0.5 + pow(s, 48.0) * 0.6) * exp(-y * 1.8) * (1.0 - belt * 0.4);
if (belt > 0.0) { // orange in the west; in the east the shadow of the Earth with a pink belt over it
  vec3 w = mix(vec3(1.3, 0.42, 0.12), vec3(1.0, 0.68, 0.36), smoothstep(0.0, 0.1, y)); w = mix(w, vec3(0.42, 0.52, 0.62), smoothstep(0.07, 0.28, y)); c = mix(c, w, belt * pow(smoothstep(-0.2, 1.0, side), 1.6) * exp(-y * y * 13.0) * 0.92);
  float e = (1.0 - smoothstep(-0.85, 0.25, side)) * belt; c = mix(c, vec3(0.25, 0.3, 0.46), e * (1.0 - smoothstep(0.02, 0.12, y)) * 0.75); c = mix(c, vec3(0.78, 0.5, 0.58), e * exp(-pow((y - 0.17) / 0.075, 2.0)) * 0.5);
}
// Clouds: long thin streaks high up.
vec2 q = v.xz / (y + 0.14) * vec2(0.9, 1.5) + vec2(t * 0.003, 0.0); q += (vec2(n(q * 0.7), n(q * 0.7 + 9.0)) - 0.5) * 1.6; float f = fb(q), cl = smoothstep(0.46, 0.78, f) * smoothstep(0.02, 0.22, y);
vec3 lit = cloud + glow * pow(s, 3.0) * 0.5 + belt * vec3(0.75, 0.28, 0.16) * pow(smoothstep(-0.3, 1.0, side), 2.0) * exp(-y * 3.0); c = mix(c, lit, cl * 0.7);
if (moon < 0.5) c += (vec3(1.0, 0.86, 0.62) - belt * vec3(0.0, 0.42, 0.5)) * (1.0 - smoothstep(0.0058, 0.0074, th)) * 26.0;
if (frost > 0.0) { // ice crystals: a ring 22 degrees from the sun, two false suns and a pillar
  float up = asin(clamp(v.y, -1.0, 1.0)) - asin(sun.y), ring = smoothstep(0.368, 0.386, th) * exp(-max(th - 0.386, 0.0) * 24.0), dog = exp(-pow(up / 0.03, 2.0)) * smoothstep(0.372, 0.392, th) * exp(-max(th - 0.392, 0.0) * 20.0);
  vec3 rim = mix(vec3(1.0, 0.62, 0.36), vec3(0.8, 0.92, 1.0), smoothstep(0.376, 0.424, th)); c += rim * (ring * 0.1 + dog * 0.8) * frost * (1.0 - cl * 0.5) * step(0.0, v.y);
  c += vec3(1.0, 0.86, 0.64) * exp(-pow((acos(clamp(side, -1.0, 1.0))) / 0.016, 2.0)) * exp(-abs(up) * 7.0) * 0.3 * frost;
}
if (moon > 0.5 && th < 0.2) { const float R = 0.0125; vec3 rt = normalize(cross(sun, vec3(0.0, 1.0, 0.0))), u2 = cross(rt, sun); vec2 k = vec2(dot(v - sun, rt), dot(v - sun, u2)) / R; float r2 = dot(k, k), a = phase * 6.28318;
  c += vec3(0.32, 0.42, 0.62) * exp(-th * 26.0) * 0.32;
  if (r2 < 1.2) { float z = sqrt(max(0.0, 1.0 - r2)), l = clamp(dot(vec3(k, z), vec3(sin(a), 0.0, -cos(a))) * 5.0, 0.0, 1.0), sea = smoothstep(0.42, 0.62, fb(k * 1.6 + 4.0)); c = mix(c, vec3(1.0, 0.98, 0.9) * mix(1.6, 0.95, sea) * (0.02 + l), 1.0 - smoothstep(0.9, 1.04, sqrt(r2))); } }
vec2 g = v.xz / (1.0 + v.y) * 160.0; float st = step(0.9965, h(floor(g))) * (1.0 - smoothstep(0.0, 0.45, length(fract(g) - 0.5))); c += st * stars * (1.0 - cl) * smoothstep(0.05, 0.3, y) * (0.6 + 0.4 * sin(t * 2.0 + h(floor(g)) * 90.0)) * step(0.02, th);
if (veil > 0.0) c = mix(c, hor * (0.86 + 0.28 * fb(v.xz / (y + 0.35) * 1.4 + vec2(t * 0.05, 0.0))), veil * 0.965);
gl_FragColor = vec4(c, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
  }
  set(c: SkyColors, sun: [number, number, number], moon = false) { const u = this.m.uniforms; u.top.value.setHex(c.top); u.mid.value.setHex(c.mid); u.hor.value.setHex(c.horizon); u.glow.value.setHex(c.glow); u.cloud.value.setHex(c.cloud); u.stars.value = c.stars; u.frost.value = c.frost; u.belt.value = c.belt; u.veil.value = c.veil ?? 0; u.moon.value = moon ? 1 : 0; u.sun.value.set(...sun).normalize(); }
}
