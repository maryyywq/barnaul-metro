/** Procedural textures: everything is generated in code, no external files. */
import * as THREE from 'three';
import { clamp, rng, smooth } from '../core/math';

// ---------- tileable noise ----------
const PERM = new Float32Array(65536);
{
  const r = rng(90210);
  for (let i = 0; i < PERM.length; i++) PERM[i] = r();
}
const lat = (x: number, y: number, s: number) => PERM[((x * 374761 + y * 668265 + s * 1274126) ^ (x * 131 + y * 7919)) & 65535];

/** Value noise with period `per` on both axes. */
export function noise(x: number, y: number, per: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % per) + per) % per, y0 = ((yi % per) + per) % per;
  const x1 = (x0 + 1) % per, y1 = (y0 + 1) % per;
  const a = lat(x0, y0, seed), b = lat(x1, y0, seed), c = lat(x0, y1, seed), d = lat(x1, y1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(u: number, v: number, per: number, oct: number, seed: number): number {
  let s = 0, a = 0.5, p = per;
  for (let i = 0; i < oct; i++) {
    s += a * noise(u * p, v * p, p, seed + i * 17);
    a *= 0.5;
    p *= 2;
  }
  return s / (1 - Math.pow(0.5, oct));
}

/** Pixel: colour, height (for normals) and roughness. */
interface Px { r: number; g: number; b: number; h: number; k: number; /** 0 where grey mortar shows instead of the colour of the material. */ a: number }
type PxFn = (u: number, v: number, o: Px) => void;

export interface Surface { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }

let maxAniso = 8;
export const setAnisotropy = (n: number) => { maxAniso = Math.min(8, n); };

function tex(data: Uint8Array<ArrayBuffer>, n: number, srgb: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function surface(n: number, bump: number, fn: PxFn): Surface {
  const col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), rou = new Uint8Array(n * n * 4);
  const H = new Float32Array(n * n);
  const o: Px = { r: 1, g: 1, b: 1, h: 0, k: 1, a: 1 };
  for (let y = 0, i = 0; y < n; y++) {
    for (let x = 0; x < n; x++, i++) {
      o.r = o.g = o.b = o.a = 1; o.h = 0; o.k = 1;
      fn(x / n, y / n, o);
      const j = i * 4;
      col[j] = clamp(o.r, 0, 1) * 255; col[j + 1] = clamp(o.g, 0, 1) * 255; col[j + 2] = clamp(o.b, 0, 1) * 255; col[j + 3] = clamp(o.a, 0, 1) * 255;
      rou[j] = 255; rou[j + 1] = clamp(o.k, 0, 1) * 255; rou[j + 2] = 0; rou[j + 3] = 255;
      H[i] = o.h;
    }
  }
  const k = bump * n / 512;
  for (let y = 0, i = 0; y < n; y++) {
    const yu = ((y + n - 1) % n) * n, yd = ((y + 1) % n) * n;
    for (let x = 0; x < n; x++, i++) {
      const dx = (H[y * n + ((x + n - 1) % n)] - H[y * n + ((x + 1) % n)]) * k;
      const dy = (H[yu + x] - H[yd + x]) * k;
      const l = 1 / Math.hypot(dx, dy, 1);
      const j = i * 4;
      nor[j] = (dx * l * 0.5 + 0.5) * 255; nor[j + 1] = (dy * l * 0.5 + 0.5) * 255; nor[j + 2] = (l * 0.5 + 0.5) * 255; nor[j + 3] = 255;
    }
  }
  return { map: tex(col, n, true), normalMap: tex(nor, n, false), roughnessMap: tex(rou, n, false) };
}

const set = (o: Px, v: number) => { o.r = o.g = o.b = v; };

/** Slab joints: returns 0 in the joint, 1 on the slab; the slab id is left in joint.id. */
const joint = Object.assign(
  (u: number, v: number, nx: number, ny: number, wx: number, wy: number, shift = 0): number => {
    const row = Math.floor(v * ny);
    const x = u * nx + (row % 2) * shift, y = v * ny;
    const cx = Math.floor(x);
    const fx = x - cx, fy = y - row;
    joint.id = ((cx % nx) + nx) % nx * 57 + row * 131;
    const ex = Math.min(fx, 1 - fx) / wx, ey = Math.min(fy, 1 - fy) / wy;
    return smooth(0, 1, Math.min(ex, ey));
  },
  { id: 0 },
);

const cell = (id: number, s = 0) => lat(id & 255, (id >> 8) + s, 7 + s);

/** Nearest Voronoi point: distance, edge distance and pebble id. */
const vor = { d: 0, e: 0, id: 0 };
function voronoi(u: number, v: number, per: number, seed: number) {
  const x = u * per, y = v * per, xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ((xi + i) % per + per) % per, cy = ((yi + j) % per + per) % per;
    const px = xi + i + lat(cx, cy, seed), py = yi + j + lat(cx, cy, seed + 1);
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < d1) { d2 = d1; d1 = d; id = cx * 71 + cy * 389; } else if (d < d2) d2 = d;
  }
  vor.d = Math.sqrt(d1); vor.e = Math.sqrt(d2) - vor.d; vor.id = id;
}

const defs: Record<string, () => Surface> = {
  // Polished marble slabs: thin veins over soft clouds.
  marble: () => surface(1024, 5, (u, v, o) => {
    const j = joint(u, v, 2, 3, 0.006, 0.009);
    const id = joint.id, ou = u + cell(id) * 0.7, ov = v + cell(id, 3) * 0.7;
    const w = fbm(ou, ov, 4, 4, 11) - 0.5;
    const r1 = 1 - Math.abs(2 * fbm(ou + w * 0.35, ov + w * 0.2, 3, 4, 31) - 1);
    const r2 = 1 - Math.abs(2 * fbm(ou - w * 0.3, ov + w * 0.4, 6, 3, 57) - 1);
    const vein = Math.pow(r1, 30) * 0.17 * smooth(0.3, 0.65, fbm(ou, ov, 3, 2, 91)) + Math.pow(r1, 5) * 0.05 + Math.pow(r2, 34) * 0.06;
    const c = 0.9 + 0.09 * fbm(ou, ov, 3, 3, 5) - vein + (cell(id, 5) - 0.5) * 0.05;
    const q = 0.5 + 0.5 * j;
    o.r = c * q; o.g = (c - vein * 0.03) * q; o.b = (c - vein * 0.08 - 0.012) * q;
    o.h = j; o.k = 1 - 0.35 * j;
  }),
  // Granite: crystals in three tones, large slabs.
  granite: () => surface(1024, 4, (u, v, o) => {
    const j = joint(u, v, 3, 3, 0.007, 0.007);
    const id = joint.id;
    const a = noise(u * 200, v * 200, 200, 3), b = noise(u * 130, v * 130, 130, 9), c = noise(u * 330, v * 330, 330, 21);
    const g0 = 0.7 + (a - 0.5) * 0.2 + (c - 0.5) * 0.14;
    let g = g0 - smooth(0.66, 0.86, b) * 0.2 + smooth(0.26, 0.1, b) * 0.1;
    g += (cell(id, 2) - 0.5) * 0.09 + (fbm(u, v, 5, 3, 77) - 0.5) * 0.12;
    set(o, g * (0.42 + 0.58 * j));
    o.h = j; o.k = 1 - 0.3 * j + (a - 0.5) * 0.12;
  }),
  // Jointless granite for steps, kerbs and plinths.
  stone: () => surface(512, 3, (u, v, o) => {
    const a = noise(u * 150, v * 150, 150, 3), b = noise(u * 90, v * 90, 90, 9);
    const g = 0.74 + (a - 0.5) * 0.2 + (fbm(u, v, 4, 4, 13) - 0.5) * 0.18 - smooth(0.7, 0.9, b) * 0.16;
    set(o, g); o.h = a * 0.3; o.k = 0.9;
  }),
  terrazzo: () => surface(512, 3, (u, v, o) => {
    voronoi(u, v, 34, 5);
    const chip = vor.d < 0.36 && vor.e > 0.1;
    const t = cell(vor.id, 1);
    const base = 0.72 + (fbm(u, v, 24, 3, 3) - 0.5) * 0.12;
    if (chip) {
      const c = 0.45 + t * 0.55;
      o.r = c; o.g = c * (0.93 + cell(vor.id, 2) * 0.07); o.b = c * (0.86 + cell(vor.id, 3) * 0.14);
    } else set(o, base);
    o.k = chip ? 0.75 : 0.95;
  }),
  // Altai jasper: bands and speckles.
  jasper: () => surface(1024, 5, (u, v, o) => {
    const j = joint(u, v, 2, 3, 0.005, 0.008);
    const id = joint.id, ou = u + cell(id) * 0.6, ov = v + cell(id, 4) * 0.6;
    const w = fbm(ou, ov, 3, 4, 41);
    const band = 0.5 + 0.5 * Math.sin((w * 5 + fbm(ou, ov, 6, 3, 8) * 1.6) * 6.283);
    const spk = noise(u * 90, v * 90, 90, 66);
    let g = 0.42 + band * 0.32 + (fbm(ou, ov, 12, 3, 2) - 0.5) * 0.3;
    let red = 0;
    if (w > 0.6) red = smooth(0.6, 0.72, w) * 0.4;
    const s = smooth(0.78, 0.95, spk) * 0.2;
    const q = 0.45 + 0.55 * j;
    o.r = (g * 0.86 + red + s) * q; o.g = (g + s) * q; o.b = (g * 0.88 + s) * q;
    o.h = j; o.k = 1 - 0.35 * j;
  }),
  // Small bevelled ceramic tiles.
  tile: () => surface(512, 9, (u, v, o) => {
    const j = joint(u, v, 8, 8, 0.05, 0.05);
    const c = cell(joint.id, 1);
    set(o, (0.86 + (c - 0.5) * 0.18 + (fbm(u, v, 16, 2, 5) - 0.5) * 0.06) * (0.5 + 0.5 * j));
    o.h = j + cell(joint.id, 4) * 0.12; o.k = 1 - 0.55 * j;
  }),
  // Subway tile: elongated, running bond.
  metroTile: () => surface(512, 10, (u, v, o) => {
    const j = joint(u, v, 4, 10, 0.03, 0.075, 0.5);
    const c = cell(joint.id, 1);
    set(o, (0.88 + (c - 0.5) * 0.14) * (0.55 + 0.45 * j));
    o.h = j; o.k = 1 - 0.6 * j;
  }),
  mosaic: () => surface(512, 6, (u, v, o) => {
    const j = joint(u, v, 32, 32, 0.12, 0.12);
    const c = cell(joint.id, 1);
    set(o, (0.7 + c * 0.45) * (0.45 + 0.55 * j));
    o.h = j; o.k = 0.55 + c * 0.4;
  }),
  concrete: () => surface(512, 5, (u, v, o) => {
    const f = fbm(u, v, 4, 5, 3), p = noise(u * 70, v * 70, 70, 12);
    const pit = p > 0.86 ? (p - 0.86) * 3 : 0;
    set(o, 0.72 + (f - 0.5) * 0.36 - pit * 0.5);
    o.h = f * 0.5 - pit; o.k = 0.95;
  }),
  plaster: () => surface(512, 3, (u, v, o) => {
    const f = fbm(u, v, 6, 5, 23);
    set(o, 0.92 + (f - 0.5) * 0.12); o.h = f + noise(u * 120, v * 120, 120, 5) * 0.2; o.k = 0.95;
  }),
  metal: () => surface(512, 1.2, (u, v, o) => {
    const s = noise(u * 4, v * 256, 256, 3) * 0.6 + noise(u * 10, v * 128, 128, 8) * 0.4;
    set(o, 0.88 + (s - 0.5) * 0.07); o.h = s * 0.5; o.k = 0.8 + (s - 0.5) * 0.25;
  }),
  // Framed steel sheet with rivets and traces of rust.
  rivet: () => surface(512, 12, (u, v, o) => {
    const j = joint(u, v, 2, 2, 0.012, 0.012);
    const fu = (u * 2) % 1, fv = (v * 2) % 1;
    const e = Math.min(fu, 1 - fu, fv, 1 - fv);
    let riv = 0;
    const near = (a: number, b: number) => { const d = Math.hypot(a, b); if (d < 0.02) riv = Math.max(riv, Math.sqrt(1 - (d / 0.02) ** 2)); };
    if (e < 0.08) {
      const q = (t: number) => ((t * 8 + 0.5) % 1 - 0.5) / 8;
      near(Math.min(fu, 1 - fu) - 0.055, q(fv)); near(q(fu), Math.min(fv, 1 - fv) - 0.055);
    }
    const rust = smooth(0.55, 0.75, fbm(u, v, 5, 5, 71)) * (0.5 + 0.5 * smooth(0.2, 0, e));
    const g = 0.72 + (fbm(u, v, 9, 4, 9) - 0.5) * 0.28;
    o.r = g * (1 - rust * 0.15) * (0.5 + 0.5 * j); o.g = g * (1 - rust * 0.45) * (0.5 + 0.5 * j); o.b = g * (1 - rust * 0.65) * (0.5 + 0.5 * j);
    o.h = j * 0.6 + riv; o.k = 0.6 + rust * 0.4;
  }),
  wood: () => surface(512, 3, (u, v, o) => {
    const j = joint(u, v, 6, 1, 0.03, 0.002);
    const id = joint.id, ov = v + cell(id) * 3;
    const g = noise(u * 60 + noise(u * 5, ov * 3, 97, 4) * 5, ov * 3, 193, 6) * 0.6 + noise(u * 180, ov * 6, 997, 9) * 0.4;
    const c = 0.74 + (g - 0.5) * 0.36 + (cell(id, 6) - 0.5) * 0.16;
    const q = 0.4 + 0.6 * j;
    o.r = c * q; o.g = c * 0.97 * q; o.b = c * 0.92 * q; o.h = j + g * 0.12; o.k = 0.8 + g * 0.2;
  }),
  log: () => surface(512, 16, (u, v, o) => {
    const y = (v * 6) % 1, id = Math.floor(v * 6);
    const c = Math.sqrt(Math.max(0, 1 - (2 * y - 1) ** 2));
    const g = noise(u * 5, v * 200, 200, 6 + id) * 0.6 + noise(u * 14, v * 90, 90, 9) * 0.4;
    const s = (0.35 + 0.65 * c) * (0.75 + (g - 0.5) * 0.5 + (cell(id, 2) - 0.5) * 0.15);
    o.r = s; o.g = s * 0.95; o.b = s * 0.88; o.h = c + g * 0.1; o.k = 0.95;
  }),
  brick: () => surface(512, 8, (u, v, o) => {
    const j = joint(u, v, 6, 18, 0.045, 0.13, 0.5);
    const c = cell(joint.id, 1), t = cell(joint.id, 7), f = noise(u * 90, v * 90, 90, 4), g = 0.86 + (c - 0.5) * 0.26 + (f - 0.5) * 0.2;
    o.r = g; o.g = g * (0.96 + t * 0.1); o.b = g * (0.94 + t * 0.14); o.a = smooth(0.3, 0.7, j); o.h = j + f * 0.15; o.k = 0.95;
  }),
  snow: () => surface(512, 5, (u, v, o) => {
    const f = fbm(u, v, 5, 6, 88), s = noise(u * 220, v * 220, 220, 5);
    const c = 0.93 + (f - 0.5) * 0.12 + (s > 0.93 ? 0.08 : 0);
    o.r = c * 0.975; o.g = c * 0.99; o.b = c; o.h = f * 2 + s * 0.12; o.k = 0.85 + (f - 0.5) * 0.2;
  }),
  // Winter road: worn asphalt with leftover snow.
  road: () => surface(1024, 4, (u, v, o) => {
    const a = noise(u * 260, v * 260, 260, 3);
    const f = fbm(u, v, 5, 5, 12);
    const sn = smooth(0.52, 0.7, f + (a - 0.5) * 0.16);
    const g = 0.2 + (a - 0.5) * 0.14 + (f - 0.5) * 0.06;
    const c = g + (0.62 - g) * sn * 0.75;
    o.r = c * 0.98; o.g = c; o.b = c * 1.03; o.h = a * 0.4 + sn; o.k = 0.62 + sn * 0.3 + (a - 0.5) * 0.2;
  }),
  // Paving blocks with trampled snow in the joints.
  paving: () => surface(1024, 5, (u, v, o) => {
    const j = joint(u, v, 8, 16, 0.05, 0.09, 0.5);
    const f = fbm(u, v, 4, 5, 19), a = noise(u * 200, v * 200, 200, 3);
    const sn = Math.max(smooth(0.42, 0.62, f + (a - 0.5) * 0.12), (1 - j) * 0.8);
    const g = 0.42 + (cell(joint.id, 1) - 0.5) * 0.1 + (a - 0.5) * 0.1;
    const c = g + (0.86 - g) * sn;
    o.r = c * 0.98; o.g = c * 0.99; o.b = c * 1.01; o.h = j * 0.5 + sn * 0.9; o.k = 0.75 + sn * 0.2;
  }),
  fabric: () => surface(256, 3, (u, v, o) => {
    const w = ((Math.floor(u * 64) + Math.floor(v * 64)) & 1) * 0.12;
    const f = fbm(u, v, 8, 3, 6);
    const dot = Math.hypot((u * 8) % 1 - 0.5, (v * 8) % 1 - 0.5) < 0.13 ? 0.22 : 0;
    set(o, 0.7 + w + (f - 0.5) * 0.15 + dot); o.h = w * 4; o.k = 0.95;
  }),
  // Train car floor: fine speckle.
  lino: () => surface(256, 1, (u, v, o) => {
    const a = noise(u * 90, v * 90, 90, 3);
    set(o, 0.62 + (a > 0.8 ? 0.28 : a < 0.14 ? -0.2 : 0) + (fbm(u, v, 4, 3, 2) - 0.5) * 0.08); o.k = 0.7;
  }),
  ribbed: () => surface(256, 12, (u, v, o) => {
    const s = 0.5 + 0.5 * Math.cos(u * 16 * 6.283);
    set(o, 0.45 + s * 0.5); o.h = s; o.k = 0.8;
  }),
  tactile: () => surface(256, 14, (u, v, o) => {
    const d = Math.hypot((u * 6) % 1 - 0.5, (v * 6) % 1 - 0.5);
    const b = smooth(0.34, 0.22, d);
    set(o, 0.8 + b * 0.18); o.h = b; o.k = 0.8;
  }),
};

export type SurfaceKind =
  | 'marble' | 'granite' | 'stone' | 'terrazzo' | 'jasper' | 'tile' | 'metroTile' | 'mosaic' | 'concrete' | 'plaster'
  | 'metal' | 'rivet' | 'wood' | 'log' | 'brick' | 'snow' | 'road' | 'paving' | 'fabric' | 'lino' | 'ribbed' | 'tactile';

/** Metres covered by one texture repeat. */
export const TILE: Record<SurfaceKind, number> = {
  marble: 2.4, granite: 2.4, stone: 1.6, terrazzo: 1.4, jasper: 2.4, tile: 0.8, metroTile: 1, mosaic: 0.64, concrete: 3,
  plaster: 2, metal: 1.2, rivet: 2, wood: 1.2, log: 1.5, brick: 1.5, snow: 5, road: 7, paving: 3.2, fabric: 0.5, lino: 0.8,
  ribbed: 0.4, tactile: 0.6,
};

const cache = new Map<SurfaceKind, Surface>();
export function getSurface(kind: SurfaceKind): Surface {
  let s = cache.get(kind);
  if (!s) cache.set(kind, (s = defs[kind]()));
  return s;
}
/** Warm up one texture per frame so the loading bar keeps moving. */
export async function warmSurfaces(onStep: (k: number) => void, yieldFrame: () => Promise<void>) {
  const kinds = Object.keys(defs) as SurfaceKind[];
  for (let i = 0; i < kinds.length; i++) {
    getSurface(kinds[i]);
    onStep((i + 1) / kinds.length);
    await yieldFrame();
  }
}

// ---------- canvas ----------
export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!];
}
export function canvasTexture(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Soft round blob: lamp halos and contact shadows under people. */
let glow: THREE.Texture | null = null;
let halo: THREE.Texture | null = null;
/** Glow of a lamp in the air: it fades without any visible edge. */
export function haloTexture(): THREE.Texture {
  if (halo) return halo; const [c, g] = canvas(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 16; i++) { const t = i / 16; q.addColorStop(t, `rgba(255,255,255,${(Math.exp(-t * 5.2) * (1 - t) ** 1.5).toFixed(4)})`); }
  g.fillStyle = q; g.fillRect(0, 0, 128, 128); return (halo = canvasTexture(c));
}
export function glowTexture(): THREE.Texture {
  if (glow) return glow;
  const [c, g] = canvas(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,.45)');
  gr.addColorStop(0.55, 'rgba(255,255,255,.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return (glow = canvasTexture(c));
}
