/** Shared building blocks of the platform halls. */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, blackMat } from '../gfx/materials';
import { DISPLAY, textSign } from '../gfx/signs';
import type { RectSpec, PointSpec } from '../gfx/LightRig';
import type { LineId, StationInfo } from '../data/network';
import type { Rng } from '../core/math';

/** Half length of the platform. */
export const HALF = 42;
/** Platform edge. */
export const EDGE = 6.02;
/** Track wall. */
export const WALLX = 9.9;
export const RAIL_Y = -1.04;
export const BED_Y = -1.5;
export const TUNNEL_R = 2.35;
export const TUNNEL_Y = 0.85;

export interface HallCtx {
  b: Builder;
  g: THREE.Group;
  st: StationInfo;
  line: LineId;
  r: Rng;
  solid(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void;
  add(o: THREE.Object3D, x: number, y: number, z: number, ry?: number): void;
  tick: ((t: number, dt: number) => void)[];
  /** Bench places: position and the direction the sitter faces. */
  seats: { x: number; z: number; ry: number }[];
}

export interface HallSpec {
  floor: THREE.Material; border: THREE.Material;
  /** End wall cladding and the frame of its openings. */
  end: THREE.Material; frame: THREE.Material;
  letters: string; lettersGlow?: number; lettersY: number;
  /** Where names and route strips go on the track wall, to keep clear of the decor. */
  nameZ?: number[]; nameW?: number; nameOff?: number; stripOff?: number; stripZ?: number[];
  /** Dark halls keep their ceilings dim. */
  dark?: boolean;
  /** Height at which direction signs hang. */
  signY: number; signScale?: number;
  rects: [RectSpec, RectSpec];
  points?: [PointSpec, PointSpec];
  hemi: { sky: number; ground: number; k: number };
  exposure: number;
  /** Picture on the far end wall. */
  art?: { w: number; h: number; y: number; mesh: THREE.Mesh };
}

/** Arched rib hugging the vault; depth varies with t = 0..1 along the arc. */
export function rib(b: Builder, mat: THREE.Material, z0: number, z1: number, outer: P2[], depth: (t: number) => number) {
  const n = outer.length - 1;
  const inner = outer.map(([x, y], i): P2 => {
    const a = outer[Math.max(0, i - 1)], c = outer[Math.min(n, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, d = depth(i / n);
    return [x + (dy / l) * d, y - (dx / l) * d];
  });
  b.sweep(mat, inner, z0, z1, { smooth: true });
  for (let i = 0; i < n; i++) {
    const [ax, ay] = inner[i], [bx, by] = inner[i + 1], [cx, cy] = outer[i + 1], [dx, dy] = outer[i];
    b.quad(mat, [ax, ay, z1], [bx, by, z1], [cx, cy, z1], [dx, dy, z1], 'meters', 0.8);
    b.quad(mat, [bx, by, z0], [ax, ay, z0], [dx, dy, z0], [cx, cy, z0], 'meters', 0.8);
  }
}

/** Horizontal band on a track wall between two height functions of z. */
export function waveBand(b: Builder, mat: THREE.Material, side: 1 | -1, x: number, lo: (z: number) => number, hi: (z: number) => number, step = 1.5) {
  for (let z = -HALF; z < HALF - 0.01; z += step) {
    const e = Math.min(HALF, z + step);
    if (side > 0) b.quad(mat, [x, lo(z), z], [x, lo(e), e], [x, hi(e), e], [x, hi(z), z]);
    else b.quad(mat, [-x, lo(e), e], [-x, lo(z), z], [-x, hi(z), z], [-x, hi(e), e]);
  }
}

export type BenchStyle = 'wood' | 'stone' | 'steel' | 'log';
export function bench(c: HallCtx, x: number, z: number, style: BenchStyle, len = 2.2, ry = 0) {
  const { b } = c;
  const wood = M('wood', 0xb27a4a, { rough: 0.55 });
  b.at(x, 0, z, ry, () => {
    if (style === 'wood') {
      for (let i = 0; i < 5; i++) b.box(wood, -0.2 + i * 0.1, 0.45, 0, 0.082, 0.035, len, { bevel: 0.01 });
      for (let i = 0; i < 3; i++) b.box(wood, -0.27 - i * 0.02, 0.6 + i * 0.12, 0, 0.03, 0.09, len, { bevel: 0.01 });
      for (const s of [-1, 1]) { b.box(darkSteel(), -0.02, 0.21, s * (len / 2 - 0.2), 0.44, 0.42, 0.05, { bevel: 0.015 }); b.box(darkSteel(), -0.3, 0.66, s * (len / 2 - 0.2), 0.03, 0.5, 0.05, { rz: 0.16 }); }
    } else if (style === 'stone') {
      b.box(M('stone', 0xcfd4d6, { rough: 0.35 }), 0, 0.42, 0, 0.5, 0.1, len, { bevel: 0.03 });
      for (const s of [-1, 1]) b.box(M('stone', 0x565d62, { rough: 0.45 }), 0, 0.185, s * (len / 2 - 0.35), 0.4, 0.37, 0.28, { bevel: 0.02 });
    } else if (style === 'steel') {
      b.box(steel(), 0, 0.44, 0, 0.46, 0.04, len, { bevel: 0.015 });
      for (let i = 0; i < 3; i++) b.box(steel(), 0, 0.66, -len / 2 + (len * i) / 2 + (i === 0 ? 0.03 : i === 2 ? -0.03 : 0), 0.4, 0.03, 0.05, { bevel: 0.01 });
      for (const s of [-1, 1]) b.box(darkSteel(), 0, 0.21, s * (len / 2 - 0.3), 0.08, 0.42, 0.08);
    } else {
      // Half a log, the flat side up.
      b.shape(M('wood', 0x7d4f2b, { rough: 0.75 }), Array.from({ length: 15 }, (_, i): P2 => [Math.cos(Math.PI * (1 + i / 14)) * 0.26, Math.sin(Math.PI * (1 + i / 14)) * 0.22]), len, 0, 0.45, -len / 2);
      b.box(M('wood', 0xd0a368, { rough: 0.5 }), 0, 0.455, 0, 0.5, 0.02, len - 0.02, { bevel: 0.008 });
      for (const s of [-1, 1]) b.box(M('stone', 0x6b6f69, { rough: 0.7 }), 0, 0.13, s * (len / 2 - 0.4), 0.42, 0.26, 0.24, { bevel: 0.03 });
    }
  });
  // Benches with a back face away from it, the others face the nearest track.
  const face = style === 'wood' ? (ry ? -1 : 1) : x >= 0 ? 1 : -1;
  for (const q of len > 2.3 ? [-0.8, 0, 0.8] : [-0.55, 0.55]) c.seats.push({ x: x + face * 0.05, z: z + q, ry: (face * Math.PI) / 2 });
  const hx = ry && ry !== Math.PI ? len / 2 : 0.3, hz = ry && ry !== Math.PI ? 0.3 : len / 2;
  c.solid(x - hx, 0, z - hz, x + hx, 0.9, z + hz);
}

/** Emergency and information post. */
export function infoPost(c: HallCtx, x: number, z: number) {
  const { b } = c;
  b.box(M(null, 0xf0f2f3, { rough: 0.35 }), x, 1.05, z, 0.36, 2.1, 0.16, { bevel: 0.03 });
  for (const [t, y] of [['SOS', 1.745], ['ИНФО', 1.29]] as const) { const m = textSign(0.28, 0.12, t, { bg: 'rgba(0,0,0,0)', align: 'center', glow: 1.15, font: DISPLAY, ppm: 420 }); for (const s of [-1, 1]) c.add(s > 0 ? m : new THREE.Mesh(m.geometry, m.material), x, y, z + s * 0.09, s > 0 ? 0 : Math.PI); }
  for (const s of [-1, 1]) {
    b.box(M(null, 0xd3322a, { rough: 0.4 }), x, 1.62, z + s * 0.082, 0.3, 0.42, 0.012, { bevel: 0.005 });
    b.box(M(null, 0x1d5fae, { rough: 0.4 }), x, 1.2, z + s * 0.082, 0.3, 0.3, 0.012, { bevel: 0.005 });
    b.cyl(steel(), x, 1.14, z + s * 0.092, 0.035, 0.035, 0.02, 18, { rx: Math.PI / 2 });
    b.cyl(steel(), x, 1.55, z + s * 0.09, 0.062, 0.062, 0.012, 22, { rx: Math.PI / 2 }); b.cyl(M(null, 0xffffff, { rough: 0.3 }), x, 1.55, z + s * 0.098, 0.048, 0.048, 0.02, 20, { rx: Math.PI / 2 });
    for (let k = 0; k < 5; k++) b.box(blackMat(), x, 0.84 + k * 0.03, z + s * 0.08, 0.17, 0.01, 0.006);
    b.box(lamp(0x7fffb0, 1.5), x, 1.95, z + s * 0.082, 0.2, 0.02, 0.01);
  }
  c.solid(x - 0.2, 0, z - 0.1, x + 0.2, 2, z + 0.1);
}

export function bin(c: HallCtx, x: number, z: number) {
  c.b.cyl(darkSteel(), x, 0.36, z, 0.17, 0.2, 0.72, 18); c.b.torus(steel(), x, 0.72, z, 0.19, 0.018, 24, { rx: Math.PI / 2 });
  c.solid(x - 0.18, 0, z - 0.18, x + 0.18, 0.7, z + 0.18);
}

/** Cloud of leaves: small two-sided rhombi scattered in an ellipsoid, denser at its surface. */
export function foliage(b: Builder, mats: THREE.Material[], x: number, y: number, z: number, rx: number, ry: number, rz: number, n: number, size: number, r: Rng) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, u = r() * 2 - 1, k = Math.cbrt(0.25 + 0.75 * r()), w = Math.sqrt(1 - u * u), s = size * (0.6 + r() * 0.7);
    const p = [x + Math.cos(a) * w * rx * k, y + u * ry * k, z + Math.sin(a) * w * rz * k], t = r() * 6.283, tilt = (r() - 0.5) * 1.6;
    const ux = Math.cos(t) * s, uz = Math.sin(t) * s, vx = -Math.sin(t) * Math.cos(tilt) * s * 0.42, vy = Math.sin(tilt) * s * 0.42, vz = Math.cos(t) * Math.cos(tilt) * s * 0.42, d = (r() - 0.7) * s * 0.5;
    b.quad(mats[Math.floor(r() * mats.length)], [p[0], p[1], p[2]], [p[0] + ux / 2 + vx, p[1] + vy + d * 0.4, p[2] + uz / 2 + vz], [p[0] + ux, p[1] + d, p[2] + uz], [p[0] + ux / 2 - vx, p[1] - vy + d * 0.4, p[2] + uz / 2 - vz], 'unit', 0.75 + 0.5 * (0.5 + u * 0.5));
  }
}

export const rect = (x: number, y: number, z: number, w: number, l: number, color: number, k: number): RectSpec => ({ x, y, z, w, l, color, k });

/** Repeat fn along the platform, symmetric around the middle. */
export function along(step: number, fn: (z: number, i: number) => void, limit = HALF - 1.5, offset = 0) {
  const n = Math.floor((limit - offset) / step);
  let i = 0;
  if (offset === 0) { for (let k = -n; k <= n; k++) fn(k * step, i++); } else for (let k = -n - 1; k <= n; k++) fn(k * step + offset, i++);
}
export const SIDES = [1, -1] as const;
