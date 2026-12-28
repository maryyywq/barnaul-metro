/** Looks of the ticket halls: finishes, ceiling, columns, lamps, ticket office, machines and escalators of each station. */
import * as THREE from 'three';
import { archPts, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, bronze, gold, blackMat, glass } from '../gfx/materials';
import { TEXT, clockFace, fit, nameLetters, panel } from '../gfx/signs';
import type { StationId } from '../data/network';
import { SIDES, foliage } from './parts';
import type { EscStyle } from './Escalators';
import type { MachineKind, Outline, Vest } from './Vestibule';

type V3 = [number, number, number];
type G = CanvasRenderingContext2D;
export interface VestLook {
  wall: THREE.Material; floor: THREE.Material; plinth: THREE.Material;
  /** Window frames, door posts, picture frames. */
  frame: THREE.Material; light: THREE.Material;
  sign: string; signInk: string;
  machine: MachineKind; machineColor: number;
  desk: { outline: Outline; counter: THREE.Material; back: number; body?: THREE.Material; roof?: THREE.Material; signY?: number };
  booth: { shape: 'box' | 'round' | 'hex'; body: THREE.Material; cap: THREE.Material };
  pass: { tile: THREE.Material; band: THREE.Material };
  esc: EscStyle;
  posters?: boolean;
  rig?: { sky?: number; ground?: number; hemi?: number; rect?: number; k?: number; exposure?: number };
  build(v: Vest): void;
}

const flat = (v: Vest, m: THREE.Material, y = v.T) => v.b.sweep(m, [[-v.X, y], [v.X, y]], v.z0, v.z1);
const each = (a: number, b: number, step: number, fn: (z: number, i: number) => void) => { const n = Math.round((b - a) / step); for (let i = 0; i <= n; i++) fn(a + ((b - a) * i) / n, i); };
/** Round column with base and capital, plus its collider. */
function column(v: Vest, x: number, z: number, r: number, shaft: THREE.Material, trim: THREE.Material, top = v.T) {
  const { b, Y } = v; b.cyl(shaft, x, (Y + top) / 2, z, r, r * 0.94, top - Y, 28); b.cyl(trim, x, Y + 0.12, z, r + 0.07, r + 0.05, 0.24, 28);
  b.lathe(trim, x, top - 0.42, z, [[r * 0.95, 0], [r + 0.05, 0.05], [r + 0.02, 0.12], [r + 0.16, 0.34], [r + 0.2, 0.42]], 28); v.solid(x - r, z - r, x + r, z + r, 4);
}
/** Name in letters over the escalator opening. */
const title = (v: Vest, color: string, glow = 0, w = 7) => v.add(nameLetters('Барнаульское метро', w, 0.62, color, glow), 0, v.Y + 4.36, v.z1 - 0.05, Math.PI);
/** Everything one white tube polyline needs. */
const line3 = (v: Vest, m: THREE.Material, p: V3[], r: number, seg = 6) => { for (let i = 0; i < p.length - 1; i++) v.b.tube(m, p[i], p[i + 1], r, seg); };
const esc = (o: Partial<EscStyle> & Pick<EscStyle, 'deck'>): EscStyle => ({ vault: M('plaster', 0xf3f1ec, { rough: 0.96 }), clad: M('stone', 0xd8dbdc, { rough: 0.5 }), side: M('metal', 0xb9bec2, { rough: 0.4, metal: 0.85 }), line: lamp(0xfff0da, 4), lamps: 'none', metal: steel(), glow: lamp(0xffe9c9, 3.6), walls: 'posters', ...o });

export const VEST_LOOKS: Record<StationId, () => VestLook> = {
  // ---- River station: hull white, sea blue, portholes
  rechnoy: () => {
    const white = M(null, 0xf3f6f7, { rough: 0.4, glow: 0.22 }), blue = M('metroTile', 0x3f86ad, { rough: 0.22, env: 1.2 }), brass = gold(), red = M(null, 0xd2402f, { rough: 0.35 });
    return {
      wall: blue, floor: M('granite', 0xaebbc2, { rough: 0.28, mirror: 0.65 }), plinth: M('stone', 0x173a50, { rough: 0.4 }), frame: brass, light: lamp(0xe6f6ff, 3), sign: '#12405f', signInk: '#fff',
      machine: 'modern', machineColor: 0x1b5f8c, desk: { outline: 'round', counter: M('wood', 0xa9713d, { rough: 0.4 }), back: 0xdfeaf0 }, booth: { shape: 'round', body: white, cap: M(null, 0x1b5f8c, { rough: 0.4 }) },
      pass: { tile: M('metroTile', 0xdcebf1, { rough: 0.22 }), band: M('metroTile', 0x2f7ba3, { rough: 0.22 }) },
      esc: esc({ deck: M('wood', 0xa9713d, { rough: 0.4 }), vault: M('plaster', 0xeaf3f7, { rough: 0.92 }), clad: M('mosaic', 0x2f7ba3, { rough: 0.35 }), line: undefined, ribs: { mat: lamp(0xd6f0ff, 1.7), step: 3.4, depth: 0.05, width: 0.12 }, walls: 'waves', accent: lamp(0x9fdcff, 2.4) }),
      rig: { sky: 0xeef7ff, rect: 0xf0f8ff },
      build(v) {
        const { b, Y, X, T, z0, z1 } = v; flat(v, M('plaster', 0xdbe9f0, { rough: 0.75, glow: 0.3 }));
        // Hanging fins cut to a travelling wave.
        const f = (x: number, z: number) => T - 0.3 - 0.27 * (0.5 + 0.5 * Math.sin(x * 0.5 + z * 0.42));
        each(z0 + 0.5, z1 - 0.5, 0.6, (z, i) => { for (let x = -X; x < X - 0.01; x += 1) { const y0 = f(x, z), y1 = f(x + 1, z); for (const e of SIDES) { const q = z + e * 0.045; if (e > 0) b.quad(white, [x, y0, q], [x + 1, y1, q], [x + 1, T, q], [x, T, q]); else b.quad(white, [x + 1, y1, q], [x, y0, q], [x, T, q], [x + 1, T, q]); } b.quad(white, [x, y0, z - 0.045], [x + 1, y1, z - 0.045], [x + 1, y1, z + 0.045], [x, y0, z + 0.045]); } if (i % 3 === 1) b.box(lamp(0xeaf7ff, 3), 0, T - 0.03, z + 0.3, X * 1.9, 0.03, 0.12); });
        for (const x of [-6.9, 6.9]) for (const z of [-76.5, -87.5, -93.5]) { b.cyl(white, x, (Y + T) / 2, z, 0.24, 0.17, T - Y, 22); b.cyl(red, x, Y + 1.4, z, 0.235, 0.23, 0.5, 22); b.cyl(brass, x, Y + 0.08, z, 0.34, 0.3, 0.16, 24); for (const q of SIDES) b.box(white, x, Y + 3.3, z + q * 0.45, 0.07, 0.07, 0.9); v.solid(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 4); }
        for (const s of SIDES) for (const [o, k] of [[3.35, 0], [3.55, 1.1]] as const) line3(v, brass, Array.from({ length: 50 }, (_, i): V3 => { const z = z0 + ((z1 - z0) * i) / 49; return [s * (X - 0.03), Y + o + 0.1 * Math.sin(z * 0.9 + k), z]; }), 0.022);
        // Lifebuoys.
        for (const [x, z, ry, y] of [[-X + 0.09, -81, Math.PI / 2, 1.9], [X - 0.09, -81.6, Math.PI / 2, 1.9], [-8.4, z0 + 0.09, 0, 2.6], [8.4, z0 + 0.09, 0, 2.6]] as const) { b.torus(M(null, 0xf6f6f2, { rough: 0.6 }), x, Y + y, z, 0.42, 0.095, 36, { ry }); for (let k = 0; k < 4; k++) b.torus(red, x, Y + y, z, 0.42, 0.099, 10, { ry, rz: (k * Math.PI) / 2 + 0.55 }, 0.5); }
        // Paddle steamer in a glass case.
        const cz = -90.4; b.box(M('stone', 0x173a50, { rough: 0.4 }), 0, Y + 0.4, cz, 2.7, 0.8, 0.95, { bevel: 0.03 }); b.box(glass(0xd6ebf2, 0.12), 0, Y + 1.32, cz, 2.6, 1.0, 0.85); b.box(brass, 0, Y + 1.84, cz, 2.66, 0.04, 0.91); v.solid(-1.35, cz - 0.48, 1.35, cz + 0.48, 2);
        b.at(0, Y + 0.86, cz, 0, () => { b.shape(M(null, 0x23303a, { rough: 0.4 }), [[-1.02, 0.2], [-0.9, 0], [0.85, 0], [1.14, 0.24]], 0.26, 0, 0, -0.13, { bevel: 0.015 }); b.box(white, -0.05, 0.27, 0, 1.6, 0.13, 0.3, { bevel: 0.01 }); b.box(white, -0.05, 0.42, 0, 1.2, 0.13, 0.26, { bevel: 0.01 }); b.box(white, 0.35, 0.53, 0, 0.26, 0.1, 0.2); b.cyl(blackMat(), -0.12, 0.66, 0, 0.055, 0.05, 0.36, 14); b.cyl(red, -0.12, 0.7, 0, 0.057, 0.055, 0.07, 14); for (const s of SIDES) { b.cyl(red, -0.12, 0.16, s * 0.21, 0.19, 0.19, 0.09, 20, { rx: Math.PI / 2 }); b.box(white, -0.12, 0.28, s * 0.21, 0.42, 0.06, 0.1); } for (let k = 0; k < 11; k++) for (const s of SIDES) b.box(blackMat(), -0.72 + k * 0.135, 0.28, s * 0.151, 0.05, 0.05, 0.004); b.tube(brass, [0.92, 0.2, 0], [0.92, 0.75, 0], 0.008, 5); });
      },
    };
  },

  // ---- Mining town: marble, jasper, bronze
  demidovskaya: () => {
    const jas = M('jasper', 0x4f8a68, { rough: 0.2, env: 1.2 }), br = bronze(), pl = M('plaster', 0xf3ecdf, { rough: 0.75, glow: 0.2 });
    return {
      wall: M('marble', 0xeae0cd, { rough: 0.28 }), floor: M('granite', 0xa79c8c, { rough: 0.28, mirror: 0.65 }), plinth: jas, frame: br, light: lamp(0xffd9a6, 3.6), sign: '#5a3a1a', signInk: '#ffe6bd',
      machine: 'classic', machineColor: 0x274c3c, desk: { outline: 'arch', counter: jas, back: 0xe7d8b8, signY: 3.1 }, booth: { shape: 'hex', body: jas, cap: br },
      pass: { tile: M('marble', 0xeae0cd, { rough: 0.3 }), band: jas },
      esc: esc({ deck: M('wood', 0x7a4a2c, { rough: 0.35 }), clad: jas, side: br, line: undefined, lamps: 'torch', metal: br, glow: lamp(0xffd3a0, 3.4), ribs: { mat: M('plaster', 0xe2cfa6, { rough: 0.7 }), step: 3.2, depth: 0.09, width: 0.4 }, walls: 'relief', accent: br }),
      rig: { sky: 0xffeedb, rect: 0xffe7c8 }, posters: false,
      build(v) {
        const { b, Y, X, T, z0, z1 } = v, L = v.L; flat(v, M('plaster', 0xdccba6, { rough: 0.8 }));
        // Coffered ceiling.
        for (let x = -X; x <= X; x += 3) b.span(pl, x - 0.24, T - 0.34, z0, x + 0.24, T, z1); each(z0, z1, 3.05, (z) => b.span(pl, -X, T - 0.3, z - 0.24, X, T, z + 0.24));
        for (let x = -X + 1.5; x < X; x += 3) each(z0 + 1.55, z1 - 1.55, 3.05, (z) => { b.torus(br, x, T - 0.03, z, 0.55, 0.03, 28, { rx: Math.PI / 2 }); b.sphere(br, x, T, z, 0.13, 12, 0.6); });
        for (const s of SIDES) { b.span(br, s * (X - 0.06), Y + 3.62, z0, s * X, Y + 3.7, z1); b.span(lamp(0xffe3bd, 3), s * (X - 0.05), Y + 3.7, z0, s * (X - 0.02), Y + 3.73, z1); }
        for (const x of [-7, 7]) for (const z of [-75.6, -79.4, -85.2, -88, -94.4]) if (Math.abs(z - L.gateZ) > 1) column(v, x, z, 0.36, jas, br, T - 0.3);
        // Ring chandeliers.
        for (const z of [-76.8, -87.4, -92.6]) { for (const q of [0, 2.1, 4.2]) b.tube(br, [Math.cos(q) * 0.7, Y + 3.62, z + Math.sin(q) * 0.7], [0, T - 0.1, z], 0.012, 5); b.torus(br, 0, Y + 3.6, z, 0.78, 0.045, 40, { rx: Math.PI / 2 }); for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; b.cyl(br, Math.cos(a) * 0.78, Y + 3.66, z + Math.sin(a) * 0.78, 0.05, 0.03, 0.06, 10); b.cyl(v.look.light, Math.cos(a) * 0.78, Y + 3.77, z + Math.sin(a) * 0.78, 0.04, 0.028, 0.17, 10); } }
        // Compass rose of the mining surveyors.
        const cz = -90, red = M('granite', 0x6a2f26, { rough: 0.25, mirror: 0.7 }), dk = M('granite', 0x2b2522, { rough: 0.25, mirror: 0.8 }); b.lathe(dk, 0, Y + 0.004, cz, [[2.3, 0], [2.3, 0.002], [2.12, 0.002]], 56); for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, R = k % 4 === 0 ? 2.1 : k % 2 === 0 ? 1.5 : 1.0, p = (q: number, r: number): V3 => [Math.cos(q) * r, Y + 0.005 + (k % 4 ? 0 : 0.002), cz + Math.sin(q) * r], w = 0.24; b.quad(k % 2 ? dk : red, p(a, R), p(a - w, 0.42), [0, Y + 0.005, cz], [0, Y + 0.005, cz]); b.quad(k % 2 ? red : dk, p(a, R), [0, Y + 0.005, cz], p(a + w, 0.42), p(a + w, 0.42)); }
        // Crossed hammers over the escalators.
        for (const q of SIDES) { b.box(br, 0, Y + 4.22, z1 - 0.06, 0.06, 0.62, 0.05, { rz: q * 0.8 }); b.box(br, q * 0.2, Y + 4.42, z1 - 0.07, 0.3, 0.12, 0.08, { rz: q * 0.8, bevel: 0.02 }); }
      },
    };
  },

  // ---- Main square: domed rotunda in white and gold
  sovetov: () => {
    const wh = M('marble', 0xf6f2ea, { rough: 0.2, env: 1.1 }), gd = gold(), pl = M('plaster', 0xf7f1e6, { rough: 0.75, glow: 0.26 }), red = M('granite', 0x7a2a22, { rough: 0.24, mirror: 0.75 });
    return {
      wall: wh, floor: M('granite', 0xd8cdbb, { rough: 0.24, mirror: 0.75 }), plinth: red, frame: gd, light: lamp(0xffe6c0, 3.4), sign: '#7a1f18', signInk: '#ffe9bd',
      machine: 'classic', machineColor: 0x7a2a22, desk: { outline: 'arch', counter: wh, back: 0xf0dfc0, signY: 3.1 }, booth: { shape: 'round', body: red, cap: gd },
      pass: { tile: M('marble', 0xf3eee4, { rough: 0.25 }), band: red },
      esc: esc({ deck: M('wood', 0x8a4b2a, { rough: 0.3 }), clad: red, side: gd, line: undefined, lamps: 'torch', metal: gd, glow: lamp(0xffe3b8, 3.6), ribs: { mat: pl, step: 2.4, depth: 0.12, width: 0.5 }, walls: 'relief', accent: gd }),
      rig: { sky: 0xfff4e4, rect: 0xffefd8, k: 1.5 }, posters: false,
      build(v) {
        const { b, Y, X, T, z0, z1 } = v, y = Y + 3.98, cz = -89.6, R = 5.6, zc = (z0 + z1) / 2, hl = (z1 - z0) / 2;
        // Ceiling slab with a round opening and a shallow dome above it.
        b.shape(pl, [[-X, z0], [X, z0], [X, z1], [-X, z1]], 0.12, 0, y + 0.12, 0, { rx: Math.PI / 2 }, [Array.from({ length: 64 }, (_, i): P2 => { const a = (i / 64) * Math.PI * 2; return [Math.cos(a) * R, cz + Math.sin(a) * R]; })]);
        const dome = (r: number) => y + (T - y) * Math.sqrt(Math.max(0, 1 - (r / R) ** 2)); b.lathe(M('plaster', 0xefe2c8, { rough: 0.8, glow: 0.26 }), 0, 0, cz, Array.from({ length: 15 }, (_, i): P2 => { const r = (R * i) / 14; return [r, dome(r)]; }), 64);
        for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12; line3(v, pl, [R, 4.6, 3.4, 2.1, 1.2].map((r): V3 => [Math.cos(a) * r, dome(r) - 0.02, cz + Math.sin(a) * r]), 0.05); } for (const [r, t] of [[R, 0.09], [3.4, 0.05], [1.2, 0.06]] as const) b.torus(gd, 0, dome(r) - 0.02, cz, r, t, 72, { rx: Math.PI / 2 }); b.torus(lamp(0xfff0d0, 4), 0, y + 0.1, cz, R - 0.12, 0.03, 72, { rx: Math.PI / 2 });
        for (const x of [-6.9, 6.9]) for (const z of [-94.6, -89.6, -84.6, -76.2]) column(v, x, z, 0.4, wh, gd, y);
        for (const s of SIDES) { b.span(pl, s * X, y - 0.3, z0, s * (X - 0.4), y, z1); b.span(gd, s * (X - 0.42), y - 0.32, z0, s * (X - 0.36), y - 0.26, z1); } each(z0 + hl * 1.45, z1 - 1.2, 2.4, (z) => { for (const x of [-9, -4.5, 0, 4.5, 9]) { b.box(gd, x, y - 0.01, z, 1.6, 0.04, 1.2, { bevel: 0.01 }); b.box(lamp(0xffefd4, 2.2), x, y - 0.03, z, 1.4, 0.03, 1.0); } }); void zc;
        // Chandelier under the dome.
        b.tube(gd, [0, T - 0.05, cz], [0, Y + 3.3, cz], 0.03, 8); for (const [r, h, n] of [[1.5, 3.55, 20], [0.95, 3.85, 14], [0.45, 4.1, 8]] as const) { b.torus(gd, 0, Y + h, cz, r, 0.035, 48, { rx: Math.PI / 2 }); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; b.sphere(v.look.light, Math.cos(a) * r, Y + h + 0.1, cz + Math.sin(a) * r, 0.065, 10, 1.3); if (k % 2 === 0) b.tube(gd, [Math.cos(a) * r, Y + h, cz + Math.sin(a) * r], [0, Y + h + 0.32, cz], 0.01, 5); } } b.sphere(gd, 0, Y + 3.3, cz, 0.13, 14);
        b.lathe(red, 0, Y + 0.004, cz, [[4.9, 0], [4.9, 0.002], [4.55, 0.002]], 72); b.lathe(red, 0, Y + 0.004, cz, [[1.6, 0], [1.6, 0.002], [1.4, 0.002]], 48); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; b.at(Math.cos(a) * 3.05, Y + 0.005, cz + Math.sin(a) * 3.05, -a, () => b.quad(red, [-1.4, 0, 0], [0, 0, 0.3], [1.4, 0, 0], [0, 0, -0.3])); }
        title(v, '#c8962e');
      },
    };
  },

  // ---- Constructivism: red kiosk, diagonals
  oktyabrya: () => {
    const wh = M('plaster', 0xf1eee6, { rough: 0.7 }), red = M(null, 0xc92a1e, { rough: 0.4 }), bk = M(null, 0x17181a, { rough: 0.45 });
    return {
      wall: wh, floor: M('granite', 0x9a9a98, { rough: 0.3, mirror: 0.6 }), plinth: bk, frame: bk, light: lamp(0xfff4e6, 3.4), sign: '#c92a1e', signInk: '#fff',
      machine: 'totem', machineColor: 0xc92a1e, desk: { outline: 'rect', counter: bk, back: 0xf1eee6, body: red, roof: bk }, booth: { shape: 'box', body: bk, cap: red },
      pass: { tile: M('metroTile', 0xefece4, { rough: 0.25 }), band: M('metroTile', 0xb8362c, { rough: 0.25 }) },
      esc: esc({ deck: M(null, 0xb3261a, { rough: 0.35 }), clad: bk, side: M('metal', 0x5a5e62, { rough: 0.45, metal: 0.8 }), line: undefined, lamps: 'stick', metal: bk, glow: lamp(0xfff2e2, 3.2), walls: 'stripes', accent: red }),
      build(v) {
        const { b, Y, X, T, z0, z1 } = v; flat(v, bk);
        // Diagonal beams and light bars.
        for (let k = -3; k <= 3; k++) b.box(k % 2 ? red : wh, k * 3.6, T - 0.2, (z0 + z1) / 2 + k * 0.6, 0.42, 0.4, 13, { ry: 0.55 }); for (let k = -4; k <= 4; k++) b.box(v.look.light, k * 2.9 + 0.9, T - 0.06, (z0 + z1) / 2 - 1 + ((k * 37) % 5) * 0.9, 0.12, 0.06, 7.5, { ry: 0.55 });
        for (const x of [-6.9, 6.9]) for (const z of [-76, -86.4, -94.4]) { b.box(bk, x, (Y + T) / 2, z, 0.5, T - Y, 0.5); b.box(red, x, Y + 2.3, z, 0.54, 0.7, 0.54); v.solid(x - 0.26, z - 0.26, x + 0.26, z + 0.26, 4); }
        // Wedge, circle and bars on the left wall.
        const xw = -X; b.cyl(red, xw + 0.03, Y + 2.35, -92.6, 1.25, 1.25, 0.05, 48, { rz: Math.PI / 2 }); b.cyl(wh, xw + 0.045, Y + 2.35, -92.6, 0.62, 0.62, 0.05, 40, { rz: Math.PI / 2 }); for (const [y, l, m] of [[1.2, 7, bk], [1.55, 4.6, red], [3.5, 6, bk]] as const) b.box(m, xw + 0.035, Y + y, -85.6 - l / 4, 0.05, 0.16, l); b.shape(bk, [[-1.6, 0], [1.9, 0.75], [-1.2, 1.4]], 0.05, xw + 0.02, Y + 1.9, -86.4, { ry: Math.PI / 2 });
        // Poster letters on the right wall behind the office.
        const art = panel(7.4, 2.6, 110, (g: G, W, H) => { g.fillStyle = '#f1eee6'; g.fillRect(0, 0, W, H); g.save(); g.translate(W * 0.5, H * 0.5); g.rotate(-0.18); g.fillStyle = '#c92a1e'; g.fillRect(-W, H * 0.02, W * 2, H * 0.34); g.fillStyle = '#17181a'; g.fillRect(-W, -H * 0.3, W * 0.9, H * 0.08); g.font = `900 ${H * 0.3}px ${TEXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('БИЛЕТ', -W * 0.16, -H * 0.12); g.fillStyle = '#fff'; g.fillText('ЕСТЬ', W * 0.13, H * 0.2); g.restore(); g.fillStyle = '#17181a'; g.beginPath(); g.arc(W * 0.9, H * 0.24, H * 0.16, 0, 7); g.fill(); }, { rough: 0.6 });
        v.add(art, X - 0.03, Y + 2.0, -85.6, -Math.PI / 2);
        title(v, '#c92a1e');
      },
    };
  },

  // ---- Machine works: brick, trusses, crane
  transmash: () => {
    const brick = M('brick', 0xc9927a, { rough: 0.85 }), st = M('rivet', 0x5d666b, { rough: 0.55, metal: 0.7 }), yel = M(null, 0xe8b71d, { rough: 0.45 });
    return {
      wall: brick, floor: M('concrete', 0x8d8c88, { rough: 0.42, mirror: 0.4 }), plinth: M('concrete', 0x4c4d4e, { rough: 0.8 }), frame: darkSteel(), light: lamp(0xffd9a4, 3.6), sign: '#e8b71d', signInk: '#17181a',
      machine: 'industrial', machineColor: 0xe8641b, desk: { outline: 'hex', counter: M('metal', 0x8d949a, { rough: 0.45, metal: 0.85 }), back: 0xd6cdb9, signY: 2.95 }, booth: { shape: 'box', body: M('rivet', 0xe0a81c, { rough: 0.5, metal: 0.3 }), cap: st },
      pass: { tile: M('brick', 0xcfa08a, { rough: 0.85 }), band: yel },
      esc: esc({ deck: M('ribbed', 0x757c81, { rough: 0.5, metal: 0.8 }), vault: M('concrete', 0xc9c6bd, { rough: 0.9, glow: 0.1 }), clad: M('concrete', 0x6c6d6d, { rough: 0.9 }), side: st, line: undefined, lamps: 'lantern', metal: darkSteel(), glow: lamp(0xffc98a, 3.4), ribs: { mat: st, step: 1.5, depth: 0.14, width: 0.22 }, walls: 'none' }),
      rig: { sky: 0xffeed8, ground: 0xcbbca8, rect: 0xffe4c0 },
      build(v) {
        const { b, Y, X, T, z0, z1 } = v; flat(v, M('metal', 0x9aa3a8, { rough: 0.8, metal: 0.1, glow: 0.12 }));
        // Riveted roof trusses.
        each(z0 + 1.6, z1 - 1.6, 3.6, (z) => { for (const y of [T - 0.08, T - 0.82]) for (const q of SIDES) b.box(st, 0, y, z + q * 0.07, X * 2, 0.1, 0.05); for (let x = -X; x < X - 0.1; x += 1.5) { const u = Math.round((x + X) / 1.5) % 2; b.tube(st, [x, u ? T - 0.1 : T - 0.8, z], [x + 1.5, u ? T - 0.8 : T - 0.1, z], 0.035, 5); b.box(st, x, T - 0.45, z, 0.06, 0.7, 0.06); } });
        // Bridge crane with a hook.
        const cz = -89.4; for (const s of SIDES) { b.span(st, s * (X - 0.4), Y + 3.52, z0, s * (X - 0.1), Y + 3.72, z1); } for (const q of SIDES) b.box(yel, 0, Y + 3.86, cz + q * 0.42, X * 2 - 0.4, 0.3, 0.14); b.box(yel, 2.4, Y + 3.98, cz, 1.0, 0.36, 1.2, { bevel: 0.03 }); b.box(blackMat(), 2.4, Y + 3.94, cz + 0.61, 0.7, 0.2, 0.02); b.tube(blackMat(), [2.4, Y + 3.8, cz], [2.4, Y + 3.25, cz], 0.02, 6); b.box(yel, 2.4, Y + 3.18, cz, 0.24, 0.2, 0.16, { bevel: 0.02 }); b.torus(darkSteel(), 2.4, Y + 2.96, cz, 0.12, 0.032, 18, { rz: 0.6 }, 4.6);
        for (const x of [-6.9, 6.9]) for (const z of [-75.8, -79.6, -86.4, -93.2]) { for (const q of SIDES) b.box(st, x + q * 0.16, (Y + T) / 2, z, 0.05, T - Y, 0.4); b.box(st, x, (Y + T) / 2, z, 0.3, T - Y, 0.05); b.box(M('concrete', 0x4c4d4e), x, Y + 0.15, z, 0.62, 0.3, 0.62, { bevel: 0.03 }); for (let k = 0; k < 5; k++) b.box(k % 2 ? blackMat() : yel, x, Y + 0.4 + k * 0.2, z, 0.4, 0.2, 0.42); v.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 4); }
        // Enamel pendants.
        for (const x of [-9.4, -3.4, 3.4, 9.4]) for (const z of [-75.2, -78.8, -85.8, -93]) { b.tube(blackMat(), [x, T - 0.8, z], [x, Y + 3.42, z], 0.012, 5); b.lathe(M(null, 0x2f5a47, { rough: 0.35, double: true }), x, Y + 3.1, z, [[0.34, 0], [0.3, 0.06], [0.12, 0.2], [0.06, 0.34]], 22); b.cyl(v.look.light, x, Y + 3.12, z, 0.2, 0.2, 0.03, 18); }
        // Gears on the escalator wall and lit shop windows above the left wall.
        for (const [x, y, r, n] of [[-8.6, 2.3, 1.0, 18], [-6.85, 3.05, 0.62, 11], [8.7, 2.4, 0.95, 17], [6.95, 1.62, 0.6, 11]] as const) { const m = M('metal', 0x8b9196, { rough: 0.4, metal: 0.9 }); b.cyl(m, x, Y + y, z1 - 0.1, r * 0.88, r * 0.88, 0.14, 40, { rx: Math.PI / 2 }); b.cyl(darkSteel(), x, Y + y, z1 - 0.18, r * 0.3, r * 0.3, 0.1, 24, { rx: Math.PI / 2 }); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; b.box(m, x + Math.cos(a) * r * 0.94, Y + y + Math.sin(a) * r * 0.94, z1 - 0.1, r * 0.2, r * 0.17, 0.14, { rz: a }); } for (let k = 0; k < 5; k++) { const a = (k * Math.PI * 2) / 5; b.cyl(blackMat(), x + Math.cos(a) * r * 0.58, Y + y + Math.sin(a) * r * 0.58, z1 - 0.175, r * 0.15, r * 0.15, 0.02, 18, { rx: Math.PI / 2 }); } }
        each(-94.8, -85.2, 3.2, (z) => { b.box(lamp(0xcfe2ee, 1.15), -X + 0.02, Y + 2.4, z, 0.03, 1.9, 2.5); for (let k = -2; k <= 2; k++) b.box(darkSteel(), -X + 0.05, Y + 2.4, z + k * 0.62, 0.05, 1.9, 0.05); for (let k = -1.5; k <= 1.5; k++) b.box(darkSteel(), -X + 0.05, Y + 2.4 + k * 0.63, z, 0.05, 0.05, 2.5); });
      },
    };
  },

  // ---- Orbit: midnight blue, rings, a satellite
  kosmonavtov: () => {
    const navy = M('plaster', 0x1b2747, { rough: 0.6 }), white = M(null, 0xeef2f6, { rough: 0.25, env: 1.3 }), cy = lamp(0x8fe4ff, 2.6);
    return {
      wall: M(null, 0x24345c, { rough: 0.35, env: 1.2 }), floor: M('granite', 0x3a4660, { rough: 0.2, mirror: 0.9 }), plinth: white, frame: white, light: cy, sign: '#0c1836', signInk: '#c9f2ff',
      machine: 'totem', machineColor: 0xeef2f6, desk: { outline: 'oval', counter: white, back: 0xb9cbe6 }, booth: { shape: 'round', body: white, cap: M(null, 0x2a4f9a, { rough: 0.3 }) },
      pass: { tile: M('metroTile', 0x33456f, { rough: 0.2 }), band: M('metroTile', 0x8fe4ff, { rough: 0.2, glow: 0.3 }) },
      esc: esc({ deck: M('metal', 0x3a4350, { rough: 0.35, metal: 0.8 }), vault: navy, clad: white, side: white, line: undefined, ribs: { mat: lamp(0xa9ecff, 2.8), step: 2.6, depth: 0.06, width: 0.14 }, walls: 'none' }),
      rig: { sky: 0xdce9ff, ground: 0x6b7ba6, hemi: 1.35, rect: 0xe6f1ff }, posters: false,
      build(v) {
        const { b, Y, X, T, z0, z1, r } = v; flat(v, M('plaster', 0x0b1228, { rough: 0.9 }));
        for (let i = 0; i < 240; i++) b.sphere(lamp(i % 5 ? 0xeaf4ff : 0xffe2b0, 1.5 + (i % 3) * 1.2), (r() * 2 - 1) * X, T - 0.02, z0 + r() * (z1 - z0), 0.012 + r() * 0.022, 6);
        for (const [x, z, R, t] of [[0, -90.4, 2.9, 0.12], [0, -90.4, 2.0, -0.16], [-6.8, -78, 1.7, 0.1], [6.8, -78, 1.7, -0.1], [-7.4, -90, 1.4, 0.14], [7.4, -90, 1.4, -0.14]] as const) { b.torus(lamp(0xeef8ff, 3.4), x, T - 0.55, z, R, 0.05, 72, { rx: Math.PI / 2 + t }); b.torus(white, x, T - 0.5, z, R, 0.075, 72, { rx: Math.PI / 2 + t }); for (const q of [0.6, 2.7, 4.8]) b.tube(steel(), [x + Math.cos(q) * R, T - 0.5 - Math.sin(q) * Math.sin(t) * R, z + Math.sin(q) * R], [x + Math.cos(q) * R, T, z + Math.sin(q) * R], 0.01, 5); }
        // First satellite.
        const sy = Y + 3.2, sz = -90.4, chrome = M(null, 0xf2f6fa, { rough: 0.08, metal: 1, env: 2 }); b.sphere(chrome, 0, sy, sz, 0.42, 32); b.torus(steel(), 0, sy, sz, 0.424, 0.012, 40, { rx: 1.2 }); b.tube(steel(), [0, sy + 0.4, sz], [0, T, sz], 0.008, 5); for (const [ax, ay] of [[0.5, 0.42], [-0.5, 0.42], [0.42, -0.5], [-0.42, -0.5]]) b.tube(chrome, [ax * 0.45, sy + ay * 0.4, sz - 0.25], [ax * 2.1, sy + ay * 0.9 - 0.12, sz - 2.1], 0.014, 6);
        for (const x of [-6.9, 6.9]) for (const z of [-75.6, -80.6, -87.4, -94.2]) { b.cyl(white, x, (Y + T) / 2, z, 0.32, 0.32, T - Y, 30); for (const y of [0.35, 3.3]) b.torus(cy, x, Y + y, z, 0.33, 0.022, 36, { rx: Math.PI / 2 }); v.solid(x - 0.33, z - 0.33, x + 0.33, z + 0.33, 4); }
        // Airlock panels on the walls.
        for (const s of SIDES) for (const z of [-81.4, -95.4]) { const x = s * (X - 0.03); b.box(white, x, Y + 1.7, z, 0.08, 2.5, 1.7, { bevel: 0.035 }); b.cyl(M(null, 0x2a4f9a, { rough: 0.3 }), x - s * 0.05, Y + 2.05, z, 0.5, 0.5, 0.05, 32, { rz: Math.PI / 2 }); b.torus(steel(), x - s * 0.07, Y + 2.05, z, 0.5, 0.05, 36, { ry: Math.PI / 2 }); b.cyl(cy, x - s * 0.06, Y + 2.05, z, 0.2, 0.2, 0.06, 24, { rz: Math.PI / 2 }); }
        const inl = M('granite', 0x8fa6cf, { rough: 0.2, mirror: 0.8 }); for (const R of [1.7, 2.7, 3.7]) b.lathe(inl, 0, Y + 0.004, sz, [[R, 0], [R, 0.002], [R - 0.05, 0.002]], 72); for (const [R, a] of [[1.7, 0.7], [2.7, 2.4], [3.7, 4.2]]) b.cyl(M('granite', 0xf0b34a, { rough: 0.2, mirror: 0.6 }), Math.cos(a) * R, Y + 0.004, sz + Math.sin(a) * R, 0.17, 0.17, 0.006, 24);
        title(v, '#d6f3ff', 1.4);
      },
    };
  },

  // ---- Railway station: glazed vault, clock, departures
  vokzal: () => {
    const trav = M('marble', 0xe0cfae, { rough: 0.4 }), iron = M('rivet', 0x2f4a44, { rough: 0.5, metal: 0.6 }), wood = M('wood', 0x8a5430, { rough: 0.4 });
    return {
      wall: trav, floor: M('granite', 0xb9ae9c, { rough: 0.28, mirror: 0.6 }), plinth: M('stone', 0x4a4038, { rough: 0.4 }), frame: wood, light: lamp(0xffe2b4, 3.4), sign: '#1f3f38', signInk: '#ffe9c2',
      machine: 'classic', machineColor: 0x1f4a40, desk: { outline: 'tall', counter: wood, back: 0xead9b4, signY: 3.0 }, booth: { shape: 'hex', body: wood, cap: M(null, 0x1f3f38, { rough: 0.4 }) },
      pass: { tile: M('metroTile', 0xefe3c8, { rough: 0.25 }), band: M('metroTile', 0x24564b, { rough: 0.25 }) },
      esc: esc({ deck: wood, clad: trav, side: bronze(), line: undefined, lamps: 'globe', metal: bronze(), glow: lamp(0xffe2b4, 3), ribs: { mat: iron, step: 3.0, depth: 0.14, width: 0.18 }, walls: 'posters' }),
      rig: { sky: 0xfff1dc, rect: 0xffecd0 },
      build(v) {
        const { b, Y, X, T, z0, z1 } = v, arc = archPts(-X, X, Y + 3.35, T, 30); b.sweep(lamp(0xf3efe0, 0.92), arc, z0, z1, { smooth: true, shade: (i) => 0.7 + 0.35 * Math.sin((i / 30) * Math.PI) });
        each(z0 + 0.4, z1 - 0.4, 2.65, (z) => { for (let i = 0; i < 30; i++) b.tube(iron, [arc[i][0], arc[i][1] - 0.08, z], [arc[i + 1][0], arc[i + 1][1] - 0.08, z], 0.07, 6); for (let i = 2; i < 30; i += 2) b.sphere(bronze(), arc[i][0], arc[i][1] - 0.15, z, 0.035, 8); }); for (let i = 3; i < 30; i += 3) b.box(iron, arc[i][0], arc[i][1] - 0.05, (z0 + z1) / 2, 0.06, 0.08, z1 - z0);
        for (const s of SIDES) b.span(M('stone', 0xefe4cc, { rough: 0.6 }), s * X, Y + 3.2, z0, s * (X - 0.22), Y + 3.4, z1, { bevel: 0.03 });
        for (const x of [-7.6, 7.6]) for (const z of [-75.8, -86.6, -93.4]) { b.cyl(iron, x, (Y + T) / 2, z, 0.13, 0.11, T - Y - 0.5, 18); b.cyl(iron, x, Y + 0.25, z, 0.26, 0.2, 0.5, 18); b.torus(bronze(), x, Y + 0.52, z, 0.19, 0.03, 24, { rx: Math.PI / 2 }); for (const q of SIDES) { b.tube(iron, [x, Y + 2.7, z], [x + q * 0.55, Y + 2.95, z], 0.022, 6); b.sphere(v.look.light, x + q * 0.6, Y + 3.12, z, 0.17, 18); } v.solid(x - 0.26, z - 0.26, x + 0.26, z + 0.26, 4); }
        // Departure board with a station clock.
        const bz = -87.2; b.box(blackMat(), 0, Y + 3.18, bz, 6.7, 1.0, 0.2, { bevel: 0.02 }); for (const s of SIDES) b.tube(iron, [s * 2.6, Y + 3.6, bz], [s * 2.6, T - 0.1, bz], 0.03, 6);
        const rows = [['6:12', 'Новосибирск'], ['7:40', 'Бийск'], ['9:05', 'Рубцовск'], ['11:58', 'Москва'], ['14:20', 'Кемерово'], ['16:45', 'Томск']];
        for (const e of SIDES) for (const k of SIDES) v.add(panel(2.55, 0.86, 200, (g: G, W, H) => { g.fillStyle = '#0c0e10'; g.fillRect(0, 0, W, H); rows.slice(k > 0 ? 0 : 3, k > 0 ? 3 : 6).forEach(([t, n], i) => { const y = H * (0.2 + i * 0.3); for (let q = 0; q < 17; q++) { g.fillStyle = '#1d2226'; g.fillRect(W * (0.02 + q * 0.057), y - H * 0.12, W * 0.05, H * 0.24); } g.fillStyle = '#ffd98a'; g.textBaseline = 'middle'; g.font = `700 ${H * 0.2}px ${TEXT}`; g.textAlign = 'left'; g.fillText(t, W * 0.035, y); g.font = `700 ${fit(g, n, W * 0.64, H * 0.2, TEXT, 700)}px ${TEXT}`; g.fillText(n, W * 0.31, y); }); }, { glow: 1.1 }), k * e * 1.98, Y + 3.18, bz + e * 0.105, e > 0 ? 0 : Math.PI);
        for (const e of SIDES) { b.cyl(bronze(), 0, Y + 3.2, bz + e * 0.1, 0.62, 0.62, 0.12, 40, { rx: Math.PI / 2 }); v.add(clockFace(1.1, '#fff8e6', '#1b1712', { ppm: 220, glow: 1.25 }), 0, Y + 3.2, bz + e * 0.172, e > 0 ? 0 : Math.PI); }
        // Luggage left by the wall.
        for (const [x, z, w, h, c] of [[-9.2, -96.4, 0.62, 0.46, 0x6b3f22], [-8.55, -96.45, 0.46, 0.6, 0x24564b], [-9.1, -96.4, 0.5, 0.34, 0x8a2f26]] as const) { const y = c === 0x8a2f26 ? 0.64 : h / 2; b.box(M('fabric', c, { rough: 0.6 }), x, Y + y, z, w, h, 0.24, { bevel: 0.03 }); b.box(bronze(), x, Y + y, z + 0.125, w * 0.5, 0.03, 0.01); }
        const dk = M('granite', 0x6b5a48, { rough: 0.28, mirror: 0.6 }); each(-95.5, -84.5, 1.1, (z, i) => { for (const x of [-1.1, 0, 1.1]) if ((i + x / 1.1) % 2 === 0) b.floor(dk, x - 0.55, z - 0.55, x + 0.55, z + 0.55, Y + 0.004); });
      },
    };
  },

  // ---- The eighties: orange tiles, drum lamps
  malakhova: () => {
    const or = M('metroTile', 0xe07a2c, { rough: 0.2, env: 1.2 }), cream = M(null, 0xf6efdf, { rough: 0.45 }), br = M('metroTile', 0x7a3d1c, { rough: 0.22 });
    return {
      wall: or, floor: M('granite', 0xb7a893, { rough: 0.3, mirror: 0.55 }), plinth: br, frame: cream, light: lamp(0xffe2b0, 3), sign: '#5a2c12', signInk: '#ffd9a0',
      machine: 'retro', machineColor: 0xf0a23a, desk: { outline: 'oval', counter: cream, back: 0xf3d9ab, signY: 2.78 }, booth: { shape: 'round', body: br, cap: cream },
      pass: { tile: M('metroTile', 0xf3e6cf, { rough: 0.22 }), band: or },
      esc: esc({ deck: M(null, 0xe07a2c, { rough: 0.35 }), clad: br, vault: cream, line: undefined, lamps: 'globe', metal: cream, glow: lamp(0xffd89c, 3), walls: 'posters' }),
      rig: { sky: 0xfff0da, rect: 0xffe6c2 },
      build(v) {
        const { b, Y, X, T, z0, z1 } = v; flat(v, M('plaster', 0x4a2a18, { rough: 0.9 }));
        // Field of drum lamps.
        for (let x = -X + 0.9; x < X - 0.4; x += 1.28) each(z0 + 0.8, z1 - 0.8, 1.29, (z, i) => { const q = Math.round((x + X) / 1.28), h = 0.24 + 0.14 * Math.abs(Math.sin(q * 0.8 + i * 0.5)); b.cyl(cream, x, T - h / 2, z, 0.5, 0.5, h, 18); if ((q + i) % 2 === 0) b.cyl(lamp(0xfff0d2, 2.5), x, T - h - 0.004, z, 0.38, 0.38, 0.012, 18); else b.cyl(or, x, T - h - 0.003, z, 0.36, 0.36, 0.01, 18); });
        for (const x of [-6.9, 6.9]) for (const z of [-75.8, -80, -87.4, -94.2]) { b.cyl(or, x, Y + 1.5, z, 0.42, 0.42, 3.0, 26); b.cyl(br, x, Y + 0.16, z, 0.45, 0.45, 0.32, 26); b.lathe(cream, x, Y + 2.9, z, [[0.43, 0], [0.44, 0.1], [0.55, 0.42], [0.86, 0.78], [0.9, 0.82]], 30); b.torus(lamp(0xffe2b0, 3), x, Y + 2.95, z, 0.45, 0.02, 30, { rx: Math.PI / 2 }); v.solid(x - 0.43, z - 0.43, x + 0.43, z + 0.43, 4); }
        // Ceramic suns.
        for (const [x, z, ry] of [[-8.4, z0 + 0.02, 0], [8.4, z0 + 0.02, 0], [-8.2, z1 - 0.02, Math.PI], [8.2, z1 - 0.02, Math.PI]] as const) [0x7a3d1c, 0xb5491f, 0xe07a2c, 0xf5b048, 0xffe0a0].forEach((c, i) => b.cyl(M(null, c, { rough: 0.18, env: 1.3 }), x, Y + 1.95, z + Math.cos(ry) * 0.02 * (i + 1), 1.35 - i * 0.26, 1.35 - i * 0.26, 0.04, 40, { rx: Math.PI / 2 }));
        const dk = M('granite', 0x7a4a2c, { rough: 0.28, mirror: 0.6 }); for (const z of [-94, -90.5, -87, -79.5, -76]) for (const x of [-2, 2]) b.lathe(dk, x, Y + 0.004, z, [[0.95, 0], [0.95, 0.002], [0.62, 0.002]], 40);
      },
    };
  },

  // ---- Night road: black glass and traces of headlights
  pavlovsky: () => {
    const bk = M(null, 0x111317, { rough: 0.16, env: 1.4 }), wl = lamp(0xfff2dc, 3.4), rl = lamp(0xff3a28, 3), glow = M(null, 0xf4f6f8, { rough: 0.4, glow: 0.8 });
    return {
      wall: bk, floor: M('granite', 0x2a2d32, { rough: 0.16, mirror: 1 }), plinth: steel(), frame: steel(), light: wl, sign: '#f4f6f8', signInk: '#111317',
      machine: 'totem', machineColor: 0x22262c, desk: { outline: 'rect', counter: steel(), back: 0xffffff, body: glow, roof: bk }, booth: { shape: 'box', body: glow, cap: bk },
      pass: { tile: M(null, 0x1c1f24, { rough: 0.2, env: 1.2 }), band: M(null, 0xf4f6f8, { rough: 0.3, glow: 0.9 }) },
      esc: esc({ deck: M('metal', 0x2a2e33, { rough: 0.3, metal: 0.8 }), vault: M('plaster', 0x17191d, { rough: 0.92 }), clad: bk, side: M(null, 0x20242a, { rough: 0.15, env: 1.4 }), line: wl, walls: 'waves', accent: rl }),
      rig: { sky: 0xdfe4ee, ground: 0x5b606c, hemi: 1.25, rect: 0xfff1e0, k: 1.7, exposure: 1.05 },
      build(v) {
        const { b, Y, X, T, z0, z1, r } = v; flat(v, M('plaster', 0x0d0f12, { rough: 0.5 }));
        // Traces on walls and ceiling: white ones arrive, red ones leave.
        for (const s of SIDES) for (let k = 0; k < 6; k++) { const m = s > 0 ? wl : rl, y0 = 3.0 + k * 0.15, a = -92 + r() * 8, c = a + 2 + r() * 4, dy = (r() - 0.5) * 0.3; line3(v, m, [[s * (X - 0.03), Y + y0, z0], [s * (X - 0.03), Y + y0, a], [s * (X - 0.03), Y + y0 + dy, c], [s * (X - 0.03), Y + y0 + dy, z1]], 0.011 + r() * 0.009, 5); }
        for (let k = 0; k < 16; k++) { const s = k % 2 ? 1 : -1, x0 = s * (0.7 + k * 0.66), xe = s * (0.4 + (k >> 1) * 0.36), m = s > 0 ? wl : rl; line3(v, m, Array.from({ length: 14 }, (_, i): V3 => { const t = i / 13, q = t * t * (3 - 2 * t); return [x0 + (xe - x0) * q, T - 0.03, z0 + (z1 - z0) * t]; }), 0.016 + (k % 3) * 0.008, 5); }
        for (const x of [-7.6, 7.6]) for (const z of [-75.8, -79, -86, -94.4]) { b.box(bk, x, (Y + T) / 2, z, 0.42, T - Y, 0.42, { bevel: 0.03 }); for (const q of SIDES) { b.box(wl, x + q * 0.212, (Y + T) / 2, z, 0.008, T - Y - 0.3, 0.05); b.box(wl, x, (Y + T) / 2, z + q * 0.212, 0.05, T - Y - 0.3, 0.008); } v.solid(x - 0.22, z - 0.22, x + 0.22, z + 0.22, 4); }
        for (const s of SIDES) for (const o of [2.6, 2.75]) b.span(s > 0 ? wl : rl, s * o - 0.012, Y - 0.01, z0, s * o + 0.012, Y + 0.004, z1);
        // Night panorama of the road.
        const art = panel(8, 2.2, 90, (g: G, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0b0f1c'); q.addColorStop(1, '#2a2233'); g.fillStyle = q; g.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { const w = W * (0.02 + r() * 0.04), h = H * (0.2 + r() * 0.4), x = r() * W; g.fillStyle = '#151a28'; g.fillRect(x, H * 0.72 - h, w, h); g.fillStyle = '#ffcf87'; for (let k = 0; k < 16; k++) if (r() < 0.5) g.fillRect(x + r() * w * 0.8, H * 0.72 - r() * h, 2.4, 2.4); } for (let k = 0; k < 14; k++) { g.strokeStyle = k % 2 ? 'rgba(255,240,210,.9)' : 'rgba(255,60,40,.9)'; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(0, H * (0.74 + k * 0.018)); g.bezierCurveTo(W * 0.3, H * (0.7 + k * 0.022), W * 0.6, H * (0.86 - k * 0.006), W, H * (0.76 + k * 0.016)); g.stroke(); } }, { glow: 1.1 });
        v.add(art, -X + 0.04, Y + 1.8, -87.6, Math.PI / 2); b.box(steel(), -X + 0.015, Y + 1.8, -87.6, 0.03, 2.3, 8.1);
      },
    };
  },

  // ---- Edge of the pine forest: a log house
  vlasikha: () => {
    const log = M('log', 0xc9935c, { rough: 0.75 }), pale = M('wood', 0xe0bd8c, { rough: 0.55 }), dark = M('wood', 0x7a4f2e, { rough: 0.65 }), blue = M('wood', 0x5b93b8, { rough: 0.6 }), white = M('wood', 0xf3efe6, { rough: 0.6 });
    return {
      wall: log, floor: M('wood', 0xb98552, { rough: 0.45, tile: 2.2 }), plinth: M('stone', 0x6e746b, { rough: 0.7 }), frame: white, light: lamp(0xffd08a, 3.2), sign: '#24452f', signInk: '#ffe9bd',
      machine: 'wood', machineColor: 0xb07a48, desk: { outline: 'rect', counter: pale, back: 0xe9cf9f, signY: 3.0 }, booth: { shape: 'box', body: log, cap: dark },
      pass: { tile: M('metroTile', 0xe6e3d2, { rough: 0.3 }), band: M('metroTile', 0x3c6a48, { rough: 0.3 }) },
      esc: esc({ deck: pale, vault: M('wood', 0xd2a673, { rough: 0.6 }), clad: dark, side: dark, line: undefined, lamps: 'lantern', metal: blackMat(), glow: lamp(0xffc98a, 3), ribs: { mat: dark, step: 2.2, depth: 0.12, width: 0.2 }, walls: 'lamella', accent: pale }),
      rig: { sky: 0xffeccf, ground: 0xd6b58c, rect: 0xffdfae }, posters: false,
      build(v) {
        const { b, Y, X, T, z0, z1 } = v, eave = Y + 3.35; b.sweep(M('wood', 0xd8ae78, { rough: 0.6 }), [[-X, eave], [0, T], [X, eave]], z0, z1);
        // Rafters, ties and posts.
        const L = Math.hypot(X, T - eave), a = Math.atan2(T - eave, X); each(z0 + 0.3, z1 - 0.3, 3.0, (z) => { for (const s of SIDES) b.box(dark, (s * X) / 2, (T + eave) / 2 - 0.1, z, L, 0.2, 0.2, { rz: -s * a }); b.box(dark, 0, Y + 3.46, z, X * 2, 0.18, 0.16); b.box(dark, 0, (Y + 3.46 + T) / 2, z, 0.16, T - Y - 3.46, 0.16); for (const s of SIDES) b.tube(dark, [s * 3.2, Y + 3.5, z], [s * 1.2, T - 0.32, z], 0.06, 7); }); b.box(dark, 0, T - 0.12, (z0 + z1) / 2, 0.24, 0.24, z1 - z0);
        for (const x of [-6.4, 6.4]) for (const z of [-75.6, -79.4, -87, -94.2]) { b.cyl(M('log', 0xb98552, { rough: 0.7 }), x, Y + 1.7, z, 0.2, 0.18, 3.4, 18); b.cyl(M('stone', 0x6e746b, { rough: 0.7 }), x, Y + 0.1, z, 0.3, 0.27, 0.2, 18); for (const q of SIDES) { b.tube(dark, [x, Y + 2.6, z], [x + q * 0.8, Y + 3.4, z], 0.055, 7); b.tube(dark, [x, Y + 2.6, z], [x, Y + 3.4, z + q * 0.8], 0.055, 7); } v.solid(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 4); }
        // Lanterns on chains.
        for (const x of [-3.2, 3.2]) for (const z of [-75.8, -79.5, -86.6, -91.4]) { b.tube(blackMat(), [x, Y + 4.2, z], [x, Y + 3.3, z], 0.01, 5); b.cyl(blackMat(), x, Y + 3.24, z, 0.2, 0.03, 0.14, 6); b.cyl(v.look.light, x, Y + 3.03, z, 0.09, 0.13, 0.28, 6); b.cyl(blackMat(), x, Y + 2.87, z, 0.06, 0.1, 0.04, 6); }
        // Village windows with carved frames.
        for (const [x, z, ry] of [[-X, -81, Math.PI / 2], [-X, -94.2, Math.PI / 2], [X, -81, -Math.PI / 2], [X, -84.4, -Math.PI / 2], [X, -94.2, -Math.PI / 2]] as const) b.at(x, Y, z, ry, () => {
          b.box(lamp(0xffd08a, 1.3), 0, 1.75, 0.02, 0.86, 1.1, 0.03); for (const q of SIDES) { b.box(M('fabric', 0xf6ece0, { rough: 0.9, glow: 0.4 }), q * 0.31, 1.86, 0.045, 0.24, 0.86, 0.02); b.box(blue, q * 0.52, 1.75, 0.06, 0.18, 1.3, 0.1, { bevel: 0.015 }); b.box(white, q * 0.84, 1.75, 0.05, 0.42, 1.2, 0.05, { bevel: 0.012 }); for (let k = 0; k < 2; k++) b.box(blue, q * 0.84, 1.45 + k * 0.6, 0.08, 0.26, 0.26, 0.02, { rz: Math.PI / 4 }); }
          b.box(white, 0, 1.75, 0.05, 0.05, 1.1, 0.04); b.box(white, 0, 1.98, 0.05, 0.86, 0.05, 0.04); b.box(blue, 0, 1.1, 0.1, 1.24, 0.12, 0.2, { bevel: 0.02 }); b.shape(blue, [[-0.68, 0], [0.68, 0], [0.62, 0.12], [0.34, 0.2], [0.18, 0.42], [0, 0.5], [-0.18, 0.42], [-0.34, 0.2], [-0.62, 0.12]], 0.08, 0, 2.4, 0.02, { bevel: 0.012 }); b.cyl(white, 0, 2.6, 0.11, 0.09, 0.09, 0.03, 16, { rx: Math.PI / 2 }); b.shape(white, [[-0.55, 0], [0.55, 0], [0.3, -0.12], [0, -0.22], [-0.3, -0.12]], 0.05, 0, 1.03, 0.03);
        });
        // Whitewashed stove by the door.
        const st = M('plaster', 0xf6f2ea, { rough: 0.85 }), x = -8.3, z = z0 + 0.72; b.box(st, x, Y + 0.6, z, 1.9, 1.2, 1.3, { bevel: 0.05 }); b.box(st, x, Y + 2.2, z - 0.2, 1.2, 2.1, 0.86, { bevel: 0.05 }); b.box(M('metroTile', 0x4f86a8, { rough: 0.2 }), x, Y + 1.22, z, 1.98, 0.07, 1.36, { bevel: 0.01 }); b.shape(blackMat(), archPts(-0.3, 0.3, 0.35, 0.72, 12).concat([[0.3, 0.12], [-0.3, 0.12]]), 0.02, x, Y + 0.05, z + 0.65); b.box(lamp(0xff8a3a, 2.6), x, Y + 0.26, z + 0.675, 0.42, 0.12, 0.01); b.lathe(M(null, 0xc98a2e, { rough: 0.25, metal: 0.8 }), x + 0.62, Y + 1.26, z + 0.3, [[0.1, 0], [0.07, 0.05], [0.14, 0.12], [0.17, 0.26], [0.13, 0.36], [0.05, 0.4], [0.06, 0.46], [0, 0.48]], 20); v.solid(x - 0.95, z - 0.66, x + 0.95, z + 0.66, 3);
      },
    };
  },

  // ---- Old town: brick vaults and street lamps
  kutuzovskaya: () => {
    const cream = M('plaster', 0xf1e6cb, { rough: 0.7 }), white = M('marble', 0xf6f1e6, { rough: 0.22, env: 1.2 }), g = gold(), green = M('marble', 0x1f4a38, { rough: 0.2, env: 1.3 }), fab = [0x8a231d, 0x1f4a38, 0x23405f].map((c) => M('fabric', c, { rough: 0.9, double: true, glow: 0.08 }));
    return {
      wall: cream, floor: M('granite', 0xd2c9ba, { rough: 0.24, mirror: 0.7 }), plinth: green, frame: g, light: lamp(0xffe9c4, 3.2), sign: '#7c2a24', signInk: '#ffe9b8',
      machine: 'classic', machineColor: 0x1f4a38, desk: { outline: 'arch', counter: green, back: 0xf3dfae, signY: 3.12 }, booth: { shape: 'round', body: white, cap: g }, pass: { tile: M('marble', 0xf1ead9, { rough: 0.25 }), band: M('marble', 0x7c2a24, { rough: 0.25 }) },
      esc: esc({ deck: M('wood', 0x6b3f26, { rough: 0.35 }), clad: white, side: bronze(), line: undefined, lamps: 'torch', metal: g, glow: lamp(0xffe6bc, 3.4), ribs: { mat: white, step: 4.2, depth: 0.09, width: 0.4 }, walls: 'none' }), rig: { sky: 0xfff6e6, ground: 0xd8c8a8, rect: 0xffefd0 },
      build(v) {
        const { b, Y, X, T, z0, z1 } = v; flat(v, cream); const C = 6.5;
        for (const s of SIDES) { b.span(white, s * (C - 0.45), T - 0.55, z0, s * (C + 0.45), T, z1); b.span(g, s * (C - 0.47), T - 0.3, z0, s * (C - 0.44), T - 0.24, z1); for (const z of [-93, -88.6, -78.6, -74.8]) column(v, s * C, z, 0.34, white, g, T - 0.55); }
        each(z0 + 0.4, z1 - 0.4, 2.42, (z) => { b.box(white, 0, T - 0.1, z, C * 2 - 0.9, 0.2, 0.3); for (const s of SIDES) b.box(white, s * (C + 0.45 + X) / 2, T - 0.08, z, X - C - 0.45, 0.16, 0.3); }); for (const x of [-3.6, 3.6]) b.span(white, x - 0.14, T - 0.2, z0, x + 0.14, T, z1);
        each(z0 + 1.6, z1 - 1.6, 2.42, (z) => { for (const x of [-4.8, 4.8]) b.sphere(g, x, T - 0.02, z, 0.2, 10, 0.4); });
        // Candle chandeliers.
        for (const z of [-93.4, -86.1, -78.8]) { b.tube(g, [0, T, z], [0, T - 0.5, z], 0.025, 6); b.torus(g, 0, T - 0.72, z, 1.25, 0.045, 48, { rx: Math.PI / 2 }); b.torus(g, 0, T - 0.5, z, 0.7, 0.035, 36, { rx: Math.PI / 2 }); for (let k = 0; k < 20; k++) { const a = (k * Math.PI) / 10; b.cyl(v.look.light, Math.cos(a) * 1.25, T - 0.56, z + Math.sin(a) * 1.25, 0.032, 0.026, 0.24, 7); if (k % 5 === 0) line3(v, g, [[Math.cos(a) * 1.25, T - 0.72, z + Math.sin(a) * 1.25], [0, T - 0.2, z]], 0.012, 4); } }
        // Colours on the walls, a gun with a pile of shot on each side.
        for (const s of SIDES) [-95.2, -80.2, -74.2].forEach((z, i) => { const x = s * (X - 0.09); b.tube(g, [x, Y + 3.9, z - 0.62], [x, Y + 3.9, z + 0.62], 0.03, 8); for (const e of SIDES) b.sphere(g, x, Y + 3.9, z + e * 0.64, 0.06, 10); const p: [V3, V3, V3, V3] = [[x, Y + 1.9, z - 0.5], [x, Y + 1.9, z + 0.5], [x, Y + 3.88, z + 0.5], [x, Y + 3.88, z - 0.5]]; b.quad(fab[i], p[0], p[1], p[2], p[3]); b.torus(g, x - s * 0.02, Y + 3.0, z, 0.27, 0.03, 26, { ry: Math.PI / 2 }); for (const r of [0.75, -0.75]) b.box(g, x - s * 0.02, Y + 3.0, z, 0.02, 0.62, 0.04, { rx: r }); b.box(g, x, Y + 1.9, z, 0.04, 0.08, 1.0); });
        for (const s of SIDES) { const x = s * 2.6, z = -88.4, wood = M('wood', 0x3f5a3a, { rough: 0.5 }), br = bronze(); b.box(green, x, Y + 0.12, z, 1.7, 0.24, 2.6, { bevel: 0.03 }); b.cyl(br, x, Y + 0.98, z + 0.15, 0.17, 0.12, 1.9, 20, { rx: Math.PI / 2 - 0.12 }); b.sphere(br, x, Y + 0.86, z - 0.86, 0.13, 12); b.torus(br, x, Y + 1.09, z + 1.08, 0.13, 0.04, 20, { rx: -0.12 }); b.box(wood, x, Y + 0.7, z - 0.5, 0.3, 0.2, 1.5, { rx: -0.22, bevel: 0.02 }); for (const e of SIDES) { b.torus(wood, x + e * 0.42, Y + 0.76, z + 0.15, 0.46, 0.05, 28, { ry: Math.PI / 2 }); b.cyl(br, x + e * 0.42, Y + 0.76, z + 0.15, 0.09, 0.09, 0.14, 14, { rz: Math.PI / 2 }); for (let k = 0; k < 5; k++) b.box(wood, x + e * 0.42, Y + 0.76, z + 0.15, 0.04, 0.88, 0.05, { rx: (k * Math.PI) / 5 }); } for (const [px, py, pz] of [[-0.12, 0, 0], [0.12, 0, 0], [0, 0, 0.2], [0, 0.19, 0.07]]) b.sphere(blackMat(), x + px, Y + 0.35 + py, z - 1.05 + pz, 0.115, 12); v.solid(x - 0.85, z - 1.3, x + 0.85, z + 1.35, 1.4); }
        title(v, '#7c2a24');
      },
    };
  },
  pokrovskaya: () => {
    const brick = M('brick', 0xd59a80, { rough: 0.85 }), white = M('stone', 0xf3efe6, { rough: 0.6 }), iron = blackMat();
    return {
      wall: brick, floor: M('stone', 0x8f8071, { rough: 0.5, mirror: 0.25 }), plinth: white, frame: white, light: lamp(0xffcf8e, 3.4), sign: '#1f3d33', signInk: '#ffe6b8',
      machine: 'classic', machineColor: 0x2c5446, desk: { outline: 'arch', counter: white, back: 0xf0d9ac, signY: 3.12 }, booth: { shape: 'hex', body: brick, cap: M(null, 0x1f3d33, { rough: 0.4 }) },
      pass: { tile: M('brick', 0xe0ae97, { rough: 0.85 }), band: white },
      esc: esc({ deck: M('wood', 0x6b3f26, { rough: 0.4 }), vault: brick, clad: white, side: M('metal', 0x5a5248, { rough: 0.5, metal: 0.7 }), line: undefined, lamps: 'lantern', metal: iron, glow: lamp(0xffc98a, 3.2), ribs: { mat: white, step: 3.4, depth: 0.09, width: 0.34 }, walls: 'none' }),
      rig: { sky: 0xffecd6, ground: 0xc9a894, rect: 0xffe0b8 },
      build(v) {
        const { b, Y, X, T, z0, z1 } = v, A = 6.35, B = 6.95, sp = Y + 2.5, top = Y + 3.9, zs = [z0, -92.6, -87.4, -79.2, -75.4, z1];
        const nave = archPts(-A, A, Y + 3.45, T, 26); b.sweep(brick, nave, z0, z1, { smooth: true }); for (const s of SIDES) b.sweep(brick, s > 0 ? archPts(B, X, Y + 3.2, Y + 4.3, 14) : archPts(-X, -B, Y + 3.2, Y + 4.3, 14), z0, z1, { smooth: true });
        for (const s of SIDES) {
          for (const z of zs.slice(1, -1)) { b.span(brick, s * A, Y + 0.4, z - 0.32, s * B, sp, z + 0.32); b.span(white, s * (A - 0.05), Y, z - 0.37, s * (B + 0.05), Y + 0.4, z + 0.37, { bevel: 0.02 }); b.span(white, s * (A - 0.05), sp - 0.14, z - 0.37, s * (B + 0.05), sp, z + 0.37, { bevel: 0.02 }); v.solid(Math.min(s * A, s * B), z - 0.32, Math.max(s * A, s * B), z + 0.32, 4); b.box(iron, s * (A - 0.16), Y + 2.15, z, 0.32, 0.03, 0.03); b.cyl(v.look.light, s * (A - 0.32), Y + 1.93, z, 0.055, 0.085, 0.22, 6); b.cyl(iron, s * (A - 0.32), Y + 2.09, z, 0.13, 0.02, 0.1, 6); }
          for (let i = 0; i < zs.length - 1; i++) { const za = zs[i] + (i ? 0.32 : 0), zb = zs[i + 1] - (i < zs.length - 2 ? 0.32 : 0), c = (za + zb) / 2, w = (zb - za) / 2, arch = archPts(-w, w, sp, Y + 3.45, 16); b.shape(brick, [[-w - 0.34, top], [-w - 0.34, sp], [-w, sp], ...arch, [w, sp], [w + 0.34, sp], [w + 0.34, top]], B - A, s > 0 ? A : -B, 0, c, { ry: Math.PI / 2 }); for (const x of [A, B]) line3(v, white, arch.map(([p, y]): V3 => [s * x, y + 0.04, c + p]), 0.05); }
        }
        each(z0 + 2.2, z1 - 2.2, 4.1, (z) => line3(v, white, nave.map(([x, y]): V3 => [x, y - 0.03, z]), 0.09, 6));
        // Street lamps of the old town.
        for (const [x, z] of [[-1.9, -89.8], [1.9, -89.8], [0, -76.4]]) { b.cyl(iron, x, Y + 1.5, z, 0.07, 0.04, 3.0, 12); b.lathe(iron, x, Y, z, [[0.24, 0], [0.24, 0.08], [0.13, 0.16], [0.11, 0.5], [0.07, 0.6]], 16); b.cyl(v.look.light, x, Y + 3.2, z, 0.1, 0.17, 0.36, 6); b.cyl(iron, x, Y + 3.45, z, 0.24, 0.03, 0.18, 6); b.cyl(iron, x, Y + 3.0, z, 0.05, 0.11, 0.06, 6); v.solid(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 3); }
        // Striped awnings over the ticket windows.
        const red = M('fabric', 0xb23a2e, { rough: 0.9, double: true }), wh = M('fabric', 0xf6efe0, { rough: 0.9, double: true }); for (const w of v.L.windows) for (let k = 0; k < 8; k++) { const z = w.z - 1.12 + k * 0.28; b.quad(k % 2 ? wh : red, [X - 0.7, Y + 2.42, z], [X - 0.7, Y + 2.42, z + 0.28], [X - 0.02, Y + 2.82, z + 0.28], [X - 0.02, Y + 2.82, z]); }
        title(v, '#f7f1e2');
      },
    };
  },

  // ---- Winter garden
  yubileyny: () => {
    const fr = M(null, 0xf4f7f5, { rough: 0.35 }), green = M('metroTile', 0x4c9a78, { rough: 0.22, env: 1.2 }), wood = M('wood', 0xc99a62, { rough: 0.5 });
    return {
      wall: green, floor: M('granite', 0xd6dacf, { rough: 0.3, mirror: 0.55 }), plinth: M('metroTile', 0x2a6a50, { rough: 0.22 }), frame: fr, light: lamp(0xfff0d2, 3), sign: '#1f5a43', signInk: '#fff',
      machine: 'totem', machineColor: 0xf1f4ee, desk: { outline: 'rect', counter: wood, back: 0xe6efdf, body: wood, roof: fr }, booth: { shape: 'round', body: wood, cap: fr },
      pass: { tile: M('metroTile', 0xeaf0e2, { rough: 0.22 }), band: green },
      esc: esc({ deck: wood, clad: green, line: undefined, lamps: 'globe', metal: fr, glow: lamp(0xfff0d2, 2.6), ribs: { mat: fr, step: 2.6, depth: 0.12, width: 0.1 }, vault: lamp(0xe4f5ff, 0.95), walls: 'green' }),
      rig: { sky: 0xf0fbff, ground: 0xc6d6c0, rect: 0xf4fcff, k: 1.6 }, posters: false,
      build(v) {
        const { b, Y, X, T, z0, z1, r } = v, arc = archPts(-X, X, Y + 3.2, T, 24), LEAF = [0x3f8b45, 0x5aa552, 0x2f6e3a, 0x86bf5e].map((q) => M(null, q, { rough: 0.75, double: true, glow: 0.14 }));
        b.sweep(lamp(0xe4f5ff, 1.45), arc, z0, z1, { smooth: true, shade: (i) => 0.65 + 0.45 * Math.sin((i / 24) * Math.PI) });
        each(z0 + 0.3, z1 - 0.3, 2.4, (z) => line3(v, fr, arc.map(([x, y]): V3 => [x, y - 0.05, z]), 0.055)); for (let i = 2; i < 24; i += 2) b.box(fr, arc[i][0], arc[i][1] - 0.04, (z0 + z1) / 2, 0.05, 0.07, z1 - z0);
        for (const x of [-7.4, 7.4]) for (const z of [-75.8, -85.2, -94]) { b.cyl(fr, x, Y + 2.1, z, 0.07, 0.06, 4.2, 14); for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + 0.78; b.tube(fr, [x, Y + 3.0, z], [x + Math.cos(a) * 1.0, Y + 4.1, z + Math.sin(a) * 1.0], 0.03, 6); } b.lathe(M('metroTile', 0xe9e2cf, { rough: 0.25 }), x, Y, z, [[0.5, 0], [0.56, 0.5], [0.48, 0.5], [0.46, 0.4], [0, 0.4]], 28); foliage(b, LEAF, x, Y + 0.75, z, 0.55, 0.38, 0.55, 120, 0.15, r); for (let q = 0; q < 26; q++) foliage(b, LEAF, x, Y + 0.9 + q * 0.09, z, 0.13, 0.08, 0.13, 5, 0.11, r); v.solid(x - 0.56, z - 0.56, x + 0.56, z + 0.56, 2); }
        // Flower beds along the walls.
        const bed = (x0: number, za: number, x1: number, zb: number) => { b.span(M('stone', 0xe5e2d8, { rough: 0.6 }), x0, Y, za, x1, Y + 0.45, zb, { bevel: 0.03 }); for (let z = za + 0.3; z < zb; z += 0.45) foliage(b, LEAF, (x0 + x1) / 2, Y + 0.72, z, 0.3, 0.36, 0.34, 44, 0.15, r); for (let k = 0; k < (zb - za) * 5; k++) b.sphere(M(null, [0xe86a8a, 0xf6d24a, 0xffffff][k % 3], { rough: 0.7, glow: 0.15 }), (x0 + x1) / 2 + (r() - 0.5) * 0.5, Y + 0.85 + r() * 0.25, za + r() * (zb - za), 0.045, 7); v.solid(x0, za, x1, zb, 1); };
        bed(-X, -95.6, -X + 0.7, -91.6); bed(X - 0.7, -85.4, X, -82.6); bed(X - 0.7, -80.6, X, -74); bed(-X, -75.4, -X + 0.7, -73);
        // Lemon tree in the middle of the room.
        const cz = -90.2; b.lathe(M('metroTile', 0xe9e2cf, { rough: 0.25 }), 0, Y, cz, [[0.85, 0], [0.85, 0.5], [0.76, 0.5], [0.76, 0.42], [0, 0.42]], 32); b.lathe(wood, 0, Y, cz, [[0.86, 0.36], [1.2, 0.36], [1.2, 0.4], [0.86, 0.4]], 32); b.tube(M('wood', 0x7a5a3e, { rough: 0.9 }), [0, Y + 0.4, cz], [0.05, Y + 1.9, cz], 0.06, 8); for (let k = 0; k < 5; k++) { const a = k * 1.26; b.tube(M('wood', 0x7a5a3e, { rough: 0.9 }), [0.04, Y + 1.5, cz], [Math.cos(a) * 0.7, Y + 2.5, cz + Math.sin(a) * 0.7], 0.022, 6); foliage(b, LEAF, Math.cos(a) * 0.68, Y + 2.55, cz + Math.sin(a) * 0.68, 0.5, 0.42, 0.5, 170, 0.12, r); } foliage(b, LEAF, 0, Y + 2.95, cz, 0.6, 0.4, 0.6, 200, 0.12, r); for (let k = 0; k < 14; k++) { const a = r() * 6.3; b.sphere(M(null, 0xf6cf3a, { rough: 0.5 }), Math.cos(a) * (0.6 + r() * 0.5), Y + 2.15 + r() * 0.8, cz + Math.sin(a) * (0.6 + r() * 0.5), 0.05, 9, 1.25); } v.solid(-0.9, cz - 0.9, 0.9, cz + 0.9, 3);
      },
    };
  },

  // ---- Flow: white layers with light between them
  potok: () => {
    const wh = M('plaster', 0xfafbfb, { rough: 0.5, bump: 0.2, glow: 0.34 }), aq = lamp(0x9fe9ff, 2.4), gl = M(null, 0xf6f8f8, { rough: 0.25, env: 1.2 });
    return {
      wall: M(null, 0xeff3f4, { rough: 0.35 }), floor: M('granite', 0xf0f1ef, { rough: 0.22, mirror: 0.8 }), plinth: M(null, 0xbfd6dd, { rough: 0.3 }), frame: M(null, 0x9fc6d2, { rough: 0.3 }), light: aq, sign: '#17647d', signInk: '#fff',
      machine: 'totem', machineColor: 0xf6f8f8, desk: { outline: 'oval', counter: gl, back: 0xd3e8ee }, booth: { shape: 'round', body: gl, cap: M(null, 0x9fc6d2, { rough: 0.3 }) },
      pass: { tile: M(null, 0xeef3f4, { rough: 0.3 }), band: M(null, 0x6fb9cf, { rough: 0.3 }) },
      esc: esc({ deck: gl, vault: wh, clad: gl, side: gl, line: aq, walls: 'waves', accent: aq }),
      rig: { sky: 0xf6fbfd, ground: 0xe3ebee, rect: 0xf6fcff }, posters: false,
      build(v) {
        const { b, Y, X, T, z0, z1 } = v; flat(v, lamp(0xeaf8ff, 1.25));
        // Three stepped layers on each side leave a winding channel of light.
        for (const s of SIDES) for (let k = 0; k < 3; k++) {
          const f = (z: number) => s * (1.0 + k * 1.75) + (1.25 - k * 0.2) * Math.sin(z * 0.36 + k * 0.35), y = T - 0.16 - k * 0.2, n = 44, zq = (i: number) => z0 + ((z1 - z0) * i) / n;
          for (let i = 0; i < n; i++) { const za = zq(i), zb = zq(i + 1), a = f(za), c = f(zb), e = s * X; b.quad(wh, ...((s > 0 ? [[a, y, za], [e, y, za], [e, y, zb], [c, y, zb]] : [[e, y, za], [a, y, za], [c, y, zb], [e, y, zb]]) as [V3, V3, V3, V3])); b.quad(wh, ...((s > 0 ? [[a, y, za], [c, y, zb], [c, y + 0.16, zb], [a, y + 0.16, za]] : [[c, y, zb], [a, y, za], [a, y + 0.16, za], [c, y + 0.16, zb]]) as [V3, V3, V3, V3])); b.tube(aq, [a - s * 0.012, y + 0.02, za], [c - s * 0.012, y + 0.02, zb], 0.012, 5); }
        }
        for (const x of [-6.9, 6.9]) for (const z of [-76, -88.4, -94]) { b.lathe(wh, x, Y, z, [[0.5, 0], [0.36, 0.2], [0.27, 0.9], [0.25, 1.7], [0.32, 2.5], [0.55, 3.2], [1.0, 3.75], [1.5, 3.98]], 36); b.torus(aq, x, Y + 0.015, z, 0.52, 0.018, 36, { rx: Math.PI / 2 }); v.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 4); }
        // Streamlines in relief along the walls.
        for (const s of SIDES) for (let k = 0; k < 7; k++) { const y0 = 2.98 + k * 0.1; line3(v, k % 3 === 1 ? aq : v.look.frame, Array.from({ length: 60 }, (_, i): V3 => { const z = z0 + ((z1 - z0) * i) / 59; return [s * (X - 0.02), Y + y0 + 0.16 * Math.sin(z * 0.5 + k * 0.18), z]; }), k % 3 === 1 ? 0.012 : 0.02); }
        const ink = M('granite', 0x31566a, { rough: 0.24, mirror: 0.7 }); for (const o of [-0.9, -0.3, 0.3, 0.9]) { const f = (z: number) => o * 1.7 + 0.8 * Math.sin(z * 0.36); for (let z = z0; z < z1 - 0.01; z += 0.5) { const e = Math.min(z + 0.5, z1); b.quad(ink, [f(e) - 0.035, Y + 0.004, e], [f(e) + 0.035, Y + 0.004, e], [f(z) + 0.035, Y + 0.004, z], [f(z) - 0.035, Y + 0.004, z]); } }
      },
    };
  },

  // ---- Emerald: a cut-stone ceiling
  izumrudny: () => {
    const st = M('marble', 0x24483b, { rough: 0.18, env: 1.3 }), gd = gold(), cut = [0x0f6b4a, 0x18845c, 0x0b4f38, 0x2aa374, 0x146f52].map((q) => M(null, q, { rough: 0.12, metal: 0.35, env: 2.2, glow: 0.14 })), ice = lamp(0xe2fff1, 2.8), mint = lamp(0x7dffc4, 2.4);
    return {
      wall: st, floor: M('granite', 0x2f5547, { rough: 0.2, mirror: 0.9 }), plinth: gd, frame: gd, light: mint, sign: '#0c2c21', signInk: '#c9ffe4',
      machine: 'totem', machineColor: 0x123a2c, desk: { outline: 'hex', counter: M('marble', 0xe6efe8, { rough: 0.2 }), back: 0xbfe3cf, signY: 2.92 }, booth: { shape: 'hex', body: cut[0], cap: gd },
      pass: { tile: M('metroTile', 0x2f6b55, { rough: 0.2 }), band: gd },
      esc: esc({ deck: M(null, 0x123a2c, { rough: 0.25, env: 1.3 }), vault: M('plaster', 0x1b3a2f, { rough: 0.92 }), clad: st, side: gd, line: undefined, ribs: { mat: mint, step: 2.9, depth: 0.05, width: 0.09 }, lamps: 'stick', metal: gd, glow: lamp(0xc9ffe4, 2.6), walls: 'none' }),
      rig: { sky: 0xe2fff0, ground: 0x6fa58c, hemi: 1.45, rect: 0xe9fff4, k: 1.6, exposure: 1.0 },
      build(v) {
        const { b, Y, X, T, z0, z1, r } = v, NX = 10, NZ = 11;
        const p = (i: number, k: number): V3 => { const h = Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1, g = Math.abs(Math.sin(i * 269.5 + k * 183.3) * 24634.6) % 1, inX = i > 0 && i < NX, inZ = k > 0 && k < NZ; return [-X + ((i + (inX ? (g - 0.5) * 0.7 : 0)) * X * 2) / NX, T - 0.02 - (inX && inZ ? h * 0.85 : 0.3), z0 + ((k + (inZ ? (h - 0.5) * 0.7 : 0)) * (z1 - z0)) / NZ]; };
        const m = () => (r() > 0.93 ? lamp(0x6df0b4, 0.8) : cut[Math.floor(r() * 5)]);
        for (let i = 0; i < NX; i++) for (let k = 0; k < NZ; k++) { const a = p(i, k), c = p(i + 1, k), d = p(i + 1, k + 1), e = p(i, k + 1); if ((i + k) % 2) { b.quad(m(), a, c, d, d); b.quad(m(), a, d, e, e); } else { b.quad(m(), a, c, e, e); b.quad(m(), c, d, e, e); } }
        for (const x of [-6.9, 6.9]) for (const z of [-75.8, -79.4, -87.6, -94]) { b.cyl(st, x, (Y + T) / 2, z, 0.36, 0.36, T - Y, 6); b.cyl(gd, x, Y + 0.14, z, 0.42, 0.42, 0.28, 6); b.cyl(gd, x, Y + 3.3, z, 0.4, 0.4, 0.06, 6); b.torus(mint, x, Y + 0.3, z, 0.38, 0.012, 6, { rx: Math.PI / 2 }); v.solid(x - 0.36, z - 0.36, x + 0.36, z + 0.36, 4); }
        // Crystal chandeliers.
        for (const [x, z, n] of [[0, -90, 40], [-4.4, -77, 16], [4.4, -77, 16]] as const) for (let k = 0; k < n; k++) { const a = k * 2.4, d = 0.09 * Math.sqrt(k) * 1.9, H = 0.3 + r() * 0.55, y = T - 0.75 - r() * 0.3, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d; b.tube(steel(), [cx, y, cz], [cx, T - 0.1, cz], 0.004, 4); b.cyl(ice, cx, y - H * 0.35, cz, 0.05, 0.028, H * 0.7, 5); b.cyl(ice, cx, y - H * 0.85, cz, 0.001, 0.05, H * 0.3, 5); }
        const pale = M('granite', 0x8fb7a2, { rough: 0.22, mirror: 0.8 }); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3, c = a + Math.PI / 3, q = (t: number, R: number): V3 => [Math.cos(t) * R, Y + 0.004, -90 + Math.sin(t) * R]; for (const R of [1.2, 2.4]) b.quad(pale, q(a, R), q(a, R - 0.08), q(c, R - 0.08), q(c, R)); b.quad(pale, q(a - 0.012, 2.35), q(a - 0.03, 1.2), q(a + 0.03, 1.2), q(a + 0.012, 2.35)); }
        title(v, '#d9ffe9', 1.2);
      },
    };
  },
};
