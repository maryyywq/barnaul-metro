/** Vehicles: a lofted body, one painted texture and one draw call per model, so that a street full of cars stays cheap. */
import * as THREE from 'three';
import type { P2 } from '../gfx/Builder';
import { canvas, canvasTexture } from '../gfx/textures';
import { addLampLight } from '../gfx/lamplight';
import { TEXT } from '../gfx/signs';
import { clamp, hashStr, lerp, pick, rng, type Rng } from '../core/math';

export type CarModel = 'sedan' | 'lada' | 'hatch' | 'suv' | 'wagon' | 'gazelle';
export type BigModel = 'bus' | 'paz' | 'trolley' | 'tram';
export type Model = CarModel | BigModel;
/** Parts of the painted sheet. Long vehicles have a left side and a right one with the doors; a car needs only one picture for both. */
type Sheet = 'side' | 'right' | 'top' | 'front' | 'rear' | 'wheel';
/** Lines are given as (z, value) from the rear to the front; z grows forward. */
interface Shape { L: number; W: number; H: number; top: P2[]; belt: P2[]; plan: P2[]; low: P2[]; roof: number; axles: number[]; R: number; arch: number; z: number[]; big?: boolean }

const at = (l: P2[], z: number) => { if (z <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (z <= l[i][0]) return lerp(l[i - 1][1], l[i][1], (z - l[i - 1][0]) / (l[i][0] - l[i - 1][0])); return l[l.length - 1][1]; };

// ---------- shapes
interface CarSpec { L: number; W: number; H: number; hood: number; deck: number; nose: number; tail: number; belt: number; cowl: number; roofF: number; roofR: number; glassR: number; roof: number; R: number; axles: [number, number]; low?: number }
const CARS: Record<CarModel, CarSpec> = {
  sedan: { L: 4.42, W: 1.72, H: 1.47, hood: 0.97, deck: 1.08, nose: 0.74, tail: 0.98, belt: 0.93, cowl: 1.02, roofF: 0.1, roofR: -0.85, glassR: -1.68, roof: 0.56, R: 0.31, axles: [-1.24, 1.36] },
  lada: { L: 4.13, W: 1.62, H: 1.43, hood: 0.92, deck: 0.99, nose: 0.78, tail: 0.95, belt: 0.9, cowl: 0.92, roofF: 0.22, roofR: -0.98, glassR: -1.45, roof: 0.56, R: 0.29, axles: [-1.18, 1.25] },
  hatch: { L: 3.92, W: 1.69, H: 1.53, hood: 0.99, deck: 1.02, nose: 0.76, tail: 1.0, belt: 0.95, cowl: 1.02, roofF: 0.15, roofR: -1.45, glassR: -1.86, roof: 0.57, R: 0.3, axles: [-1.2, 1.28] },
  suv: { L: 4.52, W: 1.84, H: 1.7, hood: 1.1, deck: 1.14, nose: 0.92, tail: 1.1, belt: 1.05, cowl: 1.0, roofF: 0.14, roofR: -1.65, glassR: -2.12, roof: 0.62, R: 0.36, axles: [-1.3, 1.34], low: 0.27 },
  wagon: { L: 4.45, W: 1.71, H: 1.56, hood: 0.97, deck: 1.02, nose: 0.75, tail: 1.0, belt: 0.95, cowl: 1.02, roofF: 0.12, roofR: -1.8, glassR: -2.14, roof: 0.57, R: 0.31, axles: [-1.28, 1.34] },
  gazelle: { L: 5.63, W: 2.06, H: 2.62, hood: 1.22, deck: 1.3, nose: 0.98, tail: 1.3, belt: 1.24, cowl: 1.95, roofF: 1.02, roofR: -2.55, glassR: -2.78, roof: 0.88, R: 0.36, axles: [-1.45, 1.72], low: 0.28 },
};
function carShape(c: CarSpec): Shape {
  const f = c.L / 2, w = c.W / 2, low = c.low ?? 0.2, hatch = c.glassR < -f + 0.25;
  return {
    L: c.L, W: c.W, H: c.H + 0.04, roof: c.roof, axles: c.axles, R: c.R, arch: c.R + 0.055, belt: [[-f, c.tail - 0.1], [-f + 0.3, c.belt + 0.05], [c.cowl, c.belt], [f - 0.35, c.nose - 0.02], [f, c.nose - 0.14]],
    top: [[-f, c.tail - 0.14], [-f + 0.03, c.tail], ...(hatch ? [[c.glassR + 0.02, c.deck + 0.06]] : [[-f + 0.12, c.deck - 0.01], [c.glassR, c.deck + 0.01]]) as P2[], [lerp(c.glassR, c.roofR, 0.62), lerp(c.deck, c.H, 0.72)], [c.roofR, c.H - 0.035], [lerp(c.roofR, c.roofF, 0.5), c.H], [c.roofF, c.H - 0.045], [lerp(c.roofF, c.cowl, 0.5), lerp(c.H, c.hood, 0.46)], [c.cowl, c.hood], [lerp(c.cowl, f, 0.55), lerp(c.hood, c.nose, 0.36)], [f - 0.16, c.nose], [f - 0.04, c.nose - 0.08], [f, c.nose - 0.17]],
    plan: [[-f, w * 0.78], [-f + 0.08, w * 0.88], [-f + 0.35, w * 0.965], [-0.9, w], [0.9, w], [f - 0.5, w * 0.965], [f - 0.2, w * 0.9], [f - 0.06, w * 0.8], [f, w * 0.7]],
    low: [[-f, low + 0.2], [-f + 0.25, low + 0.05], [-1.2, low], [1.2, low], [f - 0.3, low], [f - 0.05, low + 0.03], [f, low + 0.1]], z: [],
  };
}
/** Tatra T6B5, the angular tram that carries most of Barnaul's routes. */
const TRAM: Shape = { L: 14.7, W: 2.5, H: 3.1, big: true, roof: 1.05, axles: [-4.3, -2.4, 2.4, 4.3], R: 0.35, arch: 0, belt: [[-7.35, 1.28], [7.35, 1.28]], top: [[-7.35, 1.2], [-7.3, 2.2], [-7.14, 2.84], [-6.9, 3.02], [-6.5, 3.08], [6.5, 3.08], [6.86, 3.01], [7.08, 2.84], [7.28, 1.5], [7.35, 1.1]], plan: [[-7.35, 0.99], [-7.2, 1.08], [-5.6, 1.19], [-4.9, 1.25], [4.9, 1.25], [5.6, 1.19], [7.2, 1.07], [7.35, 0.97]], low: [[-7.35, 0.5], [-7, 0.4], [7, 0.4], [7.35, 0.5]], z: [] };
const BIGS: Record<BigModel, Shape> = {
  bus: { L: 11.95, W: 2.5, H: 3.02, big: true, roof: 1.12, axles: [-2.75, 3.1], R: 0.48, arch: 0.58, belt: [[-6, 1.0], [6, 1.0]], top: [[-5.975, 2.55], [-5.9, 2.9], [-5.6, 3.0], [5.5, 3.0], [5.84, 2.94], [5.93, 2.7], [5.975, 1.3]], plan: [[-5.975, 1.1], [-5.85, 1.2], [-5.5, 1.25], [5.4, 1.25], [5.8, 1.2], [5.93, 1.12], [5.975, 1.02]], low: [[-6, 0.36], [6, 0.36]], z: [] },
  paz: { L: 7.15, W: 2.44, H: 2.95, big: true, roof: 1.0, axles: [-1.9, 1.7], R: 0.45, arch: 0.55, belt: [[-4, 1.25], [4, 1.25]], top: [[-3.575, 1.7], [-3.5, 2.5], [-3.2, 2.84], [-2.6, 2.92], [2.4, 2.92], [2.95, 2.82], [3.28, 2.45], [3.5, 1.5], [3.575, 1.1]], plan: [[-3.575, 0.98], [-3.4, 1.14], [-2.9, 1.22], [2.6, 1.22], [3.2, 1.14], [3.48, 1.0], [3.575, 0.86]], low: [[-3.6, 0.5], [-3, 0.42], [3, 0.42], [3.6, 0.5]], z: [] },
  trolley: { L: 11.9, W: 2.5, H: 3.0, big: true, roof: 1.08, axles: [-2.6, 3.45], R: 0.48, arch: 0.6, belt: [[-6, 1.12], [6, 1.12]], top: [[-5.95, 2.3], [-5.86, 2.72], [-5.55, 2.96], [5.45, 2.96], [5.8, 2.86], [5.92, 2.5], [5.95, 1.3]], plan: [[-5.95, 1.02], [-5.8, 1.17], [-5.4, 1.25], [5.3, 1.25], [5.72, 1.18], [5.9, 1.06], [5.95, 0.94]], low: [[-6, 0.38], [6, 0.38]], z: [] },
  tram: TRAM,
};

// ---------- painted sheet
const PAINT = '#f00', GLASS = '#0f0', HEAD = '#00f', TAIL = '#000080', PLAIN = '#000';
/** Two canvases drawn together: colours, and what each spot is made of (red: takes the body colour, green: glass, blue: lamps). */
class Skin {
  readonly a: CanvasRenderingContext2D; readonly m: CanvasRenderingContext2D; readonly w: number; readonly h: number; private org: Partial<Record<Sheet, [number, number]>>;
  constructor(readonly s: Shape, readonly K: number) {
    const { L, W, H, big } = s, g = 5, X = Math.ceil(L * K), Y = Math.ceil(H * K), T = Math.ceil(W * K), rows = big ? [g, g * 2 + Y] : [g, g];
    const y3 = big ? rows[1] + Y + g : g * 2 + Y, y4 = big ? y3 : y3 + T + g; this.org = { side: [g, rows[0]], right: [g, rows[1]], top: [g, y3], front: [big ? g * 2 + 40 : g, y4], rear: [(big ? g * 2 + 40 : g) + T + g, y4], wheel: [(big ? g * 2 + 40 : g) + (T + g) * 2, y4] };
    this.w = Math.max(X + g * 2, this.org.wheel![0] + Math.ceil(s.R * 2.1 * K) + g); this.h = y4 + Y + g; [this.a, this.m] = [canvas(this.w, this.h)[1], canvas(this.w, this.h)[1]]; for (const c of [this.a, this.m]) { c.fillStyle = '#000'; c.fillRect(0, 0, this.w, this.h); c.lineJoin = c.lineCap = 'round'; }
  }
  /** Point of the sheet for a point of a view: (z, y) on the sides, (z, x) from above, (x, y) at the ends. */
  px(q: Sheet, u: number, v: number): P2 {
    const { L, W, H, big } = this.s, { K } = this, [x, y] = this.org[q]!;
    if (q === 'side') return [x + (big ? L / 2 - u : u + L / 2) * K, y + (H - v) * K]; if (q === 'right') return [x + (u + L / 2) * K, y + (H - v) * K];
    if (q === 'top') return big ? [x + 20, y + 20] : [x + (u + L / 2) * K, y + (W / 2 - v) * K]; if (q === 'front') return [x + (u + W / 2) * K, y + (H - v) * K]; if (q === 'rear') return [x + (W / 2 - u) * K, y + (H - v) * K];
    return [x + (u + this.s.R * 1.05) * K, y + (this.s.R * 1.05 - v) * K];
  }
  private trace(c: CanvasRenderingContext2D, q: Sheet, p: P2[]) { c.beginPath(); p.forEach(([u, v], i) => { const [x, y] = this.px(q, u, v); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); }
  poly(q: Sheet, p: P2[], color: string | CanvasGradient, kind: string | null = PLAIN) { this.a.fillStyle = color; this.trace(this.a, q, p); this.a.closePath(); this.a.fill(); if (kind) { this.m.fillStyle = kind; this.trace(this.m, q, p); this.m.closePath(); this.m.fill(); } }
  rect(q: Sheet, u0: number, v0: number, u1: number, v1: number, color: string, kind: string | null = PLAIN) { this.poly(q, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], color, kind); }
  line(q: Sheet, p: P2[], w: number, color: string, kind: string | null = null) { for (const [c, k] of [[this.a, color], [this.m, kind]] as const) { if (!k) continue; c.strokeStyle = k; c.lineWidth = Math.max(1, w * this.K); this.trace(c, q, p); c.stroke(); } }
  disc(q: Sheet, u: number, v: number, r: number, color: string, kind: string | null = PLAIN, sy = 1) { const [x, y] = this.px(q, u, v); for (const [c, k] of [[this.a, color], [this.m, kind]] as const) { if (!k) continue; c.fillStyle = k; c.beginPath(); c.ellipse(x, y, r * this.K, r * this.K * sy, 0, 0, 7); c.fill(); } }
  text(q: Sheet, u: number, v: number, s: string, size: number, color: string, w = 9) { const [x, y] = this.px(q, u, v), c = this.a; c.fillStyle = color; c.font = `700 ${Math.round(size * this.K)}px ${TEXT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y, w * this.K); }
}
/** Both ways across the car. */
const twice = (f: (s: 1 | -1) => void) => { f(1); f(-1); };
/** Number plate; its letters are never used on real ones, so that no plate belongs to anybody. */
const plate = (k: Skin, q: 'front' | 'rear', y: number) => { const h = hashStr(`${k.s.L}:${k.s.W}`), l = (i: number) => 'БГДЖИЛПФЭЯ'[(h >> (i * 4 + 9)) % 10], no = `${l(0)} ${String((h % 989) + 10).padStart(3, '0')} ${l(1)}${l(2)}`; k.rect(q, -0.27, y - 0.06, 0.27, y + 0.06, '#f3f4f1'); k.line(q, [[-0.27, y - 0.06], [0.27, y - 0.06], [0.27, y + 0.06], [-0.27, y + 0.06], [-0.27, y - 0.06]], 0.008, '#15181a'); k.text(q, q === 'front' ? -0.055 : 0.055, y - 0.004, no, 0.085, '#17191b', 0.36); k.text(q, q === 'front' ? 0.2 : -0.2, y + 0.008, '22', 0.06, '#17191b'); };

function wheel(k: Skin, style: number) {
  const R = k.s.R, r = R * 0.66; k.disc('wheel', 0, 0, R * 1.04, '#131415'); k.disc('wheel', 0, 0, R * 0.93, '#1c1d1f'); k.disc('wheel', 0, 0, r, style === 2 ? '#8d9195' : '#26292c');
  if (style < 2) { const n = style ? 5 : 10; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; k.line('wheel', [[Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12], [Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92]], style ? 0.055 : 0.026, '#a9aeb3'); } } else for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; k.disc('wheel', Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.12, '#3a3d40'); }
  const [x, y] = k.px('wheel', 0, 0); k.a.strokeStyle = '#b6bbbf'; k.a.lineWidth = R * 0.05 * k.K; k.a.beginPath(); k.a.arc(x, y, r * 0.96 * k.K, 0, 7); k.a.stroke(); k.disc('wheel', 0, 0, r * 0.2, '#888d92');
  // Packed snow and salt in the rims.
  const s = rng(style + 3); for (let i = 0; i < 26; i++) { const a = s() * 6.283, d = r * (0.3 + s() * 0.7); k.disc('wheel', Math.cos(a) * d, Math.sin(a) * d, 0.008 + s() * 0.02, 'rgba(214,216,216,.5)', null); }
}

function paintCar(model: CarModel): Skin {
  const c = CARS[model], s = carShape(c), k = new Skin(s, Math.min(214, 1000 / c.L)), f = c.L / 2, w = c.W / 2, van = model === 'gazelle', tall = van || model === 'suv' || model === 'wagon' || model === 'hatch', old = model === 'lada', low = c.low ?? 0.2, bar = 0.065;
  for (const q of ['side', 'front', 'rear', 'top'] as const) k.rect(q, -9, -9, 9, 9, '#fff', PAINT); // regions are cut below by what follows them
  k.a.fillStyle = k.m.fillStyle = '#000'; const clip = (q: Sheet, u0: number, u1: number, v0: number, v1: number) => { const [x0, y0] = k.px(q, u0, v1), [x1, y1] = k.px(q, u1, v0); return [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)] as const; };
  k.a.fillRect(0, 0, k.w, k.h); k.m.fillRect(0, 0, k.w, k.h); for (const [q, a, b, e, g] of [['side', -f, f, 0, s.H], ['top', -f, f, -w, w], ['front', -w, w, 0, s.H], ['rear', -w, w, 0, s.H]] as const) { const [x, y, W, H] = clip(q, a, b, e, g); k.a.fillStyle = '#fff'; k.a.fillRect(x - 2, y - 2, W + 4, H + 4); k.m.fillStyle = PAINT; k.m.fillRect(x - 2, y - 2, W + 4, H + 4); }
  // ---- side
  const edge = (z: number) => at(s.top, z) - (van ? 0.42 : 0.095), sill = (z: number) => at(s.belt, z) + 0.045, dark = '#101316';
  const pane = (z0: number, z1: number, grow: number): P2[] => { const lo: P2[] = [], hi: P2[] = []; for (let i = 0; i <= 14; i++) { const z = z0 + ((z1 - z0) * i) / 14, a = sill(z), b = Math.max(a, edge(z)); if (b - a < 0.03) continue; lo.push([z, a - grow]); hi.unshift([z, b + grow]); } return [...lo, ...hi]; };
  const front = van ? 1.86 : c.cowl - 0.1, back = van ? 0.72 : tall ? c.glassR + 0.18 : c.glassR + 0.22, B = van ? 0.72 : lerp(front, back, 0.44), C = van ? back : lerp(front, back, 0.83);
  k.rect('side', -f, 0, f, low + (model === 'suv' ? 0.2 : 0.09), '#24272a');
  if (van) { // minibus: a front door and a row of windows behind it
    const g = pane(B + 0.04, front, 0.02); k.poly('side', g, dark); k.poly('side', pane(B + 0.06, front - 0.05, 0), '#0b0f13', GLASS); for (const [a, b] of [[-0.62, 0.62], [-1.72, -0.72], [-2.62, -1.82]]) { k.poly('side', [[a, 1.3], [b, 1.3], [b, 2.08], [a, 2.08]], dark); k.poly('side', [[a + 0.05, 1.35], [b - 0.05, 1.35], [b - 0.05, 2.03], [a + 0.05, 2.03]], '#0e1317', GLASS); }
  } else { k.poly('side', pane(back, front, 0.022), dark); for (const [a, b] of [[B + bar / 2, front - 0.03], [C + bar / 2, B - bar / 2], [back + 0.03, C - bar / 2]]) { const p = pane(a, b, 0); if (p.length > 3) k.poly('side', p, a < B ? '#090b0d' : '#0b0f13', GLASS); } }
  const gap = '#3c3f42', d0 = low + 0.13; for (const z of van ? [front - 0.1, B - 0.02, -0.68] : [front - 0.06, B, Math.max(C - 0.06, c.axles[0] + 0.42)]) k.line('side', [[z, d0], [z - 0.02, sill(z) - 0.03]], 0.012, gap); k.line('side', [[van ? -0.68 : c.axles[0] + 0.42, d0], [front - 0.06, d0]], 0.012, gap);
  k.line('side', [[-f + 0.25, c.belt - 0.12], [front, c.belt - 0.16], [f - 0.6, c.nose - 0.12]], 0.018, 'rgba(0,0,0,.16)'); k.line('side', [[-f + 0.25, c.belt - 0.1], [front, c.belt - 0.14]], 0.01, 'rgba(255,255,255,.7)'); if (old || model === 'suv') k.rect('side', c.axles[0] + 0.45, 0.44, c.axles[1] - 0.45, 0.52, '#2b2e31');
  for (const z of van ? [B + 0.18] : [B + 0.16, C + 0.14]) k.rect('side', z - 0.075, c.belt - 0.075, z + 0.075, c.belt - 0.045, old ? '#22252a' : '#d9dcde', old ? PLAIN : PAINT);
  for (const z of c.axles) { k.disc('side', z, c.R + 0.02, c.R + (model === 'suv' ? 0.16 : 0.1), model === 'suv' ? '#24272a' : 'rgba(0,0,0,.28)', model === 'suv' ? PLAIN : null); k.disc('side', z, c.R + 0.02, c.R + 0.06, '#08090a'); }
  // ---- top
  const X = (z: number) => at(s.plan, z), roof = c.roof; k.poly('top', [[c.cowl + 0.12, -X(c.cowl) * 0.86], [c.cowl + 0.12, X(c.cowl) * 0.86], [c.cowl - 0.02, X(c.cowl) * 0.86], [c.cowl - 0.02, -X(c.cowl) * 0.86]], '#14171a');
  k.poly('top', [[c.cowl, -X(c.cowl) * 0.86], [c.cowl, X(c.cowl) * 0.86], [c.roofF + 0.02, roof * 0.93], [c.roofF + 0.02, -roof * 0.93]], dark); k.poly('top', [[c.cowl - 0.05, -X(c.cowl) * 0.83], [c.cowl - 0.05, X(c.cowl) * 0.83], [c.roofF + 0.06, roof * 0.9], [c.roofF + 0.06, -roof * 0.9]], '#0b0f13', GLASS);
  k.poly('top', [[c.glassR + 0.04, -X(c.glassR) * 0.8], [c.glassR + 0.04, X(c.glassR) * 0.8], [c.roofR - 0.03, roof * 0.9], [c.roofR - 0.03, -roof * 0.9]], dark); k.poly('top', [[c.glassR + 0.09, -X(c.glassR) * 0.77], [c.glassR + 0.09, X(c.glassR) * 0.77], [c.roofR - 0.08, roof * 0.86], [c.roofR - 0.08, -roof * 0.86]], '#090b0d', GLASS);
  twice((e) => { k.line('top', [[c.cowl + 0.1, e * X(c.cowl) * 0.9], [f - 0.25, e * w * 0.74]], 0.012, gap); k.line('top', [[c.cowl + 0.15, e * w * 0.42], [f - 0.3, e * w * 0.34]], 0.03, 'rgba(0,0,0,.07)'); if (tall && !van) k.line('top', [[c.roofR + 0.1, e * roof * 0.92], [c.roofF - 0.1, e * roof * 0.92]], 0.03, '#2b2e31', PLAIN); }); if (!tall) k.line('top', [[c.glassR - 0.06, -w * 0.8], [c.glassR - 0.06, w * 0.8]], 0.012, gap); if (model === 'suv') k.rect('top', -0.75, -0.36, -0.05, 0.36, '#0b0f13', GLASS);
  // ---- front
  const y = c.nose; k.line('front', [[-w * 0.74, y - 0.045], [w * 0.74, y - 0.045]], 0.012, gap); k.rect('front', -w, 0, w, low + 0.11, '#24272a');
  if (van) { k.poly('front', [[-w * 0.84, c.hood + 0.02], [w * 0.84, c.hood + 0.02], [c.roof * 0.92, c.H - 0.38], [-c.roof * 0.92, c.H - 0.38]], '#0b0f13', GLASS); k.rect('front', -0.55, 0.62, 0.55, 0.9, '#1b1e21'); for (let i = 0; i < 3; i++) k.rect('front', -0.52, 0.66 + i * 0.075, 0.52, 0.69 + i * 0.075, '#6c7276'); }
  else if (old) { k.rect('front', -w * 0.56, y - 0.21, w * 0.56, y - 0.07, '#1d2023'); for (let i = 0; i < 3; i++) k.line('front', [[-w * 0.55, y - 0.17 + i * 0.035], [w * 0.55, y - 0.17 + i * 0.035]], 0.008, '#5b6064'); }
  else { k.poly('front', [[-w * 0.46, y - 0.09], [w * 0.46, y - 0.09], [w * 0.38, y - 0.21], [-w * 0.38, y - 0.21]], '#15181b'); k.line('front', [[-w * 0.46, y - 0.13], [w * 0.46, y - 0.13]], 0.02, '#b9bec2'); k.poly('front', [[-w * 0.62, 0.42], [w * 0.62, 0.42], [w * 0.5, 0.27], [-w * 0.5, 0.27]], '#15181b'); }
  k.disc('front', 0, van ? 0.76 : y - 0.14, 0.05, '#cfd3d6', PLAIN, 0.75);
  twice((e) => {
    const a = van || old ? [[0.56, -0.07], [0.93, -0.07], [0.93, -0.22], [0.56, -0.22]] : model === 'suv' ? [[0.52, -0.08], [1, -0.02], [1, -0.17], [0.55, -0.2]] : [[0.5, -0.12], [0.98, 0], [1, -0.16], [0.56, -0.235]], lamp = a.map(([u, v]): P2 => [e * u * w, y + v + (van ? 0.04 : 0)]); k.poly('front', lamp, '#dfe6ec', HEAD); k.line('front', [...lamp, lamp[0]], 0.014, '#1b1e21', PLAIN); k.disc('front', e * w * 0.74, y - 0.125 + (van ? 0.03 : 0), 0.045, '#fff', HEAD);
    k.disc('front', e * w * 0.74, 0.36, 0.045, '#8f979c'); k.poly('side', [[f - 0.42, y - 0.05], [f, y - 0.04], [f, y - 0.2], [f - 0.3, y - 0.18]], '#cfd8de', HEAD);
  });
  plate(k, 'front', van ? 0.5 : low + 0.21);
  // ---- rear
  const t = c.tail; k.rect('rear', -w, 0, w, low + 0.13, '#24272a'); k.line('rear', [[-w * 0.8, t - 0.36], [w * 0.8, t - 0.36]], 0.012, gap);
  if (tall) { const y0 = c.deck + 0.07, y1 = c.H - (van ? 0.42 : 0.12); k.poly('rear', [[-w * 0.8, y0], [w * 0.8, y0], [roof * 0.92, y1], [-roof * 0.92, y1]], dark); k.poly('rear', [[-w * 0.76, y0 + 0.03], [w * 0.76, y0 + 0.03], [roof * 0.88, y1 - 0.03], [-roof * 0.88, y1 - 0.03]], '#090b0d', GLASS); k.line('rear', [[0, y0 + 0.02], [w * 0.4, y0 + 0.1]], 0.014, '#050607', PLAIN); if (van) { k.line('rear', [[0, 0.4], [0, y1]], 0.02, gap, PLAIN); } }
  twice((e) => { const a: P2[] = van || model === 'wagon' || model === 'hatch' ? [[0.8, 0.08], [0.99, 0.08], [0.99, -0.34], [0.8, -0.3]] : old ? [[0.62, -0.03], [0.97, -0.03], [0.97, -0.2], [0.62, -0.2]] : [[0.5, -0.04], [0.98, 0.02], [0.99, -0.22], [0.56, -0.2]]; const p = a.map(([u, v]): P2 => [e * u * w, t - 0.06 + v]); k.poly('rear', p, '#a3150f', TAIL); k.line('rear', [...p, p[0]], 0.012, '#2a0a08', PLAIN); k.rect('rear', e * w * 0.84, t - 0.27, e * w * 0.95, t - 0.21, '#d8d4cc', TAIL); k.poly('side', [[-f, t - 0.02], [-f + 0.34, t - 0.05], [-f + 0.26, t - 0.24], [-f, t - 0.26]], '#a3150f', TAIL); });
  k.disc('rear', 0, t - 0.1, 0.045, '#c5cace', PLAIN, 0.75); plate(k, 'rear', van ? 0.62 : t - 0.24);
  wheel(k, { sedan: 0, lada: 2, hatch: 1, suv: 1, wagon: 0, gazelle: 2 }[model]); return k;
}

/** People and seats behind the windows of a bus; frost creeps in from the corners. */
function saloon(k: Skin, q: 'side' | 'right', z0: number, z1: number, y0: number, y1: number, r: Rng, full: number) {
  const [ax, ay] = k.px(q, z0, y1), [bx, by] = k.px(q, z1, y0), x = Math.min(ax, bx), W = Math.abs(bx - ax), H = by - ay, a = k.a, coat = ['#2b2f38', '#5a2f2f', '#38473c', '#4b3b52', '#1f2a3d', '#6b5a48', '#7f8890', '#8a3b34']; k.poly(q, [[z0, y0], [z1, y0], [z1, y1], [z0, y1]], '#d8b98a', GLASS);
  a.save(); a.beginPath(); a.rect(x, ay, W, H); a.clip(); const sky = a.createLinearGradient(0, ay, 0, by); sky.addColorStop(0, '#fff2d8'); sky.addColorStop(0.16, '#e9cfa4'); sky.addColorStop(1, '#7b624a'); a.fillStyle = sky; a.fillRect(x, ay, W, H);
  for (let i = 0; i < 2; i++) { a.fillStyle = '#33415c'; a.beginPath(); a.roundRect(x + W * (0.08 + i * 0.5), by - H * 0.36, W * 0.26, H * 0.5, 6); a.fill(); } a.fillStyle = '#e3b322'; a.fillRect(x + W * (0.45 + r() * 0.1), ay, Math.max(2, 0.03 * k.K), H);
  for (let i = 0; i < 2; i++) if (r() < full) { const cx = x + W * (0.2 + i * 0.5 + r() * 0.12), up = r() < 0.3 ? 0.28 : 0, R = 0.105 * k.K; a.fillStyle = pick(r, coat); a.beginPath(); a.ellipse(cx, by - H * (0.08 + up), R * 2.1, H * (0.3 + up * 0.6), 0, 0, 7); a.fill(); a.fillStyle = '#c99c80'; a.beginPath(); a.arc(cx, by - H * (0.46 + up), R, 0, 7); a.fill(); a.fillStyle = pick(r, coat); a.beginPath(); a.arc(cx, by - H * (0.5 + up), R * 1.12, Math.PI, 0); a.fill(); }
  for (const [cx, cy, R] of [[x, by, 0.5], [x + W, by, 0.42], [x, ay, 0.2], [x + W, ay, 0.24]]) { const d = R * k.K * (0.7 + r() * 0.7), ice = a.createRadialGradient(cx, cy, 0, cx, cy, d); ice.addColorStop(0, 'rgba(226,236,246,.92)'); ice.addColorStop(0.55, 'rgba(214,228,242,.5)'); ice.addColorStop(1, 'rgba(214,228,242,0)'); a.fillStyle = ice; a.fillRect(cx - d, cy - d, d * 2, d * 2); } a.restore();
  k.line(q, [[z0, y0], [z1, y0], [z1, y1], [z0, y1], [z0, y0]], 0.03, '#14171a', PLAIN);
}
interface BigLook { /** Bands of colour from below: up to height, colour or null for the changing body colour. */ bands: [number, string | null][]; glass: [number, number]; doors: [number, number][]; pane: number; from: number; to: number; wheel: number }
const LOOK: Record<BigModel, BigLook> = {
  bus: { bands: [[0.52, '#2a2d30'], [1.12, null], [1.2, '#e9ebec'], [3.1, '#eef0f1']], glass: [1.12, 2.4], doors: [[5.05, 1.22], [0.25, 1.3], [-4.55, 1.22]], pane: 1.42, from: -5.75, to: 4.3, wheel: 2 },
  paz: { bands: [[0.55, '#2a2d30'], [1.0, '#eceeee'], [1.16, null], [3.1, '#eef0ef']], glass: [1.3, 2.35], doors: [[1.0 - 0.02, 0], [2.62, 0.86], [-2.98, 0.8]], pane: 1.12, from: -2.5, to: 2.1, wheel: 2 },
  trolley: { bands: [[0.62, '#e8eae9'], [1.02, null], [3.1, '#eef0ee']], glass: [1.2, 2.3], doors: [[5.02, 1.25], [0.55, 1.32], [-4.72, 1.25]], pane: 1.36, from: -5.7, to: 4.3, wheel: 2 },
  tram: { bands: [[0.64, '#dda31d'], [1.26, null], [3.2, '#e3a91f']], glass: [1.42, 2.44], doors: [[5.1, 1.3], [0, 1.36], [-5.1, 1.3]], pane: 1.42, from: -6.3, to: 6.1, wheel: 2 },
};
function paintBig(model: BigModel): Skin {
  const s = BIGS[model], o = LOOK[model], k = new Skin(s, model === 'tram' ? 104 : model === 'paz' ? 140 : 118), f = s.L / 2, w = s.W / 2, r = rng(model.length * 31), [g0, g1] = o.glass, right = o.doors.filter((d) => d[1]);
  const coat = (q: Sheet, a: number, b: number) => { let y = 0; for (const [y1, c] of o.bands) { k.rect(q, a, y, b, Math.min(y1, s.H), c ?? '#fff', c ? PLAIN : PAINT); y = y1; } };
  for (const q of ['side', 'right'] as const) {
    coat(q, -f, f); for (let z = -f + 1; z < f; z += 1.02) k.line(q, [[z, 0.55], [z, g0 - 0.06]], 0.008, 'rgba(0,0,0,.22)'); k.line(q, [[-f, g1 + 0.1], [f, g1 + 0.1]], 0.012, 'rgba(0,0,0,.2)');
    const doors = q === 'right' ? right : [], free: [number, number][] = [[o.from, o.to]]; for (const [z, d] of doors) for (let i = free.length - 1; i >= 0; i--) { const [a, b] = free[i]; if (z + d / 2 + 0.08 > a && z - d / 2 - 0.08 < b) free.splice(i, 1, ...([[a, z - d / 2 - 0.08], [z + d / 2 + 0.08, b]] as [number, number][]).filter(([p, t]) => t - p > 0.4)); }
    if (model !== 'tram') k.rect(q, o.from - 0.06, g0 - 0.06, o.to + 0.06, g1 + 0.06, '#15181b'); const gap = model === 'tram' ? 0.075 : 0.035; for (const [a, b] of free) { const n = Math.max(1, Math.round((b - a) / o.pane)); for (let i = 0; i < n; i++) saloon(k, q, a + ((b - a) * i) / n + gap, a + ((b - a) * (i + 1)) / n - gap, g0, g1, r, 0.6); }
    saloon(k, q, o.to + 0.22, f - (model === 'tram' ? 0.2 : 0.42), g0 - 0.12, g1, r, 0);
    for (const [z, d] of doors) { k.rect(q, z - d / 2, 0.42, z + d / 2, g1 + 0.08, '#191c1f'); for (const e of [-1, 1]) { const c = z + (e * d) / 4, hw = d / 4 - 0.05; saloon(k, q, c - hw, c + hw, model === 'trolley' || model === 'tram' ? 1.3 : 0.62, g1 - 0.02, r, 0.25); if (model === 'trolley' || model === 'tram') { k.rect(q, c - hw, 0.5, c + hw, 1.2, model === 'tram' ? '#e3a91f' : '#e8eae9'); if (model === 'tram') k.line(q, [[c, 1.2], [c, g1]], 0.09, '#e3a91f', PLAIN); } } }
    if (s.arch) for (const z of s.axles) k.disc(q, z, s.R + 0.02, s.arch + 0.05, '#0c0d0e'); else for (const z of [-3.2, 3.2]) k.rect(q, z - 1.35, 0, z + 1.35, 0.72, '#34383b');
    k.rect(q, f - 0.36, 0.72, f - 0.28, 0.8, '#ffab2e', TAIL); k.text(q, f - 0.75, 0.86, { bus: '312', paz: '47', trolley: '4069', tram: '1039' }[model], model === 'tram' ? 0.2 : 0.15, model === 'bus' || model === 'tram' ? '#fff' : '#22262a');
  }
  const [tx, ty] = k.px('top', 0, 0); k.a.fillStyle = '#c9ccce'; k.a.fillRect(tx - 20, ty - 20, 40, 40);
  // ---- ends
  for (const q of ['front', 'rear'] as const) coat(q, -w, w);
  if (model === 'tram') { // one big windscreen over a red band with two round lamps, a grey bumper with the coupling
    for (const q of ['front', 'rear'] as const) {
      const at0 = q === 'front', y1 = at0 ? 2.8 : 2.72; k.poly(q, [[-1.0, 1.34], [1.0, 1.34], [0.93, y1], [-0.93, y1]], '#15181b'); k.poly(q, [[-0.95, 1.4], [0.95, 1.4], [0.88, y1 - 0.05], [-0.88, y1 - 0.05]], at0 ? '#1a2127' : '#2a2f33', GLASS);
      k.text(q, 0, 1.06, '1039', 0.22, '#f4f4f0'); k.rect(q, -w, 0.42, w, 0.66, '#dda31d'); k.rect(q, -0.95, 0.5, 0.95, 0.68, '#a9aeb1'); k.rect(q, -w, 0, w, 0.44, '#1d2022'); k.rect(q, -0.12, 0.3, 0.12, 0.62, '#2b2e31'); k.line(q, [[-0.95, 0.5], [0.95, 0.5]], 0.02, '#5b6063');
    }
    k.disc('front', w * 0.42, 1.98, 0.12, '#6a5548', GLASS); k.disc('front', w * 0.42, 1.68, 0.27, '#c0602a', GLASS, 0.85); k.poly('front', [[-0.88, 1.4], [0.88, 1.4], [0.88, 1.5], [-0.88, 1.5]], '#2c3135', GLASS); k.rect('front', -0.84, 1.52, -0.6, 1.78, '#e9ebea', GLASS); k.text('front', -0.72, 1.65, '7', 0.22, '#1b1e20'); twice((e) => k.line('front', [[e * 0.12 - 0.1, 1.38], [e * 0.52 - 0.3, 1.95]], 0.02, '#07080a', PLAIN));
    twice((e) => { k.disc('front', e * 0.76, 0.98, 0.135, '#3a3d40'); k.disc('front', e * 0.76, 0.98, 0.11, '#eef3f6', HEAD); }); k.text('rear', 0, 0.8, 'СОБЛЮДАЙ   ДИСТАНЦИЮ', 0.075, '#f4f4f0', 1.7); twice((e) => k.text('rear', e * 0.62, 1.2, 'ВЫНОС 1,2 м', 0.07, '#f4f4f0', 0.55));
  } else {
    const base = model === 'paz' ? 1.36 : 1.08, up = model === 'trolley' ? 2.32 : model === 'paz' ? 2.42 : 2.5; k.poly('front', [[-w * 0.95, base], [w * 0.95, base], [w * 0.88, up], [-w * 0.88, up]], '#121518'); twice((e) => k.poly('front', [[e * 0.03, base + 0.04], [e * w * 0.91, base + 0.04], [e * w * 0.84, up - 0.04], [e * 0.03, up - 0.04]], '#1a2127', GLASS));
    k.disc('front', w * 0.45, base + 0.62, 0.12, '#5e4a3e', GLASS); k.disc('front', w * 0.45, base + 0.7, 0.125, '#121418', GLASS, 0.6); k.disc('front', w * 0.45, base + 0.27, 0.27, '#232b39', GLASS, 0.9); k.line('front', [[w * 0.25, base + 0.16], [w * 0.65, base + 0.16]], 0.05, '#0c0d0f', GLASS); k.rect('front', -w * 0.9, base + 0.03, w * 0.9, base + 0.12, '#1c1f23', GLASS); { let y = 0; for (const [y1, c] of o.bands) { if (y < base) k.rect('front', w * 0.1, y, w * 0.8, Math.min(y1, base), c ?? '#fff', c ? PLAIN : PAINT); y = y1; } } k.line('front', [[w * 0.1, base], [w * 0.8, base]], 0.02, '#121518', PLAIN); k.line('front', [[0.1, base], [0.75, base + 0.45]], 0.02, '#050607', PLAIN); k.line('front', [[-0.2, base], [-0.85, base + 0.45]], 0.02, '#050607', PLAIN); if (model === 'bus') k.rect('front', -w * 0.9, up - 0.02, w * 0.9, 2.94, '#121518');
    k.rect('front', -w, 0, w, 0.56, model === 'trolley' ? '#1a1c1e' : '#2a2d30'); twice((e) => { if (model === 'bus') { k.rect('front', e * 0.72, 0.66, e * 1.1, 0.86, '#23272a'); k.rect('front', e * 0.75, 0.69, e * 1.07, 0.83, '#e6edf1', HEAD); } else { k.disc('front', e * 0.92, 0.82, 0.13, '#2a2d30'); k.disc('front', e * 0.92, 0.82, 0.105, '#eef3f6', HEAD); if (model === 'trolley') { k.disc('front', e * 0.66, 0.82, 0.08, '#c9d0d4'); } } k.rect('front', e * 1.12, 0.92, e * 1.2, 1.0, '#ffab2e', TAIL); });
    if (model === 'bus') { k.rect('front', -0.45, 0.68, 0.45, 0.82, '#1a1d20'); k.disc('front', 0, 0.95, 0.07, '#d4d8db'); } if (model === 'trolley') { k.text('front', -0.05, 0.98, '4069', 0.13, '#22262a'); } if (model !== 'trolley') plate(k, 'front', 0.44);
    k.poly('rear', [[-w * 0.8, 1.35], [w * 0.8, 1.35], [w * 0.76, 2.3], [-w * 0.76, 2.3]], '#121518'); k.poly('rear', [[-w * 0.77, 1.39], [w * 0.77, 1.39], [w * 0.73, 2.26], [-w * 0.73, 2.26]], '#1d2429', GLASS); k.rect('rear', -w, 0, w, 0.5, '#2a2d30'); k.rect('rear', -0.7, 0.56, 0.7, 1.02, 'rgba(0,0,0,.25)', null); if (model !== 'trolley') plate(k, 'rear', 0.62);
  }
  twice((e) => { k.rect('rear', e * w * 0.8, 0.72, e * w * 0.94, 1.12, '#a3150f', TAIL); k.rect('rear', e * w * 0.8, 1.12, e * w * 0.94, 1.22, '#ffab2e', TAIL); }); wheel(k, o.wheel); return k;
}

// ---------- geometry
interface Mould { geo: THREE.BufferGeometry; skin: Skin; s: Shape; map: THREE.Texture; mask: THREE.Texture; mat: THREE.MeshStandardMaterial }
function mould(k: Skin, lite: boolean, extra: (add: (mesh: 'plain' | 'dark', p: [number, number, number][], quads: number[][]) => void) => void): THREE.BufferGeometry {
  const { s } = k, pos: number[] = [], nor: number[] = [], uv: number[] = [], ax: number[] = [], idx: number[] = [], zs = [...new Set([...s.top, ...s.belt, ...s.plan, ...s.low].map((q) => +q[0].toFixed(3)).filter((z) => Math.abs(z) <= s.L / 2 + 1e-3).concat(s.big ? [] : s.axles))].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 0.018).filter((_, i, l) => !lite || !i || i === l.length - 1 || i % 2 === 0);
  const half = (z: number): P2[] => {
    const w = at(s.plan, z), yt = at(s.top, z), yb = Math.min(at(s.belt, z), yt - 0.05), y0 = at(s.low, z); if (s.big) { const e = Math.min(0.34, (yt - y0) * 0.2); return [[0, y0], [w * 0.9, y0], [w * 0.985, y0 + 0.07], [w, lerp(y0, yb, 0.5)], [w, yb], [w * 0.995, lerp(yb, yt - e, 0.5)], [w * 0.985, yt - e], [w * 0.95, yt - e * 0.42], [w * 0.86, yt - e * 0.12], [w * 0.55, yt - 0.01], [0, yt + 0.02]]; }
    const cab = clamp((yt - yb - 0.06) / 0.42, 0, 1), wt = lerp(w * 0.93, s.roof, cab), e = 0.045 + 0.035 * cab; if (lite) return [[0, y0], [w * 0.95, y0 + 0.04], [w * 0.98, yb - 0.02], [wt, yt - e], [0, yt + 0.012]]; return [[0, y0], [w * 0.8, y0], [w * 0.955, y0 + 0.055], [w, lerp(y0, yb, 0.46)], [w * 0.99, yb - 0.075], [w * 0.955, yb], [lerp(w * 0.95, wt, 0.52) + 0.014 * cab, lerp(yb, yt - e, 0.5)], [wt + 0.008, yt - e], [wt * 0.9, yt - e * 0.28], [wt * 0.5, yt], [0, yt + 0.012]];
  };
  const G = zs.map((z) => { const h = half(z), l = [...h, ...h.slice(0, -1).reverse().map(([x, y]): P2 => [-x, y])]; return l.map(([x, y]) => new THREE.Vector3(x, y, z)); }), M = G[0].length, N = zs.length, e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => new THREE.Vector3().crossVectors(e1.subVectors(c, a), e2.subVectors(d, b)).normalize(), F = Array.from({ length: N - 1 }, (_, i) => Array.from({ length: M - 1 }, (_, j) => face(G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j])));
  const put = (p: THREE.Vector3, n: THREE.Vector3, q: Sheet | null, axle: [number, number, number, number]) => { const t = q ? k.px(q, q === 'front' || q === 'rear' ? p.x : p.z, q === 'top' ? p.x : p.y) : k.px('wheel', 0, k.s.R * 0.98); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(t[0] / k.w, 1 - t[1] / k.h); ax.push(...axle); return pos.length / 3 - 1; };
  const view = (n: THREE.Vector3): Sheet | null => { const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z); return x >= y * 0.9 && x >= z ? (s.big && n.x < 0 ? 'right' : 'side') : z > y ? (n.z > 0 ? 'front' : 'rear') : n.y > 0 ? 'top' : null; };
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < M - 1; j++) {
    const n = F[i][j]; if (n.lengthSq() < 0.5) continue; let q = view(n); if (s.big && q !== 'top' && q && Math.min(Math.abs(G[i][j].x), Math.abs(G[i][j + 1].x)) > at(s.plan, zs[i]) * 0.9) { const turn = Math.abs(at(s.plan, zs[i + 1]) - at(s.plan, zs[i])) > (zs[i + 1] - zs[i]) * 1.05; q = turn && Math.abs(n.y) < 0.8 ? (zs[i] > 0 ? 'front' : 'rear') : n.x < 0 ? 'right' : 'side'; } const side = q === 'side' || q === 'right' ? 1 : 0; const v = ([[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]] as P2[]).map(([a, b]) => {
      const m = new THREE.Vector3(); for (const [u, t] of [[a - 1, b - 1], [a - 1, b], [a, b - 1], [a, b]]) { const o = F[u]?.[(t + M - 1) % (M - 1)]; if (o && o.dot(n) > 0.72) m.add(o); } return put(G[a][b], m.normalize(), q, [0, 0, 0, side]);
    }); idx.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
  for (const [ring, q, sg] of [[G[N - 1], 'front', 1], [G[0], 'rear', -1]] as const) for (let j = 0; j < (M - 1) / 2; j++) { const n = new THREE.Vector3(0, 0, sg), v = [ring[j], ring[j + 1], ring[M - 2 - j], ring[M - 1 - j]].map((p) => put(p, n, q, [0, 0, 0, 0])); if (sg > 0) idx.push(v[0], v[1], v[2], v[0], v[2], v[3]); else idx.push(v[0], v[2], v[1], v[0], v[3], v[2]); }
  // Wheels: the painted disc outside, black tread.
  const S = lite ? 8 : s.big ? 20 : 16, X = s.W / 2 - (s.big ? 0.05 : 0.015); for (const z of s.axles) for (const e of [1, -1]) {
    const c = [z, s.R, 1, 0] as [number, number, number, number], n = new THREE.Vector3(e, 0, 0), mid = put(new THREE.Vector3(e * X, s.R, z), n, null, c); uv.splice(-2, 2, ...((t) => [t[0] / k.w, 1 - t[1] / k.h])(k.px('wheel', 0, 0))); const rim: number[] = [], out: number[] = [], inn: number[] = [];
    for (let i = 0; i <= S; i++) { const a = (i / S) * 6.283, y = Math.sin(a) * s.R, q = Math.cos(a) * s.R, t = k.px('wheel', q, y); rim.push(put(new THREE.Vector3(e * X, s.R + y, z + q), n, null, c)); uv.splice(-2, 2, t[0] / k.w, 1 - t[1] / k.h); const m = new THREE.Vector3(0, Math.sin(a), Math.cos(a)); out.push(put(new THREE.Vector3(e * X, s.R + y, z + q), m, null, c)); inn.push(put(new THREE.Vector3(e * (X - (s.big ? 0.3 : 0.2)), s.R + y, z + q), m, null, c)); }
    for (let i = 0; i < S; i++) { if (lite) { if (e > 0) idx.push(mid, rim[i + 1], rim[i]); else idx.push(mid, rim[i], rim[i + 1]); } else if (e > 0) idx.push(mid, rim[i + 1], rim[i], out[i], out[i + 1], inn[i + 1], out[i], inn[i + 1], inn[i]); else idx.push(mid, rim[i], rim[i + 1], out[i], inn[i + 1], out[i + 1], out[i], inn[i], inn[i + 1]); }
  }
  const plainUv = k.px(s.big ? 'top' : 'top', s.big ? 0 : at([[0, 0], [1, 0]], 0) - 0.4, 0), darkUv = k.px('wheel', 0, k.s.R * 0.98);
  extra((kind, p, quads) => { for (const q of quads) { const [a, b, c, d] = q.map((i) => new THREE.Vector3(...p[i])), n = face(a, b, c, d), t = kind === 'plain' ? plainUv : darkUv, first = pos.length / 3; for (const v of [a, b, c, d]) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(t[0] / k.w, 1 - t[1] / k.h); ax.push(0, 0, 0, 0); } idx.push(first, first + 1, first + 2, first, first + 2, first + 3); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aAxle', new THREE.Float32BufferAttribute(ax, 4)); g.setIndex(idx); return g;
}
type Add = Parameters<Parameters<typeof mould>[2]>[0];
const box = (add: Add, kind: 'plain' | 'dark', x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => add(kind, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[4, 5, 6, 7], [1, 0, 3, 2], [5, 1, 2, 6], [0, 4, 7, 3], [7, 6, 2, 3], [0, 1, 5, 4]]);
/** Thin square rod between two points. */
const rod = (add: Add, a: [number, number, number], b: [number, number, number], r: number) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize(), u = new THREE.Vector3(1, 0, 0).cross(d); if (u.lengthSq() < 0.05) u.set(0, 0, 1).cross(d); u.normalize(); const v = d.clone().cross(u), c = (p: [number, number, number], s: number, t: number): [number, number, number] => [p[0] + (u.x * s + v.x * t) * r, p[1] + (u.y * s + v.y * t) * r, p[2] + (u.z * s + v.z * t) * r]; add('dark', [c(a, -1, -1), c(a, 1, -1), c(a, 1, 1), c(a, -1, 1), c(b, -1, -1), c(b, 1, -1), c(b, 1, 1), c(b, -1, 1)], [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]); };
/** Height of the wires over the road, m. */
export const WIRE = { trolley: 5.75, tram: 5.55 };

// ---------- material
/** Shared by all vehicles: 0 by day, 1 in the dark. */
export const vehicleUniforms = { uDark: { value: 0 } };
function material(map: THREE.Texture, mask: THREE.Texture, s: Shape): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.3, envMapIntensity: 1.15 }), axles = [...s.axles, ...s.axles].slice(0, 2);
  m.onBeforeCompile = (q) => {
    addLampLight(q); Object.assign(q.uniforms, vehicleUniforms, { uMask: { value: mask }, uArch: { value: new THREE.Vector4(axles[0], axles[1], s.R + 0.02, s.arch) } });
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAxle, aState; varying vec3 vLoc; varying vec4 vState; varying float vSide, vLift;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLoc = position; vState = aState; vSide = aAxle.w; vLift = normal.y;
if ( aAxle.z > 0.5 ) { float c = cos( aState.x ), s = sin( aState.x ); vec2 r = vec2( position.y - aAxle.y, position.z - aAxle.x ); transformed.yz = vec2( aAxle.y + r.x * c - r.y * s, aAxle.x + r.x * s + r.y * c ); vLift = 0.0; }
else transformed.y += aState.z * 0.075 * smoothstep( 0.6, 0.92, normal.y ) * step( 0.6, position.y );`);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc; varying vec4 vState; varying float vSide, vLift; uniform sampler2D uMask; uniform vec4 uArch; uniform float uDark; vec3 gMask; float gGrime, gSnow;\nfloat vh( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }\nfloat vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( vh( i ), vh( i + vec2( 1.0, 0.0 ) ), f.x ), mix( vh( i + vec2( 0.0, 1.0 ) ), vh( i + 1.0 ), f.x ), f.y ); }')
      .replace('#include <map_fragment>', `if ( vSide > 0.5 && uArch.w > 0.0 && min( length( vLoc.zy - uArch.xz ), length( vLoc.zy - uArch.yz ) ) < uArch.w ) discard;
vec4 skin = texture2D( map, vMapUv ); gMask = texture2D( uMask, vMapUv ).rgb; diffuseColor.rgb = skin.rgb;`)
      .replace('#include <color_fragment>', `diffuseColor.rgb *= mix( vec3( 1.0 ), vColor.rgb, gMask.r ); diffuseColor.rgb *= 1.0 - gMask.g * 0.6;
// Salt and slush from below, snow and frost from above.
vec2 gp = vec2( vLoc.z, vLoc.y + vLoc.x * 0.7 ) + vState.w * 37.0; float gn = vn( gp * 2.3 ) * 0.55 + vn( gp * 7.1 ) * 0.3 + vn( gp * 23.0 ) * 0.15;
gGrime = ( 1.0 - smoothstep( 0.18, 0.95, vLoc.y + ( gn - 0.5 ) * 0.5 ) ) * ( 0.4 + 0.45 * fract( vState.w * 7.3 ) ) * ( 1.0 - 0.8 * gMask.g ) + 0.05 * gn;
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.27, 0.262, 0.25 ), gGrime );
float ks = vState.z; gSnow = smoothstep( 0.42, 0.78, vLift + ( gn - 0.5 ) * 0.25 ) * smoothstep( 0.5, 0.7, vLoc.y ) * smoothstep( 0.95 - ks, 1.12 - ks, gn + 0.12 ); gSnow = max( gSnow, gMask.g * smoothstep( 0.35, 1.0, ks ) * smoothstep( 0.42, 0.62, gn + vLift * 0.3 ) * 0.8 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.84, 0.88, 0.94 ), gSnow );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( mix( mix( 0.55, 0.2, gMask.r ), 0.04, gMask.g ), 0.92, max( gGrime * 0.9, gSnow ) );')
      .replace('#include <emissivemap_fragment>', `float gone = 1.0 - gSnow, head = smoothstep( 0.72, 0.9, gMask.b ), tail = smoothstep( 0.2, 0.4, gMask.b ) * ( 1.0 - head );
totalEmissiveRadiance += skin.rgb * gone * ( gMask.g * mix( 0.1, 0.95 * vState.y, uDark ) + vState.y * ( head * mix( 0.9, 7.0, uDark ) + tail * mix( 0.12, 2.6, uDark ) ) );`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColorBlended = mix( material.specularColorBlended, vec3( mix( 0.07, 0.15, gMask.g ) ), max( gMask.r * 0.9, gMask.g ) * ( 1.0 - gSnow ) * ( 1.0 - gGrime ) );');
  };
  m.customProgramCacheKey = () => 'vehicle'; return m;
}
const moulds = new Map<string, Mould>();
function get(model: Model, lite = false): Mould {
  const old = moulds.get(model + lite); if (old) return old; const big = model in BIGS, twin = lite ? get(model) : null, k = twin?.skin ?? (big ? paintBig(model as BigModel) : paintCar(model as CarModel)), { s } = k;
  const geo = mould(k, lite, (add) => {
    if (lite) { box(add, 'dark', -s.W / 2 + 0.2, 0.17, s.axles[0] - 0.5, s.W / 2 - 0.2, s.R * 2, s.axles[1] + 0.5); return; }
    const w = s.W / 2; if (!big) { const c = CARS[model as CarModel], van = model === 'gazelle', z = c.cowl - (van ? 0.2 : 0.36), y = c.belt + (van ? 0.2 : 0.075), in1 = w * (van ? 0.93 : 0.88); box(add, 'dark', -w + 0.2, 0.17, c.axles[0] - 0.5, w - 0.2, c.R * 2 + 0.06, c.axles[1] + 0.5); for (const e of [-1, 1]) box(add, van ? 'dark' : 'plain', Math.min(e * in1, e * (w + 0.13)), y, z - 0.045, Math.max(e * in1, e * (w + 0.13)), y + (van ? 0.26 : 0.105), z + 0.045); return; }
    box(add, 'dark', -w + 0.32, 0.22, s.axles[0] - 0.9, w - 0.32, 1.0, s.axles[s.axles.length - 1] + 0.9); const H = s.H;
    if (model === 'bus') box(add, 'plain', -0.7, H - 0.05, -2.4, 0.7, H + 0.2, 0.2); if (model !== 'tram') for (const e of [-1, 1]) { const X = e * (w + 0.13), Z = s.L / 2 + 0.12; rod(add, [e * (w - 0.12), 2.5, s.L / 2 - 0.12], [X, 2.34, Z], 0.016); box(add, 'dark', X - 0.09, 1.86, Z - 0.035, X + 0.09, 2.3, Z + 0.035); }
    if (model === 'trolley') { box(add, 'plain', -0.75, H - 0.05, -1.6, 0.75, H + 0.22, 1.9); for (const e of [-1, 1]) { rod(add, [e * 0.3, H + 0.25, 0.3], [e * 0.3, WIRE.trolley, -5.75], 0.028); box(add, 'dark', e * 0.3 - 0.05, WIRE.trolley - 0.05, -5.9, e * 0.3 + 0.05, WIRE.trolley + 0.03, -5.6); } }
    if (model === 'tram') { box(add, 'dark', -0.62, H - 0.02, -5.2, 0.62, H + 0.24, -1.2); box(add, 'dark', -0.8, H - 0.02, -0.4, 0.8, H + 0.12, 2.4); const y1 = H + 0.18, y2 = lerp(y1, WIRE.tram, 0.48); for (const e of [-1, 1]) { rod(add, [e * 0.62, y1, 0.35], [e * 0.5, y2, 1.75], 0.022); rod(add, [e * 0.62, y1, 1.65], [e * 0.5, y2, 0.25], 0.022); rod(add, [e * 0.5, y2, 1.75], [e * 0.42, WIRE.tram - 0.03, 1.0], 0.018); rod(add, [e * 0.5, y2, 0.25], [e * 0.42, WIRE.tram - 0.03, 1.0], 0.018); } box(add, 'dark', -0.75, WIRE.tram - 0.05, 0.94, 0.75, WIRE.tram, 1.06); }
  });
  if (twin) { const v = { ...twin, geo }; moulds.set(model + lite, v); return v; }
  const map = canvasTexture(k.a.canvas), mask = canvasTexture(k.m.canvas); mask.colorSpace = THREE.NoColorSpace; const v = { geo, skin: k, s, map, mask, mat: material(map, mask, s) }; moulds.set(model + lite, v); return v;
}

export const sizeOf = (m: Model): { L: number; W: number; R: number } => { const s = m in BIGS ? BIGS[m as BigModel] : CARS[m as CarModel]; return { L: s.L, W: s.W, R: s.R }; };
const ROWS = 16;
/** Route boards of a station: one row per route. */
export function boardSheet(rows: { no: string; to: string }[]): THREE.Texture {
  const W = 640, H = 64, [c, g] = canvas(W, H * ROWS); g.fillStyle = '#060606'; g.fillRect(0, 0, W, H * ROWS); g.fillStyle = '#ffb23e'; g.textBaseline = 'middle';
  rows.slice(0, ROWS).forEach((q, i) => { g.font = `800 52px ${TEXT}`; g.textAlign = 'center'; g.fillText(q.no, 70, i * H + 35, 124); g.font = `600 34px ${TEXT}`; g.textAlign = 'left'; g.fillText(q.to, 152, i * H + 35, 474); }); return canvasTexture(c);
}
/** Several vehicles of one model. */
export class Fleet {
  readonly mesh: THREE.InstancedMesh; readonly boards: THREE.InstancedMesh | null = null; private state: THREE.InstancedBufferAttribute; private row: THREE.InstancedBufferAttribute | null = null;
  constructor(readonly model: Model, readonly cap: number, sheet?: THREE.Texture, lite = false) {
    const m = get(model, lite), g = m.geo.clone(); this.state = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.state.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aState', this.state);
    const im = (this.mesh = new THREE.InstancedMesh(g, m.mat, cap)); im.frustumCulled = false; im.matrixAutoUpdate = false; im.castShadow = im.receiveShadow = true; for (let i = 0; i < cap; i++) { im.setColorAt(i, new THREE.Color(1, 1, 1)); this.state.setW(i, (i * 0.618) % 1); }
    if (m.s.big && sheet) {
      const { L, H, W } = m.s, tram = model === 'tram', zf = tram ? 7.075 : model === 'paz' ? 3.22 : L / 2 - 0.05, y = tram ? 2.62 : model === 'paz' ? 2.58 : H - 0.34, bg = new THREE.BufferGeometry(), p: number[] = [], uv: number[] = [], idx: number[] = [];
      const quad = (c: [number, number, number][], u1: number) => { const n = p.length / 3; for (const q of c) p.push(...q); uv.push(0, 0, u1, 0, u1, 1, 0, 1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }, w = tram ? 0.72 : 0.82, h = 0.13, lean = tram ? 0.02 : model === 'paz' ? 0.09 : 0.012;
      quad([[-w, y - h, zf + 0.05 + lean], [w, y - h, zf + 0.05 + lean], [w, y + h, zf + 0.05 - lean], [-w, y + h, zf + 0.05 - lean]], 1); const sx = -W / 2 - 0.012, sz = tram ? 3.55 : model === 'paz' ? 1.55 : 3.55, sy = tram ? 2.6 : LOOK[model as BigModel].glass[1] + 0.2; quad([[sx, sy - 0.1, sz - 0.65], [sx, sy - 0.1, sz + 0.65], [sx, sy + 0.1, sz + 0.65], [sx, sy + 0.1, sz - 0.65]], 1); quad([[0.25, 2.42, -L / 2 - 0.02], [-0.25, 2.42, -L / 2 - 0.02], [-0.25, 2.66, -L / 2 - 0.02], [0.25, 2.66, -L / 2 - 0.02]], 0.215);
      bg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setIndex(idx); this.row = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); bg.setAttribute('aRow', this.row);
      const bm = new THREE.MeshBasicMaterial({ map: sheet, side: THREE.DoubleSide }); bm.userData.own = true; bm.onBeforeCompile = (q) => { Object.assign(q.uniforms, vehicleUniforms); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRow;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y = 1.0 - ( aRow + 1.0 - uv.y ) / ${ROWS}.0;`); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDark;').replace('#include <color_fragment>', 'diffuseColor.rgb *= mix( 1.3, 1.9, uDark );'); }; bm.customProgramCacheKey = () => 'board';
      const b = (this.boards = new THREE.InstancedMesh(bg, bm, cap)); b.instanceMatrix = im.instanceMatrix; b.frustumCulled = false; b.matrixAutoUpdate = false;
    }
  }
  /** spin: angle of the wheels; on: lamps; snow: 0..1. */
  set(i: number, m: THREE.Matrix4, spin: number, on: number, snow: number) { this.mesh.setMatrixAt(i, m); this.state.setXYZ(i, spin, on, snow); }
  paint(i: number, c: THREE.ColorRepresentation, board = 0) { this.mesh.setColorAt(i, new THREE.Color(c)); this.mesh.instanceColor!.needsUpdate = true; if (this.row) { this.row.setX(i, board); this.row.needsUpdate = true; } }
  flush() { this.mesh.instanceMatrix.needsUpdate = true; this.state.needsUpdate = true; }
}
/** Body colours by how often one sees them here in winter. */
export const COATS = [0xe9ebec, 0xe9ebec, 0xe4e6e8, 0xa9afb4, 0xa9afb4, 0x8e959b, 0x5b6268, 0x5b6268, 0x24282c, 0x1a1d20, 0x1a1d20, 0x24497a, 0x2f5f8f, 0x7a1f22, 0x9c2a26, 0x37533f, 0xb7a98c, 0x4a3a34, 0x2f6f86];
export const parkModel = (r: Rng): CarModel => { const k = r(); return k < 0.27 ? 'sedan' : k < 0.42 ? 'lada' : k < 0.58 ? 'hatch' : k < 0.78 ? 'suv' : k < 0.95 ? 'wagon' : 'gazelle'; };
