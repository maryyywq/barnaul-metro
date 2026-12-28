/** What stands along the avenue: stops, lamps, lights, signs, wires, railings, trees, benches, the coffee kiosk. */
import * as THREE from 'three';
import type { Builder, P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, glass, blackMat } from '../gfx/materials';
import { canvas, canvasTexture } from '../gfx/textures';
import { DISPLAY, panel, poster, textSign, TEXT } from '../gfx/signs';
import { FACTS } from '../data/facts';
import { hatch } from './homely';
import { clamp, hashStr } from '../core/math';
import { GROUND as G } from '../world/layout';
import type { StationInfo } from '../data/network';
import type { StreetCtx, StreetPlan } from './Street';
import type { Lanes } from './ground';
import { inside, toLine, type Place } from './places';
import { LIGHT, MID, Z0, Z1, ZEBRA } from './avenue';
import { numbers, wired } from './transit';
import { WIRE } from './vehicles';
import { signal } from './Traffic';
import { roadSign, stopPlate, streetPointer } from './plates';

/** A bus stop of the avenue: side, place and name. */
export interface Stop { s: 1 | -1; z: number; name: string }
export type Clear = (s: number, z: number, m?: number) => boolean;

/** Stops stand where the real ones are; where there is none, at the first free place. */
export function avenueStops(pl: Place, bus: string, clear: Clear): Stop[] {
  return ([1, -1] as const).map((s) => {
    const real = pl.stops.filter((q) => !q.tram && Math.sign(q.x) === s && Math.abs(q.x) < 32 && q.z > Z0 + 14 && q.z < 3).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0], any = pl.stops.find((q) => !q.tram && Math.abs(q.x) < 32), ok = (z: number) => clear(s, z, 4) && Math.abs(z - LIGHT) > 8.5 && Math.abs(z - ZEBRA) > 8 && (z < -106 || z > -73);
    return { s, z: [...(real ? [real.z, real.z - 6, real.z + 6] : []), ...(s > 0 ? [-46, -36, -24, -150] : [-112, -122, -146, -30, -40])].find(ok) ?? -160, name: real?.name ?? any?.name ?? bus };
  });
}

/** Tubes that never get thinner than a pixel; they fade instead. */
let wire: THREE.MeshBasicMaterial | null = null;
export function wireMat(): THREE.MeshBasicMaterial {
  if (wire) return wire; const m = (wire = new THREE.MeshBasicMaterial({ color: 0x15171a, vertexColors: true, transparent: true })); m.userData.order = 3;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vThin;')
      .replace('#include <project_vertex>', 'float far = length( ( modelViewMatrix * vec4( transformed, 1.0 ) ).xyz ), px = far * 0.00085; vThin = clamp( 0.013 / px, 0.16, 1.0 ); transformed += normal * max( 0.0, px - 0.013 );\n#include <project_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin;').replace('#include <color_fragment>', 'diffuseColor.a *= vThin;');
  };
  m.customProgramCacheKey = () => 'wire'; return m;
}

type V3 = [number, number, number];
/** Wire in short pieces: its width on the screen follows the distance, which only the ends of a piece know. */
const strand = (b: Builder, a: V3, e: V3) => { const n = Math.max(1, Math.ceil(Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]) / 14)), at = (i: number): V3 => [0, 1, 2].map((k) => a[k] + ((e[k] - a[k]) * i) / n) as V3; for (let i = 0; i < n; i++) b.tube(wireMat(), at(i), at(i + 1), 0.013, 4); };

/** Lamps of the car lights and of the walkers' lights, drawn anew whenever they change. */
function lights(clock: () => number, tick: ((t: number, dt: number) => void)[]) {
  const [cc, c] = canvas(64, 192), [wc, w] = canvas(64, 192), ct = canvasTexture(cc), wt = canvasTexture(wc), mat = (t: THREE.Texture) => { const m = new THREE.MeshBasicMaterial({ map: t, vertexColors: true, color: new THREE.Color(2.3, 2.3, 2.3), side: THREE.DoubleSide }); m.userData.own = true; return m; }, car = mat(ct), walk = mat(wt); let was = '';
  const eye = (y: number, on: boolean, a: string, b: string) => { const g = c.createRadialGradient(32, y, 2, 32, y, 27); if (on) { g.addColorStop(0, '#fff'); g.addColorStop(0.25, a); g.addColorStop(1, a); } else { g.addColorStop(0, b); g.addColorStop(1, '#070708'); } c.fillStyle = g; c.beginPath(); c.arc(32, y, 26, 0, 7); c.fill(); };
  const man = (y: number, go: boolean, color: string) => { w.fillStyle = w.strokeStyle = color; w.lineCap = 'round'; w.beginPath(); w.arc(32, y - 21, 5.5, 0, 7); w.fill(); w.lineWidth = 9; w.beginPath(); w.moveTo(32, y - 10); w.lineTo(32, y + 6); w.stroke(); w.lineWidth = 5; w.beginPath(); if (go) { w.moveTo(31, y + 6); w.lineTo(20, y + 25); w.moveTo(33, y + 6); w.lineTo(43, y + 25); w.moveTo(31, y - 9); w.lineTo(19, y + 3); w.moveTo(33, y - 9); w.lineTo(45, y + 1); } else { w.moveTo(29, y + 6); w.lineTo(28, y + 26); w.moveTo(35, y + 6); w.lineTo(36, y + 26); w.moveTo(27, y - 9); w.lineTo(24, y + 7); w.moveTo(37, y - 9); w.lineTo(40, y + 7); } w.stroke(); };
  tick.push(() => {
    const s = signal(clock()), key = [s.red, s.amber, s.green, s.walk, s.left].join(); if (key === was) return; was = key;
    c.fillStyle = '#050506'; c.fillRect(0, 0, 64, 192); eye(32, s.red, '#ff2a1c', '#2a0806'); eye(96, s.amber, '#ffb21c', '#2a1c04'); eye(160, s.green, '#23f58a', '#04261a'); ct.needsUpdate = true;
    w.fillStyle = '#050506'; w.fillRect(0, 0, 64, 192); man(34, false, s.walk ? '#200605' : '#ff2a1c'); man(97, true, s.walk ? '#23f58a' : '#03170f'); w.fillStyle = s.walk ? '#23f58a' : '#ff3a26'; w.font = `800 42px ${TEXT}`; w.textAlign = 'center'; w.textBaseline = 'middle'; w.fillText(String(s.left), 32, 162); wt.needsUpdate = true;
  });
  return { car, walk };
}

/** Post of old concrete with lamp arms; the wires hang on it. */
function pylon(c: StreetCtx, x: number, z: number, lampMat: THREE.Material, both: boolean) {
  const { b } = c, m = M('concrete', 0xa3a29c, { rough: 0.9, snow: 0.3 }), k = M('metal', 0x5a6066, { rough: 0.5, metal: 0.6, snow: 0.7 }), e = Math.sign(x); b.cyl(m, x, G + 4.6, z, 0.18, 0.11, 9.2, 12); b.cyl(m, x, G + 0.12, z, 0.3, 0.26, 0.3, 12); c.solid(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 4);
  for (const q of both ? [-1, 1] : [-1]) { const X = x + q * e * 2.1; b.tube(k, [x, G + 8.9, z], [X, G + 9.35, z], 0.04, 6); b.box(k, X + q * e * 0.3, G + 9.37, z, 0.78, 0.09, 0.26, { bevel: 0.03 }); b.box(lampMat, X + q * e * 0.3, G + 9.315, z, 0.64, 0.02, 0.2); c.light(X + q * e * 0.3, G + 9.2, z, q < 0 ? 'road' : 'walk'); }
}
/** Railing panels between the road and the pavement. */
export function railing(c: StreetCtx, x: number, z0: number, z1: number, color = 0x8f9aa2) {
  const m = M('metal', color, { rough: 0.5, metal: 0.5, snow: 0.8 }), { b } = c, n = Math.max(1, Math.round((z1 - z0) / 2)), w = (z1 - z0) / n; b.box(m, x, G + 0.98, (z0 + z1) / 2, 0.05, 0.05, z1 - z0); b.box(m, x, G + 0.2, (z0 + z1) / 2, 0.035, 0.035, z1 - z0);
  for (let i = 0; i <= n; i++) b.box(m, x, G + 0.5, z0 + i * w, 0.055, 1.02, 0.055); for (let i = 0; i < n; i++) { const z = z0 + (i + 0.5) * w; for (const s of [-1, 1]) { b.box(m, x, G + 0.59, z + s * w * 0.26, 0.03, 0.46, 0.03); b.box(m, x, G + 0.59 + s * 0.23, z, 0.03, 0.03, w * 0.52 + 0.03); b.box(m, x, G + 0.59, z + s * w * 0.38, 0.03, 0.03, w * 0.24); } b.box(m, x, G + 0.9, z, 0.03, 0.16, 0.03); b.box(m, x, G + 0.28, z, 0.03, 0.16, 0.03); }
  c.solid(x - 0.06, z0, x + 0.06, z1, 1.05);
}

/** Post with a yellow plate, the blue sign and a bin. */
export function stopPost(c: StreetCtx, info: StationInfo, x: number, z: number, ry: number, name: string, tram: boolean) {
  const { b, plates: p } = c, m = M('metal', 0xb9bec2, { rough: 0.45, metal: 0.6, snow: 0.8 }), nx = Math.sin(ry), nz = Math.cos(ry), put = (q: ReturnType<typeof stopPlate>, w: number, h: number, y: number) => { for (const s of [1, -1]) p.hang(q, w, h, x + nx * 0.03 * s, y, z + nz * 0.03 * s, ry + (s < 0 ? Math.PI : 0), 0.05); };
  b.cyl(m, x, G + 1.6, z, 0.035, 0.035, 3.2, 8); put(tram ? roadSign.tram(p) : roadSign.bus(p), 0.4, 0.6, G + 2.95); const t = tram ? [] : numbers(info.id, 'trolley'), l = numbers(info.id, tram ? 'tram' : 'bus'); let y = G + 2.38; if (l.length) { put(stopPlate(p, tram ? 'Т' : 'А', name, l), 0.78, 0.52, y); y -= 0.56; } if (t.length) put(stopPlate(p, 'Т', name, t), 0.78, 0.52, y);
}
/** Shelter with its back to the pavement. s: side of the avenue the road lies on, seen from the shelter. */
export function shelter(c: StreetCtx, info: StationInfo, x: number, z: number, s: number, kind: 'glass' | 'kiosk' | 'village', name: string, lampMat: THREE.Material) {
  const { b, add, solid } = c, st = steel(), dk = darkSteel(), h = hashStr(info.id);
  if (kind === 'village') { const w = M('metal', 0x3f7f72, { rough: 0.7, snow: 0.6 }), r = M('metal', 0x6d3a30, { snow: 1 }); b.box(w, x + s * 0.95, G + 1.2, z, 0.08, 2.2, 3.6); for (const q of [-1.8, 1.8]) b.box(w, x + s * 0.35, G + 1.2, z + q, 1.25, 2.2, 0.08); b.box(r, x + s * 0.2, G + 2.42, z, 2.2, 0.1, 4.2, { rz: s * 0.08 }); b.box(M('wood', 0xa9754a, { rough: 0.8 }), x + s * 0.7, G + 0.46, z, 0.4, 0.06, 3); for (const q of [-1.2, 0, 1.2]) b.box(dk, x + s * 0.7, G + 0.22, z + q, 0.32, 0.44, 0.06); solid(x + s * 0.4, z - 1.9, x + s * 1, z + 1.9, 2.5); return; }
  const len = kind === 'kiosk' ? 3.2 : 5.2, z1 = z + (kind === 'kiosk' ? 1.4 : 0), roof = M(null, kind === 'kiosk' ? 0x6f8794 : 0x2f3a42, { rough: 0.5, snow: 0.95 }); b.box(roof, x, G + 2.55, z1, 2.0, 0.12, len, { bevel: 0.03 }); for (const q of [-0.46, 0, 0.46]) b.box(st, x + s * 0.85, G + 1.28, z1 + q * len, 0.08, 2.5, 0.08); for (const q of [-0.46, 0.46]) b.box(st, x - s * 0.8, G + 1.28, z1 + q * len, 0.06, 2.5, 0.06);
  if (kind === 'glass') b.span(glass(0x9fc0c8, 0.16), x + s * 0.85, G + 0.3, z1 - len * 0.46, x + s * 0.87, G + 2.4, z1 + len * 0.46); else b.span(M('metal', 0x7f97a3, { rough: 0.6, snow: 0.4 }), x + s * 0.84, G + 0.1, z1 - len * 0.46, x + s * 0.88, G + 2.45, z1 + len * 0.46);
  b.box(M('wood', 0xa9754a, { rough: 0.7 }), x + s * 0.5, G + 0.48, z1, 0.42, 0.06, len * 0.58); for (const q of [-0.23, 0.23]) b.box(dk, x + s * 0.5, G + 0.23, z1 + q * len, 0.36, 0.46, 0.06); b.box(lampMat, x, G + 2.47, z1, 0.08, 0.03, len * 0.7); solid(x + s * 0.3, z1 - len / 2, x + s * 0.95, z1 + len / 2);
  if (kind === 'glass') { add(poster(h % 8, 1.1, 1.65, 0.85), x, G + 1.35, z + 2.49, Math.PI); add(poster(1 + (h % 8), 1.1, 1.65, 0.85), x, G + 1.35, z + 2.55, 0); b.box(dk, x, G + 1.35, z + 2.52, 1.24, 1.8, 0.05); solid(x - 0.6, z + 2.4, x + 0.6, z + 2.65); }
  else { const w = M('metal', 0x8fa7b2, { rough: 0.6, snow: 0.8 }), t = ['Цветы', 'Шаурма', 'Пресса', 'Горячая выпечка'][h % 4], kz = z - 1.7; b.box(w, x + s * 0.05, G + 1.35, kz, 1.9, 2.5, 2.9, { bevel: 0.03 }); b.box(roof, x, G + 2.68, kz, 2.3, 0.16, 3.2, { bevel: 0.03 }); b.box(lamp(0xffe2b0, 0.85), x - s * 0.92, G + 1.55, kz, 0.02, 1.0, 1.9); b.box(dk, x - s * 0.94, G + 1.55, kz, 0.03, 1.0, 0.05); b.box(M(null, 0xe7e9ea, { rough: 0.5, snow: 0.8 }), x - s * 1.05, G + 1.0, kz, 0.3, 0.05, 1.7); c.plates.hang(c.plates.text(2.6, 0.36, t, { bg: ['#a03a6a', '#c0392b', '#1d5fae', '#b8651b'][h % 4] }), 2.6, 0.36, x - s * 1.02, G + 2.33, kz, (-s * Math.PI) / 2, 0.9); solid(x - 1, kz - 1.5, x + 1, kz + 1.5); }
  if (name) c.plates.hang(c.plates.text(2.4, 0.26, name, { bg: '#1d5fae' }), 2.4, 0.26, x - s * 1.015, G + 2.55, z1, (-s * Math.PI) / 2, 0.55);
}

/** Information stand by the exit: a story about the place, printed large enough to read. */
function infoStand(c: StreetCtx, x: number, z: number, ry: number) {
  const { b, add, solid, st } = c, f = FACTS[st.id], m = M('metal', 0x2c3136, { rough: 0.5, metal: 0.5, snow: 0.8 }), dx = Math.sin(ry) * 0.045, dz = Math.cos(ry) * 0.045;
  b.at(x, G, z, ry, () => { for (const s of [-1, 1]) b.box(m, s * 0.56, 1.1, 0, 0.07, 2.2, 0.09); b.box(m, 0, 1.4, 0, 1.08, 1.56, 0.06, { bevel: 0.015 }); b.box(m, 0, 2.22, 0, 1.3, 0.05, 0.3, { bevel: 0.015 }); b.box(lamp(0xfff0d2, 2.2), 0, 2.185, 0.08, 0.9, 0.012, 0.05); });
  const draw = (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = '#f4f0e6'; g.fillRect(0, 0, W, H); g.fillStyle = '#6a3a1c'; g.fillRect(0, 0, W, H * 0.13); g.fillStyle = '#f4f0e6'; g.beginPath(); g.arc(W * 0.1, H * 0.065, W * 0.058, 0, 7); g.fill(); g.fillStyle = '#6a3a1c'; g.font = `800 ${W * 0.09}px ${TEXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('i', W * 0.1, H * 0.067);
    g.textAlign = 'left'; g.fillStyle = '#f4f0e6'; g.font = `700 ${W * 0.062}px ${TEXT}`; g.fillText('Истории города', W * 0.19, H * 0.067); g.fillStyle = '#2a211a'; let y = H * 0.21; const put = (s: string, size: number, font: string, step: number) => { g.font = font; let line = ''; for (const w of s.split(' ')) { if (line && g.measureText(`${line} ${w}`).width > W * 0.88) { g.fillText(line, W * 0.06, y); y += size * step; line = w; } else line = line ? `${line} ${w}` : w; } g.fillText(line, W * 0.06, y); y += size * step; };
    put(f.title, W * 0.092, `800 ${W * 0.092}px ${DISPLAY}`, 1.16); y += H * 0.015; g.fillStyle = '#4a4038'; put(f.text, W * 0.052, `500 ${W * 0.052}px ${TEXT}`, 1.42); g.fillStyle = '#c99b5a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(W * (i / 8 - 0.06), H); g.lineTo(W * (i / 8 + 0.03), H * (0.93 + 0.03 * Math.sin(i * 2.1))); g.lineTo(W * (i / 8 + 0.12), H); g.fill(); }
  };
  add(panel(1.02, 1.5, 430, draw, { glow: 0.32, rough: 0.35 }), x + dx, G + 1.4, z + dz, ry); add(panel(1.02, 1.5, 430, draw, { glow: 0.32, rough: 0.35 }), x - dx, G + 1.4, z - dz, ry + Math.PI); c.light(x + dx * 14, G + 2, z + dz * 14, 'porch'); const w = Math.abs(Math.cos(ry)) * 0.6 + 0.1, d = Math.abs(Math.sin(ry)) * 0.6 + 0.1; solid(x - w, z - d, x + w, z + d, 2.2);
}

/** Stops of the streets behind the first houses: a light shelter facing the road or the rails, and a post. */
function farStops(c: StreetCtx) {
  const { b, place: pl, plates: p, ground } = c; for (const q of pl.stops) {
    if (Math.abs(q.x) < 32 || Math.abs(q.x) > 128 || q.z < Z0 - 20 || q.z > 60) continue; let best = 16, nx = 0, nz = 0, half = 1.5;
    for (const l of q.tram ? pl.trams.map((v) => ({ p: v, w: 3 })) : pl.roads.filter((v) => !v.foot && v.w > 5)) for (let i = 1; i < l.p.length; i++) { const [ax, az] = l.p[i - 1], [bx, bz] = l.p[i], L = Math.hypot(bx - ax, bz - az) || 1, u = clamp(((q.x - ax) * (bx - ax) + (q.z - az) * (bz - az)) / L / L, 0, 1), dx = ax + (bx - ax) * u - q.x, dz = az + (bz - az) * u - q.z, d = Math.hypot(dx, dz); if (d < best) { best = d; half = l.w / 2; const e = -dx * (bz - az) + dz * (bx - ax) > 0 ? 1 : -1; nx = (-(bz - az) / L) * e; nz = ((bx - ax) / L) * e; } }
    if (best > 15) continue; const out = Math.max(0, half + 2.3 - best), x = q.x - nx * out, z = q.z - nz * out, ry = Math.atan2(nx, nz); if (pl.blocks.some((h) => Math.abs(h.cx - x) < 80 && Math.abs(h.cz - z) < 80 && inside(x, z, h.p))) continue; const st = steel(), roof = M(null, 0x55707f, { rough: 0.5, snow: 0.95 }), at = (u: number, v: number): P2 => [x + u * nz + v * nx, z - u * nx + v * nz];
    b.at(x, G, z, ry, () => { b.box(roof, 0, 2.5, -0.1, 4.4, 0.1, 1.8, { bevel: 0.03 }); for (const u of [-2, 2]) { b.box(st, u, 1.25, -0.8, 0.07, 2.5, 0.07); b.box(st, u, 1.25, 0.6, 0.05, 2.5, 0.05); } b.box(M('metal', 0x7f97a3, { rough: 0.6, snow: 0.4 }), 0, 1.3, -0.82, 4, 2.2, 0.04); b.box(M('wood', 0xa9754a, { rough: 0.7 }), 0, 0.47, -0.5, 2.8, 0.06, 0.4); for (const u of [-1.1, 1.1]) b.box(darkSteel(), u, 0.23, -0.5, 0.06, 0.46, 0.34); b.cyl(darkSteel(), 2.7, 0.35, 0.1, 0.19, 0.22, 0.7, 12); });
    const [px, pz] = at(-3, 0.9), [sx, sz] = at(0, 0.82); stopPost(c, c.st, px, pz, ry + Math.PI / 2, q.name, q.tram); if (q.name) p.hang(p.text(2.6, 0.26, q.name, { bg: '#1d5fae' }), 2.6, 0.26, sx, G + 2.5, sz, ry, 0.4); ground.spot(x, z, 4.6, [0.16, 1, 0.3]); c.light(x, G + 2.4, z, 'stop'); c.claim(x - 3, z - 3, x + 3, z + 3); const w = Math.abs(nz) * 2.1 + 0.35, d = Math.abs(nx) * 2.1 + 0.35; c.solid(x - nx * 0.75 - w, z - nz * 0.75 - d, x - nx * 0.75 + w, z - nz * 0.75 + d, 2.5);
  }
}

export function furniture(c: StreetCtx, plan: StreetPlan, lanes: Lanes, clear: Clear, stops: Stop[], clock: () => number): { kiosk: P2 | null; posts: P2[]; stand: P2 } {
  const { b, add, r, solid, st: info, plates: p, place: pl, ground } = c, dk = darkSteel(), { lampMat } = c, wires = wired(info.id), big = lanes.n > 1, outer = lanes.from + (lanes.n - 0.5) * lanes.w, tramHere = pl.trams.some((t) => t.some(([x, z]) => Math.abs(x) < 12 && z > Z0 && z < Z1)), posts = wires || tramHere, onRails = (x: number, z: number) => pl.trams.some((t) => toLine(t, x, z) < 2.3), free = (s: number, z: number, m = 0) => clear(s, z, m) && !onRails(s * 14.4, z) && !(plan.roadEnd !== undefined && z > plan.roadEnd);
  const eyes = lights(clock, c.tick), wm = wireMat(), stand: P2[] = [];
  // ---- lamps; where wires cross the avenue, concrete posts stand in pairs
  if (posts) { for (let z = Z0 - 40; z < Z1 + 50; z += 27) { const pair = [1, -1].map((s) => { for (const d of [0, 4, -4, 8, -8]) if (free(s, z + d, 0.6) && Math.abs(z + d - LIGHT) > 2.4 && Math.abs(z + d - ZEBRA) > 2.4 && !stops.some((q) => q.s === s && Math.abs(q.z - z - d) < 3.6)) return z + d; return null; }); pair.forEach((q, i) => { if (q !== null) { pylon(c, (i ? -1 : 1) * 14.4, q, lampMat, info.id !== 'sovetov'); stand.push([(i ? -1 : 1) * 14.4, q]); } }); if (pair[0] !== null && pair[1] !== null) { const y = G + 6.75, sag = G - 0.1 + WIRE.trolley + 0.16; b.tube(wm, [14.3, y, pair[0]], [7, sag, pair[0] * 0.75 + pair[1] * 0.25], 0.013, 4); b.tube(wm, [7, sag, pair[0] * 0.75 + pair[1] * 0.25], [-7, sag, pair[0] * 0.25 + pair[1] * 0.75], 0.013, 4); b.tube(wm, [-7, sag, pair[0] * 0.25 + pair[1] * 0.75], [-14.3, y, pair[1]], 0.013, 4); } }
    if (plan.lamps === 'globes') for (const s of [1, -1]) for (let z = Z0 + 8; z < Z1 - 6; z += 27) if (free(s, z, 1) && Math.abs(z - MID) > 18) c.lampPost(s * 18.9, z);
  } else for (const s of [1, -1]) for (let z = Z0 - 34; z < Z1 + 50; z += 24) { const q = z + (s > 0 ? 0 : 12); if (free(s, q) && !stops.some((t) => t.s === s && Math.abs(t.z - q) < 3)) { c.lampPost(s * 14.4, q); stand.push([s * 14.4, q]); } }
  if (wires) for (const s of [1, -1]) for (const e of [-0.3, 0.3]) for (let z = -290; z < 150; z += 55) strand(b, [lanes.mid + s * outer + e, G - 0.1 + WIRE.trolley + 0.02, z], [lanes.mid + s * outer + e, G - 0.1 + WIRE.trolley + 0.02, z + 55]);
  for (const s of [1, -1] as const) {
    const stop = stops.find((q) => q.s === s)!, side = s * 16.3;
    for (let z = Z0 + 10; z < Z1 - 8; z += plan.trees === 'pruned' ? 7 : 8.5) { if (Math.abs(z - MID + 10) < 9 || Math.abs(z - LIGHT) < 5 || Math.abs(z - ZEBRA) < 5 || Math.abs(z - stop.z) < 8 || !clear(s, z, 2.5) || onRails(side, z + 0.8)) continue; c.tree(plan.trees, side + (r() - 0.5) * 0.6, z + r() * 1.6, 0.8 + r() * 0.45); }
    // ---- stop: shelter, plate, trodden snow, a pocket cleared for the bus
    const kind = plan.village ? 'village' : ['sovetov', 'oktyabrya', 'vokzal', 'demidovskaya', 'rechnoy', 'yubileyny', 'pokrovskaya'].includes(info.id) ? 'glass' : 'kiosk'; shelter(c, info, s * 15.7, stop.z, s, kind, stop.name, lampMat); stopPost(c, info, s * 13.15, stop.z - s * 4.6, 0, stop.name, false); b.cyl(dk, s * 13.5, G + 0.35, stop.z + s * 3.4, 0.19, 0.22, 0.7, 12);
    ground.rect(s * 12.5, stop.z - 6, s * 19, stop.z + 6, [0.22, 1, 0.42]); c.light(s * 15.4, G + 2.4, stop.z, 'stop'); if (big) ground.fill([[s * 7, stop.z - 13], [s * 12.6, stop.z - 8], [s * 12.6, stop.z + 8], [s * 7, stop.z + 13]], [0.95, 1, 0.45]);
    // ---- benches and bins facing the walkway
    for (const q of [-72, -104, -30, -142]) { const bx = s * 29.6; if (!clear(s, q, 2) || plan.empty?.some(([x0, z0, x1, z1]) => bx > x0 && bx < x1 && q > z0 && q < z1)) continue; b.box(M('wood', 0xa9754a, { rough: 0.7, snow: 0.8 }), bx, G + 0.46, q, 0.5, 0.07, 1.9); b.box(M('wood', 0xa9754a, { rough: 0.7 }), bx + s * 0.27, G + 0.82, q, 0.06, 0.42, 1.9, { rz: -s * 0.15 }); for (const e of [-0.75, 0.75]) b.box(dk, bx, G + 0.22, q + e, 0.46, 0.44, 0.07); b.cyl(dk, bx, G + 0.35, q + 1.5, 0.2, 0.23, 0.7, 12); solid(bx - 0.3, q - 1, bx + 0.35, q + 1.7, 0.9); }
    // ---- crossings: lights at one, signs at both
    const box = (x: number, y: number, z: number, e: number, m: THREE.Material, w: number, h: number) => { b.box(blackMat(), x, y, z, w + 0.08, h + 0.08, 0.2, { bevel: 0.03 }); const Z = z + e * 0.112; if (e > 0) b.quad(m, [x - w / 2, y - h / 2, Z], [x + w / 2, y - h / 2, Z], [x + w / 2, y + h / 2, Z], [x - w / 2, y + h / 2, Z], 'unit'); else b.quad(m, [x + w / 2, y - h / 2, Z], [x - w / 2, y - h / 2, Z], [x - w / 2, y + h / 2, Z], [x + w / 2, y + h / 2, Z], 'unit'); };
    const pole = M('metal', 0x9aa0a5, { rough: 0.5, metal: 0.5, snow: 0.8 }); if (!plan.village) {
      const near = LIGHT + s * 3.4, back = LIGHT - s * 3.4; // cars on this side come from +z when s > 0
      b.cyl(pole, s * 13.25, G + (big ? 3.2 : 1.8), near, 0.075, 0.06, big ? 6.4 : 3.6, 10); box(s * 13.25, G + 3.0, near + s * 0.18, s, eyes.car, 0.3, 0.9); if (big) { const X = s * Math.max(6.4, outer + 0.4); b.tube(pole, [s * 13.25, G + 6.1, near], [X, G + 6.35, near], 0.05, 7); box(X, G + 5.85, near + s * 0.02, s, eyes.car, 0.3, 0.9); }
      b.cyl(pole, s * 13.25, G + 1.8, back, 0.06, 0.05, 3.6, 10); box(s * 13.25, G + 3.0, back - s * 0.18, -s, eyes.car, 0.3, 0.9);
      // Walkers across the road look at the light on this side.
      for (const z of [near, back]) { const y = G + 2.15, w = 0.28, h = 0.84, X = s * 13.05; b.box(blackMat(), s * 13.16, y, z, 0.2, h + 0.08, w + 0.08, { bevel: 0.03 }); const e = -s * w / 2; b.quad(eyes.walk, [X, y - h / 2, z + e], [X, y - h / 2, z - e], [X, y + h / 2, z - e], [X, y + h / 2, z + e], 'unit'); }
      b.box(M(null, 0xe8b81f, { rough: 0.5 }), s * 13.15, G + 1.15, near, 0.1, 0.18, 0.12); b.cyl(lamp(0xff3020, 2), s * 13.09, G + 1.15, near, 0.03, 0.03, 0.02, 10, { rz: Math.PI / 2 });
    }
    for (const Z of [LIGHT, ZEBRA]) for (const e of [1, -1]) { const x = s * 13.25, z = Z + e * 3.4; if (plan.village || Z === ZEBRA) b.cyl(pole, x, G + 1.7, z, 0.035, 0.035, 3.4, 8); if (Z === LIGHT && !plan.village) { p.hang(roadSign.cross(p, e < 0), 0.62, 0.62, x, G + 3.85, z + e * 0.1, e > 0 ? 0 : Math.PI, 0.12); continue; } for (const q of [1, -1]) p.hang(roadSign.cross(p, q * e < 0), 0.72, 0.72, x, G + 2.95, z + q * 0.045, q > 0 ? 0 : Math.PI, 0.12); }
    if (big && !plan.village) for (const [a, d] of [[LIGHT + 4.2, LIGHT + 15], [LIGHT - 15, LIGHT - 4.2]] as const) { let z = a; for (let q = a; q <= d + 0.01; q += 2) if (!clear(s, q, 1.4) || Math.abs(q - stop.z) < 6.6) { if (q - 2 - z > 1.9) railing(c, s * 12.95, z, q - 2); z = q + 2; } if (d - z > 1.9) railing(c, s * 12.95, z, d); }
    // ---- a few signs for drivers
    const sign = (z: number, cells: [ReturnType<typeof roadSign.main>, number, number][], look: number) => { if (!clear(s, z, 0.6)) return; const x = s * 13.3; b.cyl(pole, x, G + 1.75, z, 0.035, 0.035, 3.5, 8); let y = G + 3.2; for (const [q, w, h] of cells) { p.hang(q, w, h, x, y, z + look * 0.045, look > 0 ? 0 : Math.PI, 0.05); b.box(pole, x, y, z + look * 0.03, w * 0.5, h * 0.5, 0.012); y -= h + 0.08; } };
    if (big) { sign(s > 0 ? -18 : -166, [[roadSign.main(p), 0.66, 0.66], [roadSign.round(p, '40'), 0.6, 0.6]], s); sign(stop.z - s * 14, [[roadSign.round(p, '-'), 0.6, 0.6]], s); }
  }
  // ---- names of the cross streets on posts at the corners
  const told = new Set<string>(); for (const q of pl.roads) {
    if (q.foot || !q.name || told.has(q.name)) continue; const a = [q.p[0], q.p[q.p.length - 1]].find((v) => Math.abs(v[0]) < 16); if (!a || a[1] < Z0 + 6 || a[1] > Z1 - 8) continue; told.add(q.name); const s = Math.sign(a[0]), z = a[1] + q.w / 2 + 2.2, x = s * 14.1; if (Math.abs(z - LIGHT) < 3 || Math.abs(z - ZEBRA) < 3) continue;
    b.cyl(M('metal', 0x9aa0a5, { rough: 0.5, metal: 0.5, snow: 0.8 }), x, G + 1.6, z, 0.035, 0.035, 3.2, 8); for (const e of [1, -1]) { const [cell, w, h] = streetPointer(p, q.name, s * e > 0); p.hang(cell, w, h, x + s * (w / 2 + 0.05), G + 2.95, z + e * 0.02, e > 0 ? 0 : Math.PI, 0.1); }
  }
  // ---- coffee kiosk near the main exit
  const kz = (plan.kiosk ?? [-64, -50, -74, -34]).find((q) => clear(1, q, 2.4)); if (!plan.village && kz !== undefined) {
    const x = 28.2, z = kz, wood = M('wood', 0x7a4a2c, { rough: 0.6 }); b.box(wood, x, G + 1.3, z, 2.6, 2.6, 3.6, { bevel: 0.04 }); b.box(M(null, 0x22282c, { rough: 0.5, snow: 1 }), x, G + 2.72, z, 3.2, 0.2, 4.3, { bevel: 0.05 }); b.box(darkSteel(), x - 1.31, G + 1.66, z, 0.05, 1.12, 2.44); add(panel(2.32, 1.0, 330, hatch, { glow: 1.15 }), x - 1.342, G + 1.66, z, -Math.PI / 2); for (const q of [-1.24, 1.24]) b.box(steel(), x - 1.36, G + 1.66, z + q, 0.05, 1.1, 0.05); b.box(M(null, 0xc8372d, { rough: 0.6, snow: 0.9 }), x - 1.66, G + 2.3, z, 0.8, 0.05, 2.7, { rz: 0.42 }); b.box(M('wood', 0xc99a62), x - 1.5, G + 1.05, z, 0.5, 0.07, 2.6); add(textSign(2.6, 0.42, 'Кофе и пирожки', { bg: '#22282c', fg: '#ffd9a0', glow: 1.5, align: 'center' }), x - 1.62, G + 2.5, z, -Math.PI / 2); c.light(x - 2.6, G + 2.2, z, 'stop'); solid(x - 1.4, z - 1.9, x + 1.4, z + 1.9); ground.rect(x - 4.4, z - 3, x + 1.4, z + 3, [0.2, 1, 0.3]);
  }
  tramWires(c);
  farStops(c); const at: P2 = [30.2, [-75.6, -102.4, -67.5].find((z) => clear(1, z, 1.2)) ?? -75.6]; infoStand(c, ...at, -Math.PI / 2);
  return { kiosk: !plan.village && kz !== undefined ? [27, kz] : null, posts: stand, stand: at };
}

/** Contact wires along the tram lines; off the avenue they hang on posts of their own. */
function tramWires(c: StreetCtx) {
  const { b, solid } = c, dk = darkSteel(), y = G - 0.1 + WIRE.tram, wm = wireMat(); for (const [i, p] of c.place.trams.entries()) {
    for (let k = 0; k < p.length - 1; k++) strand(b, [p[k][0], y, p[k][1]], [p[k + 1][0], y, p[k + 1][1]]); if (i % 2) continue;
    let run = 0; for (let k = 0; k < p.length - 1; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1], l = Math.hypot(bx - ax, bz - az); for (; run < l; run += 30) { const t = run / l, x = ax + (bx - ax) * t, z = az + (bz - az) * t, nx = -(bz - az) / l, nz = (bx - ax) / l; if (Math.abs(x) < 14.5) continue; for (const s of [3, -3]) { const px = x + nx * s, pz = z + nz * s; if (Math.abs(px) < 12.6 || Math.abs(px) > 18 && Math.abs(px) < 30 && pz < -76 && pz > -101 || c.place.trams.some((q) => toLine(q, px, pz) < 2.4)) continue; b.cyl(dk, px, G + 3.3, pz, 0.12, 0.09, 6.6, 8); b.tube(dk, [px, G + 6.2, pz], [x, y + 0.45, z], 0.03, 5); solid(px - 0.12, pz - 0.12, px + 0.12, pz + 0.12, 3); break; } } run -= l; }
  }
  for (const q of c.place.stops) if (q.tram && Math.abs(q.x) < 14) { for (const e of [1, -1]) c.plates.hang(stopPlate(c.plates, 'Т', q.name, numbers(c.st.id, 'tram')), 0.9, 0.6, q.x + 1.4, y + 0.1, q.z + e * 0.02, e > 0 ? 0 : Math.PI, 0.08); b.tube(wm, [q.x + 1.4, y + 0.4, q.z], [q.x + 1.4, G + 6.6, q.z], 0.013, 4); }
}
