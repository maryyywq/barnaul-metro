/** Platform halls of the ring line. */
import * as THREE from 'three';
import { archPts, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, bronze, gold, blackMat } from '../gfx/materials';
import { panel, mosaicPanel, DISPLAY } from '../gfx/signs';
import { HALF, WALLX, SIDES, along, bench, bin, foliage, rect, rib, waveBand } from './parts';
import { SCENES } from './passages';
import type { Theme } from './themes';
import { rng } from '../core/math';

type G = CanvasRenderingContext2D;
type V3 = [number, number, number];
const Z0 = -HALF, Z1 = HALF;
/** Track wall spots that station names and route strips leave free. */
const FREE = [-37, -31.5, -18.4, -5.6, 5.6, 18.4, 31.5, 37];

// ---------------------------------------------------------------- Pokrovskaya: brick vaults of the old town
export const pokrovskaya: Theme = (c) => {
  const { b } = c, P = 7, X0 = 2.9, X1 = 3.8, PIER = 0.9, SPRING = 2.35, CROWN = 3.5;
  const brick = M('brick', 0xd59a80, { rough: 0.85 }), dark = M('brick', 0x9a5a48, { rough: 0.8 }), white = M('stone', 0xf3efe6, { rough: 0.6 }), iron = blackMat(), glow = lamp(0xffcf8e, 3.2);
  const nave = archPts(-X0, X0, 3.9, 5.75, 22), aisle = (s: number) => (s > 0 ? archPts(X1, WALLX, 3.5, 4.85, 18) : archPts(-WALLX, -X1, 3.5, 4.85, 18));
  b.sweep(brick, nave, Z0, Z1, { smooth: true, shade: (i) => 1.15 - 0.3 * Math.sin((i / 22) * Math.PI) });
  for (const s of SIDES) {
    b.sweep(brick, aisle(s), Z0, Z1, { smooth: true, shade: (i) => 1.1 - 0.25 * Math.sin((i / 18) * Math.PI) });
    b.span(brick, s * WALLX, -1.5, Z0, s * (WALLX + 0.1), 3.6, Z1); b.span(white, s * (WALLX - 0.09), 0.3, Z0, s * WALLX, 0.42, Z1); b.span(white, s * (WALLX - 0.16), 3.36, Z0, s * WALLX, 3.52, Z1);
    // Dentil course under the cornice.
    along(0.5, (z) => b.box(white, s * (WALLX - 0.05), 3.27, z, 0.1, 0.18, 0.2), 41.8);
    const pier = (z: number) => {
      const za = Math.max(Z0, z - PIER / 2), zb = Math.min(Z1, z + PIER / 2), xm = (s * (X0 + X1)) / 2;
      b.span(brick, s * X0, 0.5, za, s * X1, 4.0, zb); b.span(white, s * (X0 - 0.06), 0, za - 0.06, s * (X1 + 0.06), 0.5, zb + 0.06, { bevel: 0.02 }); b.span(white, s * (X0 - 0.07), SPRING - 0.16, za - 0.07, s * (X1 + 0.07), SPRING, zb + 0.07, { bevel: 0.02 });
      c.solid(Math.min(s * X0, s * X1), 0, za, Math.max(s * X0, s * X1), 4, zb);
      if (Math.abs(z) > 41) return;
      for (const [x, e] of [[X0, -1], [X1, 1]] as const) {
        // White rhombus and a sunk panel on each face.
        b.at(s * (x + e * 0.012), 1.4, z, 0, () => { b.box(white, 0, 0, 0, 0.03, 0.42, 0.42, { rx: Math.PI / 4 }); b.box(dark, s * e * 0.012, 0, 0, 0.03, 0.24, 0.24, { rx: Math.PI / 4 }); });
        const q = s * (x + e * 0.26); b.box(iron, s * (x + e * 0.13), 2.02, z, 0.3, 0.03, 0.03); b.box(iron, s * (x + e * 0.012), 1.96, z, 0.024, 0.24, 0.1); b.tube(iron, [s * x, 1.88, z], [s * (x + e * 0.17), 2.01, z], 0.009, 6); b.tube(iron, [q, 1.92, z], [q, 2.01, z], 0.008, 6); b.sphere(iron, q, 1.945, z, 0.018, 8); lantern(q, 1.72, z, 0.09);
      }
      for (const e of SIDES) b.at(xm, 1.4, z + e * (PIER / 2 + 0.012), 0, () => b.box(white, 0, 0, 0, 0.42, 0.42, 0.03, { rz: Math.PI / 4 }));
    };
    const lantern = (x: number, y: number, z: number, r: number) => {
      b.box(glow, x, y, z, r * 1.5, r * 2.6, r * 1.5); for (const p of [-1, 1]) for (const q of [-1, 1]) b.box(iron, x + p * r * 0.85, y, z + q * r * 0.85, r * 0.2, r * 3, r * 0.2);
      b.box(iron, x, y - r * 1.5, z, r * 2.1, r * 0.2, r * 2.1); b.cyl(iron, x, y + r * 1.95, z, r * 1.6, r * 0.25, r * 0.9, 4, { ry: Math.PI / 4 });
    };
    // Stone the ribs of the vault rest on.
    const corbel = (x: number, y: number, z: number, w: number) => { b.box(white, x, y - 0.05, z, 0.24, 0.1, w, { bevel: 0.015 }); b.box(white, x, y - 0.15, z, 0.17, 0.12, w * 0.8, { bevel: 0.015 }); b.box(white, x, y - 0.24, z, 0.1, 0.1, w * 0.6, { bevel: 0.015 }); };
    along(P, pier, HALF);
    along(P, (z) => {
      const a = P / 2 - PIER / 2, arch = archPts(-a, a, SPRING, CROWN, 18);
      b.shape(brick, [[-a - 0.01, 4.0], [-a - 0.01, SPRING], ...arch, [a + 0.01, SPRING], [a + 0.01, 4.0]], X1 - X0, s > 0 ? X0 : -X1, 0, z, { ry: Math.PI / 2 });
      for (const x of [X0 - 0.01, X1 + 0.01]) b.geo(white, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch.map(([p, y]) => new THREE.Vector3(s * x, y + 0.05, z + p))), 40, 0.055, 7), null);
      // Keystones.
      b.box(white, (s * (X0 + X1)) / 2, CROWN + 0.14, z, X1 - X0 + 0.12, 0.34, 0.26, { bevel: 0.02 });
    }, HALF - 1, P / 2);
    along(P, (z) => { rib(b, white, z - 0.16, z + 0.16, aisle(s), () => 0.07); corbel(s * (X1 + 0.06), 3.5, z, 0.4); corbel(s * (X0 - 0.07), 3.9, z, 0.48); }, 36);
    // Carved window frames of wooden Barnaul, lit from inside.
    for (const z of FREE) b.at(s * (WALLX - 0.02), 0, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, () => {
      const w = 0.62;
      b.box(lamp(0xffd59a, 1.25), 0, 1.82, 0, w * 2, 1.55, 0.03); b.box(M('fabric', 0xf7efe0, { rough: 0.9, glow: 0.5 }), -w * 0.72, 1.86, 0.02, w * 0.42, 1.46, 0.02); b.box(M('fabric', 0xf7efe0, { rough: 0.9, glow: 0.5 }), w * 0.72, 1.86, 0.02, w * 0.42, 1.46, 0.02);
      for (const x of [-w - 0.09, w + 0.09]) { b.box(white, x, 1.82, 0.05, 0.2, 1.75, 0.12, { bevel: 0.02 }); for (let k = 0; k < 4; k++) b.box(dark, x, 1.25 + k * 0.38, 0.115, 0.1, 0.1, 0.02, { rz: Math.PI / 4 }); }
      b.box(white, 0, 1.82, 0.05, 0.05, 1.55, 0.05); b.box(white, 0, 2.15, 0.05, w * 2, 0.05, 0.05); b.box(white, 0, 0.97, 0.08, w * 2 + 0.55, 0.12, 0.2, { bevel: 0.02 });
      b.shape(white, [[-w - 0.28, 0], [w + 0.28, 0], [w + 0.28, 0.1], [w * 0.75, 0.16], [w * 0.45, 0.42], [0, 0.56], [-w * 0.45, 0.42], [-w * 0.75, 0.16], [-w - 0.28, 0.1]], 0.1, 0, 2.68, 0.0, { bevel: 0.015 }); b.torus(dark, 0, 2.93, 0.12, 0.11, 0.025, 18);
      b.shape(white, [[-w - 0.1, 0], [w + 0.1, 0], [w * 0.5, -0.2], [0, -0.1], [-w * 0.5, -0.2]], 0.07, 0, 0.9, 0.0);
    });
  }
  along(P, (z) => rib(b, white, z - 0.2, z + 0.2, nave, () => 0.09), 36);
  // Iron lanterns on chains.
  along(P, (z) => {
    b.cyl(iron, 0, 5.2, z, 0.012, 0.012, 1.1, 5); b.cyl(iron, 0, 4.72, z, 0.34, 0.06, 0.24, 6); b.cyl(glow, 0, 4.36, z, 0.17, 0.24, 0.46, 6); b.cyl(iron, 0, 4.1, z, 0.1, 0.2, 0.07, 6);
    for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; b.tube(iron, [Math.cos(a) * 0.19, 4.12, z + Math.sin(a) * 0.19], [Math.cos(a) * 0.27, 4.62, z + Math.sin(a) * 0.27], 0.014, 5); }
  }, 40, P / 2);
  const fl = M('granite', 0x9d6a58, { rough: 0.32, mirror: 0.6 }), cream = M('granite', 0xd9ccb6, { rough: 0.3, mirror: 0.65 });
  for (let i = 0; i < 6; i++) for (let k = 0; k < 84; k++) if ((i + k) % 2) b.floor(cream, -2.1 + i * 0.7, Z0 + k, -1.4 + i * 0.7, Z0 + k + 1, 0.003);
  for (const z of [-28, -14, 0, 14, 28]) for (const s of SIDES) bench(c, s * (X0 - 0.4), z + P / 2, 'wood', 2, s > 0 ? 0 : Math.PI);
  bin(c, 3.35, 1.2); bin(c, -3.35, -1.2);
  const art = mosaicPanel(5.6, 3.1, (g: G, W, H) => {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#2c5f94'); s.addColorStop(0.75, '#f0c98f'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#eef3f6'; g.fillRect(0, H * 0.86, W, H * 0.14);
    const br = '#9c4a33', wh = '#f3efe6', bl = '#2f7fc4', gd = '#ffcf4d';
    const dome = (x: number, y: number, r: number) => { g.fillStyle = bl; g.beginPath(); g.moveTo(x - r * 0.72, y); g.bezierCurveTo(x - r * 1.35, y - r * 0.7, x - r * 0.5, y - r * 1.25, x, y - r * 1.9); g.bezierCurveTo(x + r * 0.5, y - r * 1.25, x + r * 1.35, y - r * 0.7, x + r * 0.72, y); g.fill(); g.strokeStyle = gd; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y - r * 1.8); g.lineTo(x, y - r * 2.7); g.moveTo(x - r * 0.25, y - r * 2.35); g.lineTo(x + r * 0.25, y - r * 2.35); g.stroke(); };
    g.fillStyle = br; g.fillRect(W * 0.3, H * 0.5, W * 0.4, H * 0.38); g.fillRect(W * 0.4, H * 0.36, W * 0.2, H * 0.2); g.fillRect(W * 0.73, H * 0.3, W * 0.09, H * 0.58); g.fillStyle = '#3f7d55'; g.fillRect(W * 0.28, H * 0.48, W * 0.44, H * 0.04);
    dome(W * 0.5, H * 0.37, H * 0.16); dome(W * 0.775, H * 0.3, H * 0.07); g.fillStyle = wh; for (const x of [0.35, 0.44, 0.53, 0.62]) { g.beginPath(); g.arc(W * x, H * 0.66, W * 0.018, Math.PI, 0); g.lineTo(W * (x + 0.018), H * 0.78); g.lineTo(W * (x - 0.018), H * 0.78); g.fill(); } for (let i = 0; i < 5; i++) g.fillRect(W * (0.415 + i * 0.037), H * 0.42, W * 0.016, H * 0.1); g.fillRect(W * 0.755, H * 0.4, W * 0.045, H * 0.12);
    const u = rng(12); for (const [x, w, h, q] of [[0.03, 0.2, 0.26, '#4f7f62'], [0.86, 0.13, 0.22, '#7a5236']] as const) { g.fillStyle = q; g.fillRect(W * x, H * (0.88 - h), W * w, H * h); g.fillStyle = '#eef3f6'; g.beginPath(); g.moveTo(W * (x - 0.015), H * (0.88 - h)); g.lineTo(W * (x + w / 2), H * (0.74 - h)); g.lineTo(W * (x + w + 0.015), H * (0.88 - h)); g.fill(); g.fillStyle = '#ffd98a'; for (let i = 0; i < 4; i++) g.fillRect(W * (x + 0.02 + i * w * 0.23), H * (0.94 - h), W * 0.02, H * 0.09); }
    g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) g.fillRect(u() * W, u() * H * 0.8, 1.2, 1.2);
  }, 21);
  return {
    floor: fl, border: cream, end: brick, frame: white, letters: '#f7f1e2', lettersY: 2.3, signY: 3.35, signScale: 0.82,
    rects: [rect(0, 5.0, 0, 1.6, 80, 0xffdcb0, 6.5), rect(7, 4.4, 0, 1.2, 80, 0xffdcb0, 4.5)],
    hemi: { sky: 0xffecd6, ground: 0xb89a88, k: 1.45 }, exposure: 1.06, art: { w: 5.6, h: 3.1, y: 2.0, mesh: art },
  };
};

// ---------------------------------------------------------------- Yubileyny: a winter greenhouse
export const yubileyny: Theme = (c) => {
  const { b, r } = c, vault = archPts(-WALLX, WALLX, 3.0, 6.9, 24);
  const frame = M(null, 0xf4f7f5, { rough: 0.35 }), tile = M('metroTile', 0x4c9a78, { rough: 0.22, env: 1.2 }), deep = M('metroTile', 0x2a6a50, { rough: 0.22, env: 1.2 }), ivory = M('metroTile', 0xefe9d6, { rough: 0.25 });
  const LEAF = [0x3f8b45, 0x5aa552, 0x2f6e3a, 0x86bf5e].map((q) => M(null, q, { rough: 0.75, double: true, glow: 0.14 }));
  // Frosted glass sky.
  b.sweep(lamp(0xe4f5ff, 1.5), vault, Z0, Z1, { smooth: true, shade: (i) => 0.62 + 0.5 * Math.sin((i / 24) * Math.PI) });
  along(3.5, (z) => rib(b, frame, z - 0.07, z + 0.07, vault, () => 0.24), 41.9);
  along(1.75, (z) => rib(b, frame, z - 0.025, z + 0.025, vault, () => 0.1), 41.9);
  for (let k = 0; k <= 24; k += 3) { const [x, y] = vault[k]; b.box(frame, x * 0.985, y - 0.05, 0, 0.09, 0.09, HALF * 2, { rz: Math.atan2(x, 8) }); }
  for (const s of SIDES) {
    b.span(tile, s * WALLX, 0.4, Z0, s * (WALLX + 0.1), 3.0, Z1); b.span(deep, s * (WALLX - 0.02), -1.5, Z0, s * (WALLX + 0.1), 0.4, Z1); b.span(ivory, s * (WALLX - 0.05), 1.0, Z0, s * WALLX, 1.1, Z1);
    // Planter ledge with vines hanging over the tiles.
    b.span(M('stone', 0xe5e2d8, { rough: 0.6 }), s * (WALLX - 0.5), 2.9, Z0, s * WALLX, 3.22, Z1, { bevel: 0.03 });
    along(1.4, (z) => {
      const zz = z + (r() - 0.5) * 0.8; foliage(b, LEAF, s * (WALLX - 0.3), 3.38, zz, 0.32, 0.24, 0.75, 60, 0.12, r);
      if (FREE.some((q) => Math.abs(q - z) < 1.9)) for (let k = 0; k < 3; k++) { const vz = zz + (r() - 0.5) * 1.1, len = 0.5 + r() * 1.3; b.tube(M(null, 0x4b6a35), [s * (WALLX - 0.47), 3.2, vz], [s * (WALLX - 0.1), 3.0 - len, vz + 0.08], 0.008, 4); for (let q = 0; q < len * 11; q++) foliage(b, LEAF, s * (WALLX - 0.47 + (0.37 * q) / (len * 11)), 3.1 - q / 11, vz, 0.04, 0.05, 0.09, 1, 0.13, r); }
    }, 41);
  }
  const fl = M('granite', 0xd6dacf, { rough: 0.3, mirror: 0.6 }), green = M('granite', 0x3f7d5e, { rough: 0.3, mirror: 0.6 });
  // Leaf-shaped inlays.
  along(4.67, (z, i) => { for (const s of SIDES) b.at(s * 2.35, 0.003, z, (i % 2 ? 0.7 : -0.7) * s, () => { for (let k = 0; k < 8; k++) { const f = (t: number) => 0.012 + 0.34 * Math.sin(t * Math.PI), a = k / 8, e = (k + 1) / 8; b.quad(green, [-f(a), 0, a * 1.7 - 0.85], [-f(e), 0, e * 1.7 - 0.85], [f(e), 0, e * 1.7 - 0.85], [f(a), 0, a * 1.7 - 0.85]); } }); }, 39);
  // Trees in glazed tubs, each with a round bench.
  const tub = M('metroTile', 0xe9e2cf, { rough: 0.25 }), wood = M('wood', 0xb98552, { rough: 0.5 }), bark = M('wood', 0x7a5a3e, { rough: 0.9 }), soil = M('fabric', 0x3a2a1f, { rough: 1 });
  along(13, (z) => {
    b.lathe(tub, 0, 0, z, [[1.0, 0], [1.0, 0.62], [0.9, 0.62], [0.9, 0.5]], 32); b.cyl(soil, 0, 0.5, z, 0.9, 0.9, 0.08, 28);
    b.lathe(wood, 0, 0, z, [[1.02, 0.4], [1.45, 0.4], [1.45, 0.45], [1.02, 0.45]], 36); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5; b.box(darkSteel(), Math.cos(a) * 1.25, 0.2, z + Math.sin(a) * 1.25, 0.05, 0.4, 0.05); }
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + 0.4; c.seats.push({ x: Math.cos(a) * 1.3, z: z + Math.sin(a) * 1.3, ry: Math.PI / 2 - a }); }
    c.solid(-1.0, 0, z - 1.0, 1.0, 2.6, z + 1.0);
    const top: V3 = [(r() - 0.5) * 0.3, 2.5, z + (r() - 0.5) * 0.3]; b.tube(bark, [0, 0.45, z], top, 0.075, 9);
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + r(), R = 0.7 + r() * 0.5, tip: V3 = [top[0] + Math.cos(a) * R, 3.0 + r() * 0.9, top[2] + Math.sin(a) * R]; b.tube(bark, [top[0] * 0.8, 1.9 + k * 0.1, z + (top[2] - z) * 0.8], tip, 0.03, 6); foliage(b, LEAF, tip[0], tip[1] + 0.1, tip[2], 0.62, 0.45, 0.62, 210, 0.115, r); }
    foliage(b, LEAF, top[0], 4.15, top[2], 0.7, 0.45, 0.7, 250, 0.115, r); foliage(b, LEAF, 0, 0.68, z, 0.75, 0.14, 0.75, 70, 0.14, r);
  }, 30, 6.5);
  // Garden lamps.
  along(13, (z) => { for (const s of SIDES) { b.cyl(frame, s * 3.7, 1.4, z, 0.05, 0.035, 2.8, 10); b.cyl(frame, s * 3.7, 0.06, z, 0.16, 0.14, 0.12, 16); b.sphere(lamp(0xfff0d2, 2.6), s * 3.7, 2.95, z, 0.2, 18); b.torus(frame, s * 3.7, 2.78, z, 0.1, 0.02, 18, { rx: Math.PI / 2 }); c.solid(s * 3.7 - 0.1, 0, z - 0.1, s * 3.7 + 0.1, 2, z + 0.1); } }, 40);
  for (const z of [-28, -14, 14, 28]) for (const s of SIDES) bench(c, s * 3.3, z + 3, 'wood', 2, s > 0 ? Math.PI : 0);
  bin(c, 3.3, 1.5); bin(c, -3.3, -1.5);
  const art = mosaicPanel(6.4, 3, (g: G, W, H) => {
    g.fillStyle = '#e9f1da'; g.fillRect(0, 0, W, H); const u = rng(5); g.fillStyle = '#f6c945'; g.beginPath(); g.arc(W * 0.2, H * 0.3, H * 0.13, 0, 7); g.fill();
    for (let i = 0; i < 9; i++) { const x = W * (0.05 + i * 0.115), h = H * (0.35 + u() * 0.25); g.fillStyle = ['#2c6e47', '#4c955a', '#7fb865'][i % 3]; g.beginPath(); g.ellipse(x, H * 0.62 - h * 0.45, W * 0.06, h * 0.55, 0, 0, 7); g.fill(); g.fillStyle = '#6a4a33'; g.fillRect(x - 1.2, H * 0.6, 2.6, H * 0.18); }
    g.fillStyle = '#5fa8c8'; g.beginPath(); g.ellipse(W * 0.55, H * 0.9, W * 0.4, H * 0.14, 0, 0, 7); g.fill(); g.strokeStyle = '#dff0f4'; g.lineWidth = 1.6; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(W * (0.3 + i * 0.1), H * (0.86 + (i % 2) * 0.05)); g.lineTo(W * (0.38 + i * 0.1), H * (0.86 + (i % 2) * 0.05)); g.stroke(); }
    g.fillStyle = '#f4f7f4'; for (const x of [0.48, 0.62]) { g.beginPath(); g.ellipse(W * x, H * 0.88, W * 0.028, H * 0.035, 0, 0, 7); g.fill(); g.fillRect(W * (x + 0.018), H * 0.78, 2.2, H * 0.1); }
    g.fillStyle = '#c8492f'; g.fillRect(W * 0.76, H * 0.52, W * 0.14, H * 0.26); g.fillStyle = '#f4efe2'; g.beginPath(); g.moveTo(W * 0.74, H * 0.53); g.lineTo(W * 0.83, H * 0.36); g.lineTo(W * 0.92, H * 0.53); g.fill();
  }, 9);
  return {
    floor: fl, border: green, end: ivory, frame, letters: '#fdf8e8', lettersY: 1.95, signY: 3.6, nameOff: 0.05,
    rects: [rect(0, 6.4, 0, 6, 82, 0xeefaff, 3.4), rect(0, 5.2, 0, 14, 82, 0xe6ffe9, 0.6)],
    hemi: { sky: 0xeffbff, ground: 0x8fa78c, k: 1.3 }, exposure: 0.95, art: { w: 6.4, h: 3, y: 2.1, mesh: art },
  };
};

// ---------------------------------------------------------------- Potok: everything flows
export const potok: Theme = (c) => {
  const { b } = c, vault = archPts(-WALLX, WALLX, 3.1, 5.7, 34), vy = (x: number) => 3.1 + 2.6 * Math.sqrt(Math.max(0, 1 - (x / WALLX) ** 2));
  const white = M('plaster', 0xfbfcfc, { rough: 0.55, bump: 0.3 }), line = lamp(0xeafaff, 4), aqua = lamp(0x8fe6ff, 2.2);
  b.sweep(white, vault, Z0, Z1, { smooth: true, shade: (i) => 1.1 - 0.16 * Math.sin((i / 34) * Math.PI) });
  // Columns pour out of the ceiling.
  const prof: P2[] = [[0.62, 0], [0.5, 0.12], [0.42, 0.5], [0.36, 1.2], [0.36, 1.9], [0.42, 2.6], [0.56, 3.2], [0.84, 3.8], [1.3, 4.35], [1.95, 4.82], [2.7, 5.17], [3.5, 5.42], [4.2, 5.5]];
  const lathe: P2[] = []; for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < 4; k++) lathe.push([prof[i][0] + ((prof[i + 1][0] - prof[i][0]) * k) / 4, prof[i][1] + ((prof[i + 1][1] - prof[i][1]) * k) / 4]);
  along(14, (z) => {
    b.lathe(white, 0, 0, z, [...lathe, prof.at(-1)!], 44); c.solid(-0.42, 0, z - 0.42, 0.42, 3, z + 0.42);
    for (const [R, y, m] of [[1.3, 4.31, line], [2.7, 5.12, line], [0.62, 0.02, aqua]] as const) b.torus(m, 0, y, z, R, 0.028, 56, { rx: Math.PI / 2 });
  }, 30, 7);
  // Ribbons of light run along the vault.
  for (const s of SIDES) for (const [o, a, q] of [[5.2, 0.8, 0], [5.75, 0.65, 0.5], [7.6, 0.45, 1.4]] as const) {
    const f = (z: number) => s * (o + a * Math.sin(z * 0.23 + q)), w = 0.06;
    for (let z = Z0; z < Z1 - 0.01; z += 0.7) { const e = z + 0.7, x0 = f(z), x1 = f(e); b.quad(line, [x0 - w, vy(x0 - w) - 0.02, z], [x0 + w, vy(x0 + w) - 0.02, z], [x1 + w, vy(x1 + w) - 0.02, e], [x1 - w, vy(x1 - w) - 0.02, e], 'unit'); }
  }
  // Track walls: streamlines of pale glass mosaic.
  const tone = [0xdfe8ea, 0xf3f6f6, 0xb9d9e2, 0xf6f8f8, 0xcfe3e8, 0xf3f6f6, 0xe3ecee].map((q) => M('metroTile', q, { rough: 0.22, bump: 0.5 }));
  for (const s of SIDES) {
    const lvl = (k: number) => (z: number) => (k === 0 ? -1.5 : k === 7 ? 3.12 : -0.7 + k * 0.52 + 0.26 * Math.sin(z * 0.16 + k * 0.55 + s) + 0.12 * Math.sin(z * 0.37 + k));
    for (let k = 0; k < 7; k++) waveBand(b, tone[k], s, WALLX, lvl(k), lvl(k + 1), 0.7);
    for (const k of [2, 5]) for (let z = Z0; z < Z1 - 0.01; z += 0.7) b.tube(aqua, [s * (WALLX - 0.02), lvl(k)(z), z], [s * (WALLX - 0.02), lvl(k)(z + 0.7), z + 0.7], 0.018, 5);
    b.span(white, s * (WALLX - 0.12), 3.05, Z0, s * WALLX, 3.2, Z1, { bevel: 0.04 });
  }
  const fl = M('granite', 0xf0f1ef, { rough: 0.24, mirror: 0.85 }), ink = M('granite', 0x31566a, { rough: 0.24, mirror: 0.8 });
  // Inlaid streamlines part around the columns.
  for (const o of [0.35, 0.9, 1.5, 2.15]) for (const s of SIDES) {
    const f = (z: number) => { const zc = Math.round((z - 7) / 14) * 14 + 7, d = (z - zc) / 2.6; return s * (o + (1.15 - o * 0.32) * Math.exp(-d * d)); }, w = 0.035 + o * 0.012;
    for (let z = Z0; z < Z1 - 0.01; z += 0.5) b.quad(ink, [f(z + 0.5) - w, 0.003, z + 0.5], [f(z + 0.5) + w, 0.003, z + 0.5], [f(z) + w, 0.003, z], [f(z) - w, 0.003, z]);
  }
  for (const z of [-28, -14, 0, 14, 28]) for (const s of SIDES) {
    // Drop-shaped benches.
    const x = s * 2.95; b.sphere(M('plaster', 0xf4f6f6, { rough: 0.35 }), x, 0.2, z, 1, 26, 0.24, {}); b.box(M('wood', 0xc99a62, { rough: 0.5 }), x, 0.45, z, 0.5, 0.035, 1.5, { bevel: 0.015 }); c.solid(x - 0.45, 0, z - 0.9, x + 0.45, 0.6, z + 0.9);
    for (const q of [-0.5, 0, 0.5]) c.seats.push({ x: x + s * 0.05, z: z + q, ry: (s * Math.PI) / 2 });
  }
  bin(c, 3, 2); bin(c, -3, -2);
  const art = mosaicPanel(8, 3, (g: G, W, H) => {
    g.fillStyle = '#eef4f5'; g.fillRect(0, 0, W, H); const pal = ['#0f4c6b', '#2b86a8', '#7cc4d6', '#c9e6ec', '#f2a51f'];
    for (let k = 0; k < 15; k++) { g.strokeStyle = pal[k % 5 === 4 && k !== 9 ? 3 : k === 9 ? 4 : k % 4]; g.lineWidth = 2 + ((k * 7) % 5); g.beginPath(); for (let x = 0; x <= W; x += 2) g.lineTo(x, H * (0.1 + k * 0.06) + Math.sin(x * 0.035 + k * 0.42) * H * 0.11 * Math.sin((x / W) * Math.PI)); g.stroke(); }
  }, 13);
  return {
    floor: fl, border: ink, end: M('metroTile', 0xdfe8ea, { rough: 0.25, bump: 0.5 }), frame: white, letters: '#173e52', lettersY: 2.35, signY: 3.55, signScale: 0.92, nameOff: 0.05,
    rects: [rect(-5.4, 4.9, 0, 1.6, 82, 0xf1fbff, 6), rect(5.4, 4.9, 0, 1.6, 82, 0xf1fbff, 6)],
    hemi: { sky: 0xf4fafc, ground: 0xe6edef, k: 1.5 }, exposure: 0.96, art: { w: 8, h: 3, y: 2.2, mesh: art },
  };
};

// ---------------------------------------------------------------- Izumrudny: inside a crystal
export const izumrudny: Theme = (c) => {
  const { b, r } = c, NA = 12, NZ = 48, arc = archPts(-WALLX, WALLX, 2.95, 6.3, NA);
  const cut = [0x0f6b4a, 0x18845c, 0x0b4f38, 0x2aa374, 0x146f52].map((q) => M(null, q, { rough: 0.12, metal: 0.35, env: 2.2, glow: 0.12 })), lit = [lamp(0x4fe0a4, 0.75), lamp(0x9dffd4, 0.95)];
  // Faceted vault: a jittered grid, every triangle has its own shade.
  const at = (i: number, k: number): V3 => { const h = Math.abs(Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1, g = Math.abs(Math.sin(i * 269.5 + k * 183.3) * 24634.6) % 1, edge = i === 0 || i === NA, [x, y] = arc[i], d = edge ? 0 : (h - 0.35) * 0.62, l = Math.hypot(x, y - 1.5); return [x - (x / l) * d, y - ((y - 1.5) / l) * d, Z0 + ((k + (k && k < NZ && !edge ? (g - 0.5) * 0.7 : 0)) * (Z1 - Z0)) / NZ]; };
  const pickMat = () => { const q = r(); return q > 0.955 ? lit[Math.floor(r() * 2)] : cut[Math.floor(r() * cut.length)]; };
  for (let i = 0; i < NA; i++) for (let k = 0; k < NZ; k++) { const p = at(i, k), q = at(i + 1, k), s = at(i + 1, k + 1), t = at(i, k + 1); if ((i + k) % 2) { b.quad(pickMat(), p, q, s, s); b.quad(pickMat(), p, s, t, t); } else { b.quad(pickMat(), p, q, t, t); b.quad(pickMat(), q, s, t, t); } }
  const stone = M('marble', 0x1d3b30, { rough: 0.18, env: 1.3 }), brass = gold();
  for (const s of SIDES) {
    b.span(stone, s * WALLX, -1.5, Z0, s * (WALLX + 0.1), 2.95, Z1); b.span(brass, s * (WALLX - 0.03), 0.85, Z0, s * WALLX, 0.89, Z1); b.span(brass, s * (WALLX - 0.1), 2.9, Z0, s * WALLX, 2.99, Z1); b.span(lamp(0x7dffc4, 2.2), s * (WALLX - 0.14), 2.99, Z0, s * (WALLX - 0.06), 3.02, Z1);
    // Druses in wall niches.
    for (const z of FREE) { b.box(blackMat(), s * (WALLX - 0.02), 1.85, z, 0.04, 1.5, 2.2); b.box(brass, s * (WALLX - 0.03), 1.08, z, 0.1, 0.05, 2.3); b.box(brass, s * (WALLX - 0.03), 2.62, z, 0.1, 0.05, 2.3); druse(s * (WALLX - 0.12), 1.12, z, 0.55, 0.16); }
  }
  function druse(x: number, y: number, z: number, h: number, spread: number) {
    for (let k = 0; k < 9; k++) { const a = r() * 6.3, d = k ? spread * (0.5 + r() * 1.6) : 0, H = h * (k ? 0.45 + r() * 0.6 : 1.25), R = H * 0.16, m = k % 4 === 1 ? lit[1] : cut[k % 5], o = { rx: Math.sin(a) * d * 0.55, rz: -Math.cos(a) * d * 0.55 }, px = x + Math.cos(a) * d * (spread < 0.2 ? 0.25 : 1), pz = z + Math.sin(a) * d * (spread < 0.2 ? 3 : 1); b.cyl(m, px, y + H * 0.35, pz, R * 0.85, R, H * 0.7, 6, o); b.at(0, 0, 0, 0, () => { const t = H * 0.7 + H * 0.15; b.cyl(m, px - Math.sin(o.rz) * t * 0.5, y + H * 0.35 + (H * 0.35 + H * 0.15) * Math.cos(o.rz) * Math.cos(o.rx), pz + Math.sin(o.rx) * t * 0.5, R, 0.002, H * 0.3, 6, o); }); }
  }
  // Standing crystals on low plinths.
  along(14, (z) => { b.cyl(stone, 0, 0.21, z, 0.95, 0.9, 0.42, 6); b.torus(lamp(0x7dffc4, 2.4), 0, 0.42, z, 0.86, 0.015, 6, { rx: Math.PI / 2 }); druse(0, 0.4, z, 1.25, 0.42); c.solid(-0.85, 0, z - 0.85, 0.85, 1.6, z + 0.85); }, 30, 7);
  // Hanging crystals.
  const ice = lamp(0xe2fff1, 2.6), ice2 = lamp(0xb8ffdc, 1.7);
  along(7, (z) => {
    b.cyl(brass, 0, 5.35, z, 0.5, 0.42, 0.06, 6);
    for (let k = 0; k < 13; k++) { const a = k * 2.4, d = 0.1 + 0.033 * k, H = 0.35 + r() * 0.75, x = Math.cos(a) * d, zz = z + Math.sin(a) * d, y = 5.3 - r() * 0.25, m = k % 3 ? ice : ice2; b.cyl(m, x, y - H * 0.35, zz, 0.055, 0.03, H * 0.7, 5); b.cyl(m, x, y - H * 0.85, zz, 0.001, 0.055, H * 0.3, 5); }
  }, 39);
  const fl = M('granite', 0x22463a, { rough: 0.2, mirror: 0.95 }), pale = M('granite', 0x8fb7a2, { rough: 0.22, mirror: 0.85 });
  along(7, (z) => { for (const s of SIDES) for (const e of SIDES) b.quad(pale, ...(s * e > 0 ? [[s * 0.05, 0.003, z + e * 3.4], [s * 2.6, 0.003, z + e * 0.1], [s * 2.48, 0.003, z + e * 0.1], [s * 0.05, 0.003, z + e * 3.24]] : [[s * 0.05, 0.003, z + e * 3.24], [s * 2.48, 0.003, z + e * 0.1], [s * 2.6, 0.003, z + e * 0.1], [s * 0.05, 0.003, z + e * 3.4]]) as [V3, V3, V3, V3]); }, 38);
  for (const z of [-28, -14, 0, 14, 28]) for (const s of SIDES) bench(c, s * 3.3, z, 'stone', 2.2);
  bin(c, 3.3, 2); bin(c, -3.3, -2);
  const art = mosaicPanel(6.4, 3, (g: G, W, H) => {
    g.fillStyle = '#0b2c22'; g.fillRect(0, 0, W, H); const u = rng(44), pal = ['#0f6b4a', '#1c8f64', '#38b886', '#7fe0b4', '#0b4f38', '#d4f7e4'];
    const P: P2[] = [[0.5, 0.04], [0.68, 0.22], [0.74, 0.55], [0.5, 0.97], [0.26, 0.55], [0.32, 0.22]], ctr: P2 = [0.5, 0.42]; const inner: P2[] = P.map(([x, y]) => [ctr[0] + (x - ctr[0]) * 0.52, ctr[1] + (y - ctr[1]) * 0.45]);
    const tri = (a: P2, d: P2, e: P2) => { g.fillStyle = pal[Math.floor(u() * 6)]; g.beginPath(); for (const [x, y] of [a, d, e]) g.lineTo(x * W, y * H); g.fill(); };
    P.forEach((p, i) => { const q = P[(i + 1) % 6], a = inner[i], d = inner[(i + 1) % 6]; tri(p, q, a); tri(q, d, a); tri(a, d, ctr); });
    g.strokeStyle = 'rgba(212,247,228,.55)'; g.lineWidth = 1; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.28; g.beginPath(); g.moveTo(W * 0.5 + Math.cos(a) * H * 0.62, H * 0.45 + Math.sin(a) * H * 0.62); g.lineTo(W * 0.5 + Math.cos(a) * W, H * 0.45 + Math.sin(a) * W); g.stroke(); }
  }, 6);
  return {
    floor: fl, border: pale, end: stone, frame: brass, letters: '#d9ffe9', lettersGlow: 1.25, lettersY: 2.1, signY: 3.4, signScale: 0.9, dark: true,
    rects: [rect(0, 5.0, 0, 1.6, 82, 0xe6fff2, 7.5), rect(0, 4.2, 0, 13, 82, 0x9fffd0, 0.6)],
    hemi: { sky: 0xd2ffe8, ground: 0x4b8a6e, k: 1.2 }, exposure: 1.1, art: { w: 6.4, h: 3, y: 2.0, mesh: art },
  };
};

// ---------------------------------------------------------------- Kutuzovskaya: white and gold hall of the year 1812
export const kutuzovskaya: Theme = (c) => {
  const { b } = c, P = 7, CX = 3.7, TOP = 4.35, white = M('marble', 0xf6f1e6, { rough: 0.22, env: 1.2 }), plaster = M('plaster', 0xf7f2e8, { rough: 0.75, glow: 0.08 }), cream = M('plaster', 0xe9d9b4, { rough: 0.75 }), green = M('marble', 0x1f4a38, { rough: 0.2, env: 1.3 }), g = gold();
  const nave = archPts(-CX + 0.45, CX - 0.45, TOP + 0.35, 6.15, 20); b.sweep(cream, nave, Z0, Z1, { smooth: true });
  // Coffers with rosettes.
  along(1.75, (z) => rib(b, plaster, z - 0.16, z + 0.16, nave, () => 0.12), HALF - 0.3); for (const i of [3, 6, 10, 14, 17]) { const [x, y] = nave[i], l = Math.hypot(x, y - TOP); b.box(plaster, x - (x / l) * 0.05, y - ((y - TOP) / l) * 0.05, 0, 0.24, 0.12, Z1 - Z0, { rz: Math.atan2(y - TOP, x) - Math.PI / 2 }); }
  along(1.75, (z) => { for (const i of [1.5, 4.5, 8, 12, 15.5, 18.5]) { const p = nave[Math.floor(i)], q = nave[Math.ceil(i)], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2, l = Math.hypot(x, y - TOP); b.sphere(g, x - (x / l) * 0.03, y - ((y - TOP) / l) * 0.03, z, 0.085, 7); } }, HALF - 1.2, 0.875);
  for (const s of SIDES) {
    // Entablature on pairs of columns.
    b.span(white, s * (CX - 0.45), 3.9, Z0, s * (CX + 0.45), TOP, Z1); b.span(white, s * (CX - 0.6), TOP, Z0, s * (CX + 0.45), TOP + 0.14, Z1); b.span(g, s * (CX - 0.47), 4.02, Z0, s * (CX - 0.44), 4.08, Z1); b.span(lamp(0xffe6bc, 2.6), s * (CX - 0.56), TOP + 0.15, Z0, s * (CX - 0.42), TOP + 0.18, Z1);
    b.sweep(cream, s > 0 ? [[CX + 0.45, TOP], [WALLX, TOP]] : [[-WALLX, TOP], [-CX - 0.45, TOP]], Z0, Z1); along(P / 2, (z) => b.box(plaster, s * (CX + 0.45 + WALLX) / 2, TOP - 0.1, z, WALLX - CX - 0.45, 0.2, 0.4), HALF - 0.3);
    along(P, (z) => { for (const e of SIDES) { const q = z + e * 0.72; b.box(white, s * CX, 0.14, q, 0.86, 0.28, 0.86, { bevel: 0.03 }); b.lathe(white, s * CX, 0.28, q, [[0.38, 0], [0.38, 0.09], [0.31, 0.2], [0.26, 3.16], [0.33, 3.3]], 24); b.torus(g, s * CX, 0.44, q, 0.33, 0.035, 24, { rx: Math.PI / 2 }); b.lathe(g, s * CX, 3.5, q, [[0.31, 0], [0.375, 0.14], [0.385, 0.24]], 24); b.box(white, s * CX, 3.82, q, 0.82, 0.16, 0.82, { bevel: 0.02 }); c.solid(s * CX - 0.36, 0, q - 0.36, s * CX + 0.36, 4, q + 0.36); }
      // Regimental colours between the pair.
      const col = M('fabric', [0x8a231d, 0x1f4a38, 0x23405f][Math.abs(Math.round(z / P)) % 3], { rough: 0.9, double: true, glow: 0.1 }); for (const e of SIDES) { const x = s * CX + e * 0.44; b.tube(g, [x, 3.42, z - 0.36], [x, 3.42, z + 0.36], 0.02, 6); b.quad(col, [x, 1.75, z - 0.3], [x, 1.75, z + 0.3], [x, 3.4, z + 0.3], [x, 3.4, z - 0.3]); b.torus(g, x + e * 0.012, 2.72, z, 0.17, 0.022, 20, { ry: Math.PI / 2 }); b.box(g, x + e * 0.012, 2.72, z, 0.02, 0.17, 0.05); b.box(g, x + e * 0.012, 2.72, z, 0.02, 0.05, 0.17); b.box(g, x, 1.76, z, 0.03, 0.07, 0.6); }
    }, HALF - 1.5);
    // Track wall: green marble below, white above, wreaths with crossed sabres.
    b.span(green, s * WALLX, -1.5, Z0, s * (WALLX + 0.1), 1.0, Z1); b.span(white, s * WALLX, 1.0, Z0, s * (WALLX + 0.1), TOP, Z1); b.span(g, s * (WALLX - 0.04), 0.96, Z0, s * WALLX, 1.04, Z1); b.span(plaster, s * (WALLX - 0.14), 3.72, Z0, s * WALLX, 3.92, Z1); b.span(g, s * (WALLX - 0.05), 3.62, Z0, s * WALLX, 3.67, Z1);
    for (const z of [-34.2, -25, -12, 0, 12, 25, 34.2]) b.at(s * (WALLX - 0.03), 2.45, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, () => {
      b.box(M('marble', 0x7c2a24, { rough: 0.25 }), 0, 0, 0, 2.0, 1.9, 0.05); for (const e of SIDES) { b.box(g, e * 1.0, 0, 0.02, 0.05, 1.95, 0.06); b.box(g, 0, e * 0.95, 0.02, 2.05, 0.05, 0.06); }
      for (let k = 0; k < 26; k++) { const a = -Math.PI / 2 + ((k % 2 ? 1 : -1) * (0.25 + Math.floor(k / 2) * 0.205)); b.box(g, Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.05, 0.2, 0.075, 0.03, { rz: a + Math.PI / 2 + (k % 2 ? 0.45 : -0.45) }); } for (const e of SIDES) { b.box(M('metal', 0xe8ecef, { rough: 0.25, metal: 1 }), 0, 0.05, 0.06 + e * 0.012, 0.055, 1.0, 0.015, { rz: e * 0.75 }); b.box(g, e * 0.3, -0.28, 0.07, 0.2, 0.05, 0.04, { rz: e * 0.75 }); }
    });
  }
  // Chandeliers like crowns of candles.
  along(P, (z) => { b.tube(g, [0, 6.1, z], [0, 5.0, z], 0.02, 6); for (const [R, y, n] of [[0.95, 4.72, 16], [0.55, 5.0, 10]] as const) { b.torus(g, 0, y, z, R, 0.035, 40, { rx: Math.PI / 2 }); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; b.cyl(lamp(0xffedc8, 3.4), Math.cos(a) * R, y + 0.13, z + Math.sin(a) * R, 0.028, 0.022, 0.2, 7); if (k % 4 === 0) b.tube(g, [Math.cos(a) * R, y, z + Math.sin(a) * R], [0, 5.35, z], 0.01, 4); } } b.sphere(g, 0, 4.6, z, 0.12, 12); }, 38, P / 2);
  const fl = M('granite', 0xd9d2c6, { rough: 0.2, mirror: 0.8 }), red = M('granite', 0x7a2f28, { rough: 0.2, mirror: 0.8 }), dark = M('granite', 0x2c4a3e, { rough: 0.2, mirror: 0.8 });
  // Star of an order in the floor.
  along(P, (z) => { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, R = k % 2 ? 0.95 : 1.55, p = (q: number, d: number): V3 => [Math.cos(q) * d, 0.004, z + Math.sin(q) * d]; b.quad(red, p(a, R), p(a - 0.393, 0.5), p(a, 0), p(a, 0)); b.quad(dark, p(a, 0), p(a + 0.393, 0.5), p(a, R), p(a, R)); } }, 38, P / 2); for (const s of SIDES) b.floor(red, Math.min(s * 2.5, s * 2.62), Z0, Math.max(s * 2.5, s * 2.62), Z1, 0.003);
  for (const z of [-28, -14, 0, 14, 28]) for (const s of SIDES) bench(c, s * 2.75, z - P / 2, 'wood', 2.2);
  bin(c, 3.2, 3.5); bin(c, -3.2, -3.5);
  return {
    floor: fl, border: M('granite', 0x8a7f74, { rough: 0.25, mirror: 0.7 }), end: white, frame: g, letters: '#7c2a24', lettersY: 2.45, signY: 3.3, signScale: 0.92, nameOff: 0.12,
    rects: [rect(0, 5.4, 0, 1.6, 82, 0xffedcc, 6.4), rect(0, 4.4, 0, 14, 82, 0xfff2dc, 0.6)],
    hemi: { sky: 0xfff6e6, ground: 0xc9b79a, k: 1.2 }, exposure: 0.92, art: { w: 6.6, h: 2.8, y: 2.2, mesh: mosaicPanel(6.6, 2.8, SCENES.cavalry, 18) },
  };
};

// ---------------------------------------------------------------- Demidovskaya, ring: silver and the first steam engine
export const demidovskaya3: Theme = (c) => {
  const { b } = c, P = 6, CX = 3.6;
  const silver = M('metal', 0xe3e7ea, { rough: 0.3, metal: 0.95, bump: 0.2 }), slate = M('marble', 0x2f3d4a, { rough: 0.24, env: 1.2 }), plaster = M('plaster', 0xe9edf0, { rough: 0.75 }), night = M('plaster', 0x24303b, { rough: 0.8 });
  b.sweep(plaster, [[-CX + 0.45, 5.35], [CX - 0.45, 5.35]], Z0, Z1);
  for (const s of SIDES) {
    b.sweep(plaster, s > 0 ? [[CX + 0.45, 4.35], [WALLX, 4.35]] : [[-WALLX, 4.35], [-CX - 0.45, 4.35]], Z0, Z1);
    b.span(plaster, s * (CX - 0.45), 3.9, Z0, s * (CX + 0.45), 5.36, Z1); b.span(silver, s * (CX - 0.5), 3.85, Z0, s * (CX + 0.5), 3.98, Z1); b.span(lamp(0xe8f3ff, 4), s * (CX - 0.5), 4.02, Z0, s * (CX - 0.47), 4.07, Z1); b.span(lamp(0xe8f3ff, 4), s * (CX + 0.47), 4.02, Z0, s * (CX + 0.5), 4.07, Z1);
    b.span(slate, s * WALLX, -1.5, Z0, s * (WALLX + 0.1), 4.36, Z1); b.span(silver, s * (WALLX - 0.05), 0.62, Z0, s * WALLX, 0.72, Z1); b.span(silver, s * (WALLX - 0.12), 3.42, Z0, s * WALLX, 3.52, Z1); b.span(lamp(0xe8f3ff, 3.4), s * (WALLX - 0.1), 3.52, Z0, s * (WALLX - 0.05), 3.55, Z1);
    along(P, (z) => {
      // Fluted columns.
      const x = s * CX; b.cyl(slate, x, 0.2, z, 0.5, 0.46, 0.4, 24); b.torus(silver, x, 0.43, z, 0.4, 0.05, 28, { rx: Math.PI / 2 }); b.cyl(silver, x, 2.15, z, 0.36, 0.33, 3.4, 20);
      for (let k = 0; k < 14; k++) { const a = (k * Math.PI) / 7; b.cyl(silver, x + Math.cos(a) * 0.345, 2.12, z + Math.sin(a) * 0.345, 0.045, 0.042, 3.3, 7); }
      b.lathe(silver, x, 3.5, z, [[0.36, 0], [0.44, 0.06], [0.4, 0.14], [0.52, 0.3], [0.56, 0.36]], 28); c.solid(x - 0.4, 0, z - 0.4, x + 0.4, 4, z + 0.4);
    }, 39);
    along(P, (z) => { b.cyl(night, s * 7, 4.32, z, 0.85, 0.85, 0.07, 32); b.torus(silver, s * 7, 4.29, z, 0.86, 0.045, 36, { rx: Math.PI / 2 }); b.cyl(lamp(0xf1f7ff, 2.6), s * 7, 4.27, z, 0.34, 0.34, 0.05, 24); }, 40, P / 2);
    // Coins of the Siberian mint.
    for (const [i, z] of FREE.entries()) {
      const coin = panel(1.5, 1.5, 170, (g, W) => {
        g.translate(W / 2, W / 2); const m = g.createRadialGradient(-W * 0.15, -W * 0.18, W * 0.05, 0, 0, W * 0.5); m.addColorStop(0, '#f7fafc'); m.addColorStop(1, '#9aa6b0'); g.fillStyle = m; g.beginPath(); g.arc(0, 0, W * 0.49, 0, 7); g.fill(); g.strokeStyle = '#6d7983'; g.lineWidth = W * 0.014; for (const q of [0.455, 0.33]) { g.beginPath(); g.arc(0, 0, W * q, 0, 7); g.stroke(); }
        g.fillStyle = '#3f4a54'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${W * 0.075}px ${DISPLAY}`; const t = ['БАРНАУЛ · ДЕМИДОВСКИЙ ЗАВОД · ', 'АЛТАЙСКОЕ СЕРЕБРО · ЗМЕИНОГОРСК · '][i % 2]; for (let k = 0; k < t.length; k++) { g.save(); g.rotate((k / t.length) * Math.PI * 2); g.fillText(t[k], 0, -W * 0.392); g.restore(); }
        if (i % 2) { g.font = `700 ${W * 0.15}px ${DISPLAY}`; g.fillText(['1739', '1744', '1766', '1771'][i >> 1], 0, W * 0.01); } else { g.strokeStyle = '#3f4a54'; g.lineWidth = W * 0.035; g.lineCap = 'round'; for (const q of [-1, 1]) { g.save(); g.rotate(q * 0.8); g.beginPath(); g.moveTo(0, W * 0.2); g.lineTo(0, -W * 0.17); g.moveTo(-W * 0.09, -W * 0.16); g.lineTo(W * 0.09, -W * 0.16); g.stroke(); g.restore(); } }
      }, { alpha: true, rough: 0.32, metal: 0.55 });
      c.add(coin, s * (WALLX - 0.09), 2.05, z, -s * Math.PI / 2); b.torus(silver, s * (WALLX - 0.05), 2.05, z, 0.76, 0.06, 40, { ry: Math.PI / 2 }); b.cyl(slate, s * (WALLX - 0.03), 2.05, z, 0.75, 0.75, 0.05, 32, { rz: Math.PI / 2 });
    }
  }
  // Round coffers with silver rings.
  along(3, (z) => { b.cyl(night, 0, 5.32, z, 1.22, 1.22, 0.07, 40); for (const [R, t] of [[1.24, 0.06], [0.86, 0.03]] as const) b.torus(silver, 0, 5.28, z, R, t, 44, { rx: Math.PI / 2 }); b.torus(lamp(0xeef6ff, 3.6), 0, 5.27, z, 0.55, 0.035, 36, { rx: Math.PI / 2 }); b.sphere(silver, 0, 5.28, z, 0.16, 16, 0.6); }, 40.5);
  const fl = M('granite', 0xaeb8c0, { rough: 0.22, mirror: 0.85 }), ink = M('granite', 0x2c3a47, { rough: 0.2, mirror: 0.95 });
  along(3, (z) => { b.lathe(ink, 0, 0.002, z, [[1.25, 0], [1.25, 0.002], [1.02, 0.002]], 44); }, 40); for (const s of SIDES) b.floor(ink, s > 0 ? 2.5 : -2.7, Z0, s > 0 ? 2.7 : -2.5, Z1, 0.003);
  for (const z of [-27, -15, -3, 9, 21, 33]) for (const s of SIDES) bench(c, s * CX, z, 'stone', 2.2);
  bin(c, 3.6, 5); bin(c, -3.6, -9);
  const art = mosaicPanel(6.8, 3.4, (g: G, W, H) => {
    // Polzunov's fire machine of 1766.
    g.fillStyle = '#d7dee3'; g.fillRect(0, 0, W, H); g.fillStyle = '#b8c3cb'; g.fillRect(0, H * 0.82, W, H * 0.18); g.fillStyle = '#7d8c98'; for (let i = 0; i < 9; i++) g.fillRect((i * W) / 9, H * 0.82, 1.5, H * 0.18);
    g.fillStyle = '#8c4a33'; g.fillRect(W * 0.36, H * 0.6, W * 0.28, H * 0.25); g.fillStyle = '#ffb54a'; g.beginPath(); g.arc(W * 0.5, H * 0.79, H * 0.07, Math.PI, 0); g.fill(); g.fillStyle = '#b87333'; g.beginPath(); g.arc(W * 0.5, H * 0.6, W * 0.12, Math.PI, 0); g.fill(); g.fillRect(W * 0.38, H * 0.56, W * 0.24, H * 0.06);
    g.fillStyle = '#c9a24a'; for (const x of [0.4, 0.545]) { g.fillRect(W * x, H * 0.18, W * 0.055, H * 0.26); g.fillStyle = '#e4c878'; g.fillRect(W * x, H * 0.18, W * 0.014, H * 0.26); g.fillStyle = '#c9a24a'; } g.strokeStyle = '#4a3a2a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(W * 0.427, H * 0.18); g.lineTo(W * 0.427, H * 0.08); g.moveTo(W * 0.572, H * 0.18); g.lineTo(W * 0.572, H * 0.06); g.moveTo(W * 0.42, H * 0.08); g.arc(W * 0.5, H * 0.08, W * 0.075, Math.PI, 0); g.stroke();
    g.strokeStyle = '#5a4632'; g.lineWidth = 3; g.beginPath(); g.moveTo(W * 0.2, H * 0.3); g.lineTo(W * 0.8, H * 0.22); g.stroke(); for (const q of [-1, 1]) { g.fillStyle = '#6b4a30'; g.beginPath(); g.moveTo(W * (0.5 + q * 0.32), H * 0.82); g.lineTo(W * (0.5 + q * 0.42), H * 0.52); g.lineTo(W * (0.5 + q * 0.26), H * 0.46); g.fill(); g.strokeStyle = '#33271c'; g.lineWidth = 1.4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(W * (0.5 + q * 0.32), H * 0.82); g.lineTo(W * (0.5 + q * (0.28 + i * 0.035)), H * 0.5); g.stroke(); } }
    g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y, q] of [[0.63, 0.5, 0.05], [0.68, 0.4, 0.07], [0.74, 0.3, 0.09]]) { g.beginPath(); g.arc(W * x, H * y, H * q, 0, 7); g.fill(); } g.fillStyle = '#2c3a47'; g.font = `700 ${H * 0.11}px sans-serif`; g.fillText('1766', W * 0.05, H * 0.17);
  }, 15);
  return {
    floor: fl, border: ink, end: slate, frame: silver, letters: '#eaf1f6', lettersY: 2.45, signY: 3.4, signScale: 0.85,
    rects: [rect(0, 5.0, 0, 1.2, 82, 0xeaf4ff, 9), rect(7, 4.2, 0, 1, 82, 0xeaf4ff, 5.5)],
    hemi: { sky: 0xeef4fa, ground: 0xb9c3cc, k: 1.45 }, exposure: 0.98, art: { w: 6.8, h: 3.4, y: 2.25, mesh: art },
  };
};

// ---------------------------------------------------------------- Malakhova, ring: turquoise ceramics
export const malakhova3: Theme = (c) => {
  const { b } = c, TOP = 4.55, tubes = [0x0f6f78, 0x17919a, 0x35b3b4, 0x86d3cc, 0xe9e6d2].map((q) => M(null, q, { rough: 0.16, env: 1.5 })), band = M(null, 0xf6f4ea, { rough: 0.35 }), ceil = M('plaster', 0x12333d, { rough: 0.8 }), brass = bronze();
  b.sweep(ceil, [[-WALLX, TOP], [WALLX, TOP]], Z0, Z1);
  for (const s of SIDES) {
    b.span(M('stone', 0x0d3a40, { rough: 0.6 }), s * WALLX, -1.5, Z0, s * (WALLX + 0.1), TOP, Z1);
    // Glazed half-columns; the colour drifts along the wall.
    for (let i = 0; i < 230; i++) { const z = Z0 + 0.2 + i * 0.3635, k = 2 + 2 * Math.sin(z * 0.12 + s) + 0.9 * Math.sin(z * 0.5); b.cyl(tubes[Math.max(0, Math.min(4, Math.round(k)))], s * (WALLX - 0.03), 1.4, z, 0.165, 0.165, 5.8, 9); }
    b.span(band, s * (WALLX - 0.26), 1.88, Z0, s * WALLX, 2.86, Z1); b.span(brass, s * (WALLX - 0.28), 1.84, Z0, s * WALLX, 1.89, Z1); b.span(brass, s * (WALLX - 0.28), 2.85, Z0, s * WALLX, 2.9, Z1);
    b.span(lamp(0xfff0cf, 3.4), s * (WALLX - 0.3), 2.9, Z0, s * (WALLX - 0.22), 2.94, Z1);
    along(6, (z) => { const x = s * 3.6; b.box(M('metroTile', 0x17919a, { rough: 0.2, env: 1.3 }), x, TOP / 2, z, 0.62, TOP, 0.62, { bevel: 0.12 }); for (const y of [0.12, 3.55]) b.box(brass, x, y, z, 0.68, 0.24, 0.68, { bevel: 0.1 }); b.box(band, x, 4.1, z, 0.9, 0.86, 0.9, { bevel: 0.16 }); b.box(lamp(0xfff0cf, 3), x, 3.7, z, 0.72, 0.05, 0.72, { bevel: 0.02 }); c.solid(x - 0.33, 0, z - 0.33, x + 0.33, 4, z + 0.33); }, 39);
  }
  // Honeycomb of light.
  const hex = lamp(0xfff4dd, 3.2), hexC = lamp(0x9ff2ee, 1.8), R = 0.72, dz = R * 1.5, dx = R * Math.sqrt(3);
  for (let i = -28; i <= 28; i++) for (let k = -5; k <= 5; k++) { const x = k * dx + (i % 2 ? dx / 2 : 0), z = i * dz; if (Math.abs(z) > 40.6 || Math.abs(x) > 9) continue; const h = Math.abs(Math.sin(i * 91.7 + k * 47.3) * 9371) % 1; b.at(x, TOP - 0.05, z, 0, () => { b.torus(h > 0.62 ? hex : h > 0.52 ? hexC : brass, 0, 0, 0, R * 0.86, 0.028, 6, { rx: Math.PI / 2, ry: 0 }); if (h > 0.9) b.cyl(hex, 0, 0.02, 0, R * 0.62, R * 0.62, 0.03, 6, { ry: 0 }); }); }
  const fl = M('granite', 0xb9b6a8, { rough: 0.28, mirror: 0.7 }), teal = M('granite', 0x1f6d73, { rough: 0.25, mirror: 0.8 });
  along(3, (z, i) => { b.cyl(teal, i % 2 ? 0.7 : -0.7, 0.0015, z, 0.95, 0.95, 0.003, 6); b.cyl(fl, i % 2 ? 0.7 : -0.7, 0.003, z, 0.7, 0.7, 0.003, 6); }, 39);
  for (const z of [-27, -15, -3, 9, 21, 33]) for (const s of SIDES) bench(c, s * 3.6, z, 'steel', 2.2);
  bin(c, 3.6, 5); bin(c, -3.6, -9);
  const art = mosaicPanel(7.4, 3, (g: G, W, H) => {
    g.fillStyle = '#0f4a52'; g.fillRect(0, 0, W, H); for (let i = 7; i > 0; i--) { g.fillStyle = ['#ffcf6b', '#f59a3c', '#e2603a', '#b83f4b', '#7a2f5e', '#3f2a5c', '#17435a'][7 - i] ?? '#fff'; g.beginPath(); g.arc(W * 0.5, H * 0.95, H * 0.12 * i, 0, 7); g.fill(); }
    const u = rng(8); for (let i = 0; i < 11; i++) { const x = W * (i / 11) + u() * 3, h = H * (0.22 + u() * 0.42), w = W * 0.07; g.fillStyle = i % 2 ? '#e9e6d2' : '#86d3cc'; g.fillRect(x, H - h, w, h); g.fillStyle = '#17435a'; for (let y = H - h + 3; y < H - 3; y += 4) for (let q = 2; q < w - 2; q += 4) if (u() > 0.25) g.fillRect(x + q, y, 2, 2); }
    g.strokeStyle = '#e9e6d2'; g.lineWidth = 2; for (let i = 1; i < 4; i++) { g.beginPath(); g.arc(W * 0.12, H * 0.2, i * H * 0.09, -0.5, 1.4); g.stroke(); }
  }, 19);
  return {
    floor: fl, border: teal, end: tubes[1], frame: brass, letters: '#0f4a52', lettersY: 2.36, signY: 3.35, signScale: 0.9, nameOff: 0.12, stripOff: 0.12,
    rects: [rect(-4.5, 4.35, 0, 4, 82, 0xfff4e0, 3.6), rect(4.5, 4.35, 0, 4, 82, 0xfff4e0, 3.6)],
    hemi: { sky: 0xeafcfa, ground: 0x6d8f8e, k: 1.3 }, exposure: 1.0, art: { w: 7.4, h: 3, y: 2.25, mesh: art },
  };
};

// ---------------------------------------------------------------- Transmash, ring: raw concrete and diesels
export const transmash3: Theme = (c) => {
  const { b } = c, P = 7, conc = M('concrete', 0xb4b1aa, { rough: 0.85 }), dark = M('concrete', 0x6f6e6a, { rough: 0.9 }), orange = M(null, 0xe8641b, { rough: 0.35, env: 1.2 }), line = lamp(0xfff0d8, 4);
  // Folded concrete roof; light sits in the valleys.
  const HI = 6.1, LO = 4.75;
  for (let z = Z0; z < Z1 - 0.01; z += P / 2) { const m = z + P / 4, e = z + P / 2; b.quad(conc, [WALLX, LO, z], [WALLX, HI, m], [-WALLX, HI, m], [-WALLX, LO, z], 'meters', [0.9, 1.15, 1.15, 0.9]); b.quad(conc, [WALLX, HI, m], [WALLX, LO, e], [-WALLX, LO, e], [-WALLX, HI, m], 'meters', [1.15, 0.9, 0.9, 1.15]); if (e < Z1 - 0.1) { b.box(dark, 0, LO - 0.02, e, WALLX * 2, 0.16, 0.3, { bevel: 0.03 }); b.box(line, 0, LO - 0.11, e, 17.5, 0.03, 0.1); } }
  for (const s of SIDES) {
    b.span(conc, s * WALLX, -1.5, Z0, s * (WALLX + 0.1), 6.2, Z1); along(1.75, (z) => b.box(dark, s * (WALLX - 0.005), 2.3, z, 0.02, 7.6, 0.03), 41.5); for (const y of [0.9, 3.0]) b.box(dark, s * (WALLX - 0.005), y, 0, 0.02, 0.025, HALF * 2);
    // Pipes with flanges and hand wheels.
    for (const [y, R] of [[3.45, 0.13], [3.85, 0.17]] as const) { b.cyl(orange, s * (WALLX - 0.28), y, 0, R, R, HALF * 2, 18, { rx: Math.PI / 2 }); along(5.25, (z) => { b.cyl(darkSteel(), s * (WALLX - 0.28), y, z, R + 0.05, R + 0.05, 0.09, 18, { rx: Math.PI / 2 }); b.box(darkSteel(), s * (WALLX - 0.1), y, z + 0.3, 0.24, 0.05, 0.08); }, 41); }
    // Engine cylinders cut in half: liner, piston, rod.
    for (const [i, z] of FREE.entries()) {
      const x = s * (WALLX - 0.03); b.box(blackMat(), x, 1.85, z, 0.05, 1.9, 1.5); for (const e of SIDES) { b.box(steel(), x - s * 0.06, 1.95, z + e * 0.62, 0.16, 1.7, 0.16, { bevel: 0.02 }); for (let k = 0; k < 6; k++) b.box(orange, x - s * 0.06, 1.3 + k * 0.26, z + e * 0.78, 0.12, 0.1, 0.18, { bevel: 0.02 }); }
      const py = 1.6 + 0.62 * Math.abs(Math.sin(i * 1.2)); b.cyl(steel(), x - s * 0.12, py + 0.2, z, 0.5, 0.5, 0.44, 28); for (const q of [0.3, 0.2, 0.1]) b.torus(darkSteel(), x - s * 0.12, py + q, z, 0.505, 0.012, 28, { rx: Math.PI / 2 }); b.box(darkSteel(), x - s * 0.1, (py + 0.95) / 2, z + 0.05, 0.12, py - 0.95, 0.18, { rx: 0.12 }); b.box(lamp(0xff8a3a, 2.4), x - s * 0.06, 2.78, z, 0.04, 0.05, 1.05); b.cyl(steel(), x - s * 0.1, 2.75, z, 0.05, 0.05, 0.3, 10);
      c.solid(s * (WALLX - 0.3), 0, z - 0.8, s * WALLX, 3, z + 0.8);
    }
    // V-shaped supports.
    along(P, (z) => {
      const x = s * 3.5; b.box(dark, x, 0.2, z, 0.8, 0.4, 1.1, { bevel: 0.05 }); for (const e of SIDES) { const L = Math.hypot(LO - 0.3, P / 4), a = Math.atan2(P / 4, LO - 0.3); b.box(conc, x, (LO + 0.3) / 2, z + (e * P) / 8, 0.52, L, 0.46, { rx: e * a, bevel: 0.05 }); }
      b.box(orange, x, 0.44, z, 0.84, 0.08, 1.14, { bevel: 0.02 }); b.box(dark, x, LO - 0.12, z, 0.7, 0.32, P / 2 + 0.6, { bevel: 0.04 }); c.solid(x - 0.4, 0, z - 0.6, x + 0.4, 2.2, z + 0.6);
    }, 39);
  }
  const fl = M('concrete', 0x8f8d88, { rough: 0.4, mirror: 0.45 }), mark = M(null, 0xe8641b, { rough: 0.5 });
  for (const s of SIDES) b.floor(mark, s > 0 ? 2.55 : -2.65, Z0, s > 0 ? 2.65 : -2.55, Z1, 0.003); along(3.5, (z) => b.floor(dark, -2.5, z - 0.02, 2.5, z + 0.02, 0.003), 41);
  for (const z of [-31.5, -17.5, -3.5, 10.5, 24.5]) for (const s of SIDES) bench(c, s * 1.7, z, 'steel', 2.2);
  bin(c, 1.7, -29.5); bin(c, -1.7, 12.5);
  const art = mosaicPanel(7.6, 3.2, (g: G, W, H) => {
    g.fillStyle = '#d9d2c2'; g.fillRect(0, 0, W, H); g.fillStyle = '#e8641b'; g.beginPath(); g.arc(W * 0.2, H * 0.36, H * 0.24, 0, 7); g.fill(); g.fillStyle = '#4c4a46'; g.fillRect(0, H * 0.84, W, H * 0.16);
    // A twelve-cylinder engine block.
    g.fillStyle = '#6f7a80'; g.fillRect(W * 0.18, H * 0.52, W * 0.66, H * 0.3); g.fillStyle = '#8f9aa0'; for (let i = 0; i < 6; i++) { const x = W * (0.21 + i * 0.104); g.save(); g.translate(x + W * 0.04, H * 0.52); g.rotate(0.12); g.fillStyle = i % 2 ? '#9aa5ab' : '#7f8a90'; g.fillRect(-W * 0.036, -H * 0.27, W * 0.072, H * 0.3); g.fillStyle = '#e8641b'; g.fillRect(-W * 0.036, -H * 0.3, W * 0.072, H * 0.045); g.fillStyle = '#3a3f43'; for (let k = 0; k < 4; k++) g.fillRect(-W * 0.036, -H * (0.22 - k * 0.055), W * 0.072, 1.4); g.restore(); }
    g.strokeStyle = '#3a3f43'; g.lineWidth = 4; g.beginPath(); g.moveTo(W * 0.2, H * 0.17); g.lineTo(W * 0.86, H * 0.17); g.stroke(); g.fillStyle = '#3a3f43'; g.beginPath(); g.arc(W * 0.87, H * 0.64, H * 0.2, 0, 7); g.fill(); g.fillStyle = '#d9d2c2'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(W * 0.87 + Math.cos(k * 1.047) * H * 0.12, H * 0.64 + Math.sin(k * 1.047) * H * 0.12, H * 0.028, 0, 7); g.fill(); }
  }, 23);
  return {
    floor: fl, border: M('concrete', 0x4f4e4b, { rough: 0.5 }), end: conc, frame: orange, letters: '#e8641b', lettersY: 2.45, signY: 3.4, signScale: 0.85, nameOff: 0.02,
    rects: [rect(0, 4.6, 0, 16, 82, 0xfff0da, 1.7), rect(0, 5.6, 0, 6, 82, 0xfff0da, 0.6)],
    hemi: { sky: 0xfff6ea, ground: 0xc9c2b6, k: 1.5 }, exposure: 1.02, art: { w: 7.6, h: 3.2, y: 2.2, mesh: art },
  };
};
