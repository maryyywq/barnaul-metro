/** Parts shared by the buildings modelled after photographs: arches, domes, columns, letters, statues, clocks, walls cut into bays. */
import * as THREE from 'three';
import { archPts, type P2 } from '../gfx/Builder';
import { M, darkSteel, gold, steel } from '../gfx/materials';
import { panel, DISPLAY } from '../gfx/signs';
import { GROUND as G } from '../world/layout';
import { cloak, figure, type FigureOpt } from '../people/Figure';
import type { StreetCtx } from './Street';

export const stone = () => M('stone', 0x8d9094, { rough: 0.6, snow: 0.9 });

/** Free-standing letters; `post` is how far below them the roof is that carries their frame. */
export function letters(c: StreetCtx, text: string, x: number, y: number, z: number, w: number, h: number, ry: number, color = '#ff4a38', glow = 2.2, post = 0) {
  if (post) c.b.at(x, y, z, ry, () => { const m = darkSteel(), n = Math.max(2, Math.round(w / 3.5)); for (const q of [-0.3, 0.3]) c.b.box(m, 0, q * h, -0.14, w * 0.98, 0.08, 0.08); for (let i = 0; i <= n; i++) c.b.box(m, (i / n - 0.5) * w * 0.96, -(h * 0.2 + post) / 2, -0.2, 0.09, h * 0.8 + post, 0.09); });
  c.add(panel(w, h, Math.min(120, 1900 / w), (g, W, H) => { g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = H * 0.95; g.font = `800 ${s}px ${DISPLAY}`; s *= Math.min(1, (W * 0.98) / g.measureText(text).width); g.font = `800 ${s}px ${DISPLAY}`; g.fillText(text, W / 2, H * 0.54); }, { glow, alpha: true, double: true }), x, y, z, ry);
}
export type V3 = [number, number, number];
export const whitewash = () => M('plaster', 0xf6f2e8, { rough: 0.8, snow: 0.9 });
export const PI2 = Math.PI / 2;
/** Local +z looks at the avenue from the left (-1) or from the right (1) side. */
export const face = (side: number) => (side > 0 ? -PI2 : PI2);

// ---- shared pieces; all draw in the current local frame
/** Arched window with a frame; stands on y, looks at +z. */
export function archWindow(c: StreetCtx, x: number, y: number, z: number, w: number, h: number, frame: THREE.Material, pane: THREE.Material, bars = 1) {
  const { b } = c, ring = (r: number, d: number): P2[] => [[-r, 0], [r, 0], ...archPts(-r, r, h - w / 2, h - w / 2 + r, 12).reverse().map(([p, q]): P2 => [p, q + d])];
  b.shape(frame, ring(w / 2 + 0.16, 0), 0.1, x, y - 0.1, z); b.shape(pane, ring(w / 2, 0), 0.04, x, y, z + 0.09); for (let i = 1; i <= bars; i++) b.box(frame, x - w / 2 + (w * i) / (bars + 1), y + (h - w * 0.15) / 2, z + 0.14, 0.06, h - w * 0.2, 0.03); b.box(frame, x, y + (h - w / 2) * 0.98, z + 0.14, w, 0.06, 0.03);
}
export function cross(c: StreetCtx, x: number, y: number, z: number, h: number) {
  const { b } = c, g = gold(); b.box(g, x, y + h / 2, z, h * 0.06, h, h * 0.06); b.box(g, x, y + h * 0.68, z, h * 0.5, h * 0.06, h * 0.05); b.box(g, x, y + h * 0.84, z, h * 0.26, h * 0.05, h * 0.05); b.box(g, x, y + h * 0.36, z, h * 0.3, h * 0.05, h * 0.05, { rz: 0.42 });
}
/** Onion dome of radius r; returns the height of its tip. */
export function onion(c: StreetCtx, m: THREE.Material, x: number, y: number, z: number, r: number, tall = 1): number {
  c.b.lathe(m, x, y, z, [[r * 0.84, 0], [r * 0.97, r * 0.22], [r, r * 0.45], [r * 0.95, r * 0.72], [r * 0.8, r * 1.0], [r * 0.56, r * 1.26 * tall], [r * 0.3, r * 1.5 * tall], [r * 0.12, r * 1.76 * tall], [r * 0.05, r * 2.0 * tall]], 32); return y + r * 2 * tall;
}
/** Row of columns with an entablature and an optional gable; stands on y, looks at +z. */
export function portico(c: StreetCtx, w: number, h: number, n: number, o: { depth?: number; gable?: number; band?: number; wall?: THREE.Material; fluted?: boolean; r?: number } = {}) {
  const { b } = c, m = whitewash(), d = o.depth ?? 3.2, r = o.r ?? h * 0.055, band = o.band ?? 1.1;
  for (let i = 0; i < 4; i++) b.box(stone(), 0, 0.1 + i * 0.2 - 0.02, d / 2 + (3 - i) * 0.17, w + 1.4 + (3 - i) * 0.34, 0.2, d + 1.6 + (3 - i) * 0.34);
  for (let i = 0; i < n; i++) { const x = -w / 2 + r * 1.4 + ((w - r * 2.8) * i) / (n - 1); b.lathe(m, x, 0.8, d - r, [[r * 1.4, 0], [r * 1.4, r * 0.5], [r, r * 0.8], [r * 0.98, h * 0.4], [r * 0.84, h - r * 1.1], [r * 1.25, h - r * 0.5], [r * 1.35, h]], 20); b.box(m, x, 0.8 + h, d - r, r * 2.9, r * 0.6, r * 2.9); if (o.fluted) for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5; b.tube(m, [x + Math.cos(a) * r, 1.2, d - r + Math.sin(a) * r], [x + Math.cos(a) * r * 0.86, h + 0.3, d - r + Math.sin(a) * r * 0.86], r * 0.12, 4); } }
  const y = 0.9 + h + r * 0.3; b.box(o.wall ?? m, 0, y + band / 2, d / 2 - 0.1, w + 0.3, band, d + 0.4); b.box(m, 0, y + band + 0.1, d / 2, w + 1.0, 0.28, d + 0.9, { bevel: 0.05 });
  if (o.gable) { const g = o.gable; b.shape(m, [[-w / 2 - 0.5, 0], [w / 2 + 0.5, 0], [0, g]], d, 0, y + band + 0.22, -0.2); b.shape(o.wall ?? m, [[-w / 2 + 1.0, 0], [w / 2 - 1.0, 0], [0, g * 0.72]], 0.06, 0, y + band + 0.45, d - 0.2); for (const s of [-1, 1]) b.box(M('metal', 0x7a8288, { snow: 1, rough: 0.7 }), (s * (w / 2 + 0.5)) / 2, y + band + 0.3 + g / 2, d / 2 - 0.1, Math.hypot(w / 2 + 0.6, g) + 0.2, 0.12, d + 0.5, { rz: -s * Math.atan2(g, w / 2 + 0.5) }); }
  return y + band;
}
/** A person in bronze or stone, taken from the passengers of the metro; feet on y, face along ry. */
export function statue(c: StreetCtx, name: string, x: number, y: number, z: number, h: number, m: THREE.Material, ry: number, o: FigureOpt & { cape?: boolean } = {}) {
  for (const g of [figure(name, h, o), o.cape ? cloak(h) : null]) if (g) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; c.add(q, x, y, z, ry); }
}
/** One wall of an outline as a place to build on: x runs along it from 0 to l, z looks outwards. */
export interface Side { l: number; nx: number; nz: number; mx: number; mz: number; on(u: number, d: number): P2; at(u: number, y: number, d: number, fn: () => void): void }
export const sides = (c: StreetCtx, p: P2[]): Side[] => p.map((a, i) => {
  const q = p[(i + 1) % p.length], dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, ry = -Math.atan2(dz, dx), on = (u: number, d: number): P2 => [a[0] + (dx * u) / l + nx * d, a[1] + (dz * u) / l + nz * d];
  return { l, nx, nz, mx: (a[0] + q[0]) / 2, mz: (a[1] + q[1]) / 2, on, at: (u, y, d, fn) => { const [x, z] = on(u, d); c.b.at(x, G + y, z, ry, fn); } };
});
export interface BayLook { /** Windows from below: sill, height, width. */ rows: [number, number, number][]; pier: number; depth?: number; y0: number; y1: number; fill: THREE.Material; post: THREE.Material; pane: THREE.Material; frame: THREE.Material; bars?: [number, number] }
/** Window with a frame and glazing bars in the current frame; (x, y) is the middle of the sill. */
export function sash(c: StreetCtx, x: number, y: number, z: number, w: number, h: number, frame: THREE.Material, pane: THREE.Material, bars: [number, number] = [1, 1]) {
  const { b } = c; b.box(frame, x, y + h / 2, z + 0.04, w + 0.2, h + 0.2, 0.08); b.box(pane, x, y + h / 2, z + 0.08, w, h, 0.05); for (let i = 1; i <= bars[0]; i++) b.box(frame, x - w / 2 + (w * i) / (bars[0] + 1), y + h / 2, z + 0.115, 0.06, h, 0.04); for (let i = 1; i <= bars[1]; i++) b.box(frame, x, y + (bars[1] === 1 ? h * 0.7 : (h * i) / (bars[1] + 1)), z + 0.115, w, 0.055, 0.035); b.box(frame, x, y - 0.12, z + 0.1, w + 0.34, 0.07, 0.24);
}
/** Equal bays between pilasters along x from 0 to l. */
export function bays(c: StreetCtx, l: number, n: number, o: BayLook, skip?: (i: number, row: number) => boolean) {
  const { b } = c, step = l / n, d = o.depth ?? 0.22, y = (o.y0 + o.y1) / 2, h = o.y1 - o.y0; b.box(o.fill, l / 2, y, 0.05, l, h, 0.1);
  for (let i = 0; i <= n; i++) b.box(o.post, Math.max(o.pier / 2, Math.min(l - o.pier / 2, i * step)), y, 0.1 + d / 2, o.pier, h, d);
  for (let i = 0; i < n; i++) o.rows.forEach(([sill, q, w], k) => { if (!skip?.(i, k)) sash(c, (i + 0.5) * step, sill, 0.1, Math.min(w, step - o.pier - 0.24), q, o.frame, o.pane, o.bars); });
}
/** Hipped roof over a rectangle of the current frame. */
export function hipRoof(c: StreetCtx, m: THREE.Material, x0: number, z0: number, x1: number, z1: number, y: number, h: number) {
  const along = x1 - x0 > z1 - z0, k = Math.min(x1 - x0, z1 - z0) / 2, a: V3 = along ? [x0 + k, y + h, (z0 + z1) / 2] : [(x0 + x1) / 2, y + h, z0 + k], e: V3 = along ? [x1 - k, y + h, (z0 + z1) / 2] : [(x0 + x1) / 2, y + h, z1 - k], [p, q, r, s]: V3[] = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]];
  if (along) { c.b.quad(m, p, q, e, a); c.b.quad(m, r, s, a, e); c.b.quad(m, q, r, e, e); c.b.quad(m, s, p, a, a); } else { c.b.quad(m, q, r, a, e); c.b.quad(m, s, p, e, a); c.b.quad(m, p, q, e, e); c.b.quad(m, r, s, a, a); }
}
/** Gabled roof of a house whose front stands on z1: two slopes and nothing else. */
export function gableRoof(c: StreetCtx, m: THREE.Material, x0: number, z0: number, x1: number, z1: number, y: number, h: number) {
  const x = (x0 + x1) / 2; c.b.quad(m, [x0, y, z0], [x0, y, z1], [x, y + h, z1], [x, y + h, z0]); c.b.quad(m, [x1, y, z1], [x1, y, z0], [x, y + h, z0], [x, y + h, z1]);
}
/** Floodlights along every wall of an outline. */
export const washAround = (c: StreetCtx, p: P2[], k = 0.6) => p.forEach((a, i) => { const q = p[(i + 1) % p.length]; if (Math.hypot(q[0] - a[0], q[1] - a[1]) > 2.5) c.wash(a[0], a[1], q[0], q[1], k); });
/** Tall mast with a crown of floodlights, as on station squares and in goods yards. */
export function mast(c: StreetCtx, x: number, z: number, h = 16) {
  const { b } = c; b.cyl(steel(), x, G + h / 2, z, 0.26, 0.13, h, 12); b.cyl(M('concrete', 0x9a968f, { rough: 0.9, snow: 0.8 }), x, G + 0.2, z, 0.55, 0.5, 0.45, 14); b.torus(steel(), x, G + h - 0.35, z, 0.85, 0.05, 24, { rx: PI2 });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283, X = x + Math.cos(a) * 0.95, Z = z + Math.sin(a) * 0.95; b.tube(steel(), [x, G + h - 0.35, z], [X, G + h - 0.35, Z], 0.03, 5); b.at(X, G + h - 0.35, Z, -a + PI2, () => { b.box(darkSteel(), 0, 0, 0.1, 0.52, 0.3, 0.3, { rx: 0.7 }); b.box(c.lampMat, 0, -0.1, 0.24, 0.44, 0.03, 0.24, { rx: 0.7 }); }); c.halo(X, G + h - 0.45, Z, 0xffd9a0, 3); }
  c.light(x, G + h - 0.6, z, 'mast'); c.solid(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 6);
}

/** Bells of a church: the first peal comes soon, the next ones after a minute or two. */
export function bells(c: StreetCtx, x: number, z: number) { let at = -1; c.tick.push((t) => { if (at < 0) at = t + 14; if (t < at) return; at = t + 85 + 60 * Math.abs(Math.sin(t)); c.sound('bell', x, z); }); }

/** Painting over the whole end wall of a house; the wall is given by a point on it, its normal and its size. */
export function mural(c: StreetCtx, x: number, z: number, ry: number, w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void) {
  c.add(panel(w, h, Math.min(48, 1500 / Math.max(w, h)), draw, { rough: 0.9 }), x + Math.sin(ry) * 0.06, G + h / 2 + 0.9, z + Math.cos(ry) * 0.06, ry); c.wash(x + Math.sin(ry) * 1.2 - Math.cos(ry) * w * 0.45, z + Math.cos(ry) * 1.2 + Math.sin(ry) * w * 0.45, x + Math.sin(ry) * 1.2 + Math.cos(ry) * w * 0.45, z + Math.cos(ry) * 1.2 - Math.sin(ry) * w * 0.45, 0.45);
}

/** Open fire: a tongue of flame that always faces the camera. */
const fire = { value: 0 };
export function flame(c: StreetCtx, x: number, y: number, z: number, h: number) {
  const m = new THREE.ShaderMaterial({ uniforms: { t: fire }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 q; void main(){ q = uv; vec4 v = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0); v.x += position.x; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform float t; varying vec2 q; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec2 p = vec2(q.x * 2.0 - 1.0, q.y); float w = n(vec2(p.x * 2.0, p.y * 2.4 - t * 2.4)) * 0.6 + n(vec2(p.x * 4.6, p.y * 5.2 - t * 4.2)) * 0.4 - 0.5; p.x += w * 1.1 * p.y; float half1 = 0.56 * sqrt(p.y + 0.03) * (1.0 - p.y) * 1.7 + 0.001, k = (1.0 - smoothstep(0.25, 1.0, abs(p.x) / half1)) * (1.0 - smoothstep(0.45, 0.98, p.y - w * 0.7)) * smoothstep(0.0, 0.06, p.y);
gl_FragColor = vec4(mix(vec3(1.0, 0.2, 0.03), vec3(1.0, 0.72, 0.28), k * k) * k * 4.0, 1.0); }` });
  m.userData.own = true; const q = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.8, h).translate(0, h / 2, 0), m); q.renderOrder = 6; q.frustumCulled = false; c.add(q, x, y, z); c.tick.push((t) => { fire.value = t; });
}
