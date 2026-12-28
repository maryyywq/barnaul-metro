/** Buildings over the metro entrances. Each stands in its own axes: the door is at the origin and looks towards +z. */
import * as THREE from 'three';
import { archPts, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, glass, gold } from '../gfx/materials';
import { DISPLAY, clockFace, logo, mapPoster, panel, textSign } from '../gfx/signs';
import { foliage } from '../world/parts';
import type { SurfaceKind } from '../gfx/textures';
import { GROUND as G } from '../world/layout';
import type { HouseKind, Way } from '../world/ways';
import type { StreetCtx } from './Street';
import { rng } from '../core/math';

const PI2 = Math.PI / 2, SIDES = [-1, 1] as const;
interface House { c: StreetCtx; w: number; L: number; name: string; add(o: THREE.Object3D, x: number, y: number, z: number, ry?: number): void }
const snowy = (m: SurfaceKind | null, col: number, rough = 0.7) => M(m, col, { rough, snow: 0.6 });
const night = () => lamp(0xffe6bc, 2.6);

/** Name of the station over the door. */
function name(h: House, y: number, z: number, o: { bg?: string; fg?: string; w?: number; back?: THREE.Material | null } = {}) {
  const w = o.w ?? Math.min(5.4, h.w * 1.75); h.add(textSign(w, w * 0.11, h.name, { bg: o.bg ?? '#d9372c', fg: o.fg, glow: 1.35, align: 'center', font: DISPLAY }), 0, y, z + 0.03);
  if (o.back !== null) h.c.b.box(o.back ?? M(null, 0xd9372c, { rough: 0.35, snow: 0.8 }), 0, y, z - 0.03, w + 0.2, w * 0.11 + 0.1, 0.1, { bevel: 0.02 });
}
function badge(h: House, x: number, y: number, z: number, d: number, ry = 0) { h.add(panel(d, d, 160, (g, W) => logo(g, W / 2, W / 2, W, '#e0352b'), { glow: 1.9, alpha: true }), x, y, z, ry); }
/** Low kerb around the opening; the door side stays free. */
function kerb(h: House, m: THREE.Material, y = 0.55) { const { b } = h.c; for (const s of SIDES) b.box(m, s * h.w, y / 2 - 0.05, -h.L / 2 + 0.01, 0.24, y + 0.1, h.L); b.box(m, 0, y / 2 - 0.05, -h.L, h.w * 2 + 0.24, y + 0.1, 0.3); }
/** Slope between two gutters seen from the front, closed at both ends. */
function gable(h: House, roof: THREE.Material, wall: THREE.Material, x: number, y: number, top: number, z0: number, z1: number, over = 0.5) {
  const { b } = h.c, t = (top - y) / x, X = x + over, y1 = y - over * t; for (const s of SIDES) { const a: [number, number, number][] = [[0, top, z1], [s * X, y1, z1], [s * X, y1, z0], [0, top, z0]]; if (s > 0) a.reverse(); b.quad(roof, a[0], a[1], a[2], a[3]); const q = a.map(([p, r, k]): [number, number, number] => [p, r - 0.12, k]).reverse(); b.quad(roof, q[0], q[1], q[2], q[3]); b.tube(roof, [0, top - 0.06, z1], [s * X, y1 - 0.06, z1], 0.08, 6); b.tube(roof, [0, top - 0.06, z0], [s * X, y1 - 0.06, z0], 0.08, 6); }
  for (const z of [z1 - over, z0 + over]) b.shape(wall, [[-x, y], [x, y], [0, top - 0.13]], 0.16, 0, 0, z - 0.08);
}

const HOUSES: Record<Exclude<HouseKind, 'dome' | 'court'>, (h: House) => void> = {
  /** Glass pavilion with a tilted red roof. */
  canopy(h) {
    const { b } = h.c, { w, L } = h, H = 3.1, st = steel(), gl = glass(0xb9d6de, 0.2), red = M(null, 0xd9372c, { rough: 0.35, snow: 0.8 }); kerb(h, snowy('stone', 0x8f959a));
    for (const s of SIDES) { b.box(gl, s * w, (H + 0.55) / 2, -L / 2, 0.04, H - 0.55, L); b.box(st, s * w, H, -L / 2 + 0.25, 0.1, 0.14, L + 0.5); } b.box(gl, 0, (H + 0.55) / 2, -L - 0.1, w * 2, H - 0.55, 0.04);
    for (let i = 0; i <= 5; i++) { const z = -L + (L * i) / 5; for (const s of SIDES) b.box(st, s * w, H / 2 + 0.2, z, 0.09, H - 0.4, 0.09); b.box(st, 0, H, z, w * 2, 0.14, 0.09); }
    b.box(red, 0, H + 0.2, -L / 2 + 0.45, w * 2 + 1.0, 0.28, L + 1.9, { bevel: 0.05 }); for (const s of SIDES) b.box(night(), s * (w - 1.2), H + 0.045, -L / 2 + 0.3, 0.14, 0.03, L); name(h, H + 0.72, 0.9);
  },
  /** White pavilion with columns and a pediment. */
  temple(h) {
    const { b } = h.c, { w, L } = h, wh = snowy('plaster', 0xeee6d4), cr = snowy('plaster', 0xe0c998), H = 4.6, st = snowy('granite', 0x8a7f74);
    b.box(st, 0, 0.09, 0.95, w * 2 + 1.6, 0.18, 2.3, { bevel: 0.03 }); for (const s of SIDES) { b.box(cr, s * w, H / 2, -L / 2 + 0.1, 0.34, H, L + 0.2); for (let i = 0; i < 3; i++) { const z = -L + 1.8 + i * (L - 2.6) / 2.2; for (const e of SIDES) { b.box(lamp(0xffe2b0, 0.9), s * w + e * 0.175, 2.6, z, 0.03, 2.2, 1.1); b.box(wh, s * w + e * 0.19, 3.8, z, 0.1, 0.2, 1.5, { bevel: 0.02 }); b.box(wh, s * w + e * 0.2, 1.4, z, 0.14, 0.14, 1.5, { bevel: 0.02 }); b.box(wh, s * w + e * 0.19, 2.6, z, 0.05, 2.2, 0.07); } } }
    b.box(cr, 0, H / 2, -L, w * 2 + 0.3, H, 0.34); for (const x of [-w + 0.1, -1.55, 1.55, w - 0.1]) { b.box(wh, x, 0.34, 1.4, 0.72, 0.32, 0.72, { bevel: 0.03 }); b.lathe(wh, x, 0.5, 1.4, [[0.34, 0], [0.34, 0.1], [0.27, 0.2], [0.24, 3.7], [0.34, 3.9], [0.36, 4.1]], 20); }
    b.box(wh, 0, H + 0.25, -L / 2 + 0.75, w * 2 + 1.1, 0.5, L + 2.6, { bevel: 0.05 }); b.box(wh, 0, H + 0.62, -L / 2 + 0.75, w * 2 + 1.7, 0.24, L + 3.2, { bevel: 0.06 }); gable(h, snowy('metal', 0x5d6d68), wh, w + 0.5, H + 0.74, H + 2.3, -L - 0.6, 2.1, 0.25);
    b.torus(gold(), 0, H + 1.32, 1.96, 0.42, 0.05, 28); b.cyl(gold(), 0, H + 1.32, 1.95, 0.3, 0.3, 0.05, 5, { rx: PI2 }); name(h, H + 0.26, 2.06, { bg: 'rgba(0,0,0,0)', fg: '#8a5a1c', back: null }); for (const x of [-2.4, 0, 2.4]) b.box(night(), x, H - 0.02, 0.2, 0.9, 0.05, 0.3); for (const s of SIDES) { b.box(wh, s * (w - 0.2), H / 2, 0.03, 0.44, H, 0.44); b.sphere(night(), s * (w - 0.2), 2.7, 0.36, 0.17, 14); }
  },
  /** Brick pavilion with arched windows and a steep roof. */
  brick(h) {
    const { b } = h.c, { w, L } = h, br = M('brick', 0xa85a42, { rough: 0.9, snow: 0.35 }), pale = snowy('stone', 0xd9cbb4), H = 3.7, n = Math.max(2, Math.round(L / 2.7));
    for (const s of SIDES) { // side walls pierced by arches
      const hole = (z: number): P2[] => [[z - 0.72, 1.0], ...archPts(z - 0.72, z + 0.72, 2.3, 3.0, 10), [z + 0.72, 1.0]], zs = Array.from({ length: n }, (_, i) => (L * (i + 0.5)) / n); b.shape(br, [[0, -0.2], [L, -0.2], [L, H], [0, H]], 0.36, s * w - 0.18, 0, 0, { ry: PI2 }, zs.map(hole));
      for (const z of zs) { b.box(glass(0xffdfae, 0.35), s * w, 1.98, -z, 0.05, 2.0, 1.44); b.box(M('wood', 0x4a3326), s * w, 1.95, -z, 0.09, 1.95, 0.07); b.box(M('wood', 0x4a3326), s * w, 2.2, -z, 0.09, 0.07, 1.42); for (const e of SIDES) b.box(pale, s * w + e * 0.2, 0.95, -z, 0.14, 0.12, 1.7, { bevel: 0.02 }); } for (let i = 0; i <= n; i++) b.box(br, s * w, H / 2, -(L * i) / n, 0.52, H, 0.5);
      b.box(pale, s * w, H + 0.08, -L / 2, 0.66, 0.2, L + 0.5, { bevel: 0.03 });
    }
    b.shape(br, [[-w, -0.2], [w, -0.2], [w, H], [-w, H]], 0.36, 0, 0, -0.18, {}, [[[-2.1, -0.19], ...archPts(-2.1, 2.1, 2.1, 3.35, 18), [2.1, -0.19]]]); b.box(br, 0, H / 2, -L, w * 2, H, 0.36); const arc = archPts(-2.2, 2.2, 2.1, 3.45, 16); for (let i = 0; i < 16; i++) b.tube(pale, [arc[i][0], arc[i][1], 0.2], [arc[i + 1][0], arc[i + 1][1], 0.2], 0.09, 6); b.box(pale, 0, 3.5, 0.24, 0.34, 0.5, 0.18, { bevel: 0.03 });
    gable(h, snowy('metal', 0x3f5a52), br, w + 0.15, H + 0.15, H + 2.5, -L - 0.7, 0.7, 0.5); b.torus(pale, 0, H + 1.15, 0.26, 0.5, 0.07, 28); badge(h, 0, H + 1.15, 0.3, 0.9); name(h, H + 0.14, 0.37, { bg: '#2c2420', fg: '#ffdf9e', w: 4.6, back: M('wood', 0x2c2420, { rough: 0.6 }) });
    for (const s of SIDES) { b.box(darkSteel(), s * 2.75, 2.75, 0.4, 0.05, 0.05, 0.5); b.cyl(night(), s * 2.75, 2.5, 0.62, 0.1, 0.15, 0.32, 6); b.cyl(darkSteel(), s * 2.75, 2.74, 0.62, 0.21, 0.03, 0.16, 6); } for (let i = 0; i < 3; i++) b.box(night(), 0, H - 0.1, -L * (0.2 + i * 0.3), 1.6, 0.05, 0.2); b.box(M('wood', 0x5a4030), 0, H + 0.05, -L / 2, w * 2, 0.1, L);
  },
  /** White volumes, a round window and a red fin with a clock. */
  modern(h) {
    const { b } = h.c, { w, L } = h, wh = snowy('plaster', 0xe9e8e3), red = snowy('plaster', 0xc23a2b), dk = darkSteel(), gl = glass(0xa9c6cf, 0.24), H = 3.3;
    b.box(wh, -w, H / 2, -L / 2, 0.36, H, L); for (const [z, r] of [[-L * 0.3, 0.8], [-L * 0.55, 0.55], [-L * 0.75, 0.38]]) for (const e of SIDES) { b.cyl(lamp(0xffe6bc, 1.0), -w + e * 0.19, 1.9, z, r, r, 0.03, 30, { rz: PI2 }); b.torus(red, -w + e * 0.2, 1.9, z, r, 0.06, 30, { ry: PI2 }); }
    b.box(gl, w, 1.9, -L / 2, 0.05, 2.7, L); b.box(wh, w, 0.28, -L / 2, 0.3, 0.6, L); for (let i = 0; i <= 6; i++) b.box(dk, w, 1.9, -(L * i) / 6, 0.08, 2.7, 0.08); b.box(wh, 0, H / 2, -L, w * 2 + 0.36, H, 0.36);
    b.box(wh, 0.6, H + 0.22, -L / 2 + 0.9, w * 2 + 2.4, 0.44, L + 2.8, { bevel: 0.04 }); b.box(red, 0.6, H + 0.22, 2.32, w * 2 + 2.42, 0.46, 0.08); b.box(red, -w - 0.55, 4.2, 0.9, 0.5, 8.4, 2.4, { bevel: 0.03 }); for (const e of SIDES) { b.cyl(wh, -w - 0.55 + e * 0.27, 7.2, 0.9, 0.8, 0.8, 0.05, 32, { rz: PI2 }); h.add(clockFace(1.56, '#f4f2ec', '#22262a'), -w - 0.55 + e * 0.31, 7.2, 0.9, e * PI2); }
    badge(h, -w - 0.55, 5.4, 2.13, 1.5); b.cyl(wh, w + 0.9, H / 2, 1.7, 0.16, 0.16, H, 18); name(h, H + 0.85, 2.0, { bg: 'rgba(0,0,0,0)', fg: '#c23a2b', back: null }); for (let i = 0; i < 4; i++) b.box(night(), 0, H - 0.02, 1.4 - i * (L / 4), w * 1.4, 0.04, 0.12);
  },
  /** Workshop hall: steel frames, a saw-tooth roof and a crane beam. */
  hangar(h) {
    const { b } = h.c, { w, L } = h, st = M('metal', 0x49565e, { rough: 0.55, metal: 0.6, snow: 0.5 }), or = M('metal', 0xe07a2c, { rough: 0.5, metal: 0.3, snow: 0.4 }), gl = glass(0xc4dbe0, 0.2), H = 3.6, n = Math.round(L / 2.6); kerb(h, snowy('concrete', 0x8c9092), 0.9);
    for (let i = 0; i <= n; i++) { const z = -(L * i) / n; for (const s of SIDES) { b.box(st, s * w, H / 2, z, 0.12, H, 0.26); b.box(st, s * w, H / 2, z, 0.26, H, 0.05); b.tube(st, [s * w, H - 1, z], [s * (w - 1.1), H, z], 0.05, 6); } b.box(st, 0, H, z, w * 2 + 0.3, 0.14, 0.14); b.box(st, 0, H + 0.62, z, w * 2 + 0.3, 0.1, 0.1); for (let k = 0; k < 8; k++) { const a = -w + (k * w) / 4, c = a + w / 8; b.tube(st, [a, H, z], [c, H + 0.62, z], 0.03, 5); b.tube(st, [c, H + 0.62, z], [a + w / 4, H, z], 0.03, 5); }
      if (i < n) { const d = L / n, a: [number, number, number][] = [[-w - 0.4, H + 0.7, z], [w + 0.4, H + 0.7, z], [w + 0.4, H + 1.9, z - d], [-w - 0.4, H + 1.9, z - d]]; b.quad(M('metal', 0x7d8b92, { rough: 0.6, metal: 0.4, snow: 0.8 }), a[0], a[1], a[2], a[3]); b.quad(M('metal', 0x59646a, { rough: 0.6 }), a[3], a[2], a[1], a[0]); b.box(lamp(0xe8f3ff, 0.8), 0, H + 1.3, z - d + 0.02, w * 2 + 0.7, 1.05, 0.04); b.box(night(), 0, H - 0.1, z, 1.8, 0.07, 0.18); } }
    for (const s of SIDES) b.box(gl, s * w, (H + 0.9) / 2, -L / 2, 0.04, H - 0.9, L); b.box(gl, 0, (H + 0.9) / 2, -L - 0.16, w * 2, H - 0.9, 0.04); for (const s of SIDES) b.box(or, s * (w - 0.5), H - 0.3, 0.3, 0.16, 0.3, 1.2); b.box(or, 0, H + 0.31, 0.7, w * 2 + 0.9, 0.8, 0.3, { bevel: 0.03 }); name(h, H + 0.31, 0.88, { bg: 'rgba(0,0,0,0)', fg: '#ffffff', back: null });
    for (const [x, y, r] of [[-w - 0.1, H + 1.55, 0.62], [-w + 0.86, H + 1.2, 0.38]]) { b.torus(or, x, y, 0.82, r * 0.78, r * 0.2, 28); for (let k = 0; k < 12; k++) { const a = k * 0.5236; b.box(or, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.82, r * 0.24, r * 0.24, r * 0.3, { rz: a }); } }
  },
  /** Glued timber arches with slats and birch trunks. */
  birch(h) {
    const { b } = h.c, { w, L } = h, wood = M('wood', 0xc99a62, { rough: 0.6, snow: 0.35 }), dark = M('wood', 0x8a5f38, { rough: 0.65, snow: 0.35 }), gl = glass(0xcfe3d8, 0.16), arc = (R: number, k: number): P2 => { const a = Math.PI * k; return [-Math.cos(a) * R, 0.1 + Math.sin(a) * (R + 0.75)]; }; kerb(h, snowy('stone', 0x9aa08f));
    const n = Math.round(L / 1.35); for (let i = 0; i <= n + 1; i++) { const z = 1.3 - ((L + 1.3) * i) / (n + 1), R = w + 0.25 + (i ? 0 : 0.35); for (let k = 0; k < 16; k++) { const [ax, ay] = arc(R, k / 16), [cx, cy] = arc(R, (k + 1) / 16); b.box(wood, (ax + cx) / 2, (ay + cy) / 2, z, Math.hypot(cx - ax, cy - ay) + 0.04, 0.24, 0.15, { rz: Math.atan2(cy - ay, cx - ax) }); } }
    for (let k = 1; k < 16; k++) { const [x, y] = arc(w + 0.4, k / 16); if (k % 2) b.box(dark, x, y, -L / 2 + 0.65, 0.12, 0.07, L + 1.9, { rz: Math.atan2(y, x) + PI2 }); else { const [x2, y2] = arc(w + 0.42, (k - 0.5) / 16); b.box(wood, x2, y2, -L / 2 + 0.65, 0.09, 0.05, L + 1.9, { rz: Math.atan2(y2, x2) + PI2 }); } }
    b.sweep(gl, Array.from({ length: 17 }, (_, k) => arc(w + 0.14, k / 16)), -L, 0.9, { smooth: true }); b.sweep(gl, Array.from({ length: 17 }, (_, k) => arc(w + 0.16, 1 - k / 16)), -L, 0.9, { smooth: true }); b.shape(gl, Array.from({ length: 17 }, (_, k) => arc(w, 1 - k / 16)), 0.04, 0, 0, -L); const trunk = M('plaster', 0xf0eee6, { rough: 0.85 }); for (const x of [-w - 0.7, -w - 1.2, w + 0.7, w + 1.15]) b.cyl(trunk, x, 2.2, 1.1 + Math.abs(x) * 0.12 - 0.4, 0.09, 0.07, 4.4, 10);
    b.box(dark, 0, 2.95, 1.05, 4.9, 0.62, 0.14, { bevel: 0.03 }); name(h, 2.95, 1.13, { bg: 'rgba(0,0,0,0)', fg: '#fff3dc', w: 4.5, back: null }); for (let i = 0; i < 4; i++) { const z = -0.6 - i * (L / 4); b.sphere(night(), 0, 3.35, z, 0.16, 14); b.tube(darkSteel(), [0, 3.5, z], [0, w + 1.0, z], 0.012, 6); }
  },
  /** Log house with carved boards, shutters and a smoking chimney. */
  izba(h) {
    const { b } = h.c, { w, L } = h, log = M('wood', 0x8a5f3c, { rough: 0.85, snow: 0.25 }), wh = snowy('plaster', 0xf2efe6), blue = M('wood', 0x2f7fa8, { rough: 0.6, snow: 0.3 }), H = 3.3;
    const logs = (x0: number, x1: number, z: number, along: boolean, from = 0, to = 12) => { for (let i = from; i < to; i++) { const y = 0.14 + i * 0.27; if (along) b.cyl(log, z, y, (x0 + x1) / 2, 0.15, 0.15, Math.abs(x1 - x0), 10, { rx: PI2 }); else b.cyl(log, (x0 + x1) / 2, y, z, 0.15, 0.15, Math.abs(x1 - x0), 10, { rz: PI2 }); } };
    for (const s of SIDES) { logs(0.35, -L - 0.35, s * w, true); for (const e of SIDES) for (const z of [-L * 0.28, -L * 0.7]) { b.box(lamp(0xffd9a0, 1.1), s * w + e * 0.16, 1.85, z, 0.04, 1.1, 0.8); b.box(wh, s * w + e * 0.19, 1.85, z, 0.03, 1.1, 0.05); b.box(wh, s * w + e * 0.19, 2.0, z, 0.03, 0.05, 0.8); for (const q of SIDES) b.box(blue, s * w + e * 0.18, 1.85, z + q * 0.68, 0.05, 1.16, 0.44, { bevel: 0.01 }); b.box(wh, s * w + e * 0.2, 2.55, z, 0.08, 0.26, 1.3, { bevel: 0.02 }); b.box(wh, s * w + e * 0.2, 1.22, z, 0.1, 0.12, 1.2, { bevel: 0.02 }); } }
    logs(-w - 0.35, w + 0.35, -L, false); for (const s of SIDES) logs(s * 1.75, s * (w + 0.35), 0, false, 0, 10); logs(-w - 0.35, w + 0.35, 0, false, 10); b.box(M('wood', 0x5a4030), 0, H + 0.02, -L / 2, w * 2, 0.1, L);
    gable(h, snowy('wood', 0x6e3f2e), M('wood', 0x9a6c44, { rough: 0.8 }), w + 0.2, H, H + 2.5, -L - 0.8, 1.2, 0.6); for (const s of SIDES) { const e = H + 2.5 - 0.02; for (let i = 0; i < 13; i++) { const q = i / 13, x = s * (w + 0.7) * q, y = e - q * 2.98; b.box(wh, x + s * 0.14, y - 0.36, 1.26, 0.22, 0.3, 0.05, { rz: PI2 / 2 }); } b.box(wh, s * 1.62, 1.6, 0.2, 0.2, 3.2, 0.12, { bevel: 0.02 }); b.cyl(M('wood', 0x9a6c44, {}), s * 1.95, 1.5, 1.0, 0.12, 0.1, 3.0, 10); }
    b.box(wh, 0, 3.05, 0.22, 3.6, 0.3, 0.14, { bevel: 0.03 }); b.box(lamp(0xffd9a0, 1.2), 0, H + 1.2, 0.61, 0.7, 0.8, 0.05); b.box(wh, 0, H + 1.7, 0.64, 1.0, 0.18, 0.1, { bevel: 0.02 }); badge(h, 0, H + 1.18, 0.7, 0.62); name(h, H + 0.3, 1.14, { bg: '#6e3f2e', fg: '#ffe9c2', w: 4.4, back: M('wood', 0x6e3f2e, { rough: 0.6 }) });
    b.box(M('brick', 0x9a5a48, { snow: 0.9 }), w * 0.5, H + 2.5, -L * 0.7, 0.6, 1.9, 0.6); for (let i = 0; i < 3; i++) b.box(night(), 0, H - 0.08, -L * (0.2 + i * 0.3), 0.5, 0.05, 0.5);
  },
  /** Blue glass wave. */
  wave(h) {
    const { b } = h.c, { w, L } = h, st = M('metal', 0xeef4f8, { rough: 0.4, metal: 0.4, snow: 0.4 }), n = 9, prof = (z: number, d = 0): P2[] => Array.from({ length: 19 }, (_, k) => { const a = (Math.PI * k) / 18, H = 3.5 + Math.sin((z / L) * Math.PI * 2 + 0.6) * 0.65; return [-Math.cos(a) * (w + 0.1 + d) * (1 + 0.1 * Math.sin(a)), Math.pow(Math.sin(a), 0.62) * (H + d)]; }); kerb(h, snowy('stone', 0xb9cbd4));
    const zs = Array.from({ length: n + 1 }, (_, i) => 1.6 - ((L + 1.6) * i) / n); for (let i = 0; i <= n; i++) { const p = prof(zs[i], 0.05); for (let k = 0; k < 18; k++) b.tube(st, [p[k][0], p[k][1], zs[i]], [p[k + 1][0], p[k + 1][1], zs[i]], i ? 0.06 : 0.11, 6); if (i < n) { const gl = glass([0x3f9ad6, 0x6cc0ea, 0x2c7fc0][i % 3], 0.52), A = prof(zs[i]), B = prof(zs[i + 1]); b.sweep(gl, B, zs[i + 1], zs[i], { smooth: true, pts1: A }); b.sweep(gl, [...B].reverse(), zs[i + 1], zs[i], { smooth: true, pts1: [...A].reverse() }); for (const k of [3, 6, 9, 12, 15]) b.tube(st, [A[k][0], A[k][1], zs[i]], [B[k][0], B[k][1], zs[i + 1]], 0.03, 5); } }
    b.shape(glass(0x5aa9d6, 0.3), prof(-L).reverse(), 0.04, 0, 0, -L); b.box(M('metal', 0x1d5f8a, { rough: 0.4, metal: 0.4 }), 0, 2.85, 1.5, 4.8, 0.6, 0.14, { bevel: 0.03 }); name(h, 2.85, 1.58, { bg: 'rgba(0,0,0,0)', w: 4.5, back: null }); for (let i = 0; i < 4; i++) { const z = 0.4 - i * (L / 4), top = 3.5 + Math.sin((z / L) * Math.PI * 2 + 0.6) * 0.65; b.box(lamp(0xd8f0ff, 2.8), 0, 2.85, z, 1.5, 0.05, 0.12); for (const s of SIDES) b.tube(st, [s * 0.5, 2.87, z], [s * 0.5, top, z], 0.01, 5); }
  },
  /** White glasshouse with plants under the roof. */
  greenhouse(h) {
    const { b, r } = h.c, { w, L } = h, wh = M('metal', 0xf2f4f3, { rough: 0.45, metal: 0.2, snow: 0.3 }), gl = glass(0xd6ecdf, 0.17), H = 2.9, T = 4.9, n = Math.round(L / 1.6), leaf = [0x3f8b45, 0x6cb35a, 0x2f6e3a].map((c) => M(null, c, { rough: 0.75, double: true, glow: 0.12 })); kerb(h, snowy('brick', 0xc9b9a6), 0.8);
    for (let i = 0; i <= n; i++) { const z = 0.6 - ((L + 0.6) * i) / n; for (const s of SIDES) { b.box(wh, s * w, H / 2 + 0.2, z, 0.08, H - 0.4, 0.08); b.tube(wh, [s * w, H, z], [0, T, z], 0.045, 6); } } b.tube(wh, [0, T, 0.6], [0, T, -L], 0.06, 6); for (const s of SIDES) { b.tube(wh, [s * w, H, 0.6], [s * w, H, -L], 0.05, 6); b.tube(wh, [s * w / 2, (H + T) / 2, 0.6], [s * w / 2, (H + T) / 2, -L], 0.035, 6); b.box(gl, s * w, (H + 0.8) / 2, -L / 2, 0.03, H - 0.8, L); const q: [number, number, number][] = [[s * w, H, 0.6], [s * w, H, -L], [0, T, -L], [0, T, 0.6]]; b.quad(gl, q[0], q[1], q[2], q[3]); b.quad(gl, q[3], q[2], q[1], q[0]); }
    for (const s of SIDES) for (let i = 0; i < 5; i++) { const z = -L * 0.08 - (i * L * 0.86) / 5; b.box(M('wood', 0x8a5f38), s * (w - 0.16), 0.95, z, 0.24, 0.24, 1.1); foliage(b, leaf, s * (w - 0.16), 1.45, z, 0.16, 0.42, 0.62, 120, 0.1, r); foliage(b, leaf, s * w * 0.55, H + 0.75, z, 0.4, 0.3, 0.6, 90, 0.1, r); for (let k = 0; k < 4; k++) b.sphere(M(null, [0xf0c04a, 0xe86a8a, 0xffffff, 0xe07a2c][(i + k) % 4], { glow: 0.3 }), s * (w - 0.26) , 1.35 + r() * 0.5, z + (r() - 0.5), 0.06, 8); }
    b.box(M(null, 0x2f6e3a, { rough: 0.5, snow: 0.3 }), 0, H + 0.15, 0.66, 5.0, 0.64, 0.12, { bevel: 0.03 }); name(h, H + 0.15, 0.74, { bg: 'rgba(0,0,0,0)', w: 4.6, back: null }); for (let i = 0; i < 4; i++) b.box(night(), 0, T - 0.12, -0.6 - i * (L / 4), 0.12, 0.05, 1.1);
  },
  /** Green crystal of slanted facets. */
  crystal(h) {
    const { b } = h.c, { w, L } = h, gl = [0x2fae7a, 0x1f8a5c, 0x57c795, 0x3fbf8a].map((c) => glass(c, 0.58)), ed = M('metal', 0xd9a441, { rough: 0.3, metal: 0.9 }), W = w + 0.35, A: [number, number, number][] = [[-W, 0, 0.9], [W, 0, 0.9], [W, 0, -L - 0.4], [-W, 0, -L - 0.4]], B: [number, number, number][] = [[-W - 0.5, 2.7, 1.7], [W + 0.7, 3.3, 1.3], [W + 0.4, 2.6, -L - 0.9], [-W - 0.6, 3.1, -L - 0.7]], C: [number, number, number][] = [[-0.9, 5.2, -0.6], [1.5, 6.1, -L * 0.42], [-0.6, 4.6, -L * 0.85]]; kerb(h, snowy('marble', 0x2c4a3e));
    const tri = (i: number, a: number[], c: number[], d: number[]) => { const p = [a, c, d] as [number, number, number][]; b.quad(gl[i % 4], p[0], p[1], p[2], p[2]); b.quad(gl[i % 4], p[2], p[1], p[0], p[0]); for (const [q, r] of [[a, c], [c, d], [d, a]]) b.tube(ed, q as [number, number, number], r as [number, number, number], 0.045, 6); };
    tri(0, A[1], A[2], B[1]); tri(1, A[2], B[2], B[1]); tri(2, A[2], A[3], B[2]); tri(3, A[3], B[3], B[2]); tri(1, A[3], A[0], B[3]); tri(2, A[0], B[0], B[3]); tri(3, B[0], B[1], C[0]); tri(0, B[1], C[1], C[0]); tri(2, B[1], B[2], C[1]); tri(1, B[2], C[2], C[1]); tri(3, B[2], B[3], C[2]); tri(0, B[3], B[0], C[0]); tri(2, B[3], C[0], C[2]); tri(1, C[0], C[1], C[2]);
    b.tube(ed, A[0], B[0], 0.07, 6); b.tube(ed, A[1], B[1], 0.07, 6); b.box(M('marble', 0x143a2a, { rough: 0.3 }), 0, 2.75, 1.42, 5.0, 0.62, 0.14, { bevel: 0.03 }); name(h, 2.75, 1.51, { bg: 'rgba(0,0,0,0)', fg: '#ffe2a6', w: 4.6, back: null }); 
    // Lamps on threads from the ridge.
    for (let i = 0; i < 4; i++) { const z = -0.8 - i * (L / 4.6), y = 3.6 + (i % 2) * 0.5, [p, q] = z > C[1][2] ? [C[0], C[1]] : [C[1], C[2]], k = (z - p[2]) / (q[2] - p[2]); b.sphere(lamp(0xdfffe8, 2.4), 0, y, z, 0.15, 12); b.tube(darkSteel(), [0, y + 0.14, z], [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, z], 0.01, 5); }
  },
  /** Triumphal arch of the Empire style. */
  empire(h) {
    const { b } = h.c, { w, L } = h, wh = snowy('plaster', 0xf3efe4), cr = snowy('plaster', 0xe9cf8f), gd = gold(), H = 5.2, D = 2.6;
    b.shape(cr, [[-w - 1.1, 0], [-2.72, 0], ...archPts(-2.72, 2.72, 2.7, 4.3, 20), [2.72, 0], [w + 1.1, 0], [w + 1.1, H], [-w - 1.1, H]], D, 0, 0, -D + 0.6); for (const s of SIDES) for (const x of [3.1, w + 0.72]) { b.box(wh, s * x, 0.3, 1.0, 0.7, 0.6, 0.7, { bevel: 0.03 }); b.lathe(wh, s * x, 0.6, 1.0, [[0.29, 0], [0.29, 0.1], [0.23, 0.2], [0.2, 3.6], [0.3, 3.85], [0.33, 4.0]], 18); }
    b.box(wh, 0, H - 0.3, 0, w * 2 + 3.1, 0.6, D + 0.5, { bevel: 0.04 }); b.box(wh, 0, H + 0.14, 0, w * 2 + 3.7, 0.28, D + 1.1, { bevel: 0.06 }); b.box(cr, 0, H + 1.05, -0.2, w * 2 + 0.8, 1.6, D - 0.6, { bevel: 0.04 }); b.box(wh, 0, H + 1.94, -0.2, w * 2 + 1.2, 0.2, D - 0.1, { bevel: 0.04 }); name(h, H + 1.08, 0.94, { bg: 'rgba(0,0,0,0)', fg: '#7a4a12', back: null });
    const arc = archPts(-2.84, 2.84, 2.7, 4.42, 18); for (let i = 0; i < 18; i++) b.tube(wh, [arc[i][0], arc[i][1], 0.62], [arc[i + 1][0], arc[i + 1][1], 0.62], 0.1, 6); for (const s of SIDES) { b.torus(gd, s * (w + 0.0) , H - 0.95, 0.66, 0.36, 0.06, 24); b.sphere(gd, s * (w + 0.0), H - 0.95, 0.66, 0.12, 12); }
    // Eagle with spread wings above the attic.
    b.sphere(gd, 0, H + 2.45, -0.2, 0.36, 16, 1.25); b.sphere(gd, 0, H + 3.02, -0.1, 0.19, 12); b.cyl(gd, 0, H + 3.0, 0.1, 0.06, 0.01, 0.2, 8, { rx: PI2 }); for (const s of SIDES) for (let k = 0; k < 6; k++) b.box(gd, s * (0.42 + k * 0.24), H + 2.55 + k * 0.11 - k * k * 0.008, -0.2, 0.22, 0.95 - k * 0.09, 0.07, { rz: -s * (0.35 + k * 0.13), bevel: 0.02 });
    // Low gallery over the stairs behind the arch.
    const gl = glass(0xd6e4ea, 0.18); kerb(h, wh); for (const s of SIDES) { b.box(gl, s * w, 1.9, -L / 2 - 0.9, 0.04, 2.7, L - 1.8); for (let i = 0; i <= 4; i++) b.box(wh, s * w, 1.6, -2.0 - ((L - 2.0) * i) / 4, 0.26, 3.2, 0.26, { bevel: 0.03 }); } b.box(gl, 0, 1.9, -L, w * 2, 2.7, 0.04); b.box(wh, 0, 3.32, -L / 2 - 1, w * 2 + 0.5, 0.26, L - 1.4, { bevel: 0.05 }); b.box(snowy('metal', 0x5f7a6a), 0, 3.52, -L / 2 - 1, w * 2 + 0.3, 0.16, L - 1.6); for (let i = 0; i < 3; i++) b.box(night(), 0, 3.17, -2.6 - i * (L / 3.4), 1.6, 0.05, 0.2); for (const s of SIDES) b.sphere(night(), s * 1.9, 3.1, -0.9, 0.18, 14);
  },
  /** Canopy of a railway platform with a clock tower. */
  clock(h) {
    const { b } = h.c, { w, L } = h, iron = M('metal', 0x2f4a42, { rough: 0.55, metal: 0.4, snow: 0.4 }), br = M('brick', 0xb9674a, { rough: 0.9, snow: 0.3 }), pale = snowy('stone', 0xe4dac6), gl = glass(0xcfe0dc, 0.18), H = 3.2, n = Math.round(L / 2.4); kerb(h, br, 0.8);
    for (let i = 0; i <= n; i++) { const z = 0.2 - ((L + 0.2) * i) / n; for (const s of SIDES) { b.cyl(iron, s * w, H / 2, z, 0.07, 0.055, H, 12); b.torus(iron, s * (w - 0.42), H - 0.42, z, 0.4, 0.025, 14, { rz: s > 0 ? 0 : PI2 }, PI2); } b.box(iron, 0, H, z, w * 2 + 1.6, 0.12, 0.08); } for (const s of SIDES) { b.box(gl, s * w, (H + 0.8) / 2, -L / 2, 0.03, H - 0.8, L); for (let z = 0.9; z > -L - 0.3; z -= 0.32) b.box(pale, s * (w + 0.8), H - 0.13, z, 0.05, 0.34, 0.2); } b.box(gl, 0, (H + 0.8) / 2, -L, w * 2, H - 0.8, 0.04);
    gable(h, snowy('metal', 0x46605a), pale, w + 0.7, H + 0.06, H + 1.3, -L - 0.4, 1.1, 0.2); for (let x = -w; x <= w; x += 0.32) b.box(pale, x, H - 0.1, 1.06, 0.2, 0.34, 0.05); name(h, H + 0.36, 0.98, { bg: '#2f4a42', fg: '#fff1d0', w: 4.2, back: iron });
    const X = w + 1.55, Z = -0.6; b.box(br, X, 3.6, Z, 1.7, 7.2, 1.7); b.box(pale, X, 0.25, Z, 1.9, 0.5, 1.9, { bevel: 0.04 }); b.box(pale, X, 5.5, Z, 1.9, 0.2, 1.9, { bevel: 0.04 }); b.box(pale, X, 7.25, Z, 2.1, 0.26, 2.1, { bevel: 0.05 }); b.cyl(snowy('metal', 0x46605a), X, 8.4, Z, 1.42, 0.05, 2.1, 4, { ry: Math.PI / 4 }); b.sphere(gold(), X, 9.5, Z, 0.12, 12);
    for (let k = 0; k < 4; k++) b.at(X, 0, Z, k * PI2, () => { b.cyl(lamp(0xfff3dc, 1.5), 0, 6.4, 0.86, 0.6, 0.6, 0.04, 30, { rx: PI2 }); b.torus(iron, 0, 6.4, 0.88, 0.62, 0.05, 30); b.box(M('wood', 0x3b2f29), 0, 3.4, 0.86, 0.5, 1.3, 0.05); h.add(clockFace(1.18, '#fff6e0', '#2a2a28'), X + Math.sin(k * PI2) * 0.895, 6.4, Z + Math.cos(k * PI2) * 0.895, k * PI2); }); for (let i = 0; i < 4; i++) b.cyl(night(), 0, H - 0.12, -0.8 - i * (L / 4), 0.24, 0.2, 0.06, 16); b.box(iron, 0, H - 0.07, -L / 2 + 0.1, 0.08, 0.06, L + 0.2);
  },
};

/** Round glass pavilion over the round stairs. */
function dome(c: StreetCtx, w: Way, title: string) {
  const { b } = c, X = w.s * 24, Z = -91, R = 3.45, H = 3.3, st = M('metal', 0xe9eef0, { rough: 0.4, metal: 0.4, snow: 0.4 }), gl = glass(0xcfe6f0, 0.18), n = 20, open = (a: number) => Math.abs(a) < 0.45;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2 - Math.PI, a1 = a + (Math.PI * 2) / n, p = (q: number, r: number): [number, number] => [X + Math.sin(q) * r, Z + Math.cos(q) * r], [ax, az] = p(a, R), [bx, bz] = p(a1, R), m = a + Math.PI / n; b.cyl(st, ax, G + H / 2, az, 0.05, 0.05, H, 8);
    if (!open(Math.atan2(Math.sin(m), Math.cos(m)))) { b.quad(gl, [ax, G + 0.5, az], [bx, G + 0.5, bz], [bx, G + H, bz], [ax, G + H, az]); b.quad(gl, [bx, G + 0.5, bz], [ax, G + 0.5, az], [ax, G + H, az], [bx, G + H, bz]); const [ix, iz] = p(a, R - 0.1), [jx, jz] = p(a1, R - 0.1), lo = snowy('stone', 0x9aa3a8); b.quad(lo, [ax, G - 0.1, az], [bx, G - 0.1, bz], [bx, G + 0.5, bz], [ax, G + 0.5, az]); b.quad(lo, [jx, G - 0.1, jz], [ix, G - 0.1, iz], [ix, G + 0.5, iz], [jx, G + 0.5, jz]); b.quad(lo, [ax, G + 0.5, az], [bx, G + 0.5, bz], [jx, G + 0.5, jz], [ix, G + 0.5, iz]); const [sx, sz] = p(m, R); c.solid(sx - 0.42, sz - 0.42, sx + 0.42, sz + 0.42, 3); }
    // Dome: ribs and panes in four belts.
    const q = (k: number, a2: number): [number, number, number] => { const t = (k / 4) * PI2, r = Math.cos(t) * (R + 0.15) + (k === 4 ? 0.3 : 0), [x, z] = p(a2, r); return [x, G + H + Math.sin(t) * 2.1, z]; }; for (let k = 0; k < 4; k++) { const A = q(k, a), B = q(k, a1), C = q(k + 1, a1), D = q(k + 1, a); b.quad(gl, A, B, C, D); b.quad(gl, D, C, B, A); b.tube(st, A, D, 0.035, 5); b.tube(st, A, B, 0.03, 5); }
  }
  b.torus(st, X, G + H, Z, R + 0.12, 0.12, 48, { rx: PI2 }); b.torus(night(), X, G + H - 0.14, Z, R - 0.06, 0.03, 48, { rx: PI2 }); b.sphere(M(null, 0xd9372c, { rough: 0.35 }), X, G + H + 2.45, Z, 0.34, 18); b.cyl(st, X, G + H + 2.15, Z, 0.5, 0.3, 0.2, 20);
  const red = M(null, 0xd9372c, { rough: 0.35, snow: 0.8 }); b.box(red, X, G + H + 0.05, Z + R + 0.28, 4.4, 0.66, 0.14, { bevel: 0.03 }); b.box(red, X, G + H - 0.26, Z + R + 0.62, 3.6, 0.1, 1.5, { bevel: 0.03 }); c.add(textSign(4.2, 0.48, title, { bg: '#d9372c', glow: 1.35, align: 'center', font: DISPLAY }), X, G + H + 0.05, Z + R + 0.36);
}

/** Parapet of the courtyard: rails, planters and a gate over the steps. */
function court(c: StreetCtx, w: Way, title: string) {
  const { b } = c, [x0, z0, x1, z1] = w.hole, X = (x: number) => w.s * x, st = darkSteel(), low = snowy('stone', 0xb9a48a), r = rng(7), a = Math.min(X(x0), X(x1)), e = Math.max(X(x0), X(x1));
  for (const x of [a - 0.15, e + 0.15]) { b.box(low, x, G + 0.265, (z0 + z1) / 2, 0.3, 0.47, z1 - z0); b.tube(st, [x, G + 1.05, z0], [x, G + 1.05, z1], 0.03, 6); for (let z = z0; z <= z1 + 0.1; z += 1.54) b.tube(st, [x, G + 0.5, z], [x, G + 1.05, z], 0.022, 5); c.solid(x - 0.15, z0, x + 0.15, z1, 3); }
  b.box(low, (a + e) / 2, G + 0.265, z0 - 0.15, e - a + 0.6, 0.47, 0.3); b.tube(st, [a - 0.15, G + 1.05, z0 - 0.15], [e + 0.15, G + 1.05, z0 - 0.15], 0.03, 6); for (let x = a; x <= e + 0.1; x += 1.48) b.tube(st, [x, G + 0.5, z0 - 0.15], [x, G + 1.05, z0 - 0.15], 0.022, 5); c.solid(a, z0 - 0.35, e, z0, 3);
  for (const z of [-94, -89, -84]) for (const x of [a - 0.15, e + 0.15]) { b.box(M('wood', 0x8a5f38, { snow: 0.5 }), x, G + 0.66, z, 0.42, 0.34, 1.5); for (let k = 0; k < 5; k++) b.sphere(M('snow', 0x2f5a3a, { rough: 0.95, snow: 0.6 }), x, G + 0.95 + r() * 0.1, z - 0.6 + k * 0.3, 0.2, 8); }
  // Gate: two pylons and a beam with the name.
  const red = M(null, 0xd9372c, { rough: 0.4, snow: 0.7 }), m = (a + e) / 2, zg = z1 + 0.5, hw = (e - a) / 2 + 0.2; for (const s of SIDES) { b.box(red, m + s * hw, G + 2.1, zg, 0.5, 4.2, 0.5, { bevel: 0.04 }); c.solid(m + s * hw - 0.25, zg - 0.25, m + s * hw + 0.25, zg + 0.25); } b.box(red, m, G + 3.9, zg, hw * 2 + 0.5, 0.72, 0.42, { bevel: 0.04 });
  for (const s of SIDES) c.add(textSign(5.2, 0.54, title, { bg: '#d9372c', glow: 1.35, align: 'center', font: DISPLAY }), m, G + 3.9, zg + s * 0.225, s > 0 ? 0 : Math.PI); b.box(night(), m, G + 3.52, zg, hw * 2 - 0.6, 0.04, 0.12); c.halo(m, G + 3.4, zg, 0xffb060, 7);
}

/** The building over one way out, its pylon and the map beside it. */
export function entrance(c: StreetCtx, w: Way, title: string, pool: (x: number, z: number, r: number, k: number) => void) {
  const { b, solid } = c, st = steel(), red = M(null, 0xd9372c, { rough: 0.35, snow: 0.8 }), { x, z, e } = w.door, X = w.s * x;
  if (w.house === 'dome') dome(c, w, title); else if (w.house === 'court') court(c, w, title); else {
    const [x0, z0, x1, z1] = w.hole, half = (x1 - x0) / 2 + 0.3, L = z1 - z0 + 0.1, ry = e > 0 ? 0 : Math.PI, back = z - e * L;
    b.at(X, G, z, ry, () => HOUSES[w.house as Exclude<HouseKind, 'dome' | 'court'>]({ c, w: half, L, name: title, add: (o, lx, ly, lz, r = 0) => c.add(o, X + e * lx, G + ly, z + e * lz, ry + r) }));
    for (const s of SIDES) solid(X + s * half - 0.16, Math.min(z, back), X + s * half + 0.16, Math.max(z, back)); solid(X - half, back - 0.16, X + half, back + 0.16);
    if (w.house === 'temple') for (const s of SIDES) solid(X + s * (half - 0.2) - 0.22, z - 0.2, X + s * (half - 0.2) + 0.22, z + 0.2);
    if (w.house === 'empire') for (const s of SIDES) solid(X + s * (half + 0.27) - 0.83, Math.min(z + e * 1.3, z - e * 2), X + s * (half + 0.27) + 0.83, Math.max(z + e * 1.3, z - e * 2), 5);
    if (w.house === 'clock') { const q = X + e * (half + 1.55); solid(q - 0.9, z - e * 0.6 - 0.9, q + 0.9, z - e * 0.6 + 0.9); }
    if (w.house === 'izba') c.smoke(X + e * half * 0.5, G + 6.8, z - e * L * 0.7, 0.5, 5);
  }
  pool(X, z + e * 2.4, 5.4, 0.42); c.halo(X, G + 2.8, z + e * 0.4, 0xffb060, 6);
  // Pylon with the logo on four sides, and a map.
  const px = w.s * (w.kind === 'plaza' ? 17.6 : 18.6), pz = z + e * 2.2; b.box(st, px, G + 2.2, pz, 0.2, 4.4, 0.2, { bevel: 0.02 }); b.box(red, px, G + 5.05, pz, 1.42, 1.42, 1.42, { bevel: 0.1 });
  for (let k = 0; k < 4; k++) { const f = panel(1.2, 1.2, 160, (g, W) => logo(g, W / 2, W / 2, W, '#e0352b'), { glow: 1.9, alpha: true }), a = k * PI2; c.add(f, px + Math.sin(a) * 0.72, G + 5.05, pz + Math.cos(a) * 0.72, a); }
  c.halo(px, G + 5.05, pz, 0xcc1a10, 5); solid(px - 0.2, pz - 0.2, px + 0.2, pz + 0.2);
  const mx = w.s * (w.kind === 'plaza' ? 17.4 : 18.6), mz = -90; c.add(mapPoster(c.st.id, 1.5, 1.05), mx, G + 1.55, mz + 0.05, 0); b.box(st, mx, G + 1.5, mz, 1.6, 1.2, 0.07, { bevel: 0.01 }); for (const q of [-0.76, 0.76]) b.box(st, mx + q, G + 1.05, mz, 0.07, 2.1, 0.08); solid(mx - 0.85, mz - 0.1, mx + 0.85, mz + 0.1, 2);
  c.walk.push([X, z + e * 3]);
}
