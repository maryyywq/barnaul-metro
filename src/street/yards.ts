/** Life between the houses: fences and car parks from the map, cars by the kerb, playgrounds, a hockey rink, bins, pipes, billboards. */
import * as THREE from 'three';
import type { P2 } from '../gfx/Builder';
import { M, steel, darkSteel } from '../gfx/materials';
import { canvas, canvasTexture } from '../gfx/textures';
import { addLampLight } from '../gfx/lamplight';
import { DISPLAY, fit, logo, TEXT } from '../gfx/signs';
import { hashStr, rng, type Rng } from '../core/math';
import { GROUND as G } from '../world/layout';
import type { StreetCtx, StreetPlan } from './Street';
import type { Clear, Stop } from './furniture';
import type { Lanes } from './ground';
import { frame, inside, toLine, type FenceKind } from './places';
import { LIGHT, ROAD, Z0, Z1, ZEBRA } from './avenue';

// ---------- fences
const fenceMats = new Map<string, THREE.MeshStandardMaterial>();
/** One panel of a fence, repeated along it: length and height in metres and its picture. */
const PANEL: Record<Exclude<FenceKind, 'h'> | 'p', { w: number; h: number; see: boolean; draw(g: CanvasRenderingContext2D, W: number, H: number, r: Rng): void }> = {
  b: { w: 3, h: 1.7, see: true, draw(g, W, H) { g.fillStyle = '#2f3b38'; const m = W / 3; g.fillRect(0, 0, m * 0.07, H); g.fillRect(0, H * 0.12, W, m * 0.035); g.fillRect(0, H * 0.84, W, m * 0.035); for (let i = 1; i < 21; i++) g.fillRect((W * i) / 21 - m * 0.009, H * 0.04, m * 0.018, H * 0.9); } },
  p: { w: 2.6, h: 1.5, see: true, draw(g, W, H) { const m = W / 2.6; g.strokeStyle = g.fillStyle = '#e4e7e8'; g.lineWidth = m * 0.022; g.fillRect(0, 0, m * 0.06, H); for (const y of [0.1, 0.5, 0.9]) g.fillRect(0, H * y - m * 0.012, W, m * 0.024); for (let i = 0; i < 24; i++) g.fillRect((W * i) / 24, H * 0.1, m * 0.007, H * 0.8); } },
  c: { w: 2.5, h: 1.6, see: true, draw(g, W, H) { const m = W / 2.5; g.fillStyle = '#6d7478'; g.fillRect(0, 0, m * 0.06, H); g.fillRect(0, 0, W, m * 0.03); g.strokeStyle = '#8a9296'; g.lineWidth = m * 0.008; for (let i = -H; i < W; i += m * 0.07) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + H, H); g.moveTo(i + H, 0); g.lineTo(i, H); g.stroke(); } } },
  g: { w: 2.5, h: 0.85, see: true, draw(g, W, H) { const m = W / 2.5; g.fillStyle = '#6b7175'; g.fillRect(0, H * 0.2, m * 0.1, H); const q = g.createLinearGradient(0, H * 0.05, 0, H * 0.45); q.addColorStop(0, '#c4c9cc'); q.addColorStop(0.3, '#7d8387'); q.addColorStop(0.5, '#c9ced1'); q.addColorStop(0.75, '#7a8084'); q.addColorStop(1, '#b4babd'); g.fillStyle = q; g.fillRect(0, H * 0.05, W, H * 0.4); } },
  d: { w: 3, h: 1.8, see: true, draw(g, W, H, r) { const n = 21; for (let i = 0; i < n; i++) { const c = 62 + r() * 34, t = H * (0.02 + r() * 0.03); g.fillStyle = `rgb(${c * 1.12},${c},${c * 0.82})`; g.fillRect((W * i) / n + 1, t, W / n - 1.5, H - t); g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 3; k++) g.fillRect((W * (i + r())) / n, t, 1, H); } } },
  // The concrete slab with a rhomb pattern that every factory in the country has.
  w: { w: 3.9, h: 2.2, see: false, draw(g, W, H, r) {
    g.fillStyle = '#a29f97'; g.fillRect(0, 0, W, H); const nx = 8, ny = 5, w = W / nx, h = (H * 0.86) / ny, y0 = H * 0.05; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = i * w, y = y0 + j * h, X = x + w / 2, Y = y + h / 2; for (const [c, a, b, d, e] of [['#bdbab2', x, y, x + w, y], ['#8f8c85', x + w, y, x + w, y + h], ['#6f6c66', x + w, y + h, x, y + h], ['#aaa79f', x, y + h, x, y]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(a, b); g.lineTo(d, e); g.lineTo(X, Y); g.fill(); } }
    g.fillStyle = '#8b8882'; g.fillRect(0, 0, W * 0.022, H); g.fillStyle = 'rgba(40,36,30,.5)'; g.fillRect(0, 0, 3, H); for (let i = 0; i < 40; i++) { const x = r() * W, l = H * (0.1 + r() * 0.6); g.fillStyle = `rgba(48,42,34,${0.05 + r() * 0.12})`; g.fillRect(x, 0, 2 + r() * 9, l); } g.fillStyle = 'rgba(60,54,46,.35)'; g.fillRect(0, H * 0.92, W, H * 0.08);
  } },
};
function fenceMat(k: keyof typeof PANEL): THREE.MeshStandardMaterial {
  const old = fenceMats.get(k); if (old) return old; const p = PANEL[k], [c, g] = canvas(512, Math.round((512 * p.h) / p.w)); g.clearRect(0, 0, c.width, c.height); p.draw(g, c.width, c.height, rng(k.charCodeAt(0))); const t = canvasTexture(c); t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, metalness: 0, side: THREE.DoubleSide, vertexColors: true, transparent: p.see, depthWrite: !p.see || k === 'd' }); if (p.see) m.userData.order = 2; if (k === 'd') m.alphaTest = 0.5; m.onBeforeCompile = (s) => addLampLight(s); m.customProgramCacheKey = () => 'lamplit'; fenceMats.set(k, m); return m;
}
export function fence(c: StreetCtx, kind: FenceKind | 'p', p: P2[], solid = true) {
  const { b } = c; if (kind === 'h') { for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.3)); for (let k = 0; k < n; k++) c.tree('bush', ax + ((bx - ax) * (k + 0.5)) / n, az + ((bz - az) * (k + 0.5)) / n, 0.5 + c.r() * 0.2); } return; }
  const q = PANEL[kind], m = fenceMat(kind), cap = M(null, 0xdfe6ee, { rough: 0.95 }); let u = 0; for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az); if (l < 0.3) continue; const n = Math.max(1, Math.round(l / q.w)), y = G - 0.02; b.wall(m, [ax, az], [bx, bz], y, y + q.h, u, u + n, 0, 1); u = 0;
    if (kind === 'w' || kind === 'd') { const nx = (-(bz - az) / l) * 0.07, nz = ((bx - ax) / l) * 0.07; b.quad(cap, [ax + nx, y + q.h + 0.05, az + nz], [bx + nx, y + q.h + 0.05, bz + nz], [bx - nx, y + q.h + 0.05, bz - nz], [ax - nx, y + q.h + 0.05, az - nz]); b.wall(cap, [ax + nx, az + nz], [bx + nx, bz + nz], y + q.h - 0.02, y + q.h + 0.05, 0, l, 0, 0.1); b.wall(cap, [bx - nx, bz - nz], [ax - nx, az - nz], y + q.h - 0.02, y + q.h + 0.05, 0, l, 0, 0.1); }
    if (solid && Math.min(Math.abs(ax), Math.abs(bx)) < 100) { const nx = (-(bz - az) / l) * 0.08, nz = ((bx - ax) / l) * 0.08; c.world.prism([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], G - 1, G + q.h); }
  }
}

// ---------- cars at rest
/** Distance from a point to a line of the map. */

/** Stand cars in rows across a car park. */
function lot(c: StreetCtx, p: P2[], fill: number) {
  const f = frame(p), { r } = c, C = Math.cos(f.ry), S = Math.sin(f.ry), at = (u: number, v: number): P2 => [f.x + u * C + v * S, f.z - u * S + v * C], rows: [number, number][] = f.d < 9 ? [[0, 0]] : f.d < 16 ? [[-f.d / 2 + 2.8, Math.PI]] : [[-f.d / 2 + 2.8, Math.PI], [f.d / 2 - 2.8, 0]]; if (f.d > 28) for (let v = -f.d / 2 + 13.8; v < f.d / 2 - 11; v += 16) rows.push([v, 0], [v + 5, Math.PI]);
  for (const [v, turn] of rows) for (let u = -f.w / 2 + 1.6; u < f.w / 2 - 1.2; u += 2.75) { if (r() > fill) continue; const [x, z] = at(u, v), ok = [[-1, -2.2], [1, -2.2], [1, 2.2], [-1, 2.2]].every(([a, b]) => { const q = at(u + a, v + b); return inside(q[0], q[1], p); }); if (ok && Math.abs(x) > 34 && !c.place.trams.some((t) => toLine(t, x, z) < 3) && !c.place.blocks.some((b) => Math.abs(b.cx - x) < 90 && Math.abs(b.cz - z) < 90 && inside(x, z, b.p))) c.car(x + (r() - 0.5) * 0.3, z + (r() - 0.5) * 0.5, f.ry + turn + (r() < 0.25 ? Math.PI : 0) + (r() - 0.5) * 0.06); }
}
function parked(c: StreetCtx, plan: StreetPlan, lanes: Lanes, clear: Clear, stops: Stop[]) {
  const { r, place: pl } = c, edge = lanes.from + lanes.n * lanes.w, spots: P2[] = [], near = (x: number, z: number, d: number) => spots.some((q) => Math.hypot(q[0] - x, q[1] - z) < d);
  for (const q of pl.lots) lot(c, q, 0.62);
  // By the kerb, where a third lane would be.
  if (!plan.village) for (const s of [1, -1]) { if (ROAD - edge - s * lanes.mid <= 3.6) continue; const at = stops.filter((q) => q.s === s); for (let z = Z0 + 4, run = 0; z < Z1 - 4; z += 6.2) { if (run <= 0 && r() < 0.62) { continue; } if (run <= 0) run = 1 + Math.floor(r() * 5); run--; if (!clear(s, z, 6) || pl.trams.some((t) => toLine(t, s * (ROAD - 1.4), z) < 3.4) || Math.abs(z - LIGHT) < 13 || Math.abs(z - ZEBRA) < 13 || at.some((q) => { const back = (q.z - z) * -s; return back > -48 && back < 44; })) continue; c.car(s * (ROAD - 1.25 - r() * 0.25), z + r() * 0.8, (s > 0 ? Math.PI : 0) + (r() - 0.5) * 0.05); } }
  // Along the drives of the yards.
  let n = 0; for (const q of pl.roads) {
    if (q.foot || q.w > 8 || n > 62) continue; for (let i = 1; i < q.p.length; i++) {
      const [ax, az] = q.p[i - 1], [bx, bz] = q.p[i], l = Math.hypot(bx - ax, bz - az); if (l < 6) continue; const dx = (bx - ax) / l, dz = (bz - az) / l; for (let d = 3.2; d < l - 3; d += 5.9) {
        if (r() > (plan.village ? 0.05 : 0.24)) continue; const s = r() < 0.5 ? 1 : -1, o = q.w / 2 + 0.7, x = ax + dx * d - dz * s * o, z = az + dz * d + dx * s * o; if (Math.abs(x) < 37 || Math.abs(x) > 128 || z < -205 || z > 45 || near(x, z, 5.6) || c.squares.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) continue;
        const hit = [-2.3, 0, 2.3].some((u) => { const X = x + dx * u, Z = z + dz * u; return pl.blocks.some((b) => Math.abs(b.cx - X) < 90 && Math.abs(b.cz - Z) < 90 && (inside(X, Z, b.p) || inside(X - dz * s * 1.3, Z + dx * s * 1.3, b.p))) || pl.roads.some((w) => w !== q && !w.foot && toLine(w.p, X, Z) < w.w / 2 + 1) || pl.trams.some((t) => toLine(t, X, Z) < 2.6); });
        if (hit) continue; spots.push([x, z]); c.car(x, z, Math.atan2(dx, dz) + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.08); n++;
      }
    }
  }
}

// ---------- yards
const paint = (color: number) => M('metal', color, { rough: 0.55, snow: 0.85 });
/** Swings, a slide, the climbing rocket every yard once had, a sandbox with a mushroom roof. */
function playground(c: StreetCtx, x: number, z: number, ry: number) {
  const { b } = c, red = paint(0xc0392b), blue = paint(0x2b6cb0), yel = paint(0xe0a92b), wood = M('wood', 0xa9754a, { rough: 0.8, snow: 0.9 });
  b.at(x, G, z, ry, () => {
    for (const s of [-1.9, 1.9]) for (const e of [-1, 1]) b.tube(blue, [-5 + s, 2.3, 0], [-5 + s, 0, e * 0.95], 0.04, 6); b.tube(blue, [-6.9, 2.3, 0], [-3.1, 2.3, 0], 0.045, 6); for (const s of [-0.9, 0.9]) { for (const e of [-0.22, 0.22]) b.tube(darkSteel(), [-5 + s + e, 2.3, 0], [-5 + s + e, 0.5, 0.08], 0.012, 4); b.box(wood, -5 + s, 0.48, 0.08, 0.5, 0.04, 0.22); }
    // Rocket
    const ring = (y: number, R: number, m: THREE.Material) => b.torus(m, 0, y, 0, R, 0.028, 18, { rx: Math.PI / 2 }); for (const [y, R] of [[0.5, 1.0], [1.2, 1.05], [1.9, 0.95], [2.6, 0.72]] as const) ring(y, R, y > 1.5 ? red : yel); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, C = Math.cos(a), S = Math.sin(a), P: [number, number][] = [[1.0, 0], [1.05, 1.2], [0.95, 1.9], [0.72, 2.6], [0, 3.7]]; for (let k = 1; k < P.length; k++) b.tube(i % 2 ? red : blue, [C * P[k - 1][0], P[k - 1][1], S * P[k - 1][0]], [C * P[k][0], P[k][1], S * P[k][0]], 0.024, 5); }
    // Slide
    b.box(yel, 4.6, 1.5, -0.6, 1.0, 0.06, 1.0); for (const u of [-0.45, 0.45]) for (const v of [-0.45, 0.45]) b.box(red, 4.6 + u, 1.25, -0.6 + v, 0.07, 2.5, 0.07); b.box(blue, 4.6, 2.55, -0.6, 1.3, 0.08, 1.3); b.box(paint(0x8fb4c8), 4.6, 0.82, 1.15, 0.6, 0.05, 2.9, { rx: 0.5 }); for (const u of [-0.3, 0.3]) b.box(red, 4.6 + u, 0.92, 1.15, 0.04, 0.2, 2.9, { rx: 0.5 }); for (let i = 0; i < 5; i++) b.box(red, 4.6, 0.25 + i * 0.28, -1.25 - (4 - i) * 0.1, 0.6, 0.05, 0.05);
    for (const [u, v, w, d] of [[-0.3, 4.3, 2.6, 0.16], [-0.3, 6.7, 2.6, 0.16], [-1.6, 5.5, 0.16, 2.5], [1.0, 5.5, 0.16, 2.5]]) b.box(wood, u, 0.18, v, w, 0.34, d); b.cyl(yel, -0.3, 1.1, 5.5, 0.05, 0.05, 2.2, 8); b.lathe(red, -0.3, 1.9, 5.5, [[1.5, 0], [1.2, 0.35], [0.6, 0.6], [0, 0.7]], 14); for (const u of [-4.5, 4.2]) { b.box(wood, u, 0.44, 5.4, 1.7, 0.07, 0.42); for (const e of [-0.7, 0.7]) b.box(darkSteel(), u + e, 0.21, 5.4, 0.06, 0.42, 0.38); }
  });
  const R = 9; c.ground.spot(x, z, R, [0, 0.8, 0]); c.claim(x - R, z - R, x + R, z + R); for (const [u, v, w] of [[-5, 0, 1.2], [0, 0, 1.1], [4.6, 0.3, 1]]) { const X = x + u * Math.cos(ry) + v * Math.sin(ry), Z = z - u * Math.sin(ry) + v * Math.cos(ry); c.solid(X - w, Z - w, X + w, Z + w, 2.2); }
}
/** Yard rink: painted boards, nets behind the goals, lamps on wooden poles. */
function rink(c: StreetCtx, x: number, z: number, ry: number) {
  const { b } = c, L = 15, W = 7.5, R = 3, white = M(null, 0xe9ecec, { rough: 0.7, snow: 0.6 }), blue = M(null, 0x2b5fa8, { rough: 0.7, snow: 0.6 }), pts: P2[] = []; for (const [cx, cz, a0] of [[L - R, W - R, 0], [-L + R, W - R, 1], [-L + R, -W + R, 2], [L - R, -W + R, 3]]) for (let i = 0; i <= 4; i++) { const a = ((a0 + i / 4) * Math.PI) / 2; pts.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); }
  b.at(x, G, z, ry, () => {
    b.poly(M(null, 0xb9cfdd, { rough: 0.16, env: 1.4 }), pts, 0.07); for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 3)); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; b.box((i + k) % 3 ? white : blue, p[0] + (q[0] - p[0]) * u, 0.62, p[1] + (q[1] - p[1]) * u, l / n, 1.2, 0.07, { ry: -Math.atan2(q[1] - p[1], q[0] - p[0]) }); } b.box(M(null, 0xe0a92b, { rough: 0.7, snow: 0.9 }), (p[0] + q[0]) / 2, 1.24, (p[1] + q[1]) / 2, l, 0.05, 0.12, { ry: -Math.atan2(q[1] - p[1], q[0] - p[0]) }); }
    const red = M(null, 0xc8372d, { rough: 0.6 }); b.box(red, 0, 0.075, 0, 0.16, 0.006, W * 2 - 0.3); for (const s of [-1, 1]) { b.box(blue, s * 4.6, 0.075, 0, 0.16, 0.006, W * 2 - 0.3); for (const e of [-0.92, 0.92]) b.tube(red, [s * (L - 2.4), 0, e], [s * (L - 2.4), 1.22, e], 0.03, 6); b.tube(red, [s * (L - 2.4), 1.22, -0.92], [s * (L - 2.4), 1.22, 0.92], 0.03, 6); b.box(M(null, 0xe6e8e8, { rough: 0.9 }), s * (L - 1.75), 0.6, 0, 0.03, 1.1, 1.84); }
    for (const s of [-1, 1]) for (const e of [-1, 1]) { b.cyl(M('wood', 0x6b5a48, { rough: 0.9, snow: 0.3 }), s * L * 0.62, 3.4, e * (W + 0.6), 0.11, 0.09, 6.8, 8); b.box(darkSteel(), s * L * 0.62, 6.7, e * (W + 0.3), 0.5, 0.22, 0.3); }
  });
  const C = Math.cos(ry), S = Math.sin(ry), at = (u: number, v: number): P2 => [x + u * C + v * S, z - u * S + v * C], ring = pts.map(([u, v]) => at(u, v)); for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (-(q[1] - p[1]) / l) * 0.08, nz = ((q[0] - p[0]) / l) * 0.08; if (i !== 2) c.world.prism([[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]], G - 1, G + 1.25); }
  c.ground.fill(pts.map(([u, v]) => at(u * 1.14, v * 1.26)), [0, 0.9, 0.05]); c.claim(x - 17, z - 17, x + 17, z + 17); for (const s of [-1, 1]) for (const e of [-1, 1]) { const [X, Z] = at(s * L * 0.62, e * (W + 0.1)); c.light(X, G + 6.6, Z, 'walk'); }
}
/** Bins on a concrete pad with a fence on three sides. */
function bins(c: StreetCtx, x: number, z: number, ry: number) {
  const { b } = c, side = M('metal', 0x4f7f5c, { rough: 0.7, snow: 0.6 }), bin = M('metal', 0x3f6f4c, { rough: 0.6, snow: 1 }); b.at(x, G, z, ry, () => { b.box(M('concrete', 0x8f8d88, { rough: 0.95, snow: 0.8 }), 0, 0.05, 0, 5.6, 0.12, 2.6); b.box(side, 0, 0.9, -1.25, 5.6, 1.6, 0.05); for (const s of [-1, 1]) b.box(side, s * 2.8, 0.9, -0.1, 0.05, 1.6, 2.3); for (let i = -1; i <= 1; i++) { b.box(bin, i * 1.75, 0.72, -0.25, 1.25, 1.0, 0.95, { bevel: 0.04 }); b.box(M(null, 0x24282a, { rough: 0.7, snow: 1 }), i * 1.75, 1.26, -0.25, 1.3, 0.07, 1.0); } });
  c.claim(x - 4, z - 4, x + 4, z + 4); c.ground.rect(x - 3.6, z - 3.6, x + 3.6, z + 3.6, [0.12, 1, 0.45]); c.solid(x - 2.6, z - 1.6, x + 2.6, z + 1.6, 1.7);
}
/** Frame for beating carpets and lines for washing. */
function lines(c: StreetCtx, x: number, z: number, ry: number) { const { b } = c, m = paint(0x5f7f8a); b.at(x, G, z, ry, () => { for (const v of [-2.4, 0, 2.4]) { for (const u of [-1, 1]) b.tube(m, [u, 0, v], [u, 2, v], 0.035, 6); b.tube(m, [-1.25, 2, v], [1.25, 2, v], 0.035, 6); } for (const u of [-0.8, -0.3, 0.3, 0.8]) b.tube(steel(), [u, 2.03, -2.4], [u, 2.03, 2.4], 0.008, 4); }); c.claim(x - 3, z - 3, x + 3, z + 3); c.ground.spot(x, z, 3, [0, 0.7, 0]); c.solid(x - 1.1, z - 1.1, x + 1.1, z + 1.1, 2); }

/** Heating main above the ground: two silver pipes on low supports that jump over every drive. */
function pipes(c: StreetCtx) {
  const { b, place: pl } = c, tin = M('metal', 0xb4b9bc, { rough: 0.42, metal: 0.75, snow: 0.95 }), leg = M('concrete', 0x8d8b86, { rough: 0.95, snow: 0.6 }); let best: P2[] = [];
  // The longest free line parallel to the avenue behind the first houses.
  for (let x0 = 38; x0 < 120; x0 += 3) for (const s of [1, -1]) { let run: P2[] = [], skip = 0; for (let z = -215; z < 50; z += 4) { const X = s * x0, ok = c.free(X, z, 2), road = !ok && !pl.blocks.some((q) => Math.abs(q.cx - X) < 90 && Math.abs(q.cz - z) < 90 && (inside(X, z, q.p) || inside(X + 1.5, z, q.p) || inside(X - 1.5, z, q.p))); if (ok) { run.push([X, z]); skip = 0; } else if (road && run.length && skip < 3) { skip++; run.push([X, z]); } else { if (run.length > best.length) best = run; run = []; skip = 0; } } if (run.length > best.length) best = run; }
  while (best.length && !c.free(best[best.length - 1][0], best[best.length - 1][1], 1)) best.pop(); if (best.length < 9) return; best = best.slice(0, 34); const X = best[0][0], low = (z: number) => c.free(X, z, 1);
  for (const e of [-0.34, 0.34]) { let y = G + 0.75; best.forEach(([, z], i) => { if (!i) return; const p = best[i - 1][1], want = low(z) && low(p) ? G + 0.75 : G + 4.7; if (want !== y) { b.cyl(tin, X + e, (y + want) / 2, p, 0.2, 0.2, Math.abs(want - y) + 0.36, 10); y = want; } b.tube(tin, [X + e, y, p - 0.05], [X + e, y, z + 0.05], 0.2, 10); if (e < 0) { if (y < G + 1) b.box(leg, X, G + 0.26, (p + z) / 2, 1.2, 0.56, 0.4); else if (i % 2) for (const q of [-0.7, 0.7]) b.cyl(darkSteel(), X + q, G + 2.2, p + 0.4, 0.07, 0.07, 4.4, 6); } }); }
  for (const [, z] of best) if (low(z)) { c.claim(X - 1, z - 2, X + 1, z + 2); c.solid(X - 0.6, z - 2, X + 0.6, z + 2, 1); }
}

// ---------- billboards
type Art = (g: CanvasRenderingContext2D, W: number, H: number) => void;
const title = (g: CanvasRenderingContext2D, t: string, x: number, y: number, w: number, s: number, color: string, font = DISPLAY) => { const k = fit(g, t, w, s, font, 700); g.font = `700 ${k}px ${font}`; g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); };
const ART: Art[] = [
  (g, W, H) => { g.fillStyle = '#e0352b'; g.fillRect(0, 0, W, H); logo(g, W * 0.17, H * 0.5, H * 0.62, '#ffffff', '#e0352b'); title(g, 'Метро Барнаула', W * 0.35, H * 0.4, W * 0.6, H * 0.18, '#fff'); title(g, '15 станций. Вам по пути', W * 0.35, H * 0.64, W * 0.6, H * 0.12, '#ffd8d2', TEXT); title(g, 'Поезда каждые три минуты', W * 0.35, H * 0.82, W * 0.6, H * 0.09, '#ffd8d2', TEXT); },
  (g, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0d2747'); q.addColorStop(1, '#2d6aa3'); g.fillStyle = q; g.fillRect(0, 0, W, H); const r = rng(12); g.fillStyle = '#fff'; for (let i = 0; i < 120; i++) { g.globalAlpha = 0.3 + r() * 0.7; g.beginPath(); g.arc(r() * W, r() * H, 1 + r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; for (const [x, k] of [[0.12, 1], [0.21, 0.72], [0.9, 0.9]]) for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#1f7a4c' : '#17653e'; const y = H * (1 - 0.72 * k + i * 0.17 * k), w = W * (0.025 + i * 0.016) * k; g.beginPath(); g.moveTo(W * x, y); g.lineTo(W * x + w, y + H * 0.26 * k); g.lineTo(W * x - w, y + H * 0.26 * k); g.fill(); } title(g, 'С Новым годом,', W * 0.33, H * 0.42, W * 0.5, H * 0.2, '#fff'); title(g, 'Барнаул!', W * 0.33, H * 0.7, W * 0.5, H * 0.2, '#ffd257'); },
  (g, W, H) => { g.fillStyle = '#f4b52c'; g.fillRect(0, 0, W, H); g.fillStyle = '#e09a12'; const R = H * 0.13; for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) { g.beginPath(); for (let a = 0; a < 6; a++) { const t = (a * Math.PI) / 3 + Math.PI / 6; g.lineTo(W * 0.66 + i * R * 1.9 + (j % 2) * R * 0.95 + Math.cos(t) * R * 0.92, j * R * 1.65 + Math.sin(t) * R * 0.92); } g.fill(); } title(g, 'Алтайский мёд', W * 0.05, H * 0.45, W * 0.56, H * 0.2, '#2a1a05'); title(g, 'Зимой теплее', W * 0.05, H * 0.68, W * 0.5, H * 0.12, '#4a3009', TEXT); },
  (g, W, H) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#6fb3dc'); q.addColorStop(1, '#e8f1f6'); g.fillStyle = q; g.fillRect(0, 0, W, H); const r = rng(3), ridge = (y: number, a: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 14; i++) g.lineTo((W * i) / 14, y - (i % 2 ? a : a * 0.3) * (0.5 + r() * 0.7)); g.lineTo(W, H); g.fill(); }; ridge(H * 0.75, H * 0.4, '#f7fafc'); ridge(H * 0.86, H * 0.26, '#8fb0c6'); ridge(H, H * 0.2, '#2b5b46'); title(g, 'В горы на выходные', W * 0.05, H * 0.24, W * 0.72, H * 0.16, '#12344d'); title(g, 'Автобусы от автовокзала', W * 0.05, H * 0.4, W * 0.5, H * 0.09, '#12344d', TEXT); },
  (g, W, H) => { g.fillStyle = '#1f3d35'; g.fillRect(0, 0, W, H); g.fillStyle = '#f0e4c8'; for (let i = 0; i < 9; i++) { g.save(); g.translate(W * (0.66 + (i % 3) * 0.12), H * (0.25 + Math.floor(i / 3) * 0.26)); g.rotate(i * 0.7); g.beginPath(); g.ellipse(0, 0, H * 0.11, H * 0.08, 0, 0, 7); g.fill(); g.restore(); } title(g, 'Пельменная у вокзала', W * 0.05, H * 0.42, W * 0.52, H * 0.17, '#f0e4c8'); title(g, 'Лепим при вас', W * 0.05, H * 0.66, W * 0.4, H * 0.12, '#c9d8c4', TEXT); },
];
export function billboard(c: StreetCtx, x: number, z: number, i: number) {
  const { b, plates: p } = c, m = M('metal', 0x565d62, { rough: 0.5, metal: 0.6, snow: 0.9 }), y = G + 5.9, a = p.cell(`ad${i % ART.length}`, 660, 330, ART[i % ART.length]), q = p.cell(`ad${(i + 1) % ART.length}`, 660, 330, ART[(i + 1) % ART.length]);
  b.cyl(m, x, G + 2.2, z, 0.2, 0.17, 4.4, 12); b.box(m, x, y, z, 6.2, 3.2, 0.34); p.hang(a, 6, 3, x, y, z + 0.19, 0, 0.55); p.hang(q, 6, 3, x, y, z - 0.19, Math.PI, 0.55); for (const s of [-1, 1]) for (const e of [-1.9, 0, 1.9]) { b.tube(m, [x + e, G + 4.25, z + s * 0.15], [x + e, G + 4.2, z + s * 1.0], 0.025, 5); b.box(m, x + e, G + 4.24, z + s * 1.05, 0.34, 0.1, 0.16); } c.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 4); c.ground.spot(x, z, 1.4, [0, 0.5, 0]);
}

/** Everything between the houses; called when houses, roads and landmarks have taken their places. */
export function yards(c: StreetCtx, plan: StreetPlan, lanes: Lanes, clear: Clear, stops: Stop[]) {
  const { r, place: pl, free, st } = c;
  for (const f of pl.fences) { let run: P2[] = []; const flush = () => { if (run.length > 1) fence(c, f.kind === 'b' && hashStr(st.id) % 3 === 0 ? 'p' : f.kind, run); run = []; }; for (const q of f.p) { if (Math.abs(q[0]) < 31.5 || plan.empty?.some(([x0, z0, x1, z1]) => q[0] > x0 && q[0] < x1 && q[1] > z0 && q[1] < z1)) flush(); else run.push(q); } flush(); }
  parked(c, plan, lanes, clear, stops);
  // Look for room among the flats, nearest to the walker first.
  const homes = pl.blocks.filter((q) => ['panel', 'block', 'stalin', 'brick', 'tower'].includes(q.kind) && q.floors > 2 && Math.abs(q.cx) < 130 && q.cz > -220 && q.cz < 60), room = (R: number, far: number): P2 | null => { let best: P2 | null = null, bd = 1e9; for (let x = 38 + R; x < 130; x += 3) for (const s of [1, -1]) for (let z = -200 + R; z < 40 - R; z += 4) { const X = s * x, d = x + Math.abs(z + 80) * 0.35; if (d >= bd || !homes.some((q) => Math.hypot(q.cx - X, q.cz - z) < far) || !free(X, z, R)) continue; bd = d; best = [X, z]; } return best; };
  if (homes.length > 3 && !plan.village) {
    const a = room(9, 60); if (a) playground(c, a[0], a[1], hashStr(st.id) % 2 ? 0 : Math.PI / 2); if (['transmash', 'potok', 'malakhova', 'pavlovsky', 'kosmonavtov', 'yubileyny', 'izumrudny', 'demidovskaya'].includes(st.id)) { const q = room(15, 80); if (q) rink(c, q[0], q[1], r() < 0.5 ? 0 : Math.PI / 2); }
    for (let i = 0; i < 2; i++) { const q = room(4, 45); if (q) bins(c, q[0], q[1], r() < 0.5 ? 0 : Math.PI / 2); } const l = room(3, 40); if (l) lines(c, l[0], l[1], r() * 3);
  }
  if (['transmash', 'potok', 'kosmonavtov', 'malakhova', 'kutuzovskaya', 'pokrovskaya', 'izumrudny'].includes(st.id)) pipes(c);
  if (lanes.n > 1 && !['sovetov', 'rechnoy', 'izumrudny'].includes(st.id)) for (const [i, [s, z]] of ([[1, -146], [-1, -46], [1, -8], [-1, -152]] as const).entries()) if (clear(s, z, 3) && !stops.some((q) => q.s === s && Math.abs(q.z - z) < 9)) billboard(c, s * 25.2, z, i + hashStr(st.id));
}
