/** What stands above each station: the places Barnaul is known for, modelled by eye after photographs. */
import { archPts, type P2 } from '../gfx/Builder';
import { M, lamp, pane as roomGlass, steel, darkSteel, bronze, gold, blackMat } from '../gfx/materials';
import { clockFace, panel, poster, textSign, DISPLAY } from '../gfx/signs';
import type { StationId } from '../data/network';
import { GROUND as G } from '../world/layout';
import type { StreetCtx, StreetPlan } from './Street';
import { PI2, archWindow, bells, cross, face, flame, letters, mast, mural, onion, portico, statue, stone, washAround, whitewash, type V3 } from './pieces';
import { facade } from './facades';
import { raise, type Look } from './blocks';
import { frame } from './places';
import { railing } from './furniture';
import { lightTunnel, newYearTree, yearSign } from './festive';
import { iceArch, iceSlide } from './icetown';
import { rng } from '../core/math';
import { busStation, cultureHouse, oldStation, railYard, railwayOffice, railwayStation, riverTerminal, university } from './civic';
import { angler, pool } from './water';
import { Act } from '../people/Pose';
import { Opt } from '../people/Model';

const SHOPS = ['Продукты', 'Аптека', 'Пекарня', 'Книги', 'Цветы', 'Кофейня', 'Пельменная', 'Хозтовары', 'Парикмахерская', 'Алтайский мёд', 'Ремонт обуви', 'Столовая'];
/** Where the wall of an outline that faces the avenue stands at a given z. */
function wallX(p: P2[], z: number): number {
  const xs = p.flatMap((a, i) => { const q = p[(i + 1) % p.length]; return a[1] > z !== q[1] > z ? [a[0] + ((q[0] - a[0]) * (z - a[1])) / (q[1] - a[1])] : []; });
  return xs.reduce((m, x) => (Math.abs(x) < Math.abs(m) ? x : m), 1e3);
}
/** Openwork cross of the cathedral: trefoils at the ends and rays in the middle. */
function fretCross(c: StreetCtx, x: number, y: number, z: number, h: number) {
  const { b } = c, g = gold(), w = h * 0.05, bar = (x0: number, y0: number, x1: number, y1: number, r = w) => b.tube(g, [x + x0 * h, y + y0 * h, z], [x + x1 * h, y + y1 * h, z], r, 6), leaf = (u: number, v: number) => { for (const [p, q] of [[0, 0.045], [-0.04, 0], [0.04, 0], [0, -0.03]]) b.sphere(g, x + (u + p) * h, y + (v + q) * h, z, h * 0.026, 8); };
  bar(0, 0, 0, 0.94); bar(-0.3, 0.62, 0.3, 0.62); bar(-0.15, 0.82, 0.15, 0.82); bar(-0.14, 0.32, 0.14, 0.24); leaf(0, 0.96); for (const e of [-1, 1]) { leaf(e * 0.33, 0.62); leaf(e * 0.17, 0.82); } for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.39; bar(0, 0.62, Math.cos(a) * 0.13, 0.62 + Math.sin(a) * 0.13, w * 0.4); }
}
/** Picture on an end wall in Yurina street: the Altai at sunset with two cranes over the river. */
function altai(g: CanvasRenderingContext2D, W: number, H: number) {
  const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#0d5f6b'); s.addColorStop(0.32, '#2fa39c'); s.addColorStop(0.56, '#f3c27c'); s.addColorStop(1, '#f3c27c'); g.fillStyle = s; g.fillRect(0, 0, W, H);
  for (const [r, c] of [[0.3, 'rgba(255,214,150,0.35)'], [0.24, 'rgba(255,190,110,0.5)'], [0.18, '#ef7b35']] as const) { g.fillStyle = c; g.beginPath(); g.arc(W * 0.66, H * 0.38, W * r, 0, 7); g.fill(); }
  const range = (y: number, amp: number, seed: number, color: string, snow?: string) => { const p: P2[] = Array.from({ length: 13 }, (_, i) => [(i / 12) * W, H * (y - amp * Math.abs(Math.sin(i * 1.93 + seed)) * (i % 2 ? 1 : 0.45))]); g.fillStyle = color; g.beginPath(); g.moveTo(0, H); for (const q of p) g.lineTo(...q); g.lineTo(W, H); g.fill(); if (snow) p.forEach((q, i) => { if (!(i % 2) || i === 12) return; const a = p[i - 1], e = p[i + 1], k = 0.36; g.fillStyle = snow; g.beginPath(); g.moveTo(...q); g.lineTo(q[0] + (a[0] - q[0]) * k, q[1] + (a[1] - q[1]) * k); g.lineTo(q[0] - W * 0.006, q[1] + (a[1] - q[1]) * k * 0.55); g.lineTo(q[0] + W * 0.012, q[1] + (e[1] - q[1]) * k * 1.1); g.lineTo(q[0] + (e[0] - q[0]) * k, q[1] + (e[1] - q[1]) * k); g.fill(); }); };
  range(0.62, 0.26, 0.4, '#2c8a8c', '#f2efe2'); range(0.7, 0.17, 2.1, '#17666e', '#d9ece4'); range(0.76, 0.09, 1.2, '#0e4a55');
  g.fillStyle = '#e8f1e6'; g.beginPath(); g.moveTo(W * 0.52, H * 0.74); g.bezierCurveTo(W * 0.2, H * 0.8, W * 0.86, H * 0.86, W * 0.3, H); g.lineTo(W * 0.86, H); g.bezierCurveTo(W * 1.02, H * 0.86, W * 0.42, H * 0.82, W * 0.56, H * 0.74); g.fill(); g.strokeStyle = '#7cc7c0'; g.lineWidth = W * 0.006; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(W * (0.44 + 0.03 * i), H * (0.84 + 0.02 * i)); g.lineTo(W * (0.6 + 0.02 * i), H * (0.84 + 0.02 * i)); g.stroke(); }
  for (let i = 0; i < 15; i++) { const x = W * (i < 8 ? 0.02 + i * 0.045 : 0.74 + (i - 8) * 0.042), y = H * (0.9 + 0.08 * Math.abs(Math.sin(i * 2.7))), h = H * (0.13 + 0.05 * Math.sin(i * 1.3)); g.fillStyle = i % 2 ? '#0a3a44' : '#d9622b'; for (let k = 0; k < 4; k++) { const w = h * (0.14 + k * 0.07), t = y - h + k * h * 0.2; g.beginPath(); g.moveTo(x, t); g.lineTo(x - w, t + h * 0.34); g.lineTo(x + w, t + h * 0.34); g.fill(); } }
  for (const [x, y, k] of [[0.3, 0.27, 1], [0.56, 0.17, 0.72]] as const) { g.save(); g.translate(W * x, H * y); g.scale(k * W * 0.0024, k * W * 0.0024); g.rotate(-0.18); g.fillStyle = '#fbf7ea'; g.beginPath(); g.moveTo(-70, 10); g.quadraticCurveTo(-20, -12, 34, -4); g.quadraticCurveTo(66, -16, 92, -26); g.lineTo(98, -22); g.quadraticCurveTo(70, 0, 36, 12); g.quadraticCurveTo(-10, 26, -70, 10); g.fill(); g.beginPath(); g.moveTo(-8, 0); g.quadraticCurveTo(-46, -70, -96, -92); g.quadraticCurveTo(-30, -84, 30, -2); g.fill(); g.beginPath(); g.moveTo(4, 4); g.quadraticCurveTo(10, -74, 66, -104); g.quadraticCurveTo(44, -50, 32, 0); g.fill(); g.fillStyle = '#d9502b'; g.fillRect(92, -27, 20, 3); g.fillRect(-104, 9, 36, 2.4); g.fillRect(-104, 14, 36, 2.4); g.restore(); }
}
const plazaLamps = (c: StreetCtx, pts: P2[]) => { for (const [x, z] of pts) c.lampPost(x, z, 4.4); };
/** Clipped leafless hedge: a double row of low bushes over a bank of snow. */
function hedge(c: StreetCtx, x0: number, z0: number, x1: number, z1: number) {
  const { r } = c, long = x1 - x0 > z1 - z0, l = Math.max(x1 - x0, z1 - z0), n = Math.round(l / 0.5), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, ln: P2[] = long ? [[x0 - 0.4, mz], [x1 + 0.4, mz]] : [[mx, z0 - 0.4], [mx, z1 + 0.4]];
  c.ground.bank(ln, 1.3, 0.24, 0); for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * l, o = (i % 2 ? 0.17 : -0.17) + (r() - 0.5) * 0.1; c.tree('bush', long ? x0 + t : mx + o, long ? mz + o : z0 + t, 0.48 + r() * 0.07); } c.solid(x0, z0, x1, z1, 0.8);
}
/** Railing with posts, as along the tram tracks. */
const flags = (c: StreetCtx, x: number, z: number, n: number) => { for (let i = 0; i < n; i++) { const q = z + (i - (n - 1) / 2) * 2.6; c.b.cyl(steel(), x, G + 4.5, q, 0.07, 0.045, 9, 8); ['#f4f5f6', '#1d4fa8', '#d12a24'].forEach((col, k) => c.b.box(M(null, col, { rough: 0.8, double: true }), x, G + 8.3 - k * 0.42, q + 1.0, 0.04, 0.42, 1.9)); } };
/** A row of parked cars, nose to the kerb. */
const parking = (c: StreetCtx, x: number, z0: number, z1: number, ry: number, fill = 0.7) => { for (let z = z0; z <= z1; z += 2.9) if (c.r() < fill) c.car(x + (c.r() - 0.5) * 0.5, z, ry + (c.r() - 0.5) * 0.08 + (c.r() < 0.5 ? Math.PI : 0)); };
// ---- the landmarks

/** Lenin avenue 82: the grey house with two loggias, a clock and a spire over Oktyabrya square. */
function spireHouse(c: StreetCtx) {
  // The front is the straight part of the outline: the corner next to it is cut off.
  const { b } = c, blk = c.find('spire'), z = Math.min(...blk.p.map((p) => p[1])), xs = blk.p.filter((p) => p[1] < z + 1).map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), W = x1 - x0, grey = M('plaster', 0x74716a, { rough: 0.85, snow: 0.8 }), dark = M('stone', 0x5b5954, { rough: 0.8, tile: 1.2 }), wh = whitewash(), pane = roomGlass(0xffd9a0, 1.0), top = 14.4;
  raise(c, blk, { style: 'stalin', color: '#75726b', roof: 'hip', roofColor: 0xa3abb0, trim: 0xd9d6cd, fh: 3.4 }, true);
  b.at((x0 + x1) / 2, G, z, Math.PI, () => {
    // Rusticated ground floor with arched shop windows.
    b.box(dark, 0, 2.2, 0.12, W, 4.4, 0.24); b.box(wh, 0, 4.5, 0.22, W + 0.3, 0.26, 0.5, { bevel: 0.05 }); for (let x = -W / 2 + 3.2; x <= W / 2 - 3; x += 4.3) if (Math.abs(x) > 1.6) archWindow(c, x, 0.7, 0.24, 2.6, 3.2, M(null, 0xd9d4c8, { rough: 0.6 }), pane, 2);
    archWindow(c, 0, 0.1, 0.26, 2.2, 3.9, wh, M(null, 0x4a2f20, { rough: 0.5 }), 1);
    ([['СУПЕРМАРКЕТ', -13.5], ['СУПЕРМАРКЕТ', 13.5]] as const).forEach(([t, x]) => c.add(textSign(t.length * 0.62, 0.62, t, { bg: 'rgba(0,0,0,0)', fg: '#ffcf3a', glow: 2, align: 'center', font: DISPLAY }), (x0 + x1) / 2 - x, G + 4.05, z - 0.42, Math.PI));
    // Two half-round bays that end in open loggias.
    for (const s of [-1, 1]) {
      const X = s * 5.2; b.cyl(grey, X, 4.6 + (top - 4.6) / 2, 0.3, 2.3, 2.3, top - 4.6, 8, { ry: Math.PI / 8 }); for (let f = 0; f < 3; f++) for (const a of [-0.785, 0, 0.785]) { const y = 6.2 + f * 3.3; b.box(wh, X + Math.sin(a) * 2.13, y, 0.3 + Math.cos(a) * 2.13, 1.15, 1.9, 0.08, { ry: a }); b.box(f % 2 ? pane : roomGlass(0x8a6a44, 0.12), X + Math.sin(a) * 2.17, y, 0.3 + Math.cos(a) * 2.17, 0.9, 1.6, 0.08, { ry: a }); }
      for (const [y, r] of [[4.7, 2.5], [top + 0.05, 2.65], [top + 3.25, 2.75]] as const) b.cyl(wh, X, y, 0.3, r, r, 0.3, 8, { ry: Math.PI / 8 }); for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.39; b.cyl(wh, X + Math.cos(a) * 2.1, top + 1.7, 0.3 + Math.sin(a) * 2.1, 0.17, 0.15, 3, 10); b.box(wh, X + Math.cos(a + 0.39) * 1.95, top + 0.75, 0.3 + Math.sin(a + 0.39) * 1.95, 0.08, 0.9, 1.5, { ry: -(a + 0.39) }); } b.cyl(grey, X, top + 1.7, 0.3, 1.25, 1.25, 3, 8); b.cyl(M('metal', 0x6f777c, { snow: 0.9 }), X, top + 3.75, 0.3, 2.7, 0.3, 0.8, 8, { ry: Math.PI / 8 });
      // Attics over the corner parts of the front.
      b.box(grey, s * (W / 2 - 5.2), top + 0.9, -1.6, 9.6, 2.2, 3.4); b.box(wh, s * (W / 2 - 5.2), top + 2.1, -1.6, 10.2, 0.3, 3.9, { bevel: 0.05 }); for (const q of [-3, 0, 3]) b.box(q ? roomGlass(0x8a6a44, 0.12) : pane, s * (W / 2 - 5.2) + q, top + 0.95, 0.12, 1.1, 1.1, 0.05);
    }
    // Clock tower.
    b.box(grey, 0, top + 3.6, -1.7, 5.4, 7.6, 5.4); b.box(wh, 0, top + 1.0, 1.05, 5.0, 0.2, 0.3); for (let k = 0; k < 4; k++) b.box(wh, 0, top + 7.5 + k * 0.32, -1.7, 5.7 + k * 0.42, 0.34, 5.7 + k * 0.42); b.box(M('metal', 0x59605f, { snow: 0.8 }), 0, top + 8.9, -1.7, 6.6, 0.24, 6.6); b.cyl(M('metal', 0x59605f, { snow: 0.7 }), 0, top + 9.7, -1.7, 2.5, 0.8, 1.6, 8);
    const iron = M('metal', 0x3b3634, { rough: 0.55, metal: 0.6 }); b.lathe(iron, 0, top + 10.4, -1.7, [[0.95, 0], [0.62, 0.3], [0.6, 1.5], [0.85, 1.7], [0.85, 1.95], [0.5, 2.2], [0.46, 3.6], [0.66, 3.8], [0.66, 4.0], [0.34, 4.3], [0.26, 7.5], [0.36, 7.65], [0.2, 7.9], [0.05, 14.2], [0, 14.3]], 14);
    // Sailing ship on the tip.
    b.shape(bronze(), [[-0.75, 0.12], [-0.5, -0.18], [0.5, -0.18], [0.9, 0.2]], 0.06, 0, top + 24.6, -1.73); b.shape(bronze(), [[-0.5, 0.25], [0.02, 0.25], [0.02, 1.15]], 0.04, 0, top + 24.6, -1.72); b.shape(bronze(), [[0.1, 0.25], [0.65, 0.3], [0.1, 1.0]], 0.04, 0, top + 24.6, -1.72);
  });
  for (const [dz, ry] of [[-1.05, Math.PI], [4.45, 0]] as const) { c.add(clockFace(2.7, '#f2c23a', '#2a2118'), (x0 + x1) / 2, G + top + 5.3, z + dz, ry); b.torus(bronze(), (x0 + x1) / 2, G + top + 5.3, z + dz, 1.36, 0.09, 36); }
  c.halo((x0 + x1) / 2, G + top + 5, z - 2, 0x9a6a24, 14); c.wash(x0, z - 0.4, x1, z - 0.4, 0.62); c.wash((x0 + x1) / 2 - 4, z - 0.6, (x0 + x1) / 2 + 4, z - 0.6, 1);
}

/** Youth theatre: four fluted columns before a deep loggia with a balcony, a yellow frieze with dark letters. */
function youthTheatre(c: StreetCtx) {
  const { b } = c, blk = c.find('theatre'), xs = blk.p.map((p) => p[0]), zs = blk.p.map((p) => p[1]), x = Math.min(...xs), z = (Math.min(...zs) + Math.max(...zs)) / 2, yel = M('plaster', 0xeecb82, { rough: 0.8, snow: 0.8 }), deep = M('plaster', 0xe2b75e, { rough: 0.8 }), wh = whitewash(), wood = M('wood', 0x9a5a28, { rough: 0.5 }), pane = roomGlass(0xffd9a0, 1), dark = M('metal', 0x3a4046, { rough: 0.7, metal: 0.4 });
  raise(c, blk, { style: 'classic', color: '#eecb82', roof: 'flat', fh: 4.6, trim: 0xf6f2e8 }, true); c.wash(x - 5, z - 9, x - 5, z + 9, 0.6);
  const W = 27, H = 13.8, w = 17.4, F = 3.6, top = 10.3, R = 0.66; // width, height, loggia, front of the wings, top of the columns
  b.at(x, G, z, face(1), () => {
    for (const s of [-1, 1]) {
      const q = s * (w / 2 + (W - w) / 4); b.box(yel, q, H / 2, F / 2, (W - w) / 2, H, F); b.box(wh, s * (w / 2 + 0.3), top / 2 + 0.4, F + 0.06, 0.6, top - 0.8, 0.14); b.box(wh, s * (W / 2 - 0.3), top / 2 + 0.4, F + 0.06, 0.6, top - 0.8, 0.14);
      for (let k = 0; k < 9; k++) b.box(deep, q, 1.6 + k * 0.98, F + 0.01, (W - w) / 2 - 1.2, 0.05, 0.03); b.box(wh, q, 3.2, F + 0.05, 1.7, 2.5, 0.12); b.box(pane, q, 3.2, F + 0.1, 1.2, 2.0, 0.06); b.box(wh, q, 3.2, F + 0.14, 0.07, 2.0, 0.04); b.box(wh, q, 4.62, F + 0.16, 2.1, 0.24, 0.4, { bevel: 0.03 });
    }
    // Loggia: back wall with doors below and tall windows above, a balcony between square pillars.
    b.box(deep, 0, H / 2, 0.2, w, H, 0.4); b.box(wh, 0, top + 0.1, F / 2, w, 0.2, F); b.box(wh, 0, 5.2, 1.3, w, 0.34, 1.9); for (const s of [-1, 1]) { b.box(wh, s * 2.75, top / 2, 2.1, 0.8, top, 0.8); b.box(wh, s * 2.75, 0.9, 2.1, 1.0, 0.5, 1.0); }
    for (const [u0, u1] of [[-w / 2, -3.2], [-2.3, 2.3], [3.2, w / 2]]) { b.box(wh, (u0 + u1) / 2, 6.35, 2.1, u1 - u0, 0.16, 0.34, { bevel: 0.03 }); b.box(wh, (u0 + u1) / 2, 5.48, 2.1, u1 - u0, 0.2, 0.34); const n = Math.round((u1 - u0) / 0.34); for (let i = 0; i < n; i++) b.lathe(wh, u0 + ((i + 0.5) * (u1 - u0)) / n, 5.56, 2.1, [[0.06, 0], [0.09, 0.2], [0.045, 0.46], [0.07, 0.7]], 7); }
    for (const q of [-5.8, 0, 5.8]) { b.box(wh, q, 2.55, 0.42, 2.7, 3.7, 0.1); b.box(wood, q, 2.4, 0.47, 2.3, 3.3, 0.08); for (const e of [-0.55, 0.55]) b.box(pane, q + e, 2.6, 0.52, 0.72, 2.2, 0.04); b.box(wh, q, 7.7, 0.42, 2.0, 3.9, 0.1); b.box(pane, q, 7.6, 0.47, 1.6, 3.5, 0.06); b.box(wh, q, 7.6, 0.51, 0.08, 3.5, 0.04); b.box(wh, q, 8.3, 0.51, 1.6, 0.08, 0.04); b.box(lamp(0xffd9a0, 2.4), q, top - 0.04, 2.0, 0.9, 0.05, 0.3); }
    // Steps with rails, columns, entablature and attic.
    for (let i = 0; i < 4; i++) b.box(stone(), 0, 0.08 + i * 0.2, (F + 2.2 + (3 - i) * 0.32) / 2, w + 0.6, 0.2, F + 2.2 + (3 - i) * 0.32); for (const s of [-1, 1]) { b.box(stone(), s * (w / 2 + 2.3), 0.4, F + 1.1, 4.2, 0.8, 2.2, { bevel: 0.03 }); for (const y of [1.15, 1.7]) b.box(dark, s * (w / 2 + 2.3), y, F + 2.1, 4.2, 0.06, 0.06); for (let k = 0; k < 4; k++) b.box(dark, s * (w / 2 + 0.3 + k * 1.33), 1.25, F + 2.1, 0.05, 0.94, 0.05); }
    for (const u of [-1, -0.335, 0.335, 1]) {
      const q = u * (w / 2 - 0.5), v = F + 0.95; b.box(stone(), q, 0.9, v, 1.75, 0.3, 1.75, { bevel: 0.04 }); b.lathe(wh, q, 1.05, v, [[R * 1.2, 0], [R * 1.2, 0.18], [R, 0.34], [R * 0.99, 4], [R * 0.84, top - 1.75], [R * 1.12, top - 1.45], [R * 1.2, top - 1.3]], 22); b.box(wh, q, top - 0.12, v, R * 2.7, 0.26, R * 2.7);
      for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8; b.tube(wh, [q + Math.cos(a) * R * 1.0, 1.45, v + Math.sin(a) * R * 1.0], [q + Math.cos(a) * R * 0.85, top - 0.75, v + Math.sin(a) * R * 0.85], 0.055, 4); }
    }
    const E = F + 1.9; b.box(wh, 0, top + 0.28, E / 2, w + 0.9, 0.56, E); b.box(yel, 0, top + 1.45, E / 2 - 0.1, w + 0.7, 1.8, E); b.box(wh, 0, top + 2.5, E / 2, w + 2.0, 0.36, E + 0.9, { bevel: 0.05 }); b.box(wh, 0, top + 2.2, E / 2, w + 1.3, 0.26, E + 0.4); b.box(yel, 0, top + 3.3, E / 2 - 0.4, w + 0.4, 1.3, E - 0.4); b.box(M('metal', 0x8b9399, { rough: 0.6, metal: 0.3, snow: 1 }), 0, top + 4.0, E / 2 - 0.4, w + 0.9, 0.12, E);
    for (const s of [-1, 1]) { const q = s * (w / 2 + (W - w) / 4 + 0.3); b.box(wh, q, top + 1.1, F / 2, (W - w) / 2, 0.5, F + 0.5); b.box(wh, q, H + 0.1, F / 2, (W - w) / 2 + 0.4, 0.3, F + 0.9, { bevel: 0.04 }); }
    // The stage rises behind the auditorium.
    const depth = Math.max(...xs) - x; if (depth > 30) { b.box(yel, 0, H + 1.2, -depth * 0.55, 21, 9, depth * 0.36); b.box(wh, 0, H + 5.8, -depth * 0.55, 21.8, 0.4, depth * 0.36 + 0.8, { bevel: 0.05 }); }
    // Frames with playbills.
    for (const s of [-1, 1]) for (const [k, u] of [16.2, 18.4, 20.6].entries()) { b.box(yel, s * u, 1.75, 4.6, 0.34, 2.9, 0.34); b.box(dark, s * u, 0.2, 4.6, 0.5, 0.42, 0.5); b.box(wh, s * u, 3.2, 4.6, 0.46, 0.22, 0.46); if (!k) { b.box(wh, s * 18.4, 3.48, 4.6, 5.3, 0.34, 0.6, { bevel: 0.04 }); b.box(dark, s * 18.4, 0.14, 4.6, 4.9, 0.28, 0.42); } }
  });
  for (const s of [-1, 1]) for (const [k, u] of [17.3, 19.5].entries()) c.add(poster(s > 0 ? 3 + k : k ? 5 : 1, 1.7, 2.35), x - 4.66, G + 1.75, z + s * u, face(1)); for (const s of [-1, 1]) c.solid(x - 5, z + s * 18.4 - 2.6, x - 4.2, z + s * 18.4 + 2.6, 3);
  c.solid(x - F, z - W / 2, x, z + W / 2, H); for (const u of [-1, -0.335, 0.335, 1]) c.solid(x - F - 1.7, z + u * (w / 2 - 0.5) - 0.8, x - F, z + u * (w / 2 - 0.5) + 0.8, 8);
  c.halo(x - 3, G + 8.4, z, 0xffc070, 9); c.add(textSign(14.6, 1.0, 'МОЛОДЁЖНЫЙ ТЕАТР АЛТАЯ', { bg: 'rgba(0,0,0,0)', fg: '#3d3122', glow: 0.9, align: 'center', font: DISPLAY }), x - F - 1.84, G + top + 1.45, z, face(1));
}

/** Red-brick cathedral with a broad ribbed blue dome and a tall belfry. */
function pokrovskyCathedral(c: StreetCtx) {
  const { b } = c, f = frame(c.find('cathedral').p), brick = M('brick', 0xa9583e, { rough: 0.9, snow: 0.5 }), br2 = M('brick', 0x8f4631, { rough: 0.9, snow: 0.5 }), green = M('metal', 0x2f9463, { rough: 0.6, metal: 0.1, snow: 0.3 }), blue = M('metal', 0x3f8fe6, { rough: 0.55, metal: 0.05, bump: 0.5, env: 0.7, snow: 0.16 }), wh = whitewash(), pane = roomGlass(0xffd9a0, 0.85);
  const X = f.x - 3, Z = f.z, ry = Math.PI / 4;
  b.at(X, G, Z, ry, () => {
    // Main cube: corner piers, a big arch with three windows on every side.
    b.box(M('stone', 0x8d8a86, { rough: 0.8 }), 0, 0.5, 0, 19, 1.0, 19); b.box(brick, 0, 6.5, 0, 17.6, 11, 17.6);
    for (const a of [0, 1, 2, 3]) b.at(0, 0, 0, a * PI2, () => {
      for (const q of [-7.7, 7.7]) { b.box(br2, q, 6.6, 8.9, 2.0, 11.4, 0.7); b.box(brick, q, 6.4, 9.3, 1.2, 9, 0.3); } b.shape(brick, [[-5.6, 0], ...archPts(-5.6, 5.6, 0, 4.6, 20), [5.6, 0]], 1.0, 0, 11.2, 8.3); for (const [r, d] of [[5.4, 0.5], [4.7, 0.3]] as const) { const p = archPts(-r, r, 8.4, 8.4 + r * 0.92, 18); for (let i = 0; i < 18; i++) b.tube(r > 5 ? green : i % 2 ? br2 : brick, [p[i][0], p[i][1], 9.0 + d], [p[i + 1][0], p[i + 1][1], 9.0 + d], 0.24, 6); }
      archWindow(c, 0, 4.2, 9.0, 1.7, 5.6, wh, pane); for (const q of [-2.6, 2.6]) archWindow(c, q, 4.2, 9.0, 1.4, 4.4, wh, pane); for (let q = -8.4; q <= 8.4; q += 0.7) b.box(br2, q, 11.7, 9.05, 0.34, 0.5, 0.4); b.box(brick, 0, 12.15, 8.92, 18.6, 0.4, 0.86);
      b.quad(green, [-9.4, 12.3, 9.4], [9.4, 12.3, 9.4], [5.4, 15.2, 5.4], [-5.4, 15.2, 5.4]);
    });
    // Drum with tall windows, dome, gilded top.
    b.cyl(brick, 0, 17.6, 0, 6.7, 6.7, 7.4, 32); for (const y of [14.6, 20.4, 21.2]) b.torus(br2, 0, y, 0, 6.8, 0.26, 40, { rx: PI2 }); for (const [y, r] of [[14.95, 7.05], [20.05, 6.95], [21.45, 7.2]] as const) b.cyl(blue, 0, y, 0, r, r, 0.12, 40); for (let k = 0; k < 60; k++) { const a = (k / 60) * 6.283; b.box(br2, Math.sin(a) * 6.85, 20.75, Math.cos(a) * 6.85, 0.3, 0.42, 0.3, { ry: a }); } for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; b.at(Math.sin(a) * 6.62, 15.6, Math.cos(a) * 6.62, a, () => { archWindow(c, 0, 0, 0.05, 1.25, 3.9, wh, pane); b.box(br2, 1.48, 2, 0.05, 0.42, 4.6, 0.4); }); }
    const tip = onion(c, blue, 0, 21.4, 0, 8.0, 0.82); for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2, p = [[0.86, 0], [0.99, 0.22], [1.02, 0.45], [0.97, 0.72], [0.82, 1.0], [0.57, 1.05]] as const; for (let i = 0; i < 5; i++) b.tube(blue, [Math.cos(a) * p[i][0] * 8, 21.4 + p[i][1] * 8, Math.sin(a) * p[i][0] * 8], [Math.cos(a) * p[i + 1][0] * 8, 21.4 + p[i + 1][1] * 8, Math.sin(a) * p[i + 1][0] * 8], 0.07, 4); } onion(c, gold(), 0, tip - 0.7, 0, 0.75); b.sphere(gold(), 0, tip - 0.1, 0, 0.62, 18); fretCross(c, 0, tip + 0.4, 0, 5.2); for (let k = 0; k < 4; k++) { const a = k * PI2 + 0.6; b.tube(darkSteel(), [0, tip + 4.2, 0], [Math.cos(a) * 5.6, 28.2, Math.sin(a) * 5.6], 0.018, 4); }
    // Apse, side chapels, refectory.
    b.cyl(brick, 0, 4.6, -9.5, 6, 6, 8.2, 24); b.cyl(green, 0, 9.9, -9.5, 6.5, 0.6, 2.4, 24); b.cyl(green, 0, 7.4, -9.5, 6.3, 6.1, 0.3, 24); for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * PI2 + Math.PI / 4, () => { b.shape(br2, [[-1.5, 0], [1.5, 0], ...archPts(-1.5, 1.5, 0.3, 1.8, 10).reverse()], 0.6, 0, 11.9, 11.5); const q = archPts(-1.6, 1.6, 12.2, 13.85, 10); for (let i = 0; i < 10; i++) b.tube(green, [q[i][0], q[i][1], 12.15], [q[i + 1][0], q[i + 1][1], 12.15], 0.1, 5); }); for (const a of [-0.8, 0, 0.8]) b.at(Math.sin(a) * -5.95, 2.8, -9.5 - Math.cos(a) * 5.95, Math.PI + a, () => archWindow(c, 0, 0, 0, 1.3, 3.8, wh, pane)); for (const s of [-1, 1]) { b.cyl(brick, s * 6.8, 13.9, 6.8, 0.9, 0.9, 1.8, 12); cross(c, s * 6.8, onion(c, blue, s * 6.8, 14.8, 6.8, 1.15), 6.8, 1.3); }
    b.box(brick, 0, 4.9, 14.5, 12.5, 8, 11); for (const s of [-1, 1]) { b.quad(green, ...((s > 0 ? [[6.8, 8.9, 20], [6.8, 8.9, 9], [0, 11.6, 9], [0, 11.6, 20]] : [[-6.8, 8.9, 9], [-6.8, 8.9, 20], [0, 11.6, 20], [0, 11.6, 9]]) as [V3, V3, V3, V3])); for (const q of [11.5, 14.5, 17.5]) b.at(s * 6.26, 2.8, q, s * PI2, () => archWindow(c, 0, 0, 0, 1.4, 3.8, wh, pane)); }
    // Belfry: four tiers narrowing upwards.
    const T = 23.2; b.box(brick, 0, 6.4, T, 8.4, 12.8, 8.4); for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(br2, s * 4.1, 6.4, T + q * 4.1, 1.1, 13, 1.1); b.shape(br2, [[-2.6, 0], ...archPts(-2.6, 2.6, 5.2, 7.8, 16), [2.6, 0]], 0.4, 0, 0.6, T + 4.2); archWindow(c, 0, 0.8, T + 4.6, 2.6, 4.6, wh, M('wood', 0x2f74c4, { rough: 0.5 }), 1); b.torus(wh, 0, 9.6, T + 4.3, 0.95, 0.14, 24); b.cyl(pane, 0, 9.6, T + 4.24, 0.9, 0.9, 0.06, 24, { rx: PI2 }); b.box(br2, 0, 12.9, T, 9.2, 0.5, 9.2);
    for (const [y, h, r] of [[13.1, 6.6, 3.7], [20, 6.4, 3.3], [26.7, 5.6, 2.9]] as const) { b.cyl(brick, 0, y + h / 2, T, r, r * 0.97, h, 8, { ry: Math.PI / 8 }); b.cyl(br2, 0, y + h, T, r + 0.5, r + 0.5, 0.42, 8, { ry: Math.PI / 8 }); b.cyl(blue, 0, y + h + 0.26, T, r + 0.62, r + 0.4, 0.14, 8, { ry: Math.PI / 8 }); b.cyl(br2, 0, y + 0.3, T, r + 0.35, r + 0.35, 0.4, 8, { ry: Math.PI / 8 }); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; b.at(Math.sin(a) * r * 0.925, y + 1.2, T + Math.cos(a) * r * 0.925, a, () => archWindow(c, 0, 0, 0, r * 0.38, h * 0.62, k % 2 ? br2 : wh, k % 2 ? brick : M(null, 0x14100e, { rough: 0.9 }), 0)); } }
    for (const y of [22.4, 28.6]) b.lathe(bronze(), 0, y, T, [[0.9, 0], [0.75, 0.2], [0.55, 0.9], [0.2, 1.2], [0, 1.25]], 16); const t2 = onion(c, blue, 0, 32.5, T, 3.3, 0.85); onion(c, gold(), 0, t2 - 0.3, T, 0.4); cross(c, 0, t2 + 0.4, T, 2.4);
  });
  const cs = Math.cos(ry), sn = Math.sin(ry), q = (u: number, v: number): P2 => [X + u * cs + v * sn, Z - u * sn + v * cs], foot = [q(-9.6, -16), q(-9.6, 9.6), q(-6.4, 9.6), q(-6.4, 19), q(-4.8, 19), q(-4.8, 28.2), q(4.8, 28.2), q(4.8, 19), q(6.4, 19), q(6.4, 9.6), q(9.6, 9.6), q(9.6, -16)]; c.world.prism(foot, G - 1, G + 30); washAround(c, foot, 0.95); c.halo(X + 14, G + 5, Z + 14, 0x8a5a2a, 16); bells(c, X, Z);
  // Brick piers and iron rails along the street.
  for (let z = -92; z < -34; z += 4) { if (!c.free(-33, z + 2, 1) && z > -80 && z < -60) continue; b.box(brick, -32.4, G + 1.1, z, 0.55, 2.2, 0.55); b.box(green, -32.4, G + 2.28, z, 0.72, 0.16, 0.72); b.box(brick, -32.4, G + 0.25, z + 2, 0.3, 0.5, 3.4); for (let k = 0; k < 9; k++) b.box(darkSteel(), -32.4, G + 1.15, z + 0.45 + k * 0.39, 0.03, 1.5, 0.03); b.box(darkSteel(), -32.4, G + 1.75, z + 2, 0.04, 0.05, 3.4); c.solid(-32.6, z - 0.3, -32.2, z + 4, 2); }
}

/** Znamensky church: red walls with white trim, gilded domes, belfry with a green tent roof. */
function znamenskyChurch(c: StreetCtx) {
  const { b } = c, f = frame(c.find('church').p), red = M('plaster', 0xc4452c, { rough: 0.8, snow: 0.6 }), wh = whitewash(), green = M('metal', 0x1f6b4a, { rough: 0.55, metal: 0.15, snow: 0.35 }), pane = roomGlass(0xffe0a8, 0.9);
  const piers = (w: number, h: number, z: number, n: number) => { for (let i = 0; i <= n; i++) { const x = -w / 2 + (w * i) / n; for (const d of [-0.22, 0.22]) b.box(wh, x + d, h / 2 + 0.6, z + 0.1, 0.2, h, 0.24); } b.box(wh, 0, h + 0.75, z + 0.16, w + 0.8, 0.5, 0.5, { bevel: 0.05 }); b.box(wh, 0, h * 0.44, z + 0.1, w, 0.18, 0.2); };
  b.at(f.x, G, f.z, 0.9, () => {
    b.box(stone(), 0, 0.3, 4, 16.4, 0.6, 39); b.box(red, 0, 5, -5, 15, 9, 15); b.box(red, 0, 4.2, 8, 12, 7.4, 12); b.box(red, 0, 9, 19, 7, 17, 7);
    for (const s of [0, 1, 2, 3]) b.at(0, 0, -5, s * PI2, () => { piers(15, 8.7, 7.5, 5); for (const x of [-4.5, 0, 4.5]) { archWindow(c, x, 1.7, 7.52, 1.5, 3.8, wh, pane); b.shape(wh, archPts(-1.7, 1.7, 0, 1.5, 12), 0.3, x, 9.5, 7.3); b.shape(red, archPts(-1.35, 1.35, 0, 1.2, 12), 0.1, x, 9.52, 7.6); } b.quad(green, [-8, 9.9, 8], [8, 9.9, 8], [3, 12.4, 3], [-3, 12.4, 3]); });
    for (const s of [-1, 1]) b.at(0, 0, 8, s * PI2, () => { piers(12, 7.1, 6, 4); for (const x of [-4, 0, 4]) archWindow(c, x, 1.6, 6.02, 1.3, 3.2, wh, pane); b.quad(green, [-6.4, 8, 6.5], [6.4, 8, 6.5], [6.4, 10.2, 0], [-6.4, 10.2, 0]); }); for (const x of [-4.2, 0, 4.2]) { b.cyl(red, x, 3.8, -12.8, 2.3, 2.3, 6.4, 18); b.cyl(green, x, 7.6, -12.8, 2.6, 0.3, 1.4, 18); archWindow(c, x, 2, -15.2, 0.9, 2.6, wh, pane, 0); }
    const drum = (x: number, z: number, r: number, y: number, h: number) => { b.cyl(red, x, y + h / 2, z, r, r, h, 20); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; b.at(x + Math.sin(a) * r, y + h * 0.18, z + Math.cos(a) * r, a, () => archWindow(c, 0, 0, 0, r * 0.36, h * 0.62, wh, pane, 0)); } b.torus(wh, x, y + h, z, r + 0.05, r * 0.09, 26, { rx: PI2 }); const t = onion(c, gold(), x, y + h, z, r * 1.24, 1.05); cross(c, x, t - r * 0.2, z, r * 1.25); };
    drum(0, -5, 2.9, 11.4, 6.2); for (const s of [-1, 1]) for (const q of [-1, 1]) drum(s * 5.2, -5 + q * 5.2, 1.15, 10.4, 3.2);
    // Belfry.
    for (const s of [0, 1, 2, 3]) b.at(0, 0, 19, s * PI2, () => { for (const [y, h] of [[0.6, 8], [9, 8.2]] as const) { for (const x of [-3.1, 3.1]) b.box(wh, x, y + h / 2, 3.55, 0.5, h, 0.25); b.box(wh, 0, y + h, 3.6, 7.9, 0.4, 0.6, { bevel: 0.05 }); } archWindow(c, 0, 1.2, 3.52, 2.2, 5, wh, s ? pane : M('wood', 0x5a3420, { rough: 0.5 })); archWindow(c, 0, 10.4, 3.52, 2.4, 5, wh, M(null, 0x17120f, { rough: 0.9 }), 0); archWindow(c, 0, 18.6, 2.82, 1.8, 3.8, wh, M(null, 0x17120f, { rough: 0.9 }), 0); }); b.box(red, 0, 20.6, 19, 5.6, 6, 5.6); b.box(wh, 0, 23.7, 19, 6.6, 0.45, 6.6, { bevel: 0.06 }); b.cyl(green, 0, 29.6, 19, 3.9, 0.35, 11.4, 8, { ry: Math.PI / 8 }); for (let k = 0; k < 4; k++) b.at(0, 0, 19, k * PI2, () => { b.box(wh, 0, 26.6, 2.75, 1.1, 1.8, 0.8); b.shape(green, [[-0.8, 0], [0.8, 0], [0, 0.8]], 0.9, 0, 27.5, 2.3); }); cross(c, 0, onion(c, gold(), 0, 35.1, 19, 0.6) - 0.1, 19, 2.6);
  }, 0.95);
  const cs = Math.cos(0.9), sn = Math.sin(0.9), q = (u: number, v: number): P2 => [f.x + u * cs + v * sn, f.z - u * sn + v * cs]; { const foot = [q(-8, -15), q(-8, 23), q(8, 23), q(8, -15)]; c.world.prism(foot, G - 1, G + 30); washAround(c, foot, 0.8); } c.halo(f.x + 12, G + 6, f.z + 10, 0x9a6a30, 18); bells(c, f.x, f.z);
}

/** Memorial of Glory: tall stele, the mother seeing her son off, curved walls with names, eternal flame. */
/** Signs of the zodiac as single strokes in a square of 14 by 14. */
const ZODIAC = ['M-4-2C-6-6-1-7 0 0V6M0 0C1-7 6-6 4-2', 'M-5-6C-4-2 4-2 5-6M3.6 2A3.6 3.6 0 1 1-3.6 2A3.6 3.6 0 1 1 3.6 2', 'M-5-6C-2-4.6 2-4.6 5-6M-5 6C-2 4.6 2 4.6 5 6M-2-5V5M2-5V5', 'M5-3C2-6-4-5-5-2A1.6 1.6 0 1 0-1.8-2A1.6 1.6 0 1 0-5-2M-5 3C-2 6 4 5 5 2A1.6 1.6 0 1 0 1.8 2A1.6 1.6 0 1 0 5 2', 'M-1.2 1A2 2 0 1 1-5.2 1A2 2 0 1 1-1.2 1C-3-5 2-8 3-4C3.6-1 1 2 1 4C1 6 4 6.4 5 4.4', 'M-6-5C-4.6-6-4-4-4-2V4M-4-3C-3-6-1-6-1-3V4M-1-3C0-6 2-6 2-3V3C2 5 4 6 6 6M2-2C5-5 7-1 1 6', 'M-6 5H6M-6 2H-2C-5-1-3-5.4 0-5.4C3-5.4 5-1 2 2H6', 'M-6-5C-4.6-6-4-4-4-2V4M-4-3C-3-6-1-6-1-3V4M-1-3C0-6 2-6 2-3V3C2 5 4 5.4 5.6 4L5.2 1.6M5.6 4L3.2 3.4', 'M-5 6L5-5H0M5-5V0M-4-1L2 5', 'M-6-5C-4-6-3-3-3 3C-3-4 0-6 1-4C2-1 0 4-2 6M1 0C2-2 5-2 5 1C5 4 1 4 1 1', 'M-6-1L-3.6-4L-1.4-1L1-4L3.4-1L6-4M-6 4L-3.6 1L-1.4 4L1 1L3.4 4L6 1', 'M-4-6C-1-2-1 2-4 6M4-6C1-2 1 2 4 6M-5 0H5'];
/** Zero kilometre of the roads of the region: a granite column with a stone vase from Kolyvan, round it a mosaic with a compass rose and the zodiac. */
function zeroKm(c: StreetCtx, x: number, z: number) {
  const { b } = c, gr = M('granite', 0x9b9994, { rough: 0.45, snow: 0.5 }), dark = M('granite', 0x5b4a44, { rough: 0.4, snow: 0.9 }), vase = M('jasper', 0x2f3a36, { rough: 0.16, env: 1.3, snow: 0.35 });
  b.cyl(dark, x, G + 0.16, z, 4.3, 4.3, 0.32, 48); b.cyl(gr, x, G + 0.05, z, 4.7, 4.7, 0.12, 48);
  const rose = panel(8.2, 8.2, 124, (g, W) => {
    const C = W / 2, k = W / 8.2, r = rng(8), star = (n: number, R: number, q: number, off: number, a: string, e: string) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const t = off + (i / n) * 6.2832, u = t + (s * Math.PI) / n; g.fillStyle = s < 0 ? a : e; g.beginPath(); g.moveTo(C, C); g.lineTo(C + Math.sin(t) * R * k, C - Math.cos(t) * R * k); g.lineTo(C + Math.sin(u) * q * k, C - Math.cos(u) * q * k); g.fill(); } }, ring = (R: number, w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); g.arc(C, C, R * k, 0, 7); g.stroke(); };
    g.fillStyle = '#b9aa94'; g.beginPath(); g.arc(C, C, 4.05 * k, 0, 7); g.fill(); ring(3.35, 1.1, '#5d7469'); ring(3.95, 0.14, '#6e3a30'); ring(2.78, 0.1, '#6e3a30'); star(8, 2.7, 0.75, Math.PI / 8, '#8a7a66', '#a99a84'); star(4, 2.7, 0.7, Math.PI / 4, '#7c4a3c', '#a5695a'); star(4, 2.74, 0.8, 0, '#2f3f3a', '#6d8078');
    ZODIAC.forEach((p, i) => { const a = (i / 12) * 6.2832 + 0.26; g.save(); g.translate(C + Math.sin(a) * 3.35 * k, C - Math.cos(a) * 3.35 * k); g.rotate(a); g.scale(0.058 * k, 0.058 * k); g.strokeStyle = '#ecdfc4'; g.lineWidth = 1.5; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(p)); g.restore(); const e = a + 0.2618; g.strokeStyle = '#d8c9ac'; g.lineWidth = 0.03 * k; g.beginPath(); g.moveTo(C + Math.sin(e) * 2.84 * k, C - Math.cos(e) * 2.84 * k); g.lineTo(C + Math.sin(e) * 3.86 * k, C - Math.cos(e) * 3.86 * k); g.stroke(); });
    // Small stones, then what is left of the snow after the broom.
    g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(20,18,15,0.13)' : 'rgba(255,250,240,0.12)'; g.fillRect(r() * W, r() * W, 5 + r() * 5, 5 + r() * 5); } for (let i = 0; i < 26000; i++) { const a = r() * 6.3, wide = 0.35 + 0.65 * Math.max(0, Math.sin(a * 2 + 0.6) * 0.6 + Math.sin(a * 5 + 2) * 0.3), d = 4.2 - r() ** 2.2 * 1.9 * wide, q = (0.006 + r() * 0.022) * k; g.fillStyle = `rgba(${225 + r() * 24},${233 + r() * 18},246,${0.5 + r() * 0.5})`; g.beginPath(); g.ellipse(C + Math.cos(a) * d * k, C + Math.sin(a) * d * k, q * 1.5, q, r() * 3, 0, 7); g.fill(); }
  }, { alpha: true, rough: 0.5 }); rose.rotation.x = -PI2; rose.receiveShadow = true; rose.position.set(x, G + 0.334, z); c.g.add(rose);
  b.box(dark, x, G + 0.56, z, 1.7, 0.5, 1.7, { bevel: 0.03 }); b.lathe(gr, x, G + 0.8, z, [[0.72, 0], [0.74, 0.1], [0.66, 0.2], [0.5, 0.26], [0.52, 0.34], [0.42, 0.42], [0.41, 1.4], [0.35, 3.85], [0.39, 3.9], [0.36, 3.97], [0.44, 4.08], [0.55, 4.14], [0.55, 4.26], [0, 4.27]], 28);
  b.lathe(vase, x, G + 5.05, z, [[0.33, 0], [0.33, 0.1], [0.24, 0.17], [0.11, 0.32], [0.2, 0.42], [0.12, 0.5], [0.22, 0.6], [0.36, 0.8], [0.38, 0.94], [0.29, 1.12], [0.28, 1.24], [0.36, 1.45], [0.49, 1.66], [0.51, 1.73], [0.45, 1.77], [0.3, 1.82], [0.12, 1.9], [0.1, 1.95], [0.12, 2.04], [0, 2.14]], 28);
  c.add(textSign(1.4, 0.36, 'НУЛЕВОЙ КИЛОМЕТР', { bg: '#23211f', fg: '#e2c78c', align: 'center', sub: 'автомобильных дорог Алтайского края' }), x - 0.865, G + 0.58, z, face(1)); c.solid(x - 0.9, z - 0.9, x + 0.9, z + 0.9, 5); c.world.floor(x - 3.1, z - 3.1, x + 3.1, z + 3.1, G + 0.32); c.world.floor(x - 4.1, z - 1.6, x + 4.1, z + 1.6, G + 0.32); c.world.floor(x - 1.6, z - 4.1, x + 1.6, z + 4.1, G + 0.32);
  for (const [u, v] of [[-3.7, -3.7], [3.7, 3.7]]) c.ground.lamp(x + u * 0.6, z + v * 0.6, 4, 0.16, [1, 0.8, 0.55]);
}

function gloryMemorial(c: StreetCtx, X: number, Z: number) {
  const { b } = c, dark = M('metal', 0x3a3a38, { rough: 0.6, metal: 0.5, snow: 0.25 }), conc = M('concrete', 0x8f8d88, { rough: 0.9, snow: 0.7 }), pink = M('paving', 0xcfa9a0, { rough: 0.8, snow: 0.16 }), br = M('metal', 0x39423e, { rough: 0.5, metal: 0.7, snow: 0.4 });
  c.pave(X - 32, Z - 30, X + 30, Z + 30); c.pave(X + 30, Z - 7, X + 42, Z + 7); b.floor(pink, X + 8, Z - 4.5, X + 41, Z + 4.5, G + 0.006); b.floor(pink, X + 7, Z - 11, X + 15, Z + 11, G + 0.005); for (let i = 0; i < 3; i++) b.box(stone(), X, G + 0.12 + i * 0.22, Z, 17 - i * 2.4, 0.24, 11 - i * 1.6);
  b.shape(conc, [[-2.1, 0], [2.1, 0], [2.6, 27], [-2.0, 25.6]], 1.5, X - 1.5, G + 0.7, Z - 0.75, { ry: PI2 }); for (const e of [-1, 1]) for (let k = 0; k < 30; k++) for (let i = 0; i < 3; i++) b.box(dark, X - 0.75 + e * 0.78, G + 2 + k * 0.82, Z + (i - 1) * 1.25 + 0.12 * Math.sin(k * 1.7), 0.12 + 0.1 * Math.abs(Math.sin(k * 2.3 + i)), 0.76, 1.18, { bevel: 0.02 });
  b.box(stone(), X + 4.4, G + 1.5, Z + 1.2, 2.6, 1.9, 3.2, { bevel: 0.08 }); statue(c, 's-guard', X + 4.4, G + 2.45, Z + 0.55, 5.2, br, PI2, { pace: 0.9, phase: 0.06, worn: [Opt.Hat] }); statue(c, 'w-shawl', X + 4.2, G + 2.45, Z + 2.15, 4.4, br, PI2 - 0.5, { up: 1.2 }); c.solid(X - 8, Z - 5.5, X + 8, Z + 5.5, 1);
  // Walls of names on an arc, with niches of light.
  for (let k = 0; k < 9; k++) { const a = Math.PI + (k - 4) * 0.2, R = 27, x = X + Math.cos(a) * R, z = Z + Math.sin(a) * R, h = 4.2 - (k % 2) * 0.35; b.at(x, G, z, -a - PI2, () => { b.box(conc, 0, h / 2, 0, 5.3, h, 0.7); b.box(dark, 0, h / 2 + 0.1, 0.38, 4.9, h - 0.5, 0.1); for (let i = 0; i < 9; i++) b.box(M('metal', 0x6d675c, { rough: 0.5, metal: 0.6 }), 0, 0.7 + i * 0.36, 0.44, 4.4, 0.1, 0.03); }); const s = Math.abs(Math.sin(a)) * 2.7 + 0.4, w = Math.abs(Math.cos(a)) * 0.5 + Math.abs(Math.sin(a)) * 2.5 + 0.3; c.solid(x - w, z - Math.max(s, 2.6 * Math.abs(Math.cos(a))), x + w, z + Math.max(s, 2.6 * Math.abs(Math.cos(a))), 4); }
  const fx = X + 11, st: P2[] = Array.from({ length: 10 }, (_, i) => { const a = PI2 + (i * Math.PI) / 5, q = i % 2 ? 0.45 : 1.1; return [Math.cos(a) * q, Math.sin(a) * q]; }); b.box(M('stone', 0x4a2f2c, { rough: 0.35 }), fx, G + 0.25, Z, 3, 0.5, 3, { bevel: 0.05 }); b.shape(bronze(), st, 0.2, fx, G + 0.52, Z, { rx: -PI2 });
  flame(c, fx, G + 0.7, Z, 1.5); c.halo(fx, G + 1.3, Z, 0xff8a30, 4); c.ground.lamp(fx, Z, 6, 0.5, [1, 0.5, 0.2]); c.solid(fx - 1.5, Z - 1.5, fx + 1.5, Z + 1.5, 0.6); c.wash(X + 3.4, Z - 3.4, X + 3.4, Z + 3.4, 1);
}

/** T-34 on a sloping plinth behind a low fence of rings. */
function tank(c: StreetCtx, X: number, Z: number) {
  const { b } = c, gr = M('metal', 0x5d6f45, { rough: 0.65, metal: 0.1, snow: 0.6 }), tr = M('ribbed', 0x2b2d2a, { rough: 0.8, metal: 0.4 });
  b.shape(M('concrete', 0xa9a6a0, { snow: 0.8 }), [[-5, 0], [5, 0], [4.4, 1.9], [-4.4, 1.2]], 4.4, X, G, Z - 2.2); b.at(X, G + 1.62, Z, PI2, () => {
    for (const s of [-1, 1]) { b.shape(tr, [[-2.9, 0.35], [-2.5, 0], [2.4, 0], [3.0, 0.5], [2.8, 0.9], [-2.8, 0.9]], 0.5, s * 1.25 - 0.25, 0, 0, { ry: PI2 }); for (let k = 0; k < 5; k++) b.cyl(gr, s * 1.52, 0.42, -2 + k * 1.02, 0.4, 0.4, 0.1, 18, { rz: PI2 }); }
    b.shape(gr, [[-3.0, 0.5], [-2.6, 1.3], [1.7, 1.3], [3.0, 0.55], [2.6, 0.35], [-2.8, 0.35]], 2.0, -1.0, 0, 0, { ry: PI2 }); b.cyl(gr, 0, 1.68, -0.2, 1.15, 0.85, 0.8, 12); b.cyl(gr, 0.3, 2.18, -0.5, 0.32, 0.32, 0.25, 14); b.tube(gr, [0, 1.75, 0.7], [0, 2.1, 4.4], 0.085, 10); b.box(gr, 0, 1.72, 0.95, 0.6, 0.5, 0.5, { bevel: 0.1 }); for (const s of [-1, 1]) b.cyl(gr, s * 1.45, 1.05, -2.2, 0.2, 0.2, 0.9, 12, { rx: PI2 });
  }); c.solid(X - 5, Z - 2.4, X + 5, Z + 2.4, 3); for (const z of [Z - 5, Z + 5]) { for (const y of [0.22, 0.88]) b.box(darkSteel(), X, G + y, z, 17, 0.05, 0.05); for (let x = X - 8; x <= X + 8; x += 1.0) { b.torus(darkSteel(), x, G + 0.55, z, 0.3, 0.03, 18); b.box(darkSteel(), x + 0.5, G + 0.5, z, 0.05, 1.0, 0.05); } c.solid(X - 8.5, z - 0.1, X + 8.5, z + 0.1, 1); }
  // Red star on the turret and the year on the plinth.
  const star: P2[] = Array.from({ length: 10 }, (_, i) => { const a = PI2 + (i * Math.PI) / 5, q = i % 2 ? 0.12 : 0.3; return [Math.cos(a) * q, Math.sin(a) * q]; }); for (const s of [-1, 1]) b.shape(M(null, 0xc8261d, { rough: 0.5 }), star, 0.02, X - 0.2, G + 3.3, Z + s * 1.02 - (s < 0 ? 0.02 : 0), { ry: s > 0 ? 0 : Math.PI });
}

/** Government house: long white front with red panels between pilasters, coat of arms and flag. */
function government(c: StreetCtx, X: number, Z: number, W: number) {
  const { b } = c, wh = M('plaster', 0xe6ebf0, { rough: 0.75, snow: 0.9 }), red = M('plaster', 0xb8443a, { rough: 0.7 }), pane = roomGlass(0xffdca8, 0.8), dk = roomGlass(0x8a6a44, 0.12);
  b.at(X, G, Z, face(-1), () => {
    b.box(wh, 0, 10, -9, W, 20, 18); b.box(stone(), 0, 0.9, -8.8, W + 0.8, 1.8, 18.8); const n = Math.round(W / 3.3); for (let i = 0; i <= n; i++) b.box(wh, -W / 2 + (W * i) / n, 10.6, 0.25, 0.95, 17, 0.6);
    for (let i = 0; i < n; i++) { const x = -W / 2 + (W * (i + 0.5)) / n; for (let f = 0; f < 5; f++) { const y = 3.6 + f * 3.45; b.box(c.r() < 0.5 ? pane : dk, x, y, 0.06, 1.5, 1.9, 0.1); b.box(wh, x, y, 0.12, 0.07, 1.9, 0.05); if (f < 4) b.box(red, x, y + 1.72, 0.05, 2.2, 1.35, 0.1); } }
    b.box(wh, 0, 19.7, 0.1, W + 1.6, 0.9, 1.6, { bevel: 0.1 }); b.box(wh, 0, 20.8, -8.8, W + 0.6, 1.4, 18); for (let i = -30; i <= 30; i++) b.box(wh, (i * W) / 62, 21.4, 0.1, 0.5, 1.0, 0.3);
    b.box(wh, 0, 23, -1.2, 9, 3.4, 2.4, { bevel: 0.1 }); b.cyl(wh, 0, 24.6, -1.2, 2.6, 2.6, 2.3, 30, { rx: PI2 }); b.cyl(gold(), 0, 24.6, 0.02, 1.7, 1.7, 0.16, 28, { rx: PI2 }); b.cyl(M(null, 0x2a5fa8, { rough: 0.4 }), 0, 24.8, 0.12, 1.1, 1.1, 0.1, 24, { rx: PI2 }); b.cyl(steel(), 0, 31, -1.2, 0.1, 0.06, 10, 8); ['#f4f5f6', '#1d4fa8', '#d12a24'].forEach((q, i) => b.box(M(null, q, { rough: 0.8, double: true }), 1.6, 35 - i * 0.7, -1.2, 3.1, 0.7, 0.05));
    b.box(stone(), 0, 0.4, 3, 24, 0.8, 6); for (let i = 0; i < 6; i++) b.cyl(wh, (i - 2.5) * 3.6, 4.2, 4.6, 0.45, 0.42, 6.8, 18); b.box(wh, 0, 8, 2.8, 21, 1.0, 5.6, { bevel: 0.06 }); for (const x of [-4, 0, 4]) b.box(M('wood', 0x5a3420, { rough: 0.5 }), x, 2.4, 0.16, 2.2, 3.4, 0.12);
  }); c.solid(X - 18, Z - W / 2, X + 6, Z + W / 2, 20); c.wash(X + 1, Z - W / 2, X + 1, Z + W / 2, 0.62);
}

const YARD: StreetPlan['yard'] = ['bare', 'bare', 'poplar', 'birch', 'spruce'];
const L = (style: Look['style'], color: string, o: Partial<Look> = {}): Look => ({ style, color, ...o });
const PINK = L('stalin', '#d99a88', { roof: 'hip', balconies: 'iron' }), YELLOW = L('stalin', '#e0c488', { roof: 'hip', balconies: 'iron' }), ORANGE = L('stalin', '#dd9058', { roof: 'hip', balconies: 'iron' }), GREY = L('stalin', '#a09a8e', { roof: 'hip', balconies: 'iron' }), RED = L('brick', '#a4523c', { roof: 'hip', fh: 3.1 });

/** Tram depot No. 1: brick shed with arched gates that open to the avenue, tracks and trams. */
function tramDepot(c: StreetCtx, X: number, Z: number) {
  const { b } = c, br = M('brick', 0xa9553f, { rough: 0.9, snow: 0.3 }), pale = M('stone', 0xe2d6bf, { rough: 0.7, snow: 0.7 }), N = 4, P = 8.4, W = N * P + 3, D = 26, H = 7.4, iron = M('metal', 0x3c4a44, { rough: 0.6, metal: 0.4 }), dark = M(null, 0x1b1714, { rough: 0.95 });
  b.at(X, G, Z, -PI2, () => { // local +z looks at the avenue
    const gates = Array.from({ length: N }, (_, i) => (i - (N - 1) / 2) * P), arc = (x: number): P2[] => [[x - 2.6, 0.004], ...archPts(x - 2.6, x + 2.6, 3.7, 5.3, 16), [x + 2.6, 0.004]];
    b.shape(br, [[-W / 2, -0.2], [W / 2, -0.2], [W / 2, H], [W * 0.2, H], [W * 0.16, H + 2.6], [-W * 0.16, H + 2.6], [-W * 0.2, H], [-W / 2, H]], 0.6, 0, 0, -0.6, {}, gates.map(arc));
    for (const s of [-1, 1]) b.box(br, s * (W / 2 - 0.3), H / 2, -D / 2, 0.6, H, D); b.box(br, 0, H / 2, -D, W, H, 0.6); b.box(M('snow', 0xf1f5fa, { rough: 0.9 }), 0, H - 0.35, -D / 2, W - 0.4, 0.3, D - 0.6); b.box(dark, 0, H - 0.8, -D / 2, W - 1.2, 0.2, D - 1); b.floor(M('concrete', 0x6f7274, { rough: 0.9 }), -W / 2, -D, W / 2, 0, 0.02);
    for (let i = 0; i <= N; i++) { const x = (i - N / 2) * P; b.box(br, x, H / 2 + 0.2, 0.12, 0.9, H + 0.4, 0.35); b.box(pale, x, H + 0.5, 0.12, 1.15, 0.24, 0.6, { bevel: 0.04 }); b.box(pale, x, 0.25, 0.14, 1.05, 0.7, 0.5, { bevel: 0.03 }); } b.box(pale, 0, H - 0.1, 0.08, W + 0.1, 0.3, 0.34, { bevel: 0.03 }); b.box(pale, 0, H + 2.7, -0.3, W * 0.32 + 0.6, 0.24, 1.0, { bevel: 0.04 });
    gates.forEach((x, i) => {
      const a = archPts(x - 2.7, x + 2.7, 3.7, 5.42, 14); for (let k = 0; k < 14; k++) b.tube(pale, [a[k][0], a[k][1], 0.04], [a[k + 1][0], a[k + 1][1], 0.04], 0.12, 6); b.box(pale, x, 5.6, 0.12, 0.5, 0.62, 0.3, { bevel: 0.03 }); b.box(lamp(0xffd9a0, 2.4), x, 4.9, -4, 0.3, 0.08, 2.6); b.box(lamp(0xffd9a0, 2), x, 5.9, -14, 0.3, 0.08, 6); for (const [y, q] of [[4.92, -5], [4.92, -3], [5.92, -16.5], [5.92, -11.5]]) b.tube(iron, [x, y, q], [x, H - 0.85, q], 0.015, 5);
      for (const s of [-1, 1]) { b.box(iron, x + s * 2.62, 1.95, 1.25, 0.1, 3.8, 2.4); for (const y of [0.7, 1.95, 3.3]) b.box(iron, x + s * 2.56, y, 1.25, 0.06, 0.12, 2.3); b.tube(steel(), [x + s * 0.76, 0.045, -D + 2], [x + s * 0.76, 0.045, 9], 0.045, 5); } if (i !== 1) c.car(X + [9.6, 0, 11.4, 5.2][i], Z + x, -PI2, { model: 'tram', y: 0.05, snow: 0, color: i === 2 ? 0x2f6fa8 : 0xc4202a });
    });
  });
  // Walls between the gates; the whole shed is closed for walking.
  c.solid(X - 0.4, Z - W / 2, X + D, Z + W / 2, H); letters(c, 'ТРАМВАЙНОЕ ДЕПО № 1', X - 0.05, G + H + 0.95, Z, W * 0.3, 1.0, -PI2, '#ffd9a0', 1.6); c.add(clockFace(1.3, '#f6efdf', '#2a2622'), X - 0.06, G + H + 1.95, Z, -PI2);
  for (let i = 0; i < N; i++) c.halo(X - 1, G + 4.6, Z + (i - (N - 1) / 2) * P, 0xffb060, 6); c.claim(X - 12, Z - W / 2 - 2, X + D + 2, Z + W / 2 + 2); c.pave(X - 12, Z - W / 2, X, Z + W / 2);
}
export const PLANS: Record<StationId, StreetPlan> = {
  rechnoy: {
    lanes: { n: 2, w: 3.6 }, lamps: 'globes', bus: 'Речной вокзал', cars: 10, trees: 'bare', yard: YARD, shops: SHOPS, spawn: [-40, -112, -116, -156], own: ['church', 'chapel', 'terminal', 'hallA', 'hallB'], roadEnd: 96, limit: [92, 92], looks: { brick: RED },
    build(c) {
      const { b, r } = c; znamenskyChurch(c); c.ground.stroke([[-30, -108], [-52, -118], [-74, -136], [-95, -148]], 2.6, [0.05, 0.95, 0.16]); c.ground.stroke([[-30, -128], [-52, -127], [-74, -136]], 1.5, [0.02, 0.8, 0.1]);
      // Small chapel by the road.
      const q = frame(c.find('chapel').p), wh = whitewash(); b.at(q.x, G, q.z, q.ry, () => { b.cyl(wh, 0, 2.6, 0, 2.4, 2.4, 5.2, 8); for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * PI2, () => archWindow(c, 0, 0.7, 2.24, 1.2, 3, M('stone', 0xb9a88a), k ? roomGlass(0xffd49a, 1) : M('wood', 0x5a3420))); b.cyl(M('metal', 0x2f7a5a, { snow: 0.6 }), 0, 6, 0, 2.9, 0.7, 1.8, 8); cross(c, 0, onion(c, gold(), 0, 6.9, 0, 0.75), 0, 1.4); }); c.solid(q.x - 2.4, q.z - 2.4, q.x + 2.4, q.z + 2.4, 5);
      riverTerminal(c);
      // The frozen Ob, moored ships and the road bridge.
      const ice2 = M('snow', 0xdde8f2, { rough: 0.6 }); b.floor(ice2, -430, 112, 430, 440, G - 0.02); b.span(M('concrete', 0xa3a5a6, { snow: 0.8 }), -120, G - 1, 106, 260, G + 0.7, 108); for (let i = 0; i < 40; i++) b.at(-180 + r() * 420, G + 0.005, 124 + r() * 150, r() * 3, () => b.floor(M(null, 0x8fb0c6, { rough: 0.12, env: 1.4 }), -8 * r() - 2, -2, 8 * r() + 2, 2, 0));
      for (const [x, z, col] of [[36, 122, 0x2a6a52], [78, 126, 0x1f4166]] as const) b.at(x, G - 0.4, z, PI2, () => { const hull: P2[] = [[3.4, 2.6], [3.0, 0.2], [-3.0, 0.2], [-3.4, 2.6]], bow: P2[] = [[0.1, 3.4], [0.08, 0.2], [-0.08, 0.2], [-0.1, 3.4]], hm = M(null, col, { rough: 0.4 }), wm = M(null, 0xf0f3f4, { rough: 0.4, snow: 0.9 }); b.sweep(hm, hull, -15, 9); b.sweep(hm, hull, 9, 16, { pts1: bow }); b.floor(M('snow', 0xffffff), -3.3, -15, 3.3, 10, 2.55); b.box(wm, 0, 3.9, -3, 5.2, 2.6, 20); b.box(wm, 0, 6.1, 1, 4.2, 2.0, 8, { bevel: 0.1 }); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) b.box(roomGlass(0xffd49a, 1), s * 2.62, 4.1, -11 + k * 2.7, 0.04, 0.9, 1.2); b.cyl(M(null, 0xc8352a, { snow: 0.6 }), 0, 8, -4, 0.7, 0.6, 2, 16); });
      for (const [x, z] of [[-24, 121], [-14, 127], [2, 118.5], [11, 132], [24, 146], [-38, 139]] as const) angler(c, x, z, r() * 6.28, true);
      const conc = M('concrete', 0xb3b2ac, { rough: 0.85, snow: 0.7 }), gird = M('metal', 0x2f5a66, { rough: 0.5, metal: 0.5 }); b.at(-150, G, 60, 0.38, () => { b.box(gird, 0, 11.4, 160, 13, 3, 420); b.box(conc, 0, 13.1, 160, 17, 0.5, 420); for (const s of [-1, 1]) { b.box(steel(), s * 8.2, 14.0, 160, 0.08, 0.1, 420); for (let z = -40; z < 360; z += 26) { b.cyl(steel(), s * 8, 17.5, z, 0.12, 0.08, 9, 6); c.halo(-150 + Math.sin(0.38) * z, G + 22, 60 + Math.cos(0.38) * z, 0xffc070, 3); } } for (const z of [0, 62, 124, 186, 248, 310]) for (const x of [-4, 0, 4]) b.cyl(conc, x, 4.6, z, 1.6, 1.6, 11, 14); });
      // Nagorny park: the terraced hill with the city's name.
      const hill = M('snow', 0xf0f4f9, { rough: 0.9 }); b.at(-235, 0, 70, -0.35, () => { const prof = (z: number): P2[] => { const k = Math.max(0, Math.min(1, Math.min((z + 230) / 110, (130 - z) / 80))), s = k * k * (3 - 2 * k), w = 1 + 0.06 * Math.sin(z * 0.07) + 0.04 * Math.sin(z * 0.19); return ([[-130, 30], [-50, 33], [-34, 28], [-28, 27.4], [-8, 18], [-2, 17.4], [18, 8], [24, 7.4], [44, 0]] as P2[]).map(([x, y]): P2 => [x * w, G - 0.25 + y * s]); }; for (let z = -230; z < 130; z += 10) b.sweep(hill, prof(z), z, z + 10, { flip: true, smooth: true, pts1: prof(z + 10) }); for (let i = 0; i < 26; i++) b.box(stone(), 20 - i * 2.05, G + 8.6 + i * 0.94, -30, 2.2, 0.5, 5); }); letters(c, 'БАРНАУЛ', -258, G + 36, 62, 62, 9.5, PI2 - 0.35, '#fff4e6', 1.7);
      // Turquoise towers downstream.
      for (const [x, z, h] of [[210, 160, 64], [236, 168, 52], [262, 160, 58]] as const) { b.box(facade('glass', '#4d7488'), x, G + h / 2, z, 20, h, 18); b.cyl(M(null, 0x2fa8a8, { rough: 0.3, glow: 0.2 }), x - 10, G + h * 0.45, z - 6, 7, 5, h * 0.9, 20); b.box(whitewash(), x + 6, G + h / 2 - 3, z - 2, 9, h - 6, 19); }
      for (const z of [-90, -60, -30]) c.tree('spruce', -40, z, 1); plazaLamps(c, [[-37, -120], [-37, -96], [37, -96], [37, -30]]); flags(c, 38, -76, 3);
    },
  },

  demidovskaya: {
    lanes: { mid: -4.9, n: 2 }, festive: 'flake', bus: 'Старый базар', cars: 12, trees: 'bare', yard: ['spruce', 'bare', 'birch', 'spruce'], shops: ['Чайная', 'Букинист', ...SHOPS], spawn: [-31.5, -52, -58, -71], kiosk: [-34, -110], own: ['market', 'hospital', 'rotunda'], limit: [80, 60], yardTrees: 150, looks: { brick: [L('classic', '#c97a6a', { roof: 'hip' }), RED], izba: undefined, stalin: YELLOW },
    build(c) {
      const { b } = c, gr = M('stone', 0xb3aca2, { rough: 0.75, snow: 0.6 }), X = -50, Z = -70, wh = whitewash();
      // Demidov pillar: granite blocks, bronze profile, five balls under the shaft.
      c.pave(X - 16, Z - 20, X + 16, Z + 20); for (const [y, w, h] of [[0.15, 7.6, 0.3], [0.45, 6.4, 0.3], [0.9, 4.6, 0.7], [2.9, 3.3, 3.4], [4.75, 3.9, 0.4]] as const) b.box(gr, X, G + y, Z, w, h, w, { bevel: 0.05 }); for (const s of [-1, 1]) for (const q of [-1, 1]) b.sphere(bronze(), X + s * 1.1, G + 5.2, Z + q * 1.1, 0.27, 12);
      b.cyl(gr, X, G + 10.6, Z, 1.72, 1.05, 10.3, 4, { ry: Math.PI / 4 }); b.cyl(gr, X, G + 16.3, Z, 1.05, 0.02, 1.2, 4, { ry: Math.PI / 4 }); for (let k = 0; k < 9; k++) b.box(M('stone', 0x857f77), X, G + 6.4 + k * 1.05, Z, 2.36 - k * 0.1, 0.04, 2.36 - k * 0.1); b.box(bronze(), X + 1.68, G + 2.9, Z, 0.06, 1.7, 1.5, { bevel: 0.02 }); b.sphere(bronze(), X + 1.72, G + 3.0, Z, 0.42, 14, 1.3); c.solid(X - 3.8, Z - 3.8, X + 3.8, Z + 3.8, 5);
      // Factory hospital: ochre with an eight-column portico.
      const h = c.find('hospital'), hx = Math.max(...h.p.map((p) => p[0])), hz = frame(h.p).z, och = M('plaster', 0xd99a26, { rough: 0.85, snow: 0.7 }); raise(c, h, { style: 'classic', color: '#d99a26', roof: 'hip', roofColor: 0x7d8488, fh: 4.4, base: 0x6a2f2a, trim: 0xf6f2e8 }, true); b.at(hx - 0.6, G, hz, face(-1), () => { portico(c, 17, 8.2, 8, { depth: 3.4, gable: 3.4, wall: och, r: 0.5 }); }); c.solid(hx - 0.5, hz - 9.5, hx + 4.4, hz + 9.5, 9);
      // Market house on the other side.
      const m = c.find('market'), mx = Math.min(...m.p.map((p) => p[0])), mz = frame(m.p).z + 6, cr = M('plaster', 0xe4c27a, { rough: 0.85, snow: 0.7 }); raise(c, m, { style: 'classic', color: '#e4c27a', roof: 'hip', roofColor: 0x7d8488, fh: 4.1, trim: 0xf6f2e8 }, true); b.at(mx + 0.3, G, mz, face(1), () => { const y = portico(c, 13, 7.4, 6, { depth: 3.6, gable: 3.3, wall: cr, r: 0.5 }); b.cyl(M(null, 0xf07a1e, { rough: 0.4, glow: 0.5 }), 0, y + 1.6, 3.75, 0.62, 0.62, 0.12, 20, { rx: PI2 }); for (let k = 0; k < 12; k++) b.box(M(null, 0xf07a1e, { rough: 0.4, glow: 0.5 }), Math.cos(k * 0.524) * 0.86, y + 1.6 + Math.sin(k * 0.524) * 0.86, 3.75, 0.34, 0.12, 0.1, { rz: k * 0.524 }); }); c.solid(mx - 3.8, mz - 7.2, mx + 0.4, mz + 7.2, 9);
      c.add(textSign(8.4, 1.0, 'МАРИЯ-РА', { bg: 'rgba(0,0,0,0)', fg: '#ffc92e', glow: 1.9, align: 'center', font: DISPLAY }), mx - 3.6, G + 8.9, mz, face(1)); ([['Аптека', -20, '#1f8a4c'], ['Чай и мёд', -13.5, '#d9372c'], ['Хозтовары', 19, '#1d6fd1']] as const).forEach(([t, o, col]) => { const wx = wallX(m.p, mz + o); b.box(M(null, col, { rough: 0.5, glow: 0.4 }), wx - 0.2, G + 4.6, mz + o, 0.16, 0.7, 4.6); const s = textSign(4.4, 0.6, t, { bg: 'rgba(0,0,0,0)', fg: '#fff', glow: 1.6, align: 'center' }); c.add(s, wx - 0.3, G + 4.6, mz + o, face(1)); }); parking(c, 36.2, -100, -34, PI2, 0.6);
      // Rotunda of St Demetrius.
      const o = frame(c.find('rotunda').p), cream = M('plaster', 0xeee6d2, { rough: 0.85, snow: 0.7 }); b.cyl(cream, o.x, G + 5.2, o.z, 11.5, 11.5, 10.4, 40); b.cyl(wh, o.x, G + 10.6, o.z, 12.2, 12.2, 0.7, 40); b.lathe(M('metal', 0x6f8a80, { rough: 0.6, snow: 0.8 }), o.x, G + 10.9, o.z, [[11.8, 0], [10.6, 2.2], [7.6, 4.4], [3.8, 5.7], [2.0, 6.0]], 40); b.cyl(cream, o.x, G + 18, o.z, 2, 2, 2.8, 16); cross(c, o.x, onion(c, gold(), o.x, G + 19.4, o.z, 1.7), o.z, 2.2); c.solid(o.x - 9, o.z - 9, o.x + 9, o.z + 9, 10);
      for (const z of [-106, -96, -40, -30]) for (const x of [-40, -52, -64]) c.tree('spruce', x, z, 0.8 + c.r() * 0.35); hedge(c, -34.6, -66, -33.8, -30); hedge(c, -66, -98, -40, -97.2); hedge(c, -66, -44, -40, -43.2); plazaLamps(c, [[-38, -80], [-38, -60], [-62, -80], [-62, -60], [-74, -70]]); c.walk.push([-40, -76], [-58, -62], [-60, -84]);
    },
  },

  sovetov: {
    festive: 'flake', bus: 'Площадь Советов', cars: 14, trees: 'pruned', yard: ['spruce', 'bare', 'birch', 'poplar'], lamps: 'globes', shops: ['Театральные кассы', 'Ресторан «Алтай»', ...SHOPS], spawn: [-32, -66, -78, -82], own: ['university'], limit: [112, 92], looks: { stalin: [PINK, YELLOW, L('stalin', '#e6dfcf', { roof: 'hip', balconies: 'iron' })], block: [PINK, YELLOW], brick: PINK }, special: [[70, -141, { style: 'stalin', color: '#e2cf96', floors: 8, roof: 'flat' }]],
    build(c) {
      const { b, r } = c, red = M('stone', 0x8a4238, { rough: 0.35, snow: 0.6 }), br = M('metal', 0x2f3a36, { rough: 0.5, metal: 0.7, snow: 0.4 }), X = -76, Z = -80, wh = M('stone', 0xd5d3cd, { rough: 0.7, snow: 0.8 });
      c.pave(-112, -150, -32, -12); government(c, -136, Z, 128); university(c);
      // Low steps towards the avenue, Lenin on red granite.
      for (let i = 0; i < 5; i++) b.box(wh, -60 - i * 0.8, G + 0.09 + i * 0.18, Z, 1.6 + i * 0.02, 0.18 + i * 0.001, 56); b.box(wh, -69.5, G + 0.45, Z, 12, 0.9, 56); c.solid(-75.6, Z - 28, -59.2, Z + 28, 0.95); b.box(red, X, G + 0.6, Z, 6.4, 1.2, 6.4, { bevel: 0.06 }); b.box(red, X, G + 3.6, Z, 3.3, 5, 3.3, { bevel: 0.07 }); b.box(red, X, G + 6.2, Z, 3.7, 0.35, 3.7, { bevel: 0.05 }); statue(c, 'm-office', X, G + 6.38, Z, 6.6, br, PI2, { pace: 0.34, phase: 0.04, seed: 0.62, worn: [Opt.Bare], cape: true }); c.solid(X - 3.3, Z - 3.3, X + 3.3, Z + 3.3, 7); c.add(textSign(2.4, 0.5, 'ЛЕНИН', { bg: 'rgba(0,0,0,0)', fg: '#e8c98a', glow: 0.8, align: 'center', font: DISPLAY }), X + 1.68, G + 4.4, Z, PI2);
      for (const z of [-140, -132, -124, -116, -44, -36, -28, -20]) for (const x of [-88, -100]) c.tree('spruce', x + r() * 2, z, 1.15 + r() * 0.35); hedge(c, -112, -109, -80, -108.2); hedge(c, -112, -52, -80, -51.2);
      // The garden opposite: milestone, long pool, fountain with a bronze ring.
      c.pave(33, -92, 90, -68); zeroKm(c, 42, Z);
      const F = 74; pool(c, c.place.water.shift()!, [[F, Z, 9.9]]); b.lathe(M('stone', 0xa56a5a, { rough: 0.4, snow: 0.8 }), F, G, Z, [[9.6, 0], [9.6, 1.1], [8.8, 1.1], [8.8, 0.4], [0, 0.4]], 56); for (let k = 0; k < 3; k++) { const a = k * 2.09; b.cyl(br, F + Math.cos(a) * 1.8, G + 2.6, Z + Math.sin(a) * 1.8, 0.5, 0.4, 4.6, 12); } b.cyl(br, F, G + 4.9, Z, 3.6, 3.6, 0.2, 40); for (let k = 0; k < 44; k++) { const a = (k / 44) * 6.283; b.box(br, F + Math.cos(a) * 3.6, G + 4.9 + 0.25 * Math.sin(k * 2.3), Z + Math.sin(a) * 3.6, 0.14, 1.9 - 0.5 * Math.abs(Math.sin(k * 1.3)), 0.42, { ry: -a, rx: 0.3 * Math.sin(k) }); } b.torus(br, F, G + 5.9, Z, 3.6, 0.1, 44, { rx: PI2 }); b.torus(br, F, G + 3.9, Z, 3.6, 0.1, 44, { rx: PI2 }); c.solid(F - 7.5, Z - 9, F + 7.5, Z + 9, 1.2); c.solid(F - 9.5, Z - 6, F + 9.5, Z + 6, 1.2);
      newYearTree(c, 60, -106, 19); yearSign(c, 47.5, -106, face(1)); c.slide = iceSlide(c, 39.5, -55, 1);
      for (const x of [50, 58, 66, 84]) for (const z of [-94, -66]) c.tree('spruce', x, z, 1 + r() * 0.3); plazaLamps(c, [[36, -90], [36, -70], [52, -90], [52, -70], [88, -90], [88, -70], [-52, -104], [-52, -56], [-90, -80], [-52, -128], [-52, -32], [-41, -98], [-41, -60], [-41, -118], [-41, -42]]); c.wash(X + 2.6, Z - 2.6, X + 2.6, Z + 2.6, 1); c.walk.push([-50, -70], [-50, -98], [-40, -40], [46, -90.5], [60, -70.5], [60, -91]);
    },
  },

  oktyabrya: {
    festive: 'star', bus: 'Площадь Октября', cars: 14, trees: 'pruned', yard: YARD, shops: ['Фотоателье', 'Сувениры', ...SHOPS], spawn: [50, -136, 62, -86], own: ['spire', 'theatre'], limit: [96, 96], looks: { stalin: [YELLOW, GREY, ORANGE], block: [ORANGE, L('stalin', '#cbb78f', { roof: 'hip', balconies: 'iron' }), GREY], brick: GREY },
    build(c) {
      spireHouse(c); youthTheatre(c); c.pave(33, -142, 92, -88); parking(c, 40, -118, -96, PI2, 0.5); parking(c, 88, -138, -96, PI2, 0.6);
      plazaLamps(c, [[36, -140], [36, -92], [58, -140], [78, -140], [90, -112]]); for (const x of [44, 52, 72, 80]) c.b.box(M('stone', 0xb9b5ab, { snow: 0.9 }), x, G + 0.35, -92.5, 2.2, 0.7, 0.8, { bevel: 0.06 }); c.walk.push([50, -100], [66, -124], [76, -96], [44, -130]);
    },
  },

  transmash: {
    festive: 'burst', bus: 'Завод Трансмаш', cars: 12, trees: 'pruned', yard: ['bare', 'birch', 'spruce', 'poplar', 'bare'], shops: ['Столовая № 1', 'Инструменты', ...SHOPS], spawn: [52, -62, 96, -65], own: ['culture'], limit: [70, 94], yardTrees: 210, looks: { brick: [RED, RED, L('brick', '#8f4a36', { roof: 'hip', fh: 3.1 })], block: [RED, L('panel', '#a9adae', { roof: 'flat', balconies: 'box' })], stalin: ORANGE, panel: L('tower', '#b5483c', { roof: 'flat' }) },
    build(c) {
      const { b, r } = c; cultureHouse(c); c.pave(33, -96, 86, -34, 'road'); parking(c, 38, -90, -78, PI2, 0.6); c.car(70, -52, 0.4); c.car(66, -80, 1.2);
      // Chimneys of the works behind the trees.
      const br = M('brick', 0x9a4f3a, { rough: 0.9, snow: 0.8 }); for (const [x, z, h] of [[150, 90, 48], [176, 70, 40], [205, 96, 54]] as const) { b.cyl(br, x, G + h / 2, z, 2.3, 1.4, h, 18); for (const k of [0.82, 0.92]) b.cyl(M(null, 0xe9e5dc), x, G + h * k, z, 1.7, 1.62, h * 0.045, 18); b.sphere(lamp(0xff2a18, 6), x, G + h + 0.3, z - 1.4, 0.24, 8); c.halo(x, G + h + 0.3, z - 1.4, 0xff3020, 5); c.smoke(x, G + h, z, 6, 42); }
      // Stele to the plant's director among spruces.
      b.box(M('concrete', 0xc4c2bc, { snow: 0.8 }), -38, G + 2.4, -74, 1.1, 4.8, 1.1, { bevel: 0.03 }); b.box(M('stone', 0xd5d3cd, { snow: 0.8 }), -38, G + 3.0, -74, 1.5, 1.3, 1.9, { bevel: 0.04 }); b.box(blackMat(), -37.22, G + 3.0, -74, 0.05, 1.0, 1.5); c.solid(-38.8, -75, -37.2, -73, 5);
      for (let i = 0; i < 7; i++) c.tree('spruce', 88 + r() * 4, i < 4 ? -110 + i * 4 : -32 + (i - 4) * 4, 0.9 + r() * 0.4); for (const z of [-96, -34]) for (const x of [42, 50, 58, 66, 74]) c.tree('poplar', x, z, 0.8 + r() * 0.2); plazaLamps(c, [[36, -96], [36, -34], [60, -98], [60, -32], [86, -96], [86, -34]]); c.walk.push([46, -64], [64, -50], [70, -76]);
    },
  },

  kosmonavtov: {
    lanes: { mid: 4.9, n: 2 }, bus: 'Проспект Космонавтов', cars: 14, trees: 'poplar', yard: ['poplar', 'bare', 'birch'], shops: ['Спорттовары', ...SHOPS], spawn: [31, -72, 70, -36], limit: [96, 70], yardTrees: 220, looks: { shed: L('plant', '#a9a296', { fh: 9 }), mall: L('mall', '#c9ced1', { fh: 5.5 }) }, special: [[52, -13, { floors: 0 }]],
    build(c) {
      const { b } = c, X = 72, Z = -34, W = 74;
      // Motor works office: five storeys of pink and grey brick with blue letters.
      const p: P2[] = [[X, Z - W / 2], [X, Z + W / 2], [X + 15, Z + W / 2], [X + 15, Z - W / 2]]; raise(c, { p, kind: 'office', floors: 5, cx: X + 7, cz: Z, area: 1100 }, { style: 'silicate', color: '#c79a8c', roof: 'flat', fh: 3.4 }, true); for (const q of [-1, 1]) b.box(M('brick', 0xa9a6a0, { snow: 0.7 }), X - 0.15, G + 9, Z + q * (W / 2 - 4), 0.5, 18, 6); b.box(M('concrete', 0xb9b7b0, { snow: 0.9 }), X - 3, G + 4.2, Z, 6.4, 0.5, 16, { bevel: 0.06 }); for (const q of [-7, -2.4, 2.4, 7]) b.cyl(stone(), X - 5.6, G + 2.1, Z + q, 0.3, 0.3, 4.2, 14); b.box(roomGlass(0xffe2b0, 1.5), X - 0.2, G + 1.9, Z, 0.1, 2.9, 11);
      letters(c, 'АЛТАЙСКИЙ МОТОРНЫЙ ЗАВОД', X - 0.4, G + 19.6, Z, 46, 2.4, face(1), '#3f86e8', 1.9); c.halo(X - 2, G + 19, Z, 0x1f4f9a, 20); flags(c, 60, -34, 3); c.pave(44, -60, X, -8); parking(c, 48, -56, -12, PI2, 0.65);
      letters(c, 'АЛТАЙ', wallX(c.find('mall').p, -172) + 0.6, G + 14.6, -172, 34, 4.6, face(1), '#ff5a3a', 2.2, 1); railing(c, -4.0 - 7.6, -48, -20); for (const z of [-140, -100, -30, 0]) { c.tree('poplar', -40, z, 1); c.tree('poplar', -56, z + 9, 0.9); } plazaLamps(c, [[46, -62], [46, -6], [64, -62], [64, -6], [-40, -112], [-40, -84]]); c.walk.push([56, -50], [56, -18], [-44, -92]);
    },
  },

  vokzal: {
    lanes: { n: 2, w: 3.6 }, festive: 'burst', bus: 'Железнодорожный вокзал', cars: 16, trees: 'bare', yard: ['spruce', 'birch', 'bare', 'poplar'], shops: ['Камера хранения', 'Билеты', 'Горячие беляши', ...SHOPS], spawn: [-34, -78, -74, -98], own: ['station', 'oldstation', 'buses'], limit: [112, 130], yardTrees: 190, looks: { block: [L('silicate', '#b0674c', { roof: 'flat', balconies: 'box' }), YELLOW], brick: RED, tower: L('tower', '#d9dcda', { roof: 'flat' }) }, special: [[162, 19, { style: 'brick', color: '#8f3527', roof: 'flat', fh: 3.3 }]],
    build(c) {
      const { b } = c; gloryMemorial(c, -72, -98); tank(c, -52, -146); railwayStation(c); oldStation(c); busStation(c); railwayOffice(c, 162, 19); c.pave(33, -104, 128, -2, 'road'); for (const x of [56, 74, 92, 110]) parking(c, x, -92, -22, PI2, 0.62);
      // Hotel: a blue slab with a grey tower and red letters.
      const X = -205, Z = -150, blue = M('plaster', 0x5f93b8, { rough: 0.5 }); raise(c, { p: [[X - 8, Z - 42], [X - 8, Z + 42], [X + 8, Z + 42], [X + 8, Z - 42]], kind: 'panel', floors: 11, cx: X, cz: Z, area: 1340 }, { style: 'glass', color: '#5f93b8', roof: 'flat', fh: 3.1 }, false); for (let f = 0; f < 11; f++) b.box(blue, X + 8.1, G + 1.2 + f * 3.1, Z, 0.3, 1.1, 84); b.box(M('concrete', 0xa9a6a0), X + 8, G + 20, Z + 14, 3, 40, 9); letters(c, 'БАРНАУЛ', X + 10, G + 42.6, Z + 14, 16, 3.2, PI2, '#ff3a2c', 2.6); letters(c, 'ГОСТИНИЦА', X + 9, G + 37.8, Z - 20, 26, 2.6, PI2, '#ff3a2c', 2.2); c.halo(X + 12, G + 42, Z + 14, 0x9a1a10, 22);
      railYard(c, -60); for (const [x, z] of [[65, -30], [65, -80], [101.5, -30], [101.5, -80]]) mast(c, x, z, 17);
      hedge(c, -34.4, -76, -33.6, -46); plazaLamps(c, [[-46, -112], [-46, -84], [-60, -70], [36, -92], [36, -30], [84, -96], [84, -14], [120, -94], [120, -16]]); for (const z of [-60, -52, -44]) for (const x of [-46, -56, -66]) c.tree('spruce', x, z, 1.1); c.walk.push([-50, -90], [-58, -108], [44, -60], [66, -50], [100, -60]);
    },
  },

  malakhova: {
    lanes: { mid: -2.2, from: 3.1, n: 2 }, festive: 'burst', bus: 'Улица Малахова', cars: 18, trees: 'poplar', yard: ['poplar', 'bare', 'poplar', 'birch'], shops: ['Ткани', 'Обувь', ...SHOPS], spawn: [20, -112, -70, -50], limit: [64, 64], looks: { panel: [L('panel', '#c3c7c6', { roof: 'flat', balconies: 'box' }), L('panel', '#cdbfae', { roof: 'flat', balconies: 'box' })], tower: L('tower', '#c98a52', { roof: 'flat' }) },
    build(c) {
      const { b, r } = c; for (const [x, z, t, col] of [[-36, -128, 'Зима в Барнауле', '#12304a'], [37, -20, 'Белокуриха ждёт', '#1f6a52']] as const) { b.cyl(steel(), x, G + 3, z, 0.22, 0.2, 6, 12); b.box(steel(), x, G + 7.4, z, 6.3, 3.3, 0.3, { bevel: 0.03 }); for (const e of [-1, 1]) c.add(textSign(6, 3, t, { bg: col, align: 'center', glow: 1.0, font: DISPLAY }), x, G + 7.4, z + e * 0.17, e > 0 ? 0 : Math.PI); c.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 5); }
      // Market rows by the crossing.
      for (let i = 0; i < 4; i++) { const z = -118 + i * 5.4, x = 38; if (!c.free(x, z, 2)) continue; b.box(M(null, i % 2 ? 0xd9372c : 0x1f8a4c, { rough: 0.7, snow: 0.7 }), x, G + 2.5, z, 3.2, 0.1, 4.4, { rz: 0.12 }); for (const s of [-1.4, 1.4]) for (const q of [-2, 2]) b.box(steel(), x + s, G + 1.2, z + q, 0.05, 2.5, 0.05); b.box(M('wood', 0xa9754a), x, G + 0.85, z, 1.6, 0.08, 3.8); for (let k = 0; k < 14; k++) b.sphere(M(null, [0xe88a1c, 0xb8261c, 0x6f9a2a, 0xe9d23a][k % 4], { rough: 0.5 }), x - 0.6 + r() * 1.2, G + 0.98, z - 1.7 + r() * 3.4, 0.1, 7); c.halo(x, G + 2.1, z, 0xffc070, 3); c.solid(x - 1, z - 2, x + 1, z + 2, 1); c.claim(x - 2, z - 3, x + 2, z + 3); }
      plazaLamps(c, [[36, -96], [36, -44], [-36, -96], [-36, -30], [48, -70], [-50, -80]]); for (const x of [-44, 44]) parking(c, x, -100, -76, PI2, 0.4); c.walk.push([42, -60], [-42, -60], [-46, -104]);
    },
  },

  pavlovsky: {
    lanes: { n: 2, w: 3.7 }, festive: 'star', bus: 'Павловский тракт', cars: 22, trees: 'bare', yard: ['bare', 'birch', 'spruce'], shops: ['Автозапчасти', 'Шины', 'Мебель', ...SHOPS], spawn: [-30, -112, -56, -66], own: ['europe'], limit: [56, 80], horizon: 'tower', looks: { panel: L('panel', '#c6cac9', { roof: 'flat', balconies: 'box' }), tower: [L('tower', '#d08a4a', { roof: 'flat' }), L('tower', '#7f98a8', { roof: 'flat' }), L('tower', '#c2b8a6', { roof: 'flat' })], mall: L('mall', '#b9c0c6', { fh: 5.5 }) },
    build(c) {
      const { b, r } = c, m = c.find('europe'), x = Math.max(...m.p.map((p) => p[0])), Z = -68, blue = M(null, 0x1f4f9a, { rough: 0.35, snow: 0.6 }), wh = M(null, 0xe9ecee, { rough: 0.35, snow: 0.8 }), gl = facade('glass', '#4d7488');
      // Shopping centre: long white and blue front, glazed drum over the entrance.
      raise(c, m, { style: 'mall', color: '#d5dade', roof: 'flat', fh: 6.4 }, true); b.at(x, G, Z, face(-1), () => { for (let i = -15; i <= 15; i++) if (Math.abs(i) > 3) b.box(i % 4 === 0 ? blue : wh, i * 4.1, 8.6, 0.2, 3.9, 7.4, 0.36, { bevel: 0.03 }); b.box(blue, 0, 13.2, 0.3, 128, 0.7, 0.9, { bevel: 0.08 }); b.cyl(gl, 0, 7.8, -1, 11, 11, 15.6, 36); b.cyl(wh, 0, 15.9, -1, 11.8, 11.8, 0.9, 36); for (let k = 0; k < 30; k++) { const a = (k / 30) * 6.283; b.box(steel(), Math.cos(a) * 11.05, 7.8, -1 + Math.sin(a) * 11.05, 0.12, 15, 0.12); } b.box(steel(), 0, 4.2, 11.4, 12, 0.35, 4); b.box(lamp(0xffe9c6, 2), 0, 4.0, 11.4, 10, 0.05, 3); }); c.solid(x - 2, Z - 11, x + 10, Z + 11, 14); letters(c, 'ЕВРОПА', x + 6, G + 18.4, Z, 27, 4.2, PI2, '#ffd23a', 2.4); c.halo(x + 8, G + 18, Z, 0x8a6a14, 26);
      ([['КАТОК', -51, '#1f6fb0'], ['КИНО', -34, '#7a2a6a'], ['МЕБЕЛЬ', 34, '#c0562a'], ['ДЕТСКИЙ МИР', 51, '#2f8a5a']] as const).forEach(([t, q, bg]) => c.add(textSign(9, 5, t, { bg, align: 'center', glow: 1.2, font: DISPLAY, ppm: 90 }), x + 0.46, G + 8.7, Z + q, PI2)); c.pave(-54, -128, -33, -8, 'road');
      // Gantry with road signs.
      const gr = M('metal', 0x8b9298, { rough: 0.5, metal: 0.5, snow: 0.8 }); for (const q of [-13.6, 13.6]) { b.box(gr, q, G + 3.6, -36, 0.4, 7.4, 0.4); c.solid(q - 0.3, -36.3, q + 0.3, -35.7); } for (const y of [6.7, 7.4]) b.box(gr, 0, G + y, -36, 27.6, 0.16, 0.2);
      const road = (lines: string[], px: number) => { c.add(panel(7.6, 2.8, 110, (g, W, H) => { g.fillStyle = '#1b56a8'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(12, 12, W - 24, H - 24); g.fillStyle = '#fff'; g.textBaseline = 'middle'; lines.forEach((t, i) => { const [a, d] = t.split('|'); g.font = `700 ${H * 0.2}px "Onest Variable"`; g.textAlign = 'left'; g.fillText(a, W * 0.1, H * (0.25 + i * 0.26)); g.textAlign = 'right'; g.fillText(d, W * 0.92, H * (0.25 + i * 0.26)); }); }, { glow: 0.85 }), px, G + 7, -36.16, Math.PI); b.box(gr, px, G + 7, -36.08, 7.7, 2.9, 0.08); };
      road(['Аэропорт|9', 'Павловск|52', 'Камень-на-Оби|190'], -7); road(['Центр|7', 'Новосибирск|225', 'Рубцовск|290'], 7);
      for (const z of [-126, -98, -40, -16]) { for (const q of [38, 46]) c.car(-q, z + (q - 40) * 0.2, PI2 + (r() - 0.5) * 0.1); } parking(c, -37, -122, -88, 0.0 + PI2, 0.6); parking(c, -37, -48, -12, PI2, 0.6); plazaLamps(c, [[-34, -84], [-34, -52], [-50, -120], [-50, -16], [36, -90], [36, -50]]); c.walk.push([-44, -84], [-44, -52]);
    },
  },

  vlasikha: {
    village: true, bus: 'Посёлок Власиха', cars: 5, trees: 'pine', yard: ['pine', 'pine', 'birch', 'spruce'], yardTrees: 240, shops: SHOPS, spawn: [18.6, -37, 44, 0], limit: [90, 90], horizon: 'pine', looks: { block: L('silicate', '#c9b79a', { roof: 'low', balconies: undefined }) }, special: [[-51, -38, { style: 'brick', color: '#c07a5a', floors: 3, roof: 'hip', shops: undefined }]],
    build(c) {
      const { b } = c; angler(c, -85.5, -142, 0.7); angler(c, -80.5, -147.5, -2.2);
      // Snowman, firewood, a well and a swing in the yards.
      const sn = M('snow', 0xffffff, { rough: 0.9 }), X = 30.2, Z = -70; b.sphere(sn, X, G + 0.5, Z, 0.62, 18); b.sphere(sn, X, G + 1.35, Z, 0.44, 16); b.sphere(sn, X, G + 1.98, Z, 0.29, 14); b.cyl(M(null, 0xe8761c), X - 0.32, G + 1.98, Z, 0.05, 0.005, 0.34, 8, { rz: PI2 }); for (const q of [-0.1, 0.1]) b.sphere(blackMat(), X - 0.25, G + 2.07, Z + q, 0.032, 6); b.cyl(M(null, 0x3a6ea5, { snow: 0.3 }), X, G + 2.3, Z, 0.2, 0.17, 0.26, 12); b.torus(M(null, 0xc9402f), X, G + 1.72, Z, 0.27, 0.06, 18, { rx: PI2 }); c.solid(X - 0.5, Z - 0.5, X + 0.5, Z + 0.5, 2);
      for (let q = 0; q < 34; q++) b.cyl(M('wood', q % 3 ? 0xc49a66 : 0x9a6a40), -31.8, G + 0.13 + Math.floor(q / 12) * 0.23, -78 + (q % 12) * 0.25 + (Math.floor(q / 12) % 2) * 0.12, 0.12, 0.12, 0.9, 9, { rz: PI2 }); c.solid(-32.3, -78.2, -31.3, -74.8, 1);
      const w = M('log', 0x8d6a48, { rough: 0.9 }), wx = 29.6, wz = -112; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { b.box(w, wx + s * 0.7, G + 0.1 + i * 0.2, wz, 0.16, 0.18, 1.7); b.box(w, wx, G + 0.2 + i * 0.2, wz + s * 0.7, 1.7, 0.18, 0.16); } for (const s of [-1, 1]) { b.box(w, wx, G + 1.5, wz + s * 0.8, 0.14, 2.6, 0.14); b.box(M('wood', 0x6b5a48, { snow: 1 }), wx + s * 0.55, G + 2.85, wz, 1.4, 0.08, 2.2, { rz: -s * 0.7 }); } b.cyl(w, wx, G + 1.6, wz, 0.13, 0.13, 1.6, 12, { rx: PI2 }); c.solid(wx - 0.9, wz - 0.9, wx + 0.9, wz + 0.9, 3);
      plazaLamps(c, [[18, -40], [-18, -96], [18, -124]]); c.walk.push([22, -50], [-24, -60]);
    },
  },

  pokrovskaya: {
    lanes: { n: 1, w: 3.9, clear: 0.55, marks: false }, bus: 'Покровский собор', cars: 7, trees: 'bare', yard: ['bare', 'birch', 'bare', 'poplar'], yardTrees: 150, shops: SHOPS, spawn: [15.5, -85, -46, -44], own: ['cathedral'], empty: [[-46, -42, -29, -14]], limit: [92, 60], looks: { block: L('tower', '#c98a5a', { roof: 'flat' }), brick: RED }, special: [[200, 40, { style: 'tower', color: '#d08a4a', floors: 25 }]],
    build(c) { pokrovskyCathedral(c); plazaLamps(c, [[-30.5, -62], [-30.5, -36], [30.5, -52]]); c.walk.push([-28, -40], [-28, -56]); },
  },

  kutuzovskaya: {
    lanes: { mid: 6, n: 1, w: 3.6, clear: 0.6, marks: false }, bus: 'Депо № 1', cars: 6, trees: 'bare', yard: ['bare', 'birch', 'poplar', 'spruce'], yardTrees: 190, shops: SHOPS, spawn: [23, -17, 43, -50], empty: [[31, -62, 98, 6], [-62, -78, -32, -42]], limit: [92, 52], horizon: 'panel', looks: { brick: RED, block: L('tower', '#c9925a', { roof: 'flat' }) },
    build(c) {
      const { b } = c; tramDepot(c, 58, -28);
      // Monument to Kutuzov in a small square across the avenue.
      const X = -45, Z = -60, red = M('granite', 0x6e3a32, { rough: 0.4, snow: 0.5 }), br = M('metal', 0x5f5a44, { rough: 0.45, metal: 0.8, snow: 0.35 }); c.claim(-60, -76, -33, -44); c.pave(-59, -75, -33, -45);
      b.box(red, X, G + 0.2, Z, 6.4, 0.4, 6.4, { bevel: 0.06 }); b.box(red, X, G + 0.55, Z, 4.6, 0.4, 4.6, { bevel: 0.05 }); b.box(red, X, G + 2.3, Z, 2.3, 3.2, 2.3, { bevel: 0.05 }); b.box(red, X, G + 4.0, Z, 2.8, 0.3, 2.8, { bevel: 0.05 }); statue(c, 'm-old', X, G + 4.15, Z, 4.3, br, PI2, { act: Act.Guard, seed: 0.2, worn: [Opt.Bare], up: 0.4, cape: true }); c.solid(X - 2.4, Z - 2.4, X + 2.4, Z + 2.4, 8);
      c.add(textSign(2.1, 0.42, 'М. И. Кутузов', { bg: 'rgba(0,0,0,0)', fg: '#f0c878', glow: 1, align: 'center', font: DISPLAY }), X + 1.17, G + 2.7, Z, PI2); for (const [dx, dz] of [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]]) { b.cyl(M('metal', 0x23282a, { rough: 0.5, metal: 0.6 }), X + dx, G + 0.55, Z + dz, 0.2, 0.15, 1.1, 12); b.sphere(M('metal', 0x23282a, { rough: 0.5, metal: 0.6 }), X + dx, G + 1.16, Z + dz, 0.17, 12); c.solid(X + dx - 0.2, Z + dz - 0.2, X + dx + 0.2, Z + dz + 0.2, 1.3); }
      for (const [z0, z1] of [[-74, -65], [-55, -46]]) hedge(c, -57, z0, -55.6, z1); plazaLamps(c, [[-36, -72], [-36, -48], [-54, -72], [-54, -48], [41, -48], [41, -8]]);
      // An old tram on a plinth of track in front of the depot.
      b.box(stone(), 36.6, G + 0.12, -44.6, 4, 0.36, 16.4, { bevel: 0.04 }); for (const s of [-1, 1]) b.box(steel(), 36.6 + s * 0.76, G + 0.34, -44.6, 0.08, 0.1, 16); c.car(36.6, -44.6, 0, { model: 'tram', y: 0.39, snow: 0.7, color: 0xc4202a }); c.solid(34.6, -52.8, 38.6, -36.4, 4); c.claim(33.6, -54, 39.6, -35);
      c.walk.push([-36, -60], [-45, -52], [44, -20], [44, -38], [18, -50]);
    },
  },

  yubileyny: {
    lanes: { n: 2, w: 3.5 }, bus: 'Парк Юбилейный', cars: 9, trees: 'birch', yard: ['pine', 'birch', 'pine', 'spruce'], yardTrees: 260, shops: SHOPS, spawn: [-17, -50, -37, -67], empty: [[-95, -110, -32, -54]], limit: [96, 60], looks: { izba: undefined, block: L('silicate', '#c9c2b0', { roof: 'low' }), brick: L('mall', '#5f93b8', { fh: 4.4 }) },
    build(c) {
      const { b, r } = c, wh = whitewash(), Z = -66; mural(c, 46.1, -71.25, 0, 14.4, 14, altai);
      // Park arch and the main alley.
      for (const s of [-1, 1]) { for (const q of [0, 2.4]) b.lathe(wh, -36 - q, G, Z + s * 5, [[0.75, 0], [0.75, 0.6], [0.52, 0.8], [0.46, 5.6], [0.72, 6]], 20); b.box(wh, -37.2, G + 0.2, Z + s * 5, 4.4, 0.4, 2.2); c.solid(-39.2, Z + s * 5 - 0.8, -35.2, Z + s * 5 + 0.8, 6); } b.box(wh, -37.2, G + 6.7, Z, 4.2, 1.3, 13, { bevel: 0.08 }); b.box(wh, -37.2, G + 7.5, Z, 4.8, 0.3, 13.8, { bevel: 0.08 }); c.add(textSign(11, 0.95, 'ПАРК ЮБИЛЕЙНЫЙ', { bg: 'rgba(0,0,0,0)', fg: '#1f7a4a', glow: 1.2, align: 'center', font: DISPLAY }), -35.06, G + 6.7, Z, PI2); c.pave(-94, Z - 3.6, -31, Z + 3.6);
      for (const [a, e] of [[-160, Z - 7], [Z + 7, -22]]) for (let z = a; z < e; z += 3) { if (!c.free(-34, z + 1.5, 1)) continue; b.box(wh, -34, G + 0.85, z, 0.4, 1.7, 0.4); for (let k = 0; k < 7; k++) b.box(M('metal', 0x2f7a5a, { rough: 0.5 }), -34, G + 0.8, z + 0.4 + k * 0.37, 0.04, 1.3, 0.04); b.box(M('metal', 0x2f7a5a, { rough: 0.5 }), -34, G + 1.35, z + 1.5, 0.05, 0.06, 2.6); c.solid(-34.2, z, -33.8, z + 3, 1.7); }
      for (let x = -44; x > -92; x -= 11) { for (const s of [-1, 1]) { c.lampPost(x, Z + s * 4.4, 4.4); b.box(M('wood', 0xa9754a, { rough: 0.7, snow: 0.8 }), x - 5, G + 0.46, Z + s * 4.6, 1.9, 0.07, 0.5); for (const e of [-0.7, 0.7]) b.box(darkSteel(), x - 5 + e, G + 0.22, Z + s * 4.6, 0.07, 0.44, 0.46); c.solid(x - 6, Z + s * 4.6 - 0.3, x - 4, Z + s * 4.6 + 0.3, 0.8); } }
      // Skating rink and a snow slide.
      b.at(-66, G + 0.006, Z - 30, 0, () => b.floor(M(null, 0xbcd8e6, { rough: 0.1, env: 1.5 }), -15, -11, 15, 11, 0)); for (const [x0, z0, x1, z1] of [[-81.4, Z - 41.4, -50.6, Z - 41], [-81.4, Z - 19, -68, Z - 18.6], [-64, Z - 19, -50.6, Z - 18.6], [-81.4, Z - 41.4, -81, Z - 18.6], [-51, Z - 41.4, -50.6, Z - 18.6]]) { b.span(M(null, 0xf0f2f3, { rough: 0.5, snow: 0.6 }), x0, G, z0, x1, G + 1.05, z1); b.span(M(null, 0x1d6fd1, { rough: 0.5 }), x0 - 0.02, G + 0.95, z0 - 0.02, x1 + 0.02, G + 1.08, z1 + 0.02); c.solid(x0, z0, x1, z1, 1.1); } c.claim(-83, Z - 43, -49, Z - 17); for (const x of [-78, -54]) c.lampPost(x, Z - 17, 4.4);
      for (let i = 0; i < 16; i++) c.tree(r() < 0.6 ? 'birch' : 'spruce', -40 - r() * 50, Z + (r() < 0.5 ? -1 : 1) * (7 + r() * 7), 0.9 + r() * 0.3); lightTunnel(c, -54, Z, PI2, 6); c.walk.push([-44, Z], [-70, Z], [-86, Z], [-60, Z + 1.4]);
    },
  },

  potok: {
    lanes: { n: 2, w: 3.4 }, bus: 'Поток', cars: 12, trees: 'poplar', yard: ['poplar', 'bare', 'birch', 'bare'], yardTrees: 220, shops: ['Кулинария', 'Часы', ...SHOPS], spawn: [16, -144, -46, -174], own: ['yunost'], limit: [70, 70], looks: { block: [L('silicate', '#cfc6b4', { roof: 'low', balconies: 'box' }), L('silicate', '#b98a6c', { roof: 'low', balconies: 'box' }), L('panel', '#bfc4c4', { roof: 'flat', balconies: 'box' })], stalin: [L('silicate', '#c4ab8c', { roof: 'hip', balconies: 'iron' }), YELLOW], brick: L('brick', '#b9785c', { roof: 'hip', fh: 3.2 }) },
    build(c) {
      const { b } = c, m = c.find('yunost'), x = Math.max(...m.p.map((p) => p[0])), Z = frame(m.p).z, wh = M('plaster', 0xe6e3da, { rough: 0.7, snow: 0.9 });
      // Former cinema: glazed foyer, a mosaic band and tall letters.
      raise(c, m, { style: 'mall', color: '#c9c2b4', roof: 'flat', fh: 4.6 }, true); b.at(x, G, Z, face(-1), () => { b.box(roomGlass(0xffe2b0, 1.2), 0, 2.9, 0.12, 40, 4.6, 0.1); for (let i = -14; i <= 14; i++) b.box(wh, i * 1.45, 2.9, 0.3, 0.16, 4.8, 0.36); b.box(wh, 0, 5.5, 1.6, 42, 0.5, 3.6, { bevel: 0.05 }); b.box(M('mosaic', 0x4f9ab8, { rough: 0.4 }), 0, 7.5, 0.2, 41, 3.2, 0.2); for (let k = 0; k < 9; k++) { const q = (k - 4) * 4.5; b.cyl(M('mosaic', [0xe07a2c, 0xf0c04a, 0xe9e4d6][k % 3], { rough: 0.4 }), q, 7.5 + 0.5 * Math.sin(k * 1.9), 0.33, 1.0, 1.0, 0.06, 28, { rx: PI2 }); } }); letters(c, 'ЮНОСТЬ', x + 0.3, G + 10.8, Z, 17, 2.6, PI2, '#ff5a3a', 2.4, 0.9); c.halo(x + 4, G + 10, Z, 0x8a2a14, 18);
      plazaLamps(c, [[-33, -140], [36, -96], [36, -60], [-36, -90]]); for (const x2 of [-40, 40]) parking(c, x2, -86, -62, PI2, 0.35); c.walk.push([-28, -146], [40, -30]);
    },
  },

  izumrudny: {
    lanes: { n: 2, w: 3.5 }, festive: 'flake', bus: 'Парк «Изумрудный»', cars: 12, trees: 'bare', yard: ['pine', 'birch', 'poplar', 'spruce'], yardTrees: 280, shops: SHOPS, spawn: [17, -50, 38, -72], limit: [60, 96], kiosk: [-34, -110], empty: [[32, -86, 95, -54]], looks: { block: [YELLOW, L('silicate', '#c4ab8c', { roof: 'low', balconies: 'box' })], stalin: [L('stalin', '#cfa85a', { roof: 'hip', balconies: 'iron' }), L('stalin', '#8f6f52', { roof: 'hip', balconies: 'iron' })], brick: RED, tower: [L('tower', '#c99a4a', { roof: 'flat' }), L('tower', '#5a4a40', { roof: 'flat' })] },
    build(c) {
      const { b, r } = c, wh = whitewash(), X = 36, Z = -70;
      // White gate of the park: two pavilions, paired columns and a long fence.
      b.at(X, G, Z, face(1), () => {
        for (const s of [-1, 1]) { b.box(wh, s * 9.6, 2.6, -1.5, 5, 5.2, 4.6, { bevel: 0.05 }); archWindow(c, s * 9.6, 1.0, 0.82, 1.5, 3, wh, roomGlass(0xffd9a0, 1.1)); b.box(wh, s * 9.6, 5.4, -1.5, 5.8, 0.5, 5.4, { bevel: 0.06 }); for (const q of [3.4, 5.4]) for (const d of [0.3, -3.2]) { b.lathe(wh, s * q, 0, d, [[0.66, 0], [0.66, 0.4], [0.46, 0.7], [0.4, 5.6], [0.62, 6]], 20); } }
        b.box(wh, 0, 6.6, -1.45, 13.4, 1.4, 4.8, { bevel: 0.06 }); b.box(wh, 0, 7.45, -1.45, 14.4, 0.35, 5.6, { bevel: 0.06 }); b.shape(wh, [[-6.8, 0], [6.8, 0], [0, 2.6]], 4.4, 0, 7.6, -3.6); b.torus(M(null, 0x1f8a5a, { rough: 0.3, glow: 0.3 }), 0, 8.5, 0.86, 0.6, 0.12, 6);
      }); for (const s of [-1, 1]) { c.solid(X - 1, Z + s * 9.6 - 2.6, X + 4, Z + s * 9.6 + 2.6, 5); for (const q of [3.4, 5.4]) c.solid(X - 0.9, Z + s * q - 0.5, X + 3.8, Z + s * q + 0.5, 5); }
      c.add(textSign(11, 1.0, 'ИЗУМРУДНЫЙ', { bg: 'rgba(0,0,0,0)', fg: '#12784a', glow: 1.3, align: 'center', font: DISPLAY }), X - 0.98, G + 6.6, Z, face(1));
      for (const [a, e] of [[-168, Z - 13], [Z + 13, 8]]) for (let z = a; z < e; z += 3.2) { b.box(wh, 34.6, G + 1.0, z, 0.5, 2.0, 0.5); b.box(wh, 34.6, G + 2.08, z, 0.66, 0.16, 0.66); b.box(wh, 34.6, G + 0.25, z + 1.6, 0.34, 0.5, 2.8); for (let k = 0; k < 8; k++) b.box(wh, 34.6, G + 1.05, z + 0.4 + k * 0.34, 0.07, 1.2, 0.07); b.box(wh, 34.6, G + 1.68, z + 1.6, 0.14, 0.12, 2.8); c.solid(34.4, z, 34.8, z + 3.2, 2); }
      c.pave(X + 1, Z - 4, 95, Z + 4); for (let x = 46; x < 94; x += 11) for (const s of [-1, 1]) { c.lampPost(x, Z + s * 4.8, 4.4); b.box(M('wood', 0xa9754a, { rough: 0.7, snow: 0.8 }), x + 5, G + 0.46, Z + s * 5, 1.9, 0.07, 0.5); for (const e of [-0.7, 0.7]) b.box(darkSteel(), x + 5 + e, G + 0.22, Z + s * 5, 0.07, 0.44, 0.46); c.solid(x + 4, Z + s * 5 - 0.3, x + 6, Z + s * 5 + 0.3, 0.8); }
      // Blue kiosk and an ice town.
      b.box(M(null, 0x2f7fc0, { rough: 0.45, snow: 0.6 }), 47, G + 1.4, Z - 10, 3.4, 2.8, 2.8, { bevel: 0.05 }); b.box(lamp(0xffe2b0, 1.4), 47, G + 1.75, Z - 8.57, 2.6, 1.1, 0.04); b.box(M(null, 0xf2f4f5, { snow: 1 }), 47, G + 2.95, Z - 10, 4.2, 0.24, 3.8, { bevel: 0.05 }); c.add(textSign(2.8, 0.42, 'Мороженое', { bg: '#1f5a94', glow: 1.4, align: 'center' }), 47, G + 2.6, Z - 8.54, 0); c.solid(45.2, Z - 11.5, 48.8, Z - 8.5, 3); c.claim(44, Z - 13, 50, Z - 7);
      newYearTree(c, 72, Z + 16, 13); iceArch(c, 54.6, Z + 9); c.slide = iceSlide(c, 47, Z + 27, 1); c.claim(56, Z + 6, 84, Z + 28);
      for (let i = 0; i < 14; i++) c.tree(r() < 0.5 ? 'birch' : 'pine', 42 + r() * 50, Z + (r() < 0.5 ? -1 : 1) * (8 + r() * 8), 0.8 + r() * 0.3); c.walk.push([44, Z], [66, Z], [88, Z], [58, Z + 2]);
    },
  },
};
