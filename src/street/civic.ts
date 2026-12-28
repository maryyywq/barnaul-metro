/** Public buildings of Barnaul after photographs: both railway stations, the bus station, the university, the Transmash culture house. */
import * as THREE from 'three';
import { archPts } from '../gfx/Builder';
import { M, pane as roomGlass, steel, darkSteel } from '../gfx/materials';
import { DISPLAY, TEXT } from '../gfx/signs';
import { canvas, canvasTexture } from '../gfx/textures';
import { GROUND as G } from '../world/layout';
import type { StreetCtx } from './Street';
import { raise } from './blocks';
import { inside, type Block } from './places';
import { PI2, archWindow, bays, gableRoof, hipRoof, letters, sash, sides, stone, washAround, whitewash, type BayLook, type Side } from './pieces';

const white = () => M(null, 0xf1f1ee, { rough: 0.5 });
const blockAt = (c: StreetCtx, x: number, z: number): Block | undefined => c.place.blocks.find((q) => inside(x, z, q.p));
/** The wall that looks at the avenue or, with a second pair, along (nx, nz); the longest one wins. */
const front = (s: Side[], nx: number, nz = 0) => s.filter((q) => q.nx * nx + q.nz * nz > 0.8).reduce((p, q) => (q.l > p.l ? q : p));

/** Screen of light dots that shows one page after another; draw gets the page number. */
function screen(c: StreetCtx, w: number, h: number, ppm: number, every: number, pages: number, draw: (g: CanvasRenderingContext2D, W: number, H: number, page: number) => void, glow = 1.5): THREE.Mesh {
  const W = Math.round(w * ppm), H = Math.round(h * ppm), [cv, g] = canvas(W, H), t = canvasTexture(cv), m = new THREE.MeshBasicMaterial({ map: t }); m.color.setScalar(glow); m.userData.own = true;
  let shown = -1; const show = (n: number) => { if (n === shown) return; shown = n; g.fillStyle = '#050505'; g.fillRect(0, 0, W, H); draw(g, W, H, n % pages); t.needsUpdate = true; }; show(0); c.tick.push((q) => show(Math.floor(q / every)));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
const two = (n: number) => String(n).padStart(2, '0');
/** Clock that takes turns with the temperature, as over every station square. */
const ledClock = (c: StreetCtx, w: number, h: number, color = '#ff8a1e') => screen(c, w, h, 60, 4, 3, (g, W, H, n) => { const d = new Date(); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${H * 0.86}px ${TEXT}`; g.fillText(n === 0 ? `${two(d.getHours())}:${two(d.getMinutes())}` : n === 1 ? `${two(d.getDate())}.${two(d.getMonth() + 1)}` : '−14°C', W / 2, H * 0.55, W * 0.96); }, 2);

/** The railway station of today: white slabs, red panels, a gable with the clock over the doors. */
export function railwayStation(c: StreetCtx) {
  const { b } = c, blk = c.find('station'), S = sides(c, blk.p), wh = M('stone', 0xe6e3dc, { rough: 0.7, snow: 0.8, tile: 1.1 }), red = M('plaster', 0xa2322a, { rough: 0.75 }), roof = M('metal', 0x7c868c, { rough: 0.5, metal: 0.5, snow: 0.8 }), pane = roomGlass(0xffdca8, 1), gr = M('granite', 0x77736d, { rough: 0.6, snow: 0.8 }), dark = M(null, 0x1b1e20, { rough: 0.7 });
  raise(c, blk, { style: 'classic', color: '#e6e3dc', roof: 'hip', roofColor: 0x7c868c, fh: 4.1, trim: 0xe6e3dc, base: 0x77736d }, false); c.world.prism(blk.p, G - 1, G + 12);
  const o: BayLook = { rows: [[1.55, 1.9, 1.75], [5.45, 1.3, 1.75]], pier: 1.2, y0: 0.7, y1: 7.9, fill: red, post: wh, pane, frame: white(), bars: [1, 1] }, dot = (x: number, y: number) => b.cyl(wh, x, y, 0.13, 0.24, 0.24, 0.08, 16, { rx: PI2 }), main = front(S, -1);
  for (const s of S) {
    if (s === main || s.l < 3) continue; s.at(0, 0, 0, () => {
      b.box(gr, s.l / 2, 0.35, 0.16, s.l + 0.2, 0.75, 0.4, { bevel: 0.03 }); b.box(wh, s.l / 2, 8.45, 0.16, s.l + 0.3, 1.15, 0.42); b.box(wh, s.l / 2, 9.1, 0.3, s.l + 0.9, 0.24, 0.95, { bevel: 0.05 });
      if (s.nx < -0.8 && s.l < 16) { // Corner parts: two blind red panels beside one column of windows.
        b.box(wh, s.l / 2, 4.3, 0.12, s.l, 7.2, 0.24); for (const k of [0.23, 0.77]) b.box(red, s.l * k, 4.4, 0.2, 2.5, 6.5, 0.14); b.box(red, s.l / 2, 4.4, 0.2, 2.2, 6.5, 0.14); sash(c, s.l / 2, 1.6, 0.26, 1.7, 1.9, white(), pane); sash(c, s.l / 2, 5.4, 0.26, 1.7, 1.35, white(), pane); b.cyl(wh, s.l / 2, 4.4, 0.32, 0.24, 0.24, 0.08, 16, { rx: PI2 }); return;
      }
      const n = Math.max(1, Math.round(s.l / 3.3)); bays(c, s.l, n, s.l < 6 ? { ...o, rows: [] } : o); if (s.l >= 6) for (let i = 0; i < n; i++) dot((s.l * (i + 0.5)) / n, 4.4);
    });
    if (s.l > 11 && s.l < 26) for (const k of [0.3, 0.7]) s.at(s.l * k, 9.95, -2.6, () => { b.cyl(M('metal', 0x5d666b, { rough: 0.6, snow: 0.7 }), 0, 0, 0, 0.62, 0.62, 2.2, 16, { rx: PI2 }); b.cyl(dark, 0, 0, 1.12, 0.46, 0.46, 0.04, 16, { rx: PI2 }); });
  }
  const back = front(S, 1), deep = Math.abs((back.mx - main.mx) * main.nx + (back.mz - main.mz) * main.nz), L = main.l;
  for (const [s, face] of [[main, true], [back, false]] as const) s.at(0, 0, 0, () => {
    b.box(gr, L / 2, 0.35, 0.16, L + 0.2, 0.75, 0.4, { bevel: 0.03 }); bays(c, s.l, 7, { ...o, rows: [[1.6, 2.2, 2.2], [5.1, 3.5, 2.2]], pier: 1.35, y1: 9.3, depth: 0.34, bars: [1, 2] }, (i, k) => face && !k && i > 1 && i < 5); for (let i = 0; i < 7; i++) dot((s.l * (i + 0.5)) / 7, 4.45);
    b.box(wh, L / 2, 9.85, 0.2, L + 0.5, 1.2, 0.6); b.box(wh, L / 2, 10.55, 0.4, L + 1.6, 0.26, 1.3, { bevel: 0.05 }); b.box(wh, L / 2, 9.75, -deep / 2, L - 0.2, 1.6, deep - 0.4);
    // Gable: a red field between white raking cornices.
    b.shape(wh, [[-0.4, 0], [L + 0.4, 0], [L / 2, 5]], 0.3, 0, 10.6, -0.1); b.shape(red, [[3.4, 0.55], [L - 3.4, 0.55], [L / 2, 4.25]], 0.08, 0, 10.6, 0.22); const a = Math.atan2(5, L / 2 + 0.4), h = Math.hypot(L / 2 + 0.8, 5) + 0.4; for (const e of [-1, 1]) { b.box(wh, L / 2 + (e * (L / 2 + 0.6)) / 2, 13.25, 0.42, h, 0.42, 1.35, { rz: -e * a }); b.box(roof, L / 2 + (e * (L / 2 + 0.6)) / 2, 13.52, 0.3, h + 0.1, 0.1, 1.6, { rz: -e * a }); }
  });
  main.at(0, 0, 0, () => {
    gableRoof(c, roof, -0.9, -deep - 0.8, L + 0.9, 0.9, 10.68, 5.1); b.box(dark, L / 2, 16.2, -9, 1.6, 0.9, 1.6);
    // Steps, three glazed doors under a canopy.
    for (let i = 0; i < 4; i++) b.box(gr, L / 2, 0.09 + i * 0.17, 2.6 - i * 0.32, 16.4 - i * 0.6, 0.18, 5.4 - i * 0.62); for (const k of [-1, 0, 1]) { const x = L / 2 + (k * L) / 7; b.box(darkSteel(), x, 2.25, 0.3, 2.8, 3.1, 0.2); for (const e of [-1, 1]) b.box(roomGlass(0xfff0d0, 1.5), x + e * 0.62, 2.2, 0.42, 1.1, 2.8, 0.05); } b.box(M(null, 0x8c2a24, { rough: 0.5, snow: 0.8 }), L / 2, 4.1, 1.7, 15, 0.3, 3.2, { bevel: 0.04 }); b.box(c.lampMat, L / 2, 3.93, 1.9, 13.4, 0.05, 0.4);
    for (const e of [-1, 1]) { for (const y of [0.55, 1.05]) b.box(steel(), L / 2 + e * 8.3, 0.4 + y, 2.6, 0.05, 0.05, 4.6); for (let k = 0; k < 4; k++) b.box(steel(), L / 2 + e * 8.3, 0.85, 0.5 + k * 1.45, 0.05, 1.3, 0.05); }
  });
  const ry = Math.atan2(main.nx, main.nz), put = (o1: THREE.Object3D, u: number, y: number, d: number) => { const [x, z] = main.on(u, d); c.add(o1, x, G + y, z, ry); }, [lx, lz] = main.on(L / 2, 0.55);
  letters(c, 'ВОКЗАЛ', lx, G + 11.85, lz, 7.4, 1.35, ry, '#fff1c4', 1.5); put(ledClock(c, 4.4, 1.15), L / 2, 13.35, 0.4);
  put(screen(c, 3.7, 2.3, 90, 7, 2, (g, W, H, n) => { g.fillStyle = '#ff3a24'; g.textBaseline = 'middle'; g.font = `700 ${H * 0.13}px ${TEXT}`; const rows = n ? ['Бийск|18:05', 'Рубцовск|18:40', 'Новосибирск|19:12', 'Кулунда|20:30'] : ['ОТПРАВЛЕНИЕ', 'Алейская|17:20', 'Черепаново|17:34', 'Бийск|18:05']; rows.forEach((q, i) => { const [a1, e] = q.split('|'); g.textAlign = 'left'; g.fillText(a1, W * 0.06, H * (0.17 + i * 0.22), W * 0.62); if (e) { g.textAlign = 'right'; g.fillText(e, W * 0.94, H * (0.17 + i * 0.22)); } }); }, 1.7), L / 2, 6.55, 0.5); main.at(L / 2, 6.55, 0.36, () => b.box(dark, 0, 0, 0, 3.95, 2.55, 0.22));
  for (const k of [-6, 0, 6]) { const [x, z] = main.on(L / 2 + k, 3.4); c.light(x, G + 3.9, z, 'shop'); } c.halo(lx, G + 13, lz, 0x8a4a10, 12); washAround(c, blk.p, 0.34); { const [ax, az] = main.on(0, 0.4), [bx, bz] = main.on(L, 0.4); c.wash(ax, az, bx, bz, 0.62); }
}

/** The station of 1915 next door: painted brick with white trim, three pavilions and an eight-sided lantern in the middle. */
export function oldStation(c: StreetCtx) {
  const { b } = c, blk = c.find('oldstation'), F = front(sides(c, blk.p), -1), L = F.l, D = 15.4, red = M('brick', 0xc0503f, { rough: 0.85, snow: 0.4 }), wh = M('plaster', 0xe4e7ec, { rough: 0.75, snow: 0.85 }), roof = M('metal', 0x7d8588, { rough: 0.6, metal: 0.3, snow: 0.85 }), pane = roomGlass(0xffd49a, 0.7), grey = M(null, 0xa9b0b5, { rough: 0.6 }), P = 11.8, W = (L - P * 3) / 2;
  c.world.prism(blk.p, G - 1, G + 10); washAround(c, blk.p, 0.36);
  F.at(0, 0, 0, () => {
    // Low links with big latticed windows.
    for (const x0 of [P, P * 2 + W]) { b.box(red, x0 + W / 2, 2.8, -D / 2 - 0.2, W, 5.6, D - 1.6); b.at(x0, 0, -1.0, 0, () => bays(c, W, 4, { rows: [[1.0, 3.3, 1.75]], pier: 0.6, y0: 0.4, y1: 4.9, fill: red, post: red, pane, frame: wh, bars: [4, 7] })); b.box(wh, x0 + W / 2, 4.75, -0.86, W, 0.22, 0.3); b.box(wh, x0 + W / 2, 5.55, -0.8, W, 0.5, 0.5, { bevel: 0.04 }); for (let i = 0; i <= 4; i++) b.box(wh, x0 + (W * i) / 4, 6.1, -0.85, 0.55, 0.8, 0.5, { bevel: 0.03 }); hipRoof(c, roof, x0 - 1, -D + 0.6, x0 + W + 1, -1, 5.7, 1.9); }
    // Corner pavilions, two storeys.
    for (const x0 of [0, L - P]) {
      b.box(red, x0 + P / 2, 4.4, -D / 2, P, 8.8, D); hipRoof(c, roof, x0 + 0.4, -D + 0.4, x0 + P - 0.4, -0.5, 8.9, 2.1);
      for (const [y, h] of [[0.3, 0.6], [4.35, 0.28], [7.7, 0.24], [8.75, 0.5]] as const) b.box(wh, x0 + P / 2, y, -D / 2, P + 0.36, h, D + 0.36, { bevel: 0.03 }); for (const e of [0.35, P - 0.35]) { b.box(wh, x0 + e, 4.4, 0.08, 0.75, 8.6, 0.26); b.box(wh, x0 + e, 9.5, -0.1, 0.95, 1.1, 0.95, { bevel: 0.05 }); }
      for (const [y, h] of [[1.1, 2.1], [5.0, 2.3]] as const) { for (const x of [2.1, P - 2.1]) sash(c, x0 + x, y, 0.02, 0.95, h, wh, pane, [1, 1]); for (const k of [-1, 0, 1]) sash(c, x0 + P / 2 + k * 1.35, y, 0.02, 0.85, h, wh, pane, [1, 1]); b.box(wh, x0 + P / 2, y + h + 0.32, 0.08, 4.5, 0.34, 0.22); }
      b.shape(red, [[-3, 0], [3, 0], [2.2, 0.75], [0, 1.15], [-2.2, 0.75]], 0.5, x0 + P / 2, 9.0, -0.5); b.box(wh, x0 + P / 2, 9.05, -0.2, 6.4, 0.16, 0.75);
      for (const e of [-1, 1]) { const x = x0 + P / 2 + e * (P / 2 + 0.02); for (const z of [-3, -7.5, -12]) b.at(x, 0, z, e * PI2, () => { sash(c, 0, 5.0, 0, 1.0, 2.2, wh, pane); if ((e < 0) === (x0 === 0)) sash(c, 0, 1.1, 0, 1.0, 2.0, wh, pane); }); }
    }
    // Middle: a gable over an arched door, the lantern behind it.
    const X = L / 2, H = 7.6; b.box(red, X, H / 2, -D / 2 + 0.6, P, H, D + 1.2); b.shape(red, [[-P / 2, 0], [P / 2, 0], [P / 2, 0.5], [0, 2.9], [-P / 2, 0.5]], 0.6, X, H, 0.62); for (const e of [-1, 1]) { b.box(wh, X + (e * P) / 4, H + 1.75, 1.0, P / 2 + 0.7, 0.34, 0.8, { rz: -e * Math.atan2(2.4, P / 2) }); b.box(wh, X + e * (P / 2 - 0.4), H / 2, 1.3, 0.85, H, 0.3); b.box(wh, X + e * (P / 2 - 0.4), H + 0.75, 1.1, 1.05, 1.3, 1.0, { bevel: 0.05 }); sash(c, X + e * 4.1, 1.2, 1.2, 0.95, 2.1, wh, pane); sash(c, X + e * 4.1, 4.6, 1.2, 0.95, 1.7, wh, pane); }
    b.shape(wh, [[-2.5, 0], [2.5, 0], ...archPts(-2.5, 2.5, 3.4, 5.9, 16).reverse()], 0.2, X, 0, 1.2); b.shape(red, [[-1.95, 0], [1.95, 0], ...archPts(-1.95, 1.95, 3.4, 5.35, 16).reverse()], 0.1, X, 0, 1.36); archWindow(c, X, 0.2, 1.42, 2.6, 4.6, grey, pane, 3); b.box(grey, X, 1.4, 1.56, 2.5, 2.4, 0.08); for (const k of [-1, 0, 1]) sash(c, X + k * 0.9, H + 0.5, 1.2, 0.5, 0.9, wh, pane, [0, 0]);
    b.box(wh, X, 0.3, -D / 2 + 0.6, P + 0.36, 0.6, D + 1.56, { bevel: 0.03 }); b.box(wh, X, H - 0.1, -D / 2 + 0.6, P + 0.4, 0.3, D + 1.6, { bevel: 0.03 }); gableRoof(c, roof, X - P / 2 - 0.4, -D, X + P / 2 + 0.4, 1.0, H + 0.1, 2.75);
    b.cyl(red, X, H + 2.4, -D / 2, 4.6, 4.6, 2.6, 8, { ry: Math.PI / 8 }); for (let k = 0; k < 8; k++) b.at(X, H + 1.9, -D / 2, (k * Math.PI) / 4, () => { for (const q of [-0.9, 0.9]) sash(c, q, 0.5, 4.24, 0.6, 0.9, wh, pane, [0, 0]); }); b.cyl(wh, X, H + 3.7, -D / 2, 4.95, 4.95, 0.26, 8, { ry: Math.PI / 8 }); b.cyl(roof, X, H + 4.6, -D / 2, 5.4, 0.5, 1.7, 8, { ry: Math.PI / 8 }); b.cyl(grey, X, H + 5.7, -D / 2, 0.3, 0.12, 0.8, 8);
  });
}

/** Offices of the railway by the station: dark red brick, ribs of white slabs, a turret with a silver cone. */
export function railwayOffice(c: StreetCtx, x: number, z: number) {
  const { b } = c, blk = blockAt(c, x, z); if (!blk) return; const H = blk.floors * 3.3 + 0.8, red = M('brick', 0x8f3527, { rough: 0.85, snow: 0.5 }), slab = M('stone', 0xd8d3c6, { rough: 0.65, tile: 1.2 }), glass = roomGlass(0xcfe4ff, 0.8), cone = M('metal', 0x9aa8b2, { rough: 0.35, metal: 0.8, snow: 0.35 });
  for (const s of sides(c, blk.p)) { if (s.l < 9) continue; const n = Math.max(1, Math.round(s.l / 9)); for (let i = 0; i < n; i++) s.at((s.l * (i + 0.5)) / n, 0, 0, () => { b.box(slab, 0, H / 2 - 1.2, 0.2, 3.4, H - 2.4, 0.4); b.box(glass, 0, H / 2 - 0.6, 0.42, 1.3, H - 5.2, 0.06); for (let k = 1; k < blk.floors * 2; k++) b.box(darkSteel(), 0, 1.6 + (k * (H - 5)) / (blk.floors * 2), 0.47, 1.3, 0.07, 0.04); b.shape(red, [[-2.3, 0], [2.3, 0], ...archPts(-2.3, 2.3, 1.6, 3.7, 14).reverse()], 0.6, 0, H - 1.9, -0.1); b.cyl(slab, 0, H - 0.2, 0.55, 0.62, 0.62, 0.12, 20, { rx: PI2 }); }); }
  const p = blk.p.reduce((a, q) => (q[0] + q[1] * 0.5 < a[0] + a[1] * 0.5 ? q : a)); b.cyl(slab, p[0], G + H / 2, p[1], 3.1, 3.1, H, 8, { ry: Math.PI / 8 }); b.cyl(red, p[0], G + H + 1.9, p[1], 3.3, 3.3, 3.8, 8, { ry: Math.PI / 8 }); for (let k = 0; k < 8; k++) b.at(p[0], G + H + 0.6, p[1], (k * Math.PI) / 4, () => { b.shape(red, [[-1.15, 0], [1.15, 0], [0, 1.5]], 0.3, 0, 3.0, 2.85); archWindow(c, 0, 0, 3.08, 0.9, 2.2, slab, M(null, 0x14181b, { rough: 0.3 }), 0); }); b.lathe(cone, p[0], G + H + 3.8, p[1], [[3.0, 0], [2.5, 1.8], [1.6, 4], [0.6, 6.4], [0.08, 8.2], [0, 9.6]], 8);
}

/** The bus station: a leaning crown of rough concrete over a glass hall, a saw of skylights, blue letters. */
export function busStation(c: StreetCtx) {
  const { b } = c, blk = c.find('buses'), S = sides(c, blk.p), F = front(S, 0, -1), L = F.l, conc = M('concrete', 0xa8a18f, { rough: 0.95, snow: 0.8 }), brown = M('tile', 0x5d4a3e, { rough: 0.6 }), rib = M('metal', 0x7f8b92, { rough: 0.6, metal: 0.4 }), blue = M(null, 0x2a62a8, { rough: 0.45, snow: 0.7 }), gl = roomGlass(0xd8e4e2, 0.5), frame = M(null, 0xdfe5e8, { rough: 0.5 }), D = S[0].l;
  c.world.prism(blk.p, G - 1, G + 11);
  F.at(0, 0, 0, () => {
    b.box(M('concrete', 0x8d8a84, { rough: 0.9 }), L / 2, 3.6, -D / 2, L - 4.4, 7.2, D - 4.4); b.box(M('snow', 0xeef2f7, { rough: 0.95 }), L / 2, 10.2, -D / 2, L + 1.4, 0.2, D + 1.4);
    for (let i = 0; i < 5; i++) { const x = L * 0.3 + i * 5.6; b.at(x, 10.3, -4.2, -PI2, () => b.shape(M('metal', 0x4a3a34, { rough: 0.6, metal: 0.3, snow: 0.6 }), [[0, 0], [0, 3.1], [1.2, 3.1], [9, 0.6], [9, 0]], 4.6, 0, 0, -2.3)); }
  });
  for (const s of S) s.at(0, 0, 0, () => {
    // Crown: slabs that lean outwards, with a seam every metre and a half.
    b.quad(conc, [-0.1, 7.0, 0.05], [s.l + 0.1, 7.0, 0.05], [s.l + 1.2, 10.4, 1.25], [-1.2, 10.4, 1.25]); b.quad(M('concrete', 0x6f6c66, { rough: 0.9 }), [0, 7.0, 0], [2.4, 7.0, -2.4], [s.l - 2.4, 7.0, -2.4], [s.l, 7.0, 0]); const n = Math.round(s.l / 1.5); for (let i = 0; i <= n; i++) { const t = i / n; b.tube(rib, [t * s.l, 7.02, 0.08], [-1.2 + t * (s.l + 2.4), 10.42, 1.3], 0.035, 4); } b.box(rib, s.l / 2, 10.42, 1.2, s.l + 2.4, 0.12, 0.3); b.box(rib, s.l / 2, 7.0, 0.05, s.l + 0.1, 0.16, 0.2);
    // Hall: tall glazing in a pale grid, one part closed with tiles.
    const w = s.l - 4.4, m = Math.max(2, Math.round(w / 1.9)); for (let i = 0; i < m; i++) { const x = 2.2 + ((i + 0.5) * w) / m, shut = s !== F || i < m * 0.2; b.box(shut && i % 3 ? brown : gl, x, 3.5, -2.18, w / m - 0.08, 6.9, 0.06); if (!shut || !(i % 3)) for (const y of [1.0, 2.7, 4.1, 5.5]) b.box(frame, x, y, -2.12, w / m, 0.08, 0.08); b.box(frame, x - w / m / 2, 3.5, -2.12, 0.09, 6.9, 0.1); }
  });
  F.at(L * 0.57, 0, 0, () => {
    b.box(blue, 0, 3.7, 1.6, 15, 0.42, 6.6, { bevel: 0.05 }); b.box(c.lampMat, 0, 3.46, 1.4, 12, 0.05, 0.4); for (const x of [-6.4, 6.4]) b.box(M('concrete', 0x8f9aa2, { rough: 0.8 }), x, 1.8, 4.2, 0.5, 3.6, 0.5); for (const x of [3.6, 5.0]) b.box(M('concrete', 0x8f9aa2, { rough: 0.8 }), x, 3.6, 5.6, 0.7, 7.2, 0.9); b.box(darkSteel(), 0.6, 6.6, 5.75, 7.4, 4.6, 0.4); for (const k of [-3, 0, 3]) b.box(darkSteel(), k + 0.2, 1.6, -2.0, 2.4, 2.9, 0.16);
  });
  const ry = Math.atan2(F.nx, F.nz), put = (q: THREE.Object3D, u: number, y: number, d: number) => { const [x, z] = F.on(u, d); c.add(q, x, G + y, z, ry); }, [lx, lz] = F.on(L * 0.5, 0.6); letters(c, 'АВТОВОКЗАЛ', lx, G + 11.9, lz, 25, 2.3, ry, '#6fb8f0', 1.5, 0.6); c.halo(lx, G + 12, lz, 0x1a4a80, 18);
  put(screen(c, 7.0, 4.2, 70, 6, 3, (g, W, H, n) => { const [bg, t1, t2] = [['#c8372d', 'МЕТРО БАРНАУЛА', 'Вход рядом с перроном'], ['#12466e', 'С НОВЫМ ГОДОМ!', 'Счастливого пути'], ['#1f7a4a', 'БЕЛОКУРИХА', 'Автобусы каждый день']][n]; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${H * 0.17}px ${DISPLAY}`; g.fillText(t1, W / 2, H * 0.4, W * 0.9); g.font = `600 ${H * 0.1}px ${TEXT}`; g.fillText(t2, W / 2, H * 0.64, W * 0.9); }, 1.3), L * 0.57 + 0.6, 6.6, 5.97);
  for (const k of [-5, 0, 5]) { const [x, z] = F.on(L * 0.57 + k, 2.4); c.light(x, G + 3, z, 'shop'); }
}

/** The university: a tower of pink tiles cut by strips of glass, with a porch towards the avenue. */
export function university(c: StreetCtx) {
  const { b } = c, blk = c.find('university'), S = sides(c, blk.p), F = front(S, 1), tile = M('tile', 0xecd0bc, { rough: 0.6, snow: 0.7, tile: 1.6 }), conc = M('concrete', 0xb4aca2, { rough: 0.85, snow: 0.8 }), gl = roomGlass(0xffe2b8, 0.9), wine = M(null, 0x6e2230, { rough: 0.5, snow: 0.6 }), W = F.l, D = 34, H = 34;
  c.world.prism(blk.p, G - 1, G + 20);
  F.at(0, 0, 0, () => {
    b.box(tile, W / 2, 6 + (H - 6) / 2, -D / 2, W, H - 6, D); b.box(tile, W / 2, 3, -D / 2 - 2.5, W - 1, 6, D - 5); b.box(tile, W - 3.4, H / 2 + 2.4, -D / 2, 6.8, H + 4.8, D * 0.5); b.box(conc, W / 2, H + 0.3, -D / 2, W + 0.4, 0.6, D + 0.4);
    // Vertical strips of windows between the ribs.
    const strips = (l: number, n: number, z: number) => { for (let i = 0; i < n; i++) { const x = (l * (i + 0.5)) / n; b.box(gl, x, H / 2 + 3, z + 0.04, 1.25, H - 9, 0.1); b.box(conc, x + 1.05, H / 2 + 3.6, z + 0.25, 0.42, H - 6.4, 0.5); for (let k = 0; k < 17; k++) b.box(k % 2 ? tile : darkSteel(), x, 8.2 + k * 1.5, z + 0.1, 1.27, k % 2 ? 0.6 : 0.06, 0.06); } };
    strips(W, 5, 0); b.at(W, 0, 0, PI2, () => strips(D, 7, 0)); b.at(0, 0, -D, -PI2, () => strips(D, 7, 0));
    for (let i = 0; i < 4; i++) b.box(conc, 1.4 + ((W - 2.8) * i) / 3, 3, -0.6, 0.9, 6, 0.9); for (let i = 0; i < 4; i++) b.box(stone(), W / 2, 0.1 + i * 0.18, 1.3 - i * 0.4, W + 1 - i * 0.3, 0.2, 5 - i * 0.4); b.box(gl, W / 2, 2.6, -5.0, W - 3, 3.6, 0.1); b.box(wine, W / 2, 6.6, 0.3, W - 1.6, 1.15, 0.3); b.box(wine, W / 2, 7.95, 0.3, W * 0.42, 1.15, 0.3); b.box(c.lampMat, W / 2, 5.95, -2.4, W - 4, 0.05, 0.5);
    for (const [x, h] of [[4, 7], [7, 5], [W - 3, 6]] as const) b.cyl(steel(), x, H + 1 + h / 2, -D / 2, 0.08, 0.05, h, 6);
  });
  const ry = Math.atan2(F.nx, F.nz), at = (t: string, y: number, w: number) => { const [x, z] = F.on(W / 2, 0.5); letters(c, t, x, G + y, z, w, 0.8, ry, '#f4efe6', 1.1); }; at('ГОСУДАРСТВЕННЫЙ УНИВЕРСИТЕТ', 6.6, W - 2.4); at('АЛТАЙСКИЙ', 7.95, W * 0.36); for (const k of [0.25, 0.75]) { const [x, z] = F.on(W * k, 1); c.light(x, G + 5, z, 'shop'); }
}

/** The Transmash culture house: pale yellow, five tall windows between white pilasters under a low gable, blind wings with medallions. */
export function cultureHouse(c: StreetCtx) {
  const { b } = c, blk = c.find('culture'), F = front(sides(c, blk.p), -1), W = F.l, yel = M('plaster', 0xf0cb78, { rough: 0.85, snow: 0.8 }), wh = whitewash(), pane = roomGlass(0xffdca8, 0.55), fr = M(null, 0x2b2826, { rough: 0.6 }), plinth = M('concrete', 0x9c968c, { rough: 0.9, snow: 0.8 }), Y = 0.9;
  raise(c, blk, { style: 'classic', color: '#f0cb78', roof: 'low', roofColor: 0x8b9094, fh: 2.6, trim: 0xf6f2e8 }, false); c.world.prism(blk.p, G - 1, G + 12); { const [ax, az] = F.on(0, 1), [bx, bz] = F.on(W, 1); c.wash(ax, az, bx, bz, 0.55); }
  F.at(0, 0, 0, () => {
    const X = W / 2, mid = W * 0.27, tower = W * 0.13, wing = W / 2 - mid - tower, gate = (x: number, w: number, z: number, y: number, h: number) => { b.box(wh, x, y, z, w, h, 0.5, { bevel: 0.05 }); b.box(wh, x, y - h * 0.7, z - 0.1, w - 0.5, h * 0.5, 0.35); };
    for (let i = 0; i < 4; i++) b.box(plinth, X, 0.11 + i * 0.225, 1.9 - i * 0.42, W + 8 - i * 0.7, 0.23, 8 - i * 0.84);
    // Middle under the gable.
    b.box(yel, X, Y + 5.3, -1.6, mid * 2, 10.6, 5); b.shape(yel, [[-mid, 0], [mid, 0], [mid, 0.4], [0, 3.0], [-mid, 0.4]], 4.6, X, Y + 10.5, -3.8); const a = Math.atan2(2.6, mid), l = Math.hypot(mid, 2.6); for (const e of [-1, 1]) for (const [y, h, d] of [[1.15, 0.3, 0.55], [2.05, 0.22, 0.95]] as const) b.box(wh, X + (e * mid) / 2, Y + 9.85 + y, 0.9 + d / 2, l + 0.2, h, d, { rz: -e * a });
    const n = 5, step = (mid * 2 - 2.6) / n; for (let i = 0; i <= n; i++) { const x = X - (step * n) / 2 + i * step; b.box(wh, x, Y + 3.95, 1.0, 0.62, 6.3, 0.3); b.box(wh, x, Y + 7.2, 1.05, 0.9, 0.3, 0.45); b.box(wh, x, Y + 0.6, 1.02, 0.8, 0.5, 0.38); } for (let i = 0; i < n; i++) sash(c, X - (step * n) / 2 + (i + 0.5) * step, Y + 1.0, 0.92, step - 1.25, 5.9, fr, pane, [2, 5]);
    for (const e of [-1, 1]) {
      // Side towers: flat tops with slots, a window under a bent cornice, a door.
      const x = X + e * (mid + tower / 2); b.box(yel, x, Y + 5.3, -1.4, tower, 10.6, 5.6); b.box(yel, x, Y + 11.2, -1.2, tower + 0.3, 1.5, 5.4); gate(x, tower + 0.9, 1.35, Y + 10.35, 0.42); for (let k = -3; k <= 3; k++) b.box(fr, x + (k * tower) / 8, Y + 11.35, 1.52, 0.5, 0.42, 0.06); b.box(wh, x, Y + 12.0, -1.2, tower + 0.5, 0.14, 5.6); for (const q of [-1, 1]) b.box(wh, x + q * (tower / 2 - 0.4), Y + 5, 1.45, 0.5, 9.4, 0.18);
      sash(c, x, Y + 5.6, 1.42, 2.4, 1.7, wh, pane, [3, 1]); b.shape(wh, [[-2.1, 0], [2.1, 0], [2.1, 0.22], [0.9, 0.34], [0, 0.85], [-0.9, 0.34], [-2.1, 0.22]], 0.3, x, Y + 7.9, 1.4); b.box(M('wood', e > 0 ? 0xd8dadb : 0x5a3626, { rough: 0.55 }), x, Y + 1.3, 1.46, 1.7, 2.6, 0.12); b.box(wh, x, Y + 2.75, 1.5, 2.2, 0.24, 0.3); c.light(...((q) => [q[0], G + 3, q[1]] as [number, number, number])(F.on(x, 3)), 'porch');
      // Low wings: a medallion over a blind frame.
      const v = X + e * (W / 2 - wing / 2); b.box(yel, v, Y + 4.4, -1.6, wing, 8.8, 4.4); gate(v, wing + 0.6, 0.75, Y + 8.6, 0.36); b.box(yel, v, Y + 9.4, -1.6, wing, 1.2, 4.2); b.box(wh, v, Y + 10.05, -1.6, wing + 0.2, 0.12, 4.4); b.torus(wh, v, Y + 6.3, 0.66, 0.5, 0.08, 26); for (const [dx, dy, w, h] of [[0, 4.5, 1.9, 0.12], [0, 0.9, 1.9, 0.12], [-0.9, 2.7, 0.12, 3.6], [0.9, 2.7, 0.12, 3.6]]) b.box(wh, v + dx, Y + dy, 0.64, w, h, 0.1);
    }
    b.box(yel, X, Y + 5, -8, W - 1, 10, 10);
  });
}

/** The river terminal: a long white frame of columns, a blue wave along the attic, red letters over the roof. */
export function riverTerminal(c: StreetCtx) {
  const { b } = c, blk = c.find('terminal'), S = sides(c, blk.p), wh = M('stone', 0xe3e4e0, { rough: 0.7, snow: 0.85, tile: 1.3 }), blue = M(null, 0x2f5f9e, { rough: 0.5 }), gl = roomGlass(0xffe3b8, 0.8), pan = M('tile', 0xb9c2c6, { rough: 0.6 }), fr = M(null, 0xf0f2f2, { rough: 0.5 }), H = 7.4;
  raise(c, { ...blk, floors: 2 }, { style: 'office', color: '#e3e4e0', roof: 'flat', fh: 3.6, trim: 0xe3e4e0, base: 0x8c8f90 }, false); c.world.prism(blk.p, G - 1, G + 10); washAround(c, blk.p, 0.42);
  for (const s of S) { if (s.l < 3) continue; s.at(0, 0, 0, () => {
    const n = Math.max(1, Math.round(s.l / 3.4)), w = s.l / n; b.box(pan, s.l / 2, H / 2, 0.06, s.l, H, 0.12); b.box(M('granite', 0x6f6d69, { rough: 0.7, snow: 0.8 }), s.l / 2, 0.25, 0.2, s.l + 0.3, 0.5, 0.5);
    for (let i = 0; i < n; i++) { const x = (i + 0.5) * w; b.box(gl, x, 1.95, 0.14, w - 0.75, 2.8, 0.06); for (const q of [-1, 0, 1]) b.box(fr, x + (q * (w - 0.8)) / 2, 1.95, 0.2, 0.07, 2.8, 0.07); b.box(fr, x, 2.7, 0.2, w - 0.8, 0.06, 0.07); sash(c, x, 4.45, 0.1, w - 1.0, 1.7, fr, gl, [2, 0]); if (i % 4 === 1 && s.l > 20) b.box(M('wood', 0x5a3a26, { rough: 0.6 }), x, 1.55, 0.22, 1.7, 2.6, 0.1); }
    for (let i = 0; i <= n; i++) { b.box(wh, i * w, H / 2 + 0.2, 0.62, 0.42, H + 0.4, 0.46, { bevel: 0.03 }); b.box(wh, i * w, 3.75, 0.36, 0.24, 0.3, 0.6); }
    // Attic with the wave.
    b.box(wh, s.l / 2, H + 0.95, 0.42, s.l + 1.5, 1.9, 1.05, { bevel: 0.05 }); const m = Math.round(s.l * 5), top: [number, number][] = [], low: [number, number][] = []; for (let i = 0; i <= m; i++) { const x = (s.l * i) / m; top.push([x, 0.42]); low.push([x, -0.55 + 0.34 * Math.abs(Math.sin(x * 1.35))]); } b.shape(blue, [...low, ...top.reverse()], 0.05, 0, H + 1.05, 0.95); b.box(blue, s.l / 2, H + 1.62, 0.96, s.l + 1.5, 0.07, 0.04);
  }); }
  // Letters on a frame along the roof, towards the square.
  const F = front(S, 0, -1), L = F.l, ry = Math.atan2(F.nx, F.nz), [lx, lz] = F.on(L / 2, -1.2); letters(c, 'РЕЧНОЙ ВОКЗАЛ', lx, G + H + 3.7, lz, 27, 1.9, ry, '#ff4a3a', 1.7, 0.9); c.halo(lx, G + H + 3.6, lz, 0x6a160e, 20);
  F.at(0, H + 2.4, -1.45, () => { for (let i = 0; i <= 14; i++) { b.box(steel(), L / 2 - 14 + i * 2, 1.0, 0, 0.06, 2.4, 0.06); b.tube(steel(), [L / 2 - 14 + i * 2, 2, 0], [L / 2 - 14 + i * 2, -0.2, -1.8], 0.03, 4); } for (const y of [0.35, 2.15]) b.box(steel(), L / 2, y, 0, 28.4, 0.06, 0.06); });
  F.at(L * 0.34, 3.3, 1.4, () => { b.box(blue, 0, 0, 0, 6.4, 0.16, 2.2); b.box(c.lampMat, 0, -0.1, 0.2, 4.8, 0.03, 0.2); }); { const [x, z] = F.on(L * 0.34, 1.8); c.light(x, G + 3, z, 'porch'); c.door(x, z, F.nx, F.nz); }
}

/** Passenger coach on the rails: ribbed grey sides with a red stripe, or an older green one. */
function coach(c: StreetCtx, kind: number) {
  const { b } = c, body = M('ribbed', kind ? 0xaeb4b8 : 0x2f5a48, { rough: 0.5, metal: 0.25, snow: 0.5, tile: 2 }), band = M(null, kind ? 0x596066 : 0x24473a, { rough: 0.5 }), stripe = M(null, kind ? 0xd0252c : 0xd8a63a, { rough: 0.45 }), under = M('metal', 0x2a2c2e, { rough: 0.8, metal: 0.3, snow: 0.3 }), roof = M('metal', 0x7d8387, { rough: 0.6, metal: 0.2, snow: 0.95 }), gl = roomGlass(0xffdca8, 1);
  b.box(body, 0, 2.45, 0, 3.08, 2.6, 23.8, { bevel: 0.06 }); b.sweep(roof, [[-1.55, 3.7], [-1.42, 3.98], [-1.0, 4.2], [-0.4, 4.32], [0.4, 4.32], [1.0, 4.2], [1.42, 3.98], [1.55, 3.7]], -11.9, 11.9, { smooth: true }); for (const e of [-1, 1]) b.shape(band, [[-1.5, 3.7], [1.5, 3.7], [1.0, 4.18], [-1.0, 4.18]], 0.06, 0, 0, e * 11.86); for (const s of [-1, 1]) { b.box(band, s * 1.545, 2.72, 0, 0.03, 0.95, 22); b.box(stripe, s * 1.55, 1.75, 0, 0.03, 0.26, 23.6); for (let i = 0; i < 9; i++) b.box(gl, s * 1.565, 2.72, -9.2 + i * 2.3, 0.02, 0.84, 1.12); for (const e of [-1, 1]) b.box(band, s * 1.56, 2.35, e * 11.1, 0.03, 2.1, 0.86); }
  for (const e of [-1, 1]) { b.box(band, 0, 2.3, e * 11.98, 1.3, 2.3, 0.3); b.box(under, 0, 0.62, e * 8.4, 2.5, 0.5, 3.0); for (const w of [-1.2, 1.2]) for (const s of [-1, 1]) b.cyl(under, s * 0.78, 0.48, e * 8.4 + w, 0.47, 0.47, 0.14, 16, { rz: PI2 }); } b.box(under, 0, 0.78, 0, 2.3, 0.55, 10.5);
}
/** Trains on the tracks behind the station and the masts that carry the wire over them. */
export function railYard(c: StreetCtx, zMid: number) {
  const { b } = c, tank = M('metal', 0x4a4038, { rough: 0.55, metal: 0.3, snow: 0.8 }), box = M('ribbed', 0x7a3a2c, { rough: 0.7, snow: 0.8, tile: 2 }), under = M('metal', 0x26282a, { rough: 0.8, metal: 0.3 }), T = c.place.tracks.slice(0, 7), post = M('metal', 0x8b9296, { rough: 0.6, metal: 0.6 });
  T.forEach((t, row) => { for (let i = 0; i < t.length - 1; i++) { const [ax, az] = t[i], [bx, bz] = t[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.floor(l / 25.2), goods = row % 3 === 2; for (let k = 0; k < n; k++) { const q = ((k + 0.5) * 25.2) / l, x = ax + (bx - ax) * q, z = az + (bz - az) * q; if (Math.abs(z - zMid) > 150 || (row + k) % 9 === 8 || (row === 1 && z > zMid)) continue; b.at(x, G + 0.12, z, Math.atan2(bx - ax, bz - az), () => { if (!goods) coach(c, (row + (k >> 2)) % 5 ? 1 : 0); else for (const e of [-1, 1]) { b.box(under, 0, 0.75, e * 6.2, 2.6, 0.5, 11.4); if ((k + row) % 2) b.cyl(tank, 0, 2.45, e * 6.2, 1.5, 1.5, 10.8, 18, { rx: PI2 }); else b.box(box, 0, 2.3, e * 6.2, 3, 2.6, 11.2); } }); } } });
  const at = (z: number) => T.flatMap((t) => t.slice(1).flatMap((q, i) => { const p = t[i]; return (p[1] - z) * (q[1] - z) <= 0 && p[1] !== q[1] ? [p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1])] : []; }));
  for (let z = zMid - 140; z <= zMid + 140; z += 56) { const xs = at(z); if (xs.length < 2) continue; const x0 = Math.min(...xs) - 3.2, x1 = Math.min(Math.max(...xs) + 3.2, x0 + 46); for (const x of [x0, x1]) for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]]) b.box(post, x + dx, G + 4.6, z + dz, 0.09, 9.2, 0.09); for (const y of [8.4, 9.2]) b.box(post, (x0 + x1) / 2, G + y, z, x1 - x0, 0.1, 0.1); for (let x = x0; x < x1 - 1; x += 1.6) b.tube(post, [x, G + 8.4, z], [x + 0.8, G + 9.2, z], 0.03, 4), b.tube(post, [x + 0.8, G + 9.2, z], [x + 1.6, G + 8.4, z], 0.03, 4); }
}
