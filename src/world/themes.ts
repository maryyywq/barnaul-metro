/** Architecture of each platform hall. A theme adds its own geometry and describes light and finishes. */
import * as THREE from 'three';
import { archPts, type P2 } from '../gfx/Builder';
import { M, lamp, steel, bronze, gold, blackMat } from '../gfx/materials';
import { clockFace, panel, mosaicPanel, DISPLAY } from '../gfx/signs';
import { HALF, WALLX, SIDES, along, bench, bin, rect, rib, waveBand, type HallCtx, type HallSpec } from './parts';
import { rng } from '../core/math';
import { demidovskaya3, izumrudny, kutuzovskaya, malakhova3, pokrovskaya, potok, transmash3, yubileyny } from './ringThemes';

export type Theme = (c: HallCtx) => HallSpec;
type G = CanvasRenderingContext2D;
const Z0 = -HALF, Z1 = HALF;

const benches = (c: HallCtx, style: Parameters<typeof bench>[3], x: number, zs: number[]) => {
  for (const z of zs) for (const s of SIDES) bench(c, s * x, z, style, 2.2, 0);
  for (const s of SIDES) bin(c, s * x, zs[0] - 1.6);
};

// ---------------------------------------------------------------- Rechnoy Vokzal: waves of the Ob
const rechnoy: Theme = (c) => {
  const { b } = c;
  const shell = archPts(-WALLX, WALLX, 2.5, 7.0, 32);
  b.sweep(M('plaster', 0x1f4a66, { rough: 0.85 }), shell, Z0, Z1, { smooth: true, shade: (i) => 1.5 - 0.9 * Math.sin((i / 32) * Math.PI) });
  const pal = [0xf2f6f7, 0xdfebef, 0xbcd8e2, 0x8fbdd0, 0xbcd8e2, 0xdfebef];
  for (let i = 0, z = -41.2; z < 41; i++, z += 1.55) rib(b, M(null, pal[i % 6], { rough: 0.55 }), z, z + 0.42, shell, (t) => 0.3 + 0.24 * Math.sin(t * Math.PI * 5 + z * 0.26) * Math.sin(t * Math.PI));
  const wall = M('mosaic', 0x2f7ba3, { rough: 0.35 }), deep = M('mosaic', 0x12405f, { rough: 0.35 }), foam = M('mosaic', 0xe8f3f5, { rough: 0.35 });
  for (const s of SIDES) {
    const f1 = (z: number) => 0.9 + 0.32 * Math.sin(z * 0.42) + 0.1 * Math.sin(z * 1.1), f2 = (z: number) => f1(z) + 0.14 + 0.08 * Math.sin(z * 0.9);
    waveBand(b, deep, s, WALLX, () => -1.5, f1, 0.6); waveBand(b, foam, s, WALLX, f1, f2, 0.6); waveBand(b, wall, s, WALLX, f2, () => 2.5, 0.6);
    b.span(M('stone', 0xe6ecee, { rough: 0.5 }), s * WALLX, 2.42, Z0, s * (WALLX - 0.42), 2.56, Z1);
    b.span(lamp(0xdff3ff, 4), s * (WALLX - 0.1), 2.56, Z0, s * (WALLX - 0.2), 2.6, Z1);
  }
  const fl = M('granite', 0xb9c4c9, { rough: 0.3, mirror: 0.75 }), blue = M('granite', 0x24506b, { rough: 0.28, mirror: 0.8 });
  // Wave inlay down the middle of the platform.
  for (let z = Z0; z < Z1; z += 0.5) {
    const f = (q: number) => 1.2 * Math.sin(q * 0.3);
    for (const o of [-1.5, 0, 1.5]) b.quad(blue, [o - 0.22 + f(z + 0.5), 0.003, z + 0.5], [o + 0.22 + f(z + 0.5), 0.003, z + 0.5], [o + 0.22 + f(z), 0.003, z], [o - 0.22 + f(z), 0.003, z]);
  }
  // Buoy lamps.
  along(12, (z) => {
    b.lathe(M(null, 0xe8ecee, { rough: 0.3 }), 0, 0, z, [[0, 0], [0.42, 0], [0.42, 0.1], [0.34, 0.24], [0.13, 0.46], [0.09, 0.7], [0.075, 2.5], [0, 2.5]], 24);
    b.lathe(M(null, 0xd2402f, { rough: 0.35 }), 0, 0, z, [[0.1, 1.0], [0.1, 1.35]], 24);
    b.sphere(lamp(0xeaf7ff, 3.2), 0, 2.72, z, 0.27, 24); b.torus(steel(), 0, 2.72, z, 0.3, 0.014, 32, { rx: Math.PI / 2 }); b.torus(steel(), 0, 2.72, z, 0.3, 0.014, 32);
    c.solid(-0.35, 0, z - 0.35, 0.35, 2.4, z + 0.35);
  });
  benches(c, 'stone', 3.1, [-30, -18, -6, 6, 18, 30]);
  const art = mosaicPanel(8.4, 3.2, (g: G, W, H) => {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#f2c98a'); s.addColorStop(0.45, '#e9e2c8'); s.addColorStop(0.55, '#4b8fae'); s.addColorStop(1, '#0f3a57'); g.fillStyle = s; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e2563a'; g.beginPath(); g.arc(W * 0.78, H * 0.34, H * 0.15, 0, 7); g.fill();
    g.fillStyle = '#4d7355'; g.beginPath(); g.moveTo(0, H * 0.54); g.quadraticCurveTo(W * 0.15, H * 0.3, W * 0.4, H * 0.54); g.fill();
    g.fillStyle = '#f7f4ea'; g.beginPath(); g.moveTo(W * 0.24, H * 0.6); g.lineTo(W * 0.74, H * 0.6); g.lineTo(W * 0.68, H * 0.74); g.lineTo(W * 0.29, H * 0.74); g.fill();
    g.fillRect(W * 0.32, H * 0.48, W * 0.3, H * 0.12); g.fillRect(W * 0.36, H * 0.38, W * 0.18, H * 0.1); g.fillStyle = '#c23a2b'; g.fillRect(W * 0.43, H * 0.2, W * 0.05, H * 0.18); g.fillStyle = '#1c2c38'; g.fillRect(W * 0.43, H * 0.2, W * 0.05, H * 0.05);
    g.fillStyle = '#23516e'; for (let i = 0; i < 9; i++) g.fillRect(W * (0.335 + i * 0.031), H * 0.51, W * 0.015, H * 0.05);
    g.fillStyle = 'rgba(250,250,245,.8)'; for (const [x, y, r] of [[0.47, 0.14, 0.05], [0.52, 0.1, 0.07], [0.59, 0.07, 0.09]]) { g.beginPath(); g.arc(W * x, H * y, H * r * 1.4, 0, 7); g.fill(); }
    g.strokeStyle = '#d7ecf0'; g.lineWidth = 2; for (let j = 0; j < 5; j++) { g.beginPath(); for (let x = 0; x <= W; x += 3) g.lineTo(x, H * (0.79 + j * 0.05) + Math.sin(x * 0.11 + j * 1.7) * H * 0.018); g.stroke(); }
  });
  return {
    floor: fl, border: blue, end: M('metroTile', 0x9cc3d2, { rough: 0.3 }), frame: M('stone', 0xe6ecee, { rough: 0.4 }),
    letters: '#f4fbfd', lettersY: 1.85, signY: 3.35, rects: [rect(-4.2, 5.4, 0, 1.3, 82, 0xe6f4ff, 9), rect(4.2, 5.4, 0, 1.3, 82, 0xe6f4ff, 9)],
    hemi: { sky: 0xcfe6f2, ground: 0x7f95a0, k: 1.15 }, exposure: 1.0, art: { w: 8.4, h: 3.2, y: 2.3, mesh: art },
  };
};

// ---------------------------------------------------------------- Demidovskaya: jasper pylons and bronze
const demidovskaya: Theme = (c) => {
  const { b } = c;
  const plaster = M('plaster', 0xf3ecdf, { rough: 0.85 }), jas = M('jasper', 0x4f8a68, { rough: 0.22, env: 1.2 }), base = M('stone', 0x2b2522, { rough: 0.3 });
  const X0 = 2.75, X1 = 4.35, P = 7, OPEN = 2.7;
  b.sweep(plaster, archPts(-X0, X0, 3.5, 5.9, 22), Z0, Z1, { smooth: true, shade: (i) => 1.12 - 0.3 * Math.sin((i / 22) * Math.PI) });
  for (const s of SIDES) {
    const a = s > 0 ? X1 : -WALLX, d = s > 0 ? WALLX : -X1;
    b.sweep(plaster, archPts(a, d, 3.3, 5.0, 18), Z0, Z1, { smooth: true, shade: (i) => 1.1 - 0.28 * Math.sin((i / 18) * Math.PI) });
    // Track wall: marble field with a jasper plinth.
    b.span(M('marble', 0xe9dfcc, { rough: 0.3 }), s * WALLX, 0.5, Z0, s * (WALLX + 0.1), 3.35, Z1);
    b.span(jas, s * (WALLX - 0.02), -1.5, Z0, s * (WALLX + 0.1), 0.5, Z1);
    b.span(bronze(), s * (WALLX - 0.05), 0.47, Z0, s * WALLX, 0.55, Z1); b.span(bronze(), s * (WALLX - 0.14), 3.2, Z0, s * WALLX, 3.34, Z1);
    // Pylons with arched passages between them.
    along(P, (z) => {
      const z0 = Math.max(Z0, z - (P - OPEN) / 2), z1 = Math.min(Z1, z + (P - OPEN) / 2);
      b.span(jas, s * X0, 0.42, z0, s * X1, 3.55, z1);
      b.span(base, s * (X0 - 0.05), 0, z0 - 0.05, s * (X1 + 0.05), 0.42, z1 + 0.05, { bevel: 0.015 });
      for (const [x, e] of [[X0, -1], [X1, 1]]) {
        b.span(bronze(), s * (x + e * 0.02), 3.3, z0 - 0.03, s * x, 3.42, z1 + 0.03);
        // Inlaid niche with a miner's lantern.
        const xf = s * (x + e * 0.03), zc = (z0 + z1) / 2;
        b.box(M('marble', 0xefe6d6, { rough: 0.25 }), xf, 1.85, zc, 0.06, 1.9, 1.5, { bevel: 0.01 });
        b.box(bronze(), xf + s * e * 0.06, 2.62, zc, 0.12, 0.07, 0.1);
        const lx = xf + s * e * 0.2;
        b.cyl(bronze(), lx, 2.62, zc, 0.11, 0.05, 0.12, 14); b.cyl(lamp(0xffc88a, 5), lx, 2.4, zc, 0.075, 0.075, 0.3, 14); b.cyl(bronze(), lx, 2.21, zc, 0.09, 0.1, 0.07, 14);
        for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + 0.78; b.tube(bronze(), [lx + Math.cos(t) * 0.09, 2.24, zc + Math.sin(t) * 0.09], [lx + Math.cos(t) * 0.09, 2.56, zc + Math.sin(t) * 0.09], 0.008, 5); }
      }
      c.solid(s * X0, 0, z0, s * X1, 4, z1);
      if (z + P / 2 < HALF) {
        const zo = z + P / 2, arch = archPts(-OPEN / 2, OPEN / 2, 2.35, 3.25, 14);
        const pts: P2[] = [[-OPEN / 2 - 0.01, 3.56], [-OPEN / 2 - 0.01, 2.35], ...arch, [OPEN / 2 + 0.01, 2.35], [OPEN / 2 + 0.01, 3.56]];
        b.shape(jas, pts, X1 - X0, s > 0 ? X0 : -X1, 0, zo, { ry: Math.PI / 2 });
        for (const x of [X0 - 0.02, X1 + 0.02]) b.torus(bronze(), s * x, 2.35, zo, OPEN / 2 - 0.02, 0.035, 28, { ry: Math.PI / 2 }, Math.PI);
      }
    }, HALF, 0);
  }
  // Vault bands and lamps along the crown.
  along(P, (z) => {
    rib(b, M('plaster', 0xe2cfa6, { rough: 0.7 }), z - 0.25, z + 0.25, archPts(-X0, X0, 3.5, 5.9, 22), () => 0.06);
    if (Math.abs(z) < 41) {
      b.cyl(bronze(), 0, 5.55, z, 0.02, 0.02, 0.7, 6); b.torus(bronze(), 0, 5.1, z, 0.55, 0.04, 36, { rx: Math.PI / 2 });
      for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; b.cyl(lamp(0xffd9a6, 4.5), Math.cos(t) * 0.55, 5.0, z + Math.sin(t) * 0.55, 0.06, 0.045, 0.16, 10); }
    }
  }, 38);
  along(P, (z) => { for (const s of SIDES) { b.box(bronze(), s * 7.1, 4.84, z, 0.34, 0.06, 1.7, { bevel: 0.02 }); b.box(lamp(0xffe3bd, 3.4), s * 7.1, 4.79, z, 0.26, 0.06, 1.6); } }, 40, 3.5);
  const fl = M('granite', 0xa79c8c, { rough: 0.28, mirror: 0.7 }), red = M('granite', 0x6a2f26, { rough: 0.25, mirror: 0.75 });
  along(7, (z) => { b.floor(red, -2.2, z - 0.25, 2.2, z + 0.25, 0.003); b.at(0, 0.004, z + 3.5, Math.PI / 4, () => b.floor(red, -0.75, -0.75, 0.75, 0.75, 0)); }, 36);
  for (const z of [-28, -14, 0, 14, 28]) for (const s of SIDES) bench(c, s * (X0 - 0.42), z, 'wood', 2, s > 0 ? 0 : Math.PI);
  const art = mosaicPanel(4.6, 3.0, (g: G, W, H) => {
    g.fillStyle = '#2b2622'; g.fillRect(0, 0, W, H); const gl = g.createRadialGradient(W * 0.5, H * 0.62, 2, W * 0.5, H * 0.62, H * 0.75); gl.addColorStop(0, '#ffdf7a'); gl.addColorStop(0.35, '#f08a35'); gl.addColorStop(0.75, '#7a2f22'); gl.addColorStop(1, '#2b2622'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
    g.fillStyle = '#3f6e58'; g.beginPath(); g.moveTo(0, H * 0.5); g.lineTo(W * 0.14, H * 0.2); g.lineTo(W * 0.24, H * 0.42); g.lineTo(W * 0.32, H * 0.26); g.lineTo(W * 0.4, H); g.lineTo(0, H); g.fill(); g.beginPath(); g.moveTo(W, H * 0.45); g.lineTo(W * 0.84, H * 0.16); g.lineTo(W * 0.72, H * 0.4); g.lineTo(W * 0.62, H); g.lineTo(W, H); g.fill();
    g.fillStyle = '#5b5148'; g.beginPath(); g.moveTo(W * 0.38, H * 0.95); g.lineTo(W * 0.42, H * 0.4); g.lineTo(W * 0.58, H * 0.4); g.lineTo(W * 0.62, H * 0.95); g.fill(); g.fillStyle = '#ffe9a3'; g.beginPath(); g.arc(W * 0.5, H * 0.78, H * 0.11, Math.PI, 0); g.lineTo(W * 0.56, H * 0.95); g.lineTo(W * 0.44, H * 0.95); g.fill();
    g.strokeStyle = '#e8eef0'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(W * 0.5, H * 0.9); g.bezierCurveTo(W * 0.52, H * 0.98, W * 0.7, H * 0.92, W * 0.78, H); g.stroke();
    g.strokeStyle = '#e2c17d'; g.lineWidth = 3; for (const q of [-1, 1]) { g.save(); g.translate(W * 0.5, H * 0.22); g.rotate(q * 0.75); g.beginPath(); g.moveTo(0, -H * 0.13); g.lineTo(0, H * 0.13); g.moveTo(-H * 0.09, -H * 0.13); g.quadraticCurveTo(0, -H * 0.18, H * 0.09, -H * 0.13); g.stroke(); g.restore(); }
  }, 8);
  return {
    floor: fl, border: red, end: M('marble', 0xe9dfcc, { rough: 0.3 }), frame: bronze(), letters: '#8a5a24', lettersY: 2.2, signY: 3.4, signScale: 0.78,
    rects: [rect(0, 5.0, 0, 1.0, 80, 0xffe0b4, 9), rect(7.1, 4.75, 0, 0.7, 80, 0xffe0b4, 7)],
    hemi: { sky: 0xffe9cf, ground: 0x9c8468, k: 1.25 }, exposure: 0.98, art: { w: 4.6, h: 3, y: 2.2, mesh: art },
  };
};

// ---------------------------------------------------------------- Sovetov, line 1: the ceremonial hall
const sovetov1: Theme = (c) => {
  const { b } = c;
  const white = M('marble', 0xf6f2ea, { rough: 0.22, env: 1.1 }), plaster = M('plaster', 0xf7f1e6, { rough: 0.8 }), red = M('granite', 0x7a2a22, { rough: 0.24, mirror: 0.8 });
  const CX = 3.75, P = 6;
  // Coffered barrel vault.
  const vault = archPts(-CX + 0.5, CX - 0.5, 5.35, 7.3, 20);
  b.sweep(M('plaster', 0xefe2c8, { rough: 0.8 }), vault, Z0, Z1, { smooth: true, shade: (i) => 1.15 - 0.35 * Math.sin((i / 20) * Math.PI) });
  along(2, (z) => rib(b, plaster, z - 0.2, z + 0.2, vault, () => 0.16), 41.5);
  for (const k of [2, 6, 10, 14, 18]) { const [x, y] = vault[k], [px, py] = vault[k + 1]; const a = Math.atan2(py - y, px - x); b.box(plaster, x, y - 0.06, 0, 0.34, 0.16, HALF * 2, { rz: a }); }
  along(2, (z) => { for (const k of [4, 8, 12, 16]) { const [x, y] = vault[k]; b.sphere(gold(), x * 0.985, y - 0.06, z, 0.1, 10, 0.5); } }, 41, 1);
  for (const s of SIDES) {
    // Entablature over the arcade.
    b.span(plaster, s * (CX - 0.5), 4.95, Z0, s * (CX + 0.5), 5.42, Z1);
    b.span(gold(), s * (CX - 0.54), 5.3, Z0, s * (CX - 0.48), 5.36, Z1); b.span(plaster, s * (CX - 0.62), 5.36, Z0, s * (CX - 0.4), 5.5, Z1);
    b.span(lamp(0xffe7c4, 2.6), s * (CX - 0.62), 5.5, Z0, s * (CX - 0.55), 5.53, Z1);
    // Side aisle ceiling, beams, wall.
    b.sweep(plaster, [[Math.min(s * (CX + 0.5), s * WALLX), 4.95], [Math.max(s * (CX + 0.5), s * WALLX), 4.95]], Z0, Z1);
    b.span(M('marble', 0xefe6d6, { rough: 0.3 }), s * WALLX, 0.3, Z0, s * (WALLX + 0.1), 4.95, Z1);
    b.span(M('stone', 0x5c211c, { rough: 0.3 }), s * (WALLX - 0.03), -1.5, Z0, s * (WALLX + 0.1), 0.3, Z1);
    b.span(gold(), s * (WALLX - 0.06), 0.28, Z0, s * WALLX, 0.36, Z1); b.span(plaster, s * (WALLX - 0.25), 4.65, Z0, s * WALLX, 4.95, Z1);
    along(P, (z) => {
      // Column: plinth, shaft, gilded capital.
      b.box(red, s * CX, 0.14, z, 1.0, 0.28, 1.0, { bevel: 0.02 });
      b.lathe(white, s * CX, 0, z, [[0.45, 0.28], [0.45, 0.36], [0.4, 0.44], [0.37, 0.5], [0.36, 1.8], [0.325, 3.3]], 28);
      b.lathe(gold(), s * CX, 0, z, [[0.325, 3.28], [0.37, 3.31], [0.37, 3.36], [0.34, 3.4], [0.36, 3.55], [0.46, 3.72], [0.5, 3.75]], 28);
      b.box(plaster, s * CX, 3.8, z, 1.0, 0.12, 1.0, { bevel: 0.02 });
      c.solid(s * CX - 0.42, 0, z - 0.42, s * CX + 0.42, 4, z + 0.42);
      // Pilaster on the track wall with a star.
      b.span(white, s * (WALLX - 0.12), 0.36, z - 0.35, s * WALLX, 4.65, z + 0.35);
      b.box(plaster, s * 7.1, 4.87, z, 5.1, 0.18, 0.5);
      const star: P2[] = []; for (let k = 0; k < 10; k++) { const t = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? 0.09 : 0.22; star.push([Math.cos(t) * q, -Math.sin(t) * q]); }
      b.shape(gold(), star, 0.03, s * (WALLX - 0.12), 4.1, z, { ry: -s * Math.PI / 2, bevel: 0.01 });
    });
    along(P, (z) => {
      // Arches between the columns.
      const w = P / 2 - 0.5, arch = archPts(-w, w, 3.86, 4.75, 18), pts: P2[] = [[-P / 2, 4.96], [-P / 2, 3.86], ...arch, [P / 2, 3.86], [P / 2, 4.96]];
      b.shape(plaster, pts, 0.8, s * CX - 0.4, 0, z, { ry: Math.PI / 2 });
      // Side aisle bowls.
      b.lathe(gold(), s * 6.9, 0, z, [[0, 4.5], [0.12, 4.51], [0.36, 4.6], [0.4, 4.64]], 28); b.lathe(lamp(0xffe9cc, 3.4), s * 6.9, 0, z, [[0.38, 4.64], [0.2, 4.78], [0, 4.8]], 24, {}); b.cyl(lamp(0xffe9cc, 3), s * 6.9, 4.66, z, 0.36, 0.3, 0.1, 24);
    }, 41, 3);
  }
  // Chandeliers.
  along(12, (z) => {
    b.tube(gold(), [0, 7.2, z], [0, 5.2, z], 0.03); b.sphere(gold(), 0, 5.35, z, 0.2, 18);
    for (const [R, y, n] of [[1.15, 5.05, 12], [0.65, 5.45, 8]] as const) {
      b.torus(gold(), 0, y, z, R, 0.035, 48, { rx: Math.PI / 2 });
      for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2, x = Math.cos(t) * R, q = z + Math.sin(t) * R; if (k % 2 === 0) b.tube(gold(), [0, 5.35, z], [x, y, q], 0.014, 5); b.sphere(lamp(0xffe6c2, 4.6), x, y + 0.13, q, 0.095, 14); b.cyl(gold(), x, y + 0.03, q, 0.05, 0.07, 0.05, 10); }
    }
  }, 38, 6);
  const fl = M('granite', 0xd6cdbf, { rough: 0.24, mirror: 0.85 }), dark = M('granite', 0x3d3a38, { rough: 0.24, mirror: 0.85 });
  b.floor(red, -1.5, Z0, 1.5, Z1, 0.003); for (const s of SIDES) b.floor(dark, Math.min(s * 1.5, s * 1.72), Z0, Math.max(s * 1.5, s * 1.72), Z1, 0.004);
  along(6, (z) => { b.floor(dark, -5.3, z - 0.12, -1.72, z + 0.12, 0.003); b.floor(dark, 1.72, z - 0.12, 5.3, z + 0.12, 0.003); });
  for (const z of [-33, -21, -9, 9, 21, 33]) for (const s of SIDES) bench(c, s * (CX - 0.05), z, 'wood', 2.4, s > 0 ? 0 : Math.PI);
  return {
    floor: fl, border: red, end: M('marble', 0xf3ece0, { rough: 0.28 }), frame: gold(), letters: '#8f6a22', lettersY: 2.35, signY: 3.5,
    rects: [rect(0, 6.1, 0, 1.3, 82, 0xffe8c8, 11), rect(0, 4.8, 0, 12.5, 82, 0xffe8c8, 0.75)],
    hemi: { sky: 0xfff0d9, ground: 0xa99a86, k: 1.3 }, exposure: 0.92,
  };
};

// ---------------------------------------------------------------- Sovetov, line 2: light grid
const sovetov2: Theme = (c) => {
  const { b } = c;
  const white = M(null, 0xf3f5f6, { rough: 0.4 }), blue = M('metal', 0x2a5fa8, { rough: 0.35, metal: 0.6 });
  b.sweep(M(null, 0x39424b, { rough: 0.8 }), [[-WALLX, 5.6], [WALLX, 5.6]], Z0, Z1);
  // Grid of hanging fins with light boxes in it.
  for (let x = -9; x <= 9; x += 1.5) b.span(white, x - 0.04, 4.55, Z0, x + 0.04, 5.1, Z1);
  along(1.5, (z, i) => { b.span(white, -9.7, 4.55, z - 0.04, 9.7, 5.1, z + 0.04); if (i % 2) for (let x = -8.25; x < 9; x += 3) b.box(lamp(0xeef6ff, 2.4), x, 5.0, z + 0.75, 1.1, 0.05, 1.1); }, 41);
  for (const s of SIDES) {
    b.span(M('metroTile', 0xf0f4f6, { rough: 0.25, tile: 1.6 }), s * WALLX, 0.4, Z0, s * (WALLX + 0.1), 5.6, Z1); b.span(blue, s * (WALLX - 0.02), -1.5, Z0, s * (WALLX + 0.1), 0.4, Z1);
    b.span(blue, s * (WALLX - 0.03), 3.1, Z0, s * WALLX, 3.35, Z1); b.span(lamp(0xffffff, 2.5), s * (WALLX - 0.04), 3.36, Z0, s * WALLX, 3.4, Z1);
    along(6, (z) => {
      b.box(M('stone', 0xe8edf0, { rough: 0.25 }), s * 3.6, 2.4, z, 0.5, 4.8, 1.2, { bevel: 0.03 }); b.box(blue, s * 3.6, 0.15, z, 0.56, 0.3, 1.26, { bevel: 0.02 });
      for (const q of SIDES) b.box(lamp(0xe6f2ff, 3), s * 3.6, 2.55, z + q * 0.605, 0.05, 3.6, 0.02);
      c.solid(s * 3.6 - 0.26, 0, z - 0.62, s * 3.6 + 0.26, 5, z + 0.62);
    });
  }
  const fl = M('granite', 0xc4ccd3, { rough: 0.24, mirror: 0.85 }), bd = M('granite', 0x27476f, { rough: 0.24, mirror: 0.85 });
  along(6, (z) => b.floor(bd, -5.3, z - 0.18, 5.3, z + 0.18, 0.003));
  benches(c, 'steel', 1.6, [-27, -15, -3, 9, 21]);
  const art = mosaicPanel(6.6, 2.9, (g: G, W, H) => {
    g.fillStyle = '#e9eef2'; g.fillRect(0, 0, W, H); const col = ['#e0352b', '#1d6fd1', '#f2b632', '#23323f', '#9fc3dd'], r = rng(21);
    for (let i = 0; i < 26; i++) { g.fillStyle = col[i % 5]; const w = W * (0.03 + r() * 0.05), h = H * (0.2 + r() * 0.6); g.fillRect(W * (i / 26), H - h, w, h); }
    g.fillStyle = '#e9eef2'; for (let i = 0; i < 260; i++) g.fillRect(r() * W, H * 0.35 + r() * H * 0.65, 2, 2);
    g.fillStyle = '#f2b632'; g.beginPath(); g.arc(W * 0.2, H * 0.22, H * 0.12, 0, 7); g.fill();
  }, 5);
  return {
    floor: fl, border: bd, end: M('metroTile', 0xe8eef2, { rough: 0.25, tile: 1.6 }), frame: blue, letters: '#1c3f70', lettersY: 2.2, signY: 3.3,
    rects: [rect(-4, 4.9, 0, 2.4, 82, 0xf0f7ff, 5), rect(4, 4.9, 0, 2.4, 82, 0xf0f7ff, 5)],
    hemi: { sky: 0xeaf3fb, ground: 0x8d99a5, k: 1.25 }, exposure: 0.9, art: { w: 6.6, h: 2.9, y: 2.2, mesh: art },
  };
};

// ---------------------------------------------------------------- Oktyabrya: constructivism
const oktyabrya: Theme = (c) => {
  const { b } = c;
  const conc = M('concrete', 0xd9d6d0, { rough: 0.85 }), red = M(null, 0xd12a1e, { rough: 0.38 }), black = M(null, 0x17181a, { rough: 0.42 });
  b.sweep(conc, [[-WALLX, 4.6], [-6, 5.6], [6, 5.6], [WALLX, 4.6]], Z0, Z1, { shade: (i) => (i === 0 || i === 3 ? 0.75 : 1) });
  // Diagonal beams with light on alternate ones.
  along(3.5, (z, i) => {
    const d = i % 2 ? 1 : -1;
    b.box(black, 0, 5.32, z, 13.4, 0.34, 0.34, { ry: d * 0.42 });
    b.box(lamp(0xfff2e0, 4.2), 0, 5.13, z, 13.0, 0.04, 0.13, { ry: d * 0.42 });
  }, 40, 1.75);
  for (const s of SIDES) {
    b.span(conc, s * WALLX, 0.34, Z0, s * (WALLX + 0.1), 4.6, Z1);
    b.span(black, s * (WALLX - 0.03), -1.52, Z0, s * (WALLX + 0.1), 0.35, Z1);
    // Supergraphics: wedges, bars and discs on the track wall.
    const x = s * (WALLX - 0.01), ry = -s * Math.PI / 2;
    along(28, (z, i) => {
      b.shape(red, [[-3.2, 0.5], [3.4, 1.7], [-3.2, 3.6]], 0.03, x, 0, z, { ry });
      b.shape(black, [[3.6, 0.6], [4.0, 0.6], [5.2, 4.3], [4.8, 4.3]], 0.03, x, 0, z, { ry });
      const disc: P2[] = []; for (let k = 0; k < 40; k++) disc.push([5.9 + Math.cos(k * Math.PI / 20) * 0.75, 3.1 + Math.sin(k * Math.PI / 20) * 0.75]);
      b.shape(i % 2 ? red : black, disc, 0.03, x, 0, z, { ry });
      b.shape(M(null, 0xefebe2, { rough: 0.5 }), [[-5.6, 2.9], [-3.8, 2.9], [-3.8, 3.15], [-5.6, 3.15]], 0.03, x, 0, z, { ry });
    }, 36);
    // Wedge columns: narrow at the floor, wide on top.
    along(7, (z, i) => {
      const m = i % 2 ? red : black;
      b.shape(m, [[-0.28, 0], [0.28, 0], [1.15, 5.45], [-0.55, 5.45]], 0.42, s * 3.5 - 0.21, 0, z, { ry: Math.PI / 2, bevel: 0.015 });
      b.box(steel(), s * 3.5, 0.08, z, 0.6, 0.16, 0.76, { bevel: 0.02 });
      c.solid(s * 3.5 - 0.28, 0, z - 0.4, s * 3.5 + 0.28, 5, z + 0.4);
    });
  }
  const fl = M('granite', 0xa9a7a3, { rough: 0.26, mirror: 0.8 }), blk = M('granite', 0x2a2a2c, { rough: 0.22, mirror: 0.9 }), rf = M('granite', 0x9b2a20, { rough: 0.24, mirror: 0.8 });
  along(14, (z) => {
    b.quad(blk, [-2.8, 0.003, z + 4.5], [-1.6, 0.003, z + 4.5], [2.8, 0.003, z - 4.5], [1.6, 0.003, z - 4.5]);
    b.quad(rf, [-2.8, 0.004, z - 1], [-0.6, 0.004, z - 1.9], [-2.8, 0.004, z - 4.4], [-2.8, 0.004, z - 4.4]);
  }, 36);
  benches(c, 'steel', 1.9, [-31.5, -17.5, -3.5, 10.5, 24.5]);
  const art = panel(9.6, 4.2, 110, (g: G, W, H) => {
    g.fillStyle = '#e8e2d4'; g.fillRect(0, 0, W, H); g.fillStyle = '#161616'; g.beginPath(); g.arc(W * 0.32, H * 0.52, H * 0.36, 0, 7); g.fill();
    g.fillStyle = '#d12a1e'; g.beginPath(); g.moveTo(W, H * 0.02); g.lineTo(W * 0.36, H * 0.52); g.lineTo(W, H * 0.62); g.fill();
    // Tower with a clock and a spire.
    g.fillStyle = '#e8e2d4'; g.fillRect(W * 0.285, H * 0.46, W * 0.07, H * 0.42); g.beginPath(); g.moveTo(W * 0.32, H * 0.1); g.lineTo(W * 0.332, H * 0.4); g.lineTo(W * 0.308, H * 0.4); g.fill(); g.fillRect(W * 0.297, H * 0.39, W * 0.046, H * 0.08);
    g.fillStyle = '#161616'; g.beginPath(); g.arc(W * 0.32, H * 0.55, H * 0.045, 0, 7); g.fill(); g.strokeStyle = '#e8e2d4'; g.lineWidth = 4; g.beginPath(); g.moveTo(W * 0.32, H * 0.52); g.lineTo(W * 0.32, H * 0.55); g.lineTo(W * 0.328, H * 0.565); g.stroke();
    g.strokeStyle = '#161616'; g.lineWidth = 9; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(W * (0.6 + i * 0.05), H); g.lineTo(W * (0.72 + i * 0.05), H * 0.7); g.stroke(); }
    g.save(); g.translate(W * 0.06, H * 0.92); g.rotate(-0.12); g.fillStyle = '#161616'; g.font = `800 ${H * 0.12}px ${DISPLAY}`; g.fillText('ОКТЯБРЬ', 0, 0); g.restore();
  }, { rough: 0.6 });
  return {
    floor: fl, border: blk, end: conc, frame: black, letters: '#17181a', lettersY: 2.45, signY: 3.4, nameZ: [-14, 14], stripZ: [-14, 14],
    rects: [rect(-2.6, 5.05, 0, 1.6, 82, 0xfff0dc, 7.5), rect(2.6, 5.05, 0, 1.6, 82, 0xfff0dc, 7.5)],
    hemi: { sky: 0xfff4e6, ground: 0x8b8680, k: 1.15 }, exposure: 0.95, art: { w: 9.6, h: 4.2, y: 2.45, mesh: art },
  };
};

// ---------------------------------------------------------------- Transmash: factory hall
const transmash: Theme = (c) => {
  const { b } = c;
  const iron = M('rivet', 0x8a949a, { rough: 0.55, metal: 0.35 }), rust = M('rivet', 0xa8643e, { rough: 0.7, metal: 0.35 }), brick = M('brick', 0xb4593f, { rough: 0.95 }), yellow = M(null, 0xe5a81c, { rough: 0.5 });
  // Corrugated roof.
  const prof: P2[] = [[-WALLX, 4.9], [-4, 7.0], [4, 7.0], [WALLX, 4.9]];
  b.sweep(M('ribbed', 0x98a2a8, { rough: 0.7, metal: 0.2, tile: 1.6 }), prof, Z0, Z1);
  for (const s of SIDES) {
    b.span(brick, s * WALLX, 0.6, Z0, s * (WALLX + 0.1), 5, Z1); b.span(M('concrete', 0x7d7f7f, { rough: 0.9 }), s * (WALLX - 0.08), -1.5, Z0, s * (WALLX + 0.1), 0.6, Z1);
    b.span(iron, s * (WALLX - 0.15), 3.3, Z0, s * WALLX, 3.6, Z1);
    b.span(iron, s * 3.65, 4.55, Z0, s * 4.15, 4.62, Z1); b.span(iron, s * 3.65, 5.05, Z0, s * 4.15, 5.12, Z1); b.span(iron, s * 3.87, 4.6, Z0, s * 3.93, 5.08, Z1);
    // Pipes along the wall.
    for (const [y, r, m] of [[4.0, 0.12, rust], [4.32, 0.07, steel()], [3.0, 0.05, yellow]] as const) b.geo(m, new THREE.CylinderGeometry(r, r, HALF * 2, 14), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(s * (WALLX - 0.28), y, 0));
  }
  const strut = (a: P2, d: P2, z: number, t = 0.09) => {
    const dx = d[0] - a[0], dy = d[1] - a[1], l = Math.hypot(dx, dy);
    b.box(iron, (a[0] + d[0]) / 2, (a[1] + d[1]) / 2, z, l, t, 0.1, { rz: Math.atan2(dy, dx) });
  };
  along(6, (z) => {
    for (const s of SIDES) {
      // Riveted H-column.
      const x = s * 3.9;
      b.span(iron, x - 0.26, 0, z - 0.25, x - 0.2, 4.55, z + 0.25); b.span(iron, x + 0.2, 0, z - 0.25, x + 0.26, 4.55, z + 0.25); b.span(iron, x - 0.2, 0, z - 0.03, x + 0.2, 4.55, z + 0.03);
      b.box(iron, x, 0.05, z, 0.9, 0.1, 0.8); b.box(iron, x, 4.5, z, 0.8, 0.1, 0.7);
      for (let k = 0; k < 6; k++) b.box(k % 2 ? blackMat() : yellow, x, 0.2 + k * 0.18, z, 0.54, 0.18, 0.52);
      c.solid(x - 0.27, 0, z - 0.26, x + 0.27, 5, z + 0.26);
      strut([s * 4, 5.1], [s * (WALLX - 0.05), 4.75], z, 0.14); strut([s * 4, 6.8], [s * (WALLX - 0.05), 4.85], z, 0.12);
      for (let k = 0; k < 4; k++) strut([s * (4 + k * 1.4), 5.08 - k * 0.09], [s * (4.7 + k * 1.4), 6.6 - k * 0.5], z, 0.07);
    }
    // Roof truss over the nave.
    strut([-4, 5.1], [4, 5.1], z, 0.16); strut([-4, 6.85], [4, 6.85], z, 0.16);
    for (let k = 0; k < 8; k++) strut([-4 + k, k % 2 ? 6.8 : 5.15], [-3 + k, k % 2 ? 5.15 : 6.8], z, 0.08);
  });
  // Pendant lamps.
  along(6, (z) => { for (const x of [-7.2, 0, 7.2]) {
    const y = x ? 4.25 : 4.45;
    b.tube(blackMat(), [x, y + 0.2, z], [x, x ? 5.6 : 7, z], 0.012, 5);
    b.lathe(M(null, 0x2f4a43, { rough: 0.4, double: true }), x, y, z, [[0.05, 0.26], [0.09, 0.24], [0.12, 0.12], [0.4, -0.06], [0.43, -0.1]], 26);
    b.sphere(lamp(0xffc37a, 6), x, y - 0.02, z, 0.13, 14);
  } }, 40, 3);
  // Giant gears on the track walls.
  const gear = (x: number, y: number, z: number, R: number, n: number, m: THREE.Material, ry: number) => {
    const pts: P2[] = [];
    for (let k = 0; k < n; k++) for (const [o, q] of [[0, 0.88], [0.18, 1], [0.42, 1], [0.6, 0.88]]) { const t = ((k + o) / n) * Math.PI * 2; pts.push([Math.cos(t) * R * q, Math.sin(t) * R * q]); }
    const hole = (r: number, cx = 0, cy = 0) => Array.from({ length: 20 }, (_, i): P2 => [cx + Math.cos((-i / 20) * 6.283) * r, cy + Math.sin((-i / 20) * 6.283) * r]);
    b.shape(m, pts, 0.1, x, y, z, { ry, bevel: 0.015 }, [hole(R * 0.16), ...Array.from({ length: 5 }, (_, i) => hole(R * 0.17, Math.cos(i * 1.2566) * R * 0.52, Math.sin(i * 1.2566) * R * 0.52))]);
  };
  for (const s of SIDES) along(18, (z) => { const ry = -s * Math.PI / 2, x = s * (WALLX - 0.12); gear(x, 1.75, z, 1.05, 18, rust, ry); gear(x, 2.55, z + s * 1.62, 0.7, 12, iron, ry); }, 36, 9);
  const fl = M('concrete', 0x8b8d8c, { rough: 0.34, mirror: 0.6, bump: 0.4 }), pl = M('rivet', 0x565d61, { rough: 0.4, metal: 0.6, mirror: 0.5 });
  b.floor(pl, -1.2, Z0, 1.2, Z1, 0.003);
  for (const s of SIDES) b.floor(M(null, 0xd9a01c, { rough: 0.5, mirror: 0.4 }), Math.min(s * 1.2, s * 1.28), Z0, Math.max(s * 1.2, s * 1.28), Z1, 0.004);
  benches(c, 'steel', 2.4, [-27, -15, -3, 9, 21, 33]);
  const art = panel(7, 3.4, 130, (g: G, W, H) => {
    g.fillStyle = '#c9b79a'; g.fillRect(0, 0, W, H); g.fillStyle = '#e8743b'; g.beginPath(); g.arc(W * 0.7, H * 0.4, H * 0.24, 0, 7); g.fill();
    g.fillStyle = '#31383b'; for (const [x, h] of [[0.1, 0.7], [0.18, 0.82], [0.26, 0.6]]) { g.beginPath(); g.moveTo(W * x, H); g.lineTo(W * (x + 0.012), H * (1 - h)); g.lineTo(W * (x + 0.036), H * (1 - h)); g.lineTo(W * (x + 0.048), H); g.fill(); }
    g.fillStyle = '#6b3423'; for (let i = 0; i < 6; i++) { const x = W * (0.34 + i * 0.1); g.beginPath(); g.moveTo(x, H); g.lineTo(x, H * 0.62); g.lineTo(x + W * 0.1, H * 0.76); g.lineTo(x + W * 0.1, H); g.fill(); }
    g.fillStyle = '#31383b'; g.fillRect(0, H * 0.9, W, H * 0.1); g.fillStyle = '#ffd27a'; for (let i = 0; i < 18; i++) g.fillRect(W * (0.35 + i * 0.034), H * 0.82, W * 0.016, H * 0.045);
    g.strokeStyle = '#8a7a62'; g.lineWidth = 10; g.lineCap = 'round'; for (const x of [0.13, 0.21, 0.29]) { g.beginPath(); g.moveTo(W * x, H * 0.18); g.bezierCurveTo(W * (x + 0.1), H * 0.05, W * (x + 0.15), H * 0.22, W * (x + 0.3), H * 0.08); g.stroke(); }
  }, { rough: 0.8 });
  return {
    floor: fl, border: pl, end: brick, frame: iron, letters: '#f0c15a', lettersY: 2.35, signY: 3.35, nameZ: [-18, 0, 18], stripZ: [-18, 18],
    rects: [rect(0, 4.4, 0, 0.9, 82, 0xffd6a6, 11), rect(7.2, 4.2, 0, 0.7, 82, 0xffd6a6, 9)],
    hemi: { sky: 0xffe8cc, ground: 0x9a8a76, k: 1.35 }, exposure: 1.12, art: { w: 7, h: 3.4, y: 2.4, mesh: art },
  };
};

// ---------------------------------------------------------------- Kosmonavtov: orbit
const kosmonavtov: Theme = (c) => {
  const { b, r } = c;
  const sky = archPts(-WALLX, WALLX, 2.7, 7.2, 34);
  b.sweep(M(null, 0x0c1536, { rough: 0.55, env: 0.7 }), sky, Z0, Z1, { smooth: true, shade: (i) => 1.7 - 1.1 * Math.sin((i / 34) * Math.PI) });
  // Twinkling stars.
  const n = 900, pos = new Float32Array(n * 3), ph = new Float32Array(n);
  const onSky = (t: number): P2 => [Math.cos(Math.PI * (1 - t)) * (WALLX - 0.08), 2.7 + Math.sin(Math.PI * t) * 4.42];
  for (let i = 0; i < n; i++) { const [x, y] = onSky(0.08 + r() * 0.84); pos.set([x, y, -41.5 + r() * 83], i * 3); ph[i] = r(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
  const sm = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float ph; uniform float t; varying float v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); v = 0.45 + 0.55 * sin(t * (0.6 + ph * 2.0) + ph * 40.0); gl_PointSize = (14.0 + 26.0 * pow(ph, 6.0)) / max(1.5, -p.z) * 1.7; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float v; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.85, 0.93, 1.0) * 3.2 * v, smoothstep(0.5, 0.05, d)); }',
  });
  sm.userData.own = true;
  c.g.add(new THREE.Points(sg, sm)); c.tick.push((t) => { sm.uniforms.t.value = t; });
  // Constellations as thin inlaid lines.
  const line = lamp(0x9fc4ff, 0.9);
  const con: P2[][] = [
    [[0.3, -34], [0.36, -31.5], [0.4, -29.5], [0.46, -28.6], [0.55, -29.4], [0.56, -26.6], [0.47, -26], [0.46, -28.6]],
    [[0.62, -13], [0.55, -11], [0.63, -9], [0.54, -7], [0.6, -5]],
    [[0.34, 8], [0.42, 9], [0.5, 10], [0.58, 11], [0.66, 12]], [[0.44, 13], [0.5, 10], [0.55, 6.5]],
    [[0.36, 28], [0.45, 30], [0.44, 33], [0.35, 34], [0.36, 28]],
  ];
  for (const path of con) path.forEach(([t, z], i) => { const [x, y] = onSky(t); b.sphere(lamp(0xe6f1ff, 4), x, y, z, 0.05, 8); if (i) { const [px, py] = onSky(path[i - 1][0]); b.tube(line, [px, py, path[i - 1][1]], [x, y, z], 0.012, 4); } });
  const alu = M('metal', 0xb9c2cc, { rough: 0.38, metal: 0.85 });
  for (const s of SIDES) {
    b.span(alu, s * WALLX, -1.5, Z0, s * (WALLX + 0.1), 2.7, Z1); b.span(lamp(0x8fbcff, 3.5), s * (WALLX - 0.12), 2.7, Z0, s * (WALLX - 0.04), 2.74, Z1); b.span(alu, s * WALLX, 2.6, Z0, s * (WALLX - 0.16), 2.7, Z1);
    along(3, (z) => b.box(M(null, 0x565f6b, { rough: 0.5 }), s * WALLX, 1.2, z, 0.03, 2.9, 0.03), 41);
    // Lit portholes.
    along(6, (z) => { const ry = Math.PI / 2; b.torus(alu, s * (WALLX - 0.03), 0.42, z, 0.42, 0.06, 36, { ry }); b.cyl(lamp(0x3d7be0, 1.3), s * (WALLX - 0.01), 0.42, z, 0.4, 0.4, 0.03, 32, { rz: ry }); b.cyl(lamp(0xd8ecff, 2.2), s * (WALLX - 0.03), 0.52, z + 0.09, 0.13, 0.13, 0.03, 24, { rz: ry }); }, 40, 3);
  }
  // Orbit rings with small satellites.
  along(9, (z, i) => {
    b.at(0, 5.0, z, 0, () => {
      const rx = Math.PI / 2 + (i % 2 ? 0.16 : -0.16), rz = i % 2 ? 0.12 : -0.12;
      b.torus(alu, 0, 0, 0, 2.05, 0.09, 64, { rx, rz }); b.torus(lamp(0xe8f2ff, 4.5), 0, -0.06, 0, 2.05, 0.055, 64, { rx, rz });
      b.torus(lamp(0x7fb2ff, 2.6), 0, 0.25, 0, 1.25, 0.03, 48, { rx, rz: -rz });
      b.sphere(M('metal', 0xe3e7ea, { rough: 0.2, metal: 1 }), 0, 0.3, 0, 0.26, 24);
      for (const q of [0.5, 1.4, 2.6, 3.6]) b.tube(steel(), [0, 0.3, 0], [Math.cos(q) * 0.9, 0.12, Math.sin(q) * 0.9], 0.008, 4);
      for (const s of SIDES) b.tube(steel(), [s * 1.9, 0, 0], [s * 1.9, 1.9, 0], 0.008, 4);
    });
  }, 38);
  const fl = M('terrazzo', 0x3a4468, { rough: 0.22, mirror: 0.95 }), silver = M('metal', 0xaeb9c6, { rough: 0.35, metal: 0.7, mirror: 0.5 });
  along(9, (z) => { for (const [R, w] of [[2.2, 0.05], [1.3, 0.035]]) for (let k = 0; k < 48; k++) { const a = (k / 48) * 6.2832, d = 6.2832 / 48, p = (q: number, t: number): [number, number, number] => [Math.cos(t) * q, 0.003, z + Math.sin(t) * q]; b.quad(silver, p(R, a + d), p(R + w, a + d), p(R + w, a), p(R, a)); } }, 38);
  benches(c, 'steel', 3.2, [-31.5, -13.5, 4.5, 22.5]);
  const art = panel(8, 3.6, 120, (g: G, W, H) => {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#070b20'); s.addColorStop(1, '#1b3a78'); g.fillStyle = s; g.fillRect(0, 0, W, H); const q = rng(6);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(230,240,255,${q()})`; g.fillRect(q() * W, q() * H, 2, 2); }
    g.fillStyle = '#d8dee6'; g.beginPath(); g.arc(W * 0.76, H * 0.38, H * 0.26, 0, 7); g.fill(); g.fillStyle = '#b9c2ce'; for (const [x, y, r2] of [[0.72, 0.3, 0.05], [0.8, 0.44, 0.07], [0.74, 0.5, 0.03], [0.82, 0.26, 0.03]]) { g.beginPath(); g.arc(W * x, H * y, H * r2, 0, 7); g.fill(); }
    g.save(); g.translate(W * 0.33, H * 0.5); g.rotate(0.6); g.fillStyle = '#f2f4f7'; g.beginPath(); g.moveTo(0, -H * 0.42); g.bezierCurveTo(H * 0.1, -H * 0.26, H * 0.09, H * 0.1, H * 0.07, H * 0.24); g.lineTo(-H * 0.07, H * 0.24); g.bezierCurveTo(-H * 0.09, H * 0.1, -H * 0.1, -H * 0.26, 0, -H * 0.42); g.fill(); g.fillStyle = '#e0352b'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * H * 0.06, H * 0.06); g.lineTo(k * H * 0.16, H * 0.3); g.lineTo(k * H * 0.06, H * 0.24); g.fill(); } g.fillStyle = '#ffb648'; g.beginPath(); g.moveTo(-H * 0.05, H * 0.26); g.lineTo(0, H * 0.55); g.lineTo(H * 0.05, H * 0.26); g.fill(); g.restore();
    g.strokeStyle = 'rgba(160,200,255,.7)'; g.lineWidth = 3; g.beginPath(); g.ellipse(W * 0.5, H * 1.15, W * 0.62, H * 0.6, 0, Math.PI, 0); g.stroke();
  }, { glow: 0.95 });
  return {
    floor: fl, border: silver, end: alu, frame: steel(), letters: '#eaf3ff', lettersGlow: 1.6, lettersY: 2.12, signY: 3.4, dark: true,
    rects: [rect(0, 4.8, 0, 3.4, 80, 0xd5e6ff, 3.6), rect(0, 2.9, 0, 19, 82, 0x6f9cff, 0.22)],
    hemi: { sky: 0x9db7ee, ground: 0x4b5a86, k: 0.95 }, exposure: 1.12, art: { w: 8, h: 3.6, y: 2.5, mesh: art },
  };
};

// ---------------------------------------------------------------- Vokzal: train shed
const vokzal: Theme = (c) => {
  const { b } = c;
  const green = M('rivet', 0x3f6a58, { rough: 0.5, metal: 0.45 }), trav = M('marble', 0xe3cfae, { rough: 0.45 }), cream = M('plaster', 0xf1e6d0, { rough: 0.85 });
  const out = archPts(-WALLX, WALLX, 3.0, 7.4, 30);
  b.sweep(cream, out, Z0, Z1, { smooth: true, shade: (i) => 0.85 + 0.25 * Math.sin((i / 30) * Math.PI) });
  // Glazed skylight between the arches.
  const sky = out.slice(9, 22).map(([x, y]): P2 => [x * 0.985, y - 0.1]);
  b.sweep(lamp(0xf3f6ee, 1.55), sky, Z0, Z1);
  for (const k of [9, 11, 13, 15, 17, 19, 21]) { const [x, y] = out[k]; b.box(green, x * 0.98, y - 0.13, 0, 0.07, 0.09, HALF * 2); }
  along(1.5, (z) => rib(b, green, z - 0.02, z + 0.02, out.slice(9, 22), () => 0.17), 41);
  along(6, (z) => {
    // Riveted arch ribs landing on cast brackets.
    rib(b, green, z - 0.16, z + 0.16, out, () => 0.34); rib(b, green, z - 0.24, z + 0.24, out, () => 0.05);
    for (const s of SIDES) {
      b.box(green, s * (WALLX - 0.18), 1.5, z, 0.36, 3.1, 0.36, { bevel: 0.03 }); b.torus(green, s * (WALLX - 1.0), 3.55, z, 0.42, 0.045, 28); b.torus(green, s * (WALLX - 1.75), 4.55, z, 0.24, 0.04, 24);
      b.box(M('stone', 0x7a6a55, { rough: 0.5 }), s * (WALLX - 0.2), -0.6, z, 0.5, 1.8, 0.6);
      // Cast iron lamp posts on the platform.
      const x = s * 3.4;
      b.lathe(green, x, 0, z, [[0, 0], [0.24, 0], [0.24, 0.1], [0.18, 0.18], [0.16, 0.5], [0.1, 0.62], [0.075, 1.2], [0.06, 2.7], [0.1, 2.74], [0.05, 2.8], [0, 2.8]], 18);
      for (const q of SIDES) { b.tube(green, [x, 2.7, z], [x, 2.86, z + q * 0.42], 0.022, 7); b.sphere(lamp(0xffe5bb, 4), x, 3.02, z + q * 0.45, 0.16, 18); b.cyl(green, x, 2.86, z + q * 0.45, 0.07, 0.09, 0.05, 12); }
      c.solid(x - 0.2, 0, z - 0.2, x + 0.2, 3, z + 0.2);
    }
  });
  for (const s of SIDES) {
    b.span(trav, s * WALLX, 0.4, Z0, s * (WALLX + 0.1), 3.05, Z1); b.span(M('stone', 0x6d5a45, { rough: 0.45 }), s * (WALLX - 0.04), -1.5, Z0, s * (WALLX + 0.1), 0.4, Z1);
    // Blind arches between the ribs.
    along(6, (z) => { const a = archPts(-1.5, 1.5, 1.75, 2.75, 16), pts: P2[] = [[-1.5, 0.6], ...a, [1.5, 0.6]]; b.shape(M('metroTile', 0x7f9c8b, { rough: 0.3 }), pts, 0.04, s * (WALLX - 0.005), 0, z, { ry: -s * Math.PI / 2 }); b.torus(green, s * (WALLX - 0.03), 1.75, z, 1.5, 0.05, 28, { ry: Math.PI / 2 }, Math.PI); }, 40, 3);
  }
  // Large hanging clocks showing real time.
  for (const z of [-12, 12]) for (const s of SIDES) {
    const face = clockFace(1.25, '#fbf6e8', '#1b2a24', { ppm: 200, glow: 1.5, minutes: true });
    c.add(face, 0, 4.35, z + s * 0.13, s > 0 ? 0 : Math.PI);
    if (s > 0) { b.cyl(green, 0, 4.35, z, 0.7, 0.7, 0.22, 36, { rx: Math.PI / 2 }); b.tube(green, [0, 5.05, z], [0, 7.3, z], 0.035); }
  }
  const fl = M('granite', 0xc2ac8b, { rough: 0.3, mirror: 0.65 }), gr = M('granite', 0x3c584b, { rough: 0.28, mirror: 0.7 });
  for (let z = -40.5, i = 0; z < 41; z += 1.5, i++) for (let x = -1.5, k = 0; x < 1.6; x += 1.5, k++) if ((i + k) % 2) b.floor(gr, x - 0.75, z - 0.75, x + 0.75, z + 0.75, 0.003);
  for (const z of [-33, -21, -9, 3, 15, 27]) for (const s of SIDES) bench(c, s * 3.3, z, 'wood', 2.6, s > 0 ? 0 : Math.PI);
  for (const s of SIDES) bin(c, s * 3.3, -35.2);
  const art = mosaicPanel(7, 2.9, (g: G, W, H) => {
    const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#9fc2c9'); q.addColorStop(0.7, '#f0dcae'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = '#5f7f64'; g.fillRect(0, H * 0.78, W, H * 0.22);
    g.fillStyle = '#2d3b36'; g.fillRect(W * 0.2, H * 0.46, W * 0.36, H * 0.2); g.fillRect(W * 0.5, H * 0.32, W * 0.13, H * 0.36); g.fillRect(W * 0.24, H * 0.28, W * 0.035, H * 0.2); g.fillStyle = '#b8352a'; g.fillRect(W * 0.18, H * 0.66, W * 0.47, H * 0.05); g.fillStyle = '#e9d9a8'; g.fillRect(W * 0.525, H * 0.37, W * 0.07, H * 0.12);
    for (const x of [0.25, 0.34, 0.43, 0.56]) { g.fillStyle = '#b8352a'; g.beginPath(); g.arc(W * x, H * 0.76, H * 0.085, 0, 7); g.fill(); g.fillStyle = '#e9d9a8'; g.beginPath(); g.arc(W * x, H * 0.76, H * 0.03, 0, 7); g.fill(); }
    g.fillStyle = '#7b4a2f'; for (let i = 0; i < 3; i++) g.fillRect(W * (0.67 + i * 0.12), H * 0.45, W * 0.11, H * 0.27);
    g.fillStyle = 'rgba(255,255,250,.9)'; for (const [x, y, r] of [[0.26, 0.2, 0.06], [0.33, 0.14, 0.09], [0.43, 0.1, 0.12], [0.55, 0.08, 0.13]]) { g.beginPath(); g.arc(W * x, H * y, H * r, 0, 7); g.fill(); }
  }, 11);
  return {
    floor: fl, border: gr, end: trav, frame: green, letters: '#f6eeda', lettersY: 1.62, signY: 3.4, nameW: 2.5, nameZ: [-27, -3, 3, 27], stripZ: [-18, 18],
    rects: [rect(-2.2, 6.4, 0, 2.6, 82, 0xfffaf0, 4.6), rect(2.2, 6.4, 0, 2.6, 82, 0xfffaf0, 4.6)],
    hemi: { sky: 0xfff6e4, ground: 0x9a8a72, k: 1.2 }, exposure: 0.95, art: { w: 7, h: 2.9, y: 2.2, mesh: art },
  };
};

// ---------------------------------------------------------------- Malakhova: the eighties
const malakhova: Theme = (c) => {
  const { b } = c;
  const white = M('plaster', 0xf6f1e7, { rough: 0.8 }), org = M('tile', 0xe06a24, { rough: 0.22 }), brown = M('tile', 0x6b3520, { rough: 0.25 }), cream = M('tile', 0xf2dfb8, { rough: 0.25 });
  b.sweep(white, [[-WALLX, 4.7], [WALLX, 4.7]], Z0, Z1, { shade: () => 0.8 });
  // Deep coffers with round lamps.
  along(3, (z, i) => {
    b.span(white, -WALLX, 4.05, z - 0.24, WALLX, 4.7, z + 0.24);
    if (i < 27) for (const x of [-8, -4.9, -1.65, 1.65, 4.9, 8]) { b.cyl(white, x, 4.62, z + 1.5, 0.62, 0.62, 0.1, 28); b.cyl(lamp(0xfff0d2, 3.0), x, 4.56, z + 1.5, 0.5, 0.5, 0.06, 28); b.torus(M(null, 0xd9762c, { rough: 0.4 }), x, 4.54, z + 1.5, 0.56, 0.045, 32, { rx: Math.PI / 2 }); }
  }, 41);
  for (const x of [-6.5, -3.3, 0, 3.3, 6.5]) b.span(white, x - 0.24, 4.05, Z0, x + 0.24, 4.7, Z1);
  for (const s of SIDES) {
    along(6, (z) => {
      const x = s * 3.3;
      b.cyl(org, x, 2.05, z, 0.46, 0.46, 4.1, 8, { ry: Math.PI / 8 }); b.cyl(brown, x, 0.15, z, 0.5, 0.5, 0.3, 8, { ry: Math.PI / 8 }); b.cyl(cream, x, 3.55, z, 0.475, 0.475, 0.16, 8, { ry: Math.PI / 8 }); b.cyl(cream, x, 3.25, z, 0.475, 0.475, 0.06, 8, { ry: Math.PI / 8 });
      b.cyl(white, x, 3.95, z, 0.5, 0.85, 0.3, 8, { ry: Math.PI / 8 });
      c.solid(x - 0.42, 0, z - 0.42, x + 0.42, 4, z + 0.42);
    });
    // Ceramic sunrise relief on the track wall.
    b.span(cream, s * WALLX, 0.4, Z0, s * (WALLX + 0.1), 4.7, Z1); b.span(brown, s * (WALLX - 0.03), -1.5, Z0, s * (WALLX + 0.1), 0.4, Z1); b.span(org, s * (WALLX - 0.03), 3.3, Z0, s * WALLX, 3.9, Z1);
    along(12, (z) => {
      const ry = -s * Math.PI / 2, x = s * (WALLX - 0.02);
      [[1.9, 0xb5481b], [1.55, 0xe06a24], [1.2, 0xf0a030], [0.85, 0xf6cf6a], [0.5, 0xfff1cf]].forEach(([R, col], k) => { const p = archPts(-R, R, 0.42, 0.42 + R, 24); b.shape(M('mosaic', col, { rough: 0.25 }), [...p], 0.05 + k * 0.035, x + s * k * 0.004, 0, z, { ry }); });
    }, 36);
  }
  const fl = M('terrazzo', 0xe3d6c1, { rough: 0.26, mirror: 0.75 }), br = M('terrazzo', 0x7d4a30, { rough: 0.26, mirror: 0.75 }), orf = M('terrazzo', 0xc9682f, { rough: 0.26, mirror: 0.75 });
  for (const [x, w, m] of [[-1.6, 0.35, br], [-1.0, 0.18, orf], [1.0, 0.18, orf], [1.6, 0.35, br]] as const) b.floor(m, x - w / 2, Z0, x + w / 2, Z1, 0.003);
  for (const z of [-33, -21, -9, 3, 15, 27]) for (const s of SIDES) bench(c, s * 3.3, z, 'wood', 2.2, s > 0 ? 0 : Math.PI);
  const art = mosaicPanel(8, 2.8, (g: G, W, H) => {
    g.fillStyle = '#f2dfb8'; g.fillRect(0, 0, W, H);
    ['#b5481b', '#e06a24', '#f0a030', '#f6cf6a'].forEach((q, i) => { g.fillStyle = q; g.beginPath(); g.arc(W * 0.5, H, H * (0.95 - i * 0.18), Math.PI, 0); g.fill(); });
    g.fillStyle = '#6b3520'; const r = rng(3); for (let i = 0; i < 12; i++) { const x = W * i / 12, h = H * (0.2 + r() * 0.35); if (Math.abs(i - 5.5) > 1.4) g.fillRect(x, H - h, W * 0.066, h); }
    g.fillStyle = '#f6cf6a'; for (let i = 0; i < 90; i++) { const x = r() * W; if (Math.abs(x / W - 0.5) > 0.14) g.fillRect(x, H * (0.62 + r() * 0.34), 2, 2); }
    g.fillStyle = '#4f7d86'; g.beginPath(); g.moveTo(W * 0.42, H * 0.3); g.quadraticCurveTo(W * 0.46, H * 0.22, W * 0.5, H * 0.3); g.quadraticCurveTo(W * 0.54, H * 0.22, W * 0.58, H * 0.3); g.quadraticCurveTo(W * 0.54, H * 0.27, W * 0.5, H * 0.35); g.quadraticCurveTo(W * 0.46, H * 0.27, W * 0.42, H * 0.3); g.fill();
  }, 14);
  return {
    floor: fl, border: br, end: cream, frame: org, letters: '#5a2a16', lettersY: 2.75, signY: 3.3, stripZ: [-18, 18],
    rects: [rect(-4.6, 4.45, 0, 1.6, 82, 0xffeccb, 6.4), rect(4.6, 4.45, 0, 1.6, 82, 0xffeccb, 6.4)],
    hemi: { sky: 0xfff0d6, ground: 0xa8937a, k: 1.2 }, exposure: 0.92, art: { w: 8, h: 2.8, y: 2.15, mesh: art },
  };
};

// ---------------------------------------------------------------- Pavlovsky Trakt: night highway
const pavlovsky: Theme = (c) => {
  const { b } = c;
  const dark = M(null, 0x1a1d22, { rough: 0.5 }), panelM = M('metal', 0x2b3038, { rough: 0.5, metal: 0.7 });
  b.sweep(dark, [[-WALLX, 4.2], [-7.6, 5.3], [7.6, 5.3], [WALLX, 4.2]], Z0, Z1);
  // Streams of light: warm towards the viewer, red away.
  const flow = (color: number, dir: number, speed: number) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 }, col: { value: new THREE.Color(color) } }, side: THREE.DoubleSide,
      vertexShader: 'varying float z; void main(){ z = (modelMatrix * vec4(position, 1.0)).z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float t; uniform vec3 col; varying float z; void main(){ float k = 0.0; for (int i = 0; i < 3; i++) { float f = fract(z * (0.018 + float(i) * 0.007) * ${dir.toFixed(1)} - t * ${speed.toFixed(2)} * (0.06 + float(i) * 0.025) + float(i) * 0.37); k += pow(f, 7.0); } gl_FragColor = vec4(col * (0.9 + 4.2 * k), 1.0); }`,
    });
    m.userData.own = true; c.tick.push((t) => { m.uniforms.t.value = t; }); return m;
  };
  const warm = flow(0xfff0d0, 1, 2.2), red = flow(0xff3a22, -1, 1.8), cool = flow(0xcfe2ff, 1, 1.4);
  const strip = (m: THREE.Material, x: number, y: number, w: number, h: number) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, HALF * 2), m); q.position.set(x, y, 0); c.g.add(q); };
  for (const [x, m] of [[-6.2, warm], [-4.9, cool], [-1.1, warm], [-0.55, cool], [0.55, red], [1.1, cool], [4.9, red], [6.2, warm]] as const) strip(m, x, 5.24, 0.11, 0.05);
  for (const s of SIDES) {
    b.span(panelM, s * WALLX, -1.5, Z0, s * (WALLX + 0.1), 4.2, Z1);
    [0.55, 0.78, 3.2, 3.38, 3.56].forEach((y, i) => strip(i % 2 ? (s > 0 ? red : warm) : cool, s * (WALLX - 0.02), y, 0.05, 0.045));
    along(3, (z) => b.box(blackMat(), s * (WALLX - 0.005), 1.3, z, 0.03, 5.4, 0.03), 41);
    // Leaning columns with reflector chevrons.
    along(7, (z) => {
      const x = s * 3.6;
      b.shape(dark, [[-0.7, 0], [-0.05, 0], [0.85, 5.3], [0.2, 5.3]], 0.36, x - 0.18, 0, z, { ry: Math.PI / 2, bevel: 0.02 });
      for (const q of SIDES) b.shape(lamp(0xffb21f, 1.7), [[-0.37, 0.9], [-0.27, 0.9], [-0.07, 1.25], [-0.14, 1.6], [-0.24, 1.6], [-0.17, 1.25]], 0.02, x + q * 0.2 - 0.01, 0, z, { ry: Math.PI / 2 });
      c.solid(x - 0.25, 0, z - 0.2, x + 0.25, 5, z + 0.75);
    });
  }
  // Ceiling baffles.
  along(1.4, (z) => { for (const x of [-7, -3, 3, 7]) b.box(blackMat(), x, 5.1, z, 1.5, 0.3, 0.06); }, 41);
  const fl = M('granite', 0x43474d, { rough: 0.2, mirror: 1 }), wh = M(null, 0xe9ebec, { rough: 0.4, mirror: 0.5 }), ye = M(null, 0xe8b21e, { rough: 0.4, mirror: 0.5 });
  along(4, (z) => b.floor(wh, -0.09, z - 1.1, 0.09, z + 1.1, 0.003), 40); for (const s of SIDES) for (const x of [2.2, 2.42]) b.floor(ye, Math.min(s * x, s * (x + 0.09)), Z0, Math.max(s * x, s * (x + 0.09)), Z1, 0.003);
  benches(c, 'steel', 1.55, [-24.5, -10.5, 3.5, 17.5]);
  const art = panel(8.4, 3.3, 120, (g: G, W, H) => {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#0a0d18'); s.addColorStop(0.5, '#3a2748'); s.addColorStop(0.62, '#e07a45'); s.addColorStop(0.63, '#11141a'); g.fillStyle = s; g.fillRect(0, 0, W, H);
    const vx = W * 0.5, vy = H * 0.62; g.globalCompositeOperation = 'lighter'; const q = rng(12);
    for (let i = 0; i < 70; i++) { const l = i < 36, x = l ? W * (0.02 + q() * 0.4) : W * (0.58 + q() * 0.42), a = 0.15 + q() * 0.6; g.strokeStyle = l ? `rgba(255,240,205,${a})` : `rgba(255,60,30,${a})`; g.lineWidth = 1 + q() * 5; g.beginPath(); g.moveTo(vx + (l ? -4 : 4), vy); g.quadraticCurveTo(vx + (x - vx) * 0.35, vy + (H - vy) * 0.3, x, H); g.stroke(); }
    g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 22; i++) { const x = W * i / 22, h = H * (0.05 + q() * 0.16); if (Math.abs(x - vx) > W * 0.05) { g.fillStyle = '#0c0f16'; g.fillRect(x, vy - h, W * 0.04, h); g.fillStyle = '#ffd27a'; for (let k = 0; k < 9; k++) if (q() > 0.45) g.fillRect(x + 4 + (k % 3) * 12, vy - h + 8 + ((k / 3) | 0) * 14, 4, 5); } }
  }, { glow: 1.3 });
  return {
    floor: fl, border: M('granite', 0x23262a, { rough: 0.2, mirror: 1 }), end: panelM, frame: steel(), letters: '#ffffff', lettersGlow: 2, lettersY: 2.05, signY: 3.5, dark: true,
    rects: [rect(-3.2, 5.1, 0, 2.4, 82, 0xffeccc, 4.4), rect(3.2, 5.1, 0, 2.4, 82, 0xffd8c8, 3.8)],
    hemi: { sky: 0xd6dcea, ground: 0x5b5f6a, k: 1.0 }, exposure: 1.15, art: { w: 8.4, h: 3.3, y: 2.3, mesh: art },
  };
};

// ---------------------------------------------------------------- Vlasikha: ribbon pine forest
const vlasikha: Theme = (c) => {
  const { b, r } = c;
  const wood = M('wood', 0xc08a55, { rough: 0.6 }), bark = M('wood', 0xa8683a, { rough: 0.8 }), pale = M('wood', 0xe0bd8c, { rough: 0.55 });
  const vault = archPts(-WALLX, WALLX, 3.4, 6.6, 26);
  b.sweep(M(null, 0x2f4a38, { rough: 0.9 }), vault, Z0, Z1, { smooth: true });
  // Wooden lamellas follow the vault, with leaf-green light in the gaps.
  for (let k = 1; k < 26; k++) { const [x, y] = vault[k], [px, py] = vault[k - 1]; b.box(k % 2 ? pale : wood, x * 0.975, y - 0.14, 0, 0.44, 0.07, HALF * 2, { rz: Math.atan2(y - py, x - px) }); }
  for (const k of [6, 13, 20]) { const [x, y] = vault[k], [px, py] = vault[k - 1]; along(3.5, (z) => { if (r() < 0.8) b.box(lamp(k === 13 ? 0xf3ffe0 : 0xcdf0b0, 2.6), (x + px) / 2 * 0.96, (y + py) / 2 - 0.22, z + (r() - 0.5), 0.2, 0.03, 1.5 + r(), { rz: Math.atan2(y - py, x - px) }); }, 40); }
  for (const s of SIDES) {
    // Backlit misty forest behind the tracks.
    const forest = panel(HALF * 2, 4.9, 24, (g: G, W, H) => {
      const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#e8f3da'); q.addColorStop(1, '#a9c79a'); g.fillStyle = q; g.fillRect(0, 0, W, H); const u = rng(s > 0 ? 31 : 47);
      for (const [col, n, w] of [['#bcd3ab', 90, 5], ['#84a67a', 70, 8], ['#46694a', 46, 12]] as const) for (let i = 0; i < n; i++) { const x = u() * W, t = w * (0.6 + u() * 0.7); g.fillStyle = col; g.fillRect(x, 0, t, H); g.lineWidth = t * 0.35; g.strokeStyle = col; for (let k = 0; k < 3; k++) { const y = H * u() * 0.4, d = (u() - 0.5) * 60; g.beginPath(); g.moveTo(x + t / 2, y + 14); g.lineTo(x + d, y); g.stroke(); } }
    }, { glow: 0.85 });
    c.add(forest, s * (WALLX - 0.01), 0.95, 0, -s * Math.PI / 2);
    b.span(M('stone', 0x5e675c, { rough: 0.8 }), s * (WALLX - 0.06), -1.5, Z0, s * WALLX, 0.35, Z1); b.span(pale, s * (WALLX - 0.2), 3.25, Z0, s * WALLX, 3.45, Z1);
    for (const z of [-24, 0, 24]) b.box(pale, s * (WALLX - 0.29), 2.5, z, 0.08, 0.95, 5.4, { bevel: 0.02 });
    along(1.75, (z) => b.cyl(bark, s * (WALLX - 0.16), 1.8, z + (r() - 0.5) * 0.5, 0.09, 0.075, 2.95, 9), 41);
    // Branching trunks.
    along(7, (z) => {
      const x = s * 3.4;
      b.lathe(bark, x, 0, z, [[0.36, 0], [0.3, 0.12], [0.24, 0.6], [0.21, 2.6], [0.2, 2.9]], 14); b.lathe(M('stone', 0x6e746b, { rough: 0.6 }), x, 0, z, [[0.42, 0], [0.42, 0.1], [0.36, 0.13]], 20);
      const tips: [number, number, number][] = [[-2.3, 5.55, -1.7], [-2.5, 5.6, 1.5], [0.1, 5.35, -2.3], [0.2, 5.35, 2.4], [2.2, 4.75, -1.4], [2.3, 4.7, 1.6], [-0.9, 5.75, 0.1]];
      tips.forEach(([dx, y, dz], i) => {
        const y0 = 2.2 + (i % 3) * 0.28, mx = x + s * dx * 0.42, my = y0 + (y - y0) * 0.5, mz = z + dz * 0.45;
        b.tube(bark, [x, y0, z], [mx, my, mz], 0.09, 8); b.sphere(bark, mx, my, mz, 0.092, 8); b.tube(bark, [mx, my, mz], [x + s * dx, y, z + dz], 0.06, 7); b.tube(bark, [mx, my, mz], [x + s * dx * 0.75 + 0.35, y + 0.05, z + dz * 0.6], 0.045, 6);
      });
      c.solid(x - 0.28, 0, z - 0.28, x + 0.28, 3, z + 0.28);
    });
  }
  const fl = M('granite', 0xb3aa98, { rough: 0.34, mirror: 0.6 }), moss = M('terrazzo', 0x5d7a4c, { rough: 0.4, mirror: 0.45 });
  // Fallen needles: scattered inlays.
  for (let i = 0; i < 210; i++) { const x = (r() - 0.5) * 6, z = (r() - 0.5) * 82, a = r() * 3.14; b.at(x, 0.003, z, a, () => b.floor(moss, -0.02, -0.26, 0.02, 0.26, 0)); }
  for (const z of [-31.5, -17.5, -3.5, 10.5, 24.5]) for (const s of SIDES) bench(c, s * 1.7, z, 'log', 2.4);
  for (const s of SIDES) bin(c, s * 1.7, -33.4);
  const art = mosaicPanel(7.4, 3, (g: G, W, H) => {
    const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#cfe3e6'); q.addColorStop(1, '#f3f1e2'); g.fillStyle = q; g.fillRect(0, 0, W, H); const u = rng(77);
    for (let i = 0; i < 22; i++) { const x = u() * W, w = 2 + u() * 5; g.fillStyle = i % 2 ? '#a8683a' : '#7b4a2c'; g.fillRect(x, H * 0.1, w, H * 0.8); g.fillStyle = i % 3 ? '#3f6a48' : '#2c5038'; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(x + w / 2, H * (0.08 + k * 0.1), W * 0.035, H * 0.06, 0, 0, 7); g.fill(); } }
    g.fillStyle = '#eef3f4'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.82); g.quadraticCurveTo(W * 0.3, H * 0.74, W * 0.6, H * 0.84); g.quadraticCurveTo(W * 0.8, H * 0.9, W, H * 0.8); g.lineTo(W, H); g.fill();
    g.fillStyle = '#5b3a24'; g.fillRect(W * 0.42, H * 0.56, W * 0.14, H * 0.26); g.fillStyle = '#f4f7f8'; g.beginPath(); g.moveTo(W * 0.4, H * 0.57); g.lineTo(W * 0.49, H * 0.38); g.lineTo(W * 0.58, H * 0.57); g.fill(); g.fillStyle = '#ffd27a'; g.fillRect(W * 0.45, H * 0.64, W * 0.03, H * 0.08); g.fillRect(W * 0.505, H * 0.64, W * 0.03, H * 0.08);
  }, 17);
  return {
    floor: fl, border: M('granite', 0x565a50, { rough: 0.34, mirror: 0.6 }), end: M('wood', 0xb98552, { rough: 0.6 }), frame: pale, letters: '#23402c', lettersY: 2.5, signY: 3.4, nameOff: 0.18,
    rects: [rect(0, 6.0, 0, 1.8, 82, 0xfdffe6, 5.4), rect(0, 4.4, 0, 14, 82, 0xe6f7d0, 0.55)],
    hemi: { sky: 0xf3ffe0, ground: 0x8b8468, k: 1.2 }, exposure: 0.98, art: { w: 7.4, h: 3, y: 2.25, mesh: art },
  };
};

export const THEMES: Record<string, Theme> = {
  rechnoy1: rechnoy, demidovskaya1: demidovskaya, sovetov1, sovetov2, oktyabrya1: oktyabrya, transmash1: transmash, kosmonavtov1: kosmonavtov,
  vokzal2: vokzal, malakhova2: malakhova, pavlovsky2: pavlovsky, vlasikha2: vlasikha,
  demidovskaya3, pokrovskaya3: pokrovskaya, malakhova3, yubileyny3: yubileyny, potok3: potok, transmash3, izumrudny3: izumrudny, kutuzovskaya3: kutuzovskaya,
};
