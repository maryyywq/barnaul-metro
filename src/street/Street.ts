/** The surface around a station: avenue, blocks, entrances, plaza with a local landmark, weather. */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, darkSteel, paneUniforms } from '../gfx/materials';
import { haloTexture } from '../gfx/textures';
import { setLampMap } from '../gfx/lamplight';
import type { StationInfo } from '../data/network';
import type { World } from '../core/Physics';
import { hashStr, rng, pick, smooth, type Rng } from '../core/math';
import { GROUND } from '../world/layout';
import { ways } from '../world/ways';
import { entrance } from './houses';
import { roomUniforms, setShopGlow, setWindowGlow, type FacadeStyle } from './facades';
import { izba, raise, type Look } from './blocks';
import { frame, inside, place, toLine, type Block, type BlockKind, type Place } from './places';
import { Ground, ICE, offset, type Lanes, type Paint } from './ground';
import { isPool, pool, reeds } from './water';
import { Sky, smoke } from './nature';
import { AIR, Snowfall, pillars, type Weather } from './weather';
import { Forest, treeUniforms, type Spot, type TreeKind } from './trees';
import { Traffic, lengthOf, parkedCars, type Parked } from './Traffic';
import { routes, wired } from './transit';
import { avenueStops, furniture, type Stop } from './furniture';
import { Plates, plateUniforms } from './plates';
import { yards } from './yards';
import { Pigeons } from './pigeons';
import { Bulbs } from '../gfx/festoon';
import type { Slide } from './icetown';
import { Fireworks, dress, festive, type Motif } from './festive';
import { sizeOf, vehicleUniforms } from './vehicles';
import { LIGHT, ROAD, WALK, Z0, Z1, ZEBRA } from './avenue';
import { PLANS } from './landmarks';
import type { Rig } from '../gfx/LightRig';
import { noRect, skyEnv } from '../gfx/LightRig';

export type DayTime = 'day' | 'dusk' | 'night';
export type Noise = 'boom' | 'bell' | 'wings';
const G = GROUND;
/** Strip of lawn between the kerb and the pavement; around the entrances the pavement takes it over. */
const LAWN: [number, number] = [14.5, 18.3], OPEN: [number, number] = [-113, -66];

export interface StreetCtx {
  b: Builder; g: THREE.Group; world: World; r: Rng; st: StationInfo; lampMat: THREE.Material;
  add(o: THREE.Object3D, x: number, y: number, z: number, ry?: number): void;
  solid(x0: number, z0: number, x1: number, z1: number, h?: number): void;
  tree(kind: TreeKind, x: number, z: number, s?: number): void;
  lampPost(x: number, z: number, h?: number): void;
  /** Light of a lamp that is already drawn: over the road, over the pavement, under a low roof, over a door, or through a shop window. */
  light(x: number, y: number, z: number, kind: 'road' | 'walk' | 'stop' | 'porch' | 'shop' | 'mast'): void;
  plates: Plates;
  /** Small lights of the New Year. */
  bulbs: Bulbs;
  /** Ice slide, set by the plan that builds one. */
  slide?: Slide;
  halo(x: number, y: number, z: number, color: number, size: number): void;
  /** Floodlights along the foot of a wall from one point to another. */
  wash(ax: number, az: number, bx: number, bz: number, k?: number): void;
  smoke(x: number, y: number, z: number, size: number, h: number): void;
  tick: ((t: number, dt: number) => void)[];
  /** A sound at a point of the street. */
  sound(kind: Noise, x: number, z: number): void;
  /** Spots strolling people can walk to. */
  walk: P2[]; pools: P2[][]; squares: [number, number, number, number][]; anglers: [x: number, z: number, ry: number][];
  /** Real outlines around the station; landmarks look themselves up by name. */
  place: Place; find(name: string): Block;
  /** Nothing built, no road and no rails within r metres. */
  free(x: number, z: number, r?: number): boolean;
  /** Keep trees and cars off a rectangle. */
  claim(x0: number, z0: number, x1: number, z1: number): void;
  /** Snow of the ground and of the roofs, and the painted map of the ground. */
  snow: THREE.MeshStandardMaterial; ground: Ground;
  /** A door in a wall that looks along (nx, nz): a path is trodden to it. */
  door(x: number, z: number, nx: number, nz: number): void;
  /** An open square: trodden snow, or asphalt that is cleared for cars. */
  pave(x0: number, z0: number, x1: number, z1: number, road?: 'road'): void;
  car(x: number, z: number, ry: number, o?: Partial<Parked>): void;
}
export interface StreetPlan {
  /** Lanes of the avenue; three on each side by default. */
  lanes?: Partial<Lanes>;
  bus: string; cars: number; trees: TreeKind; yard: TreeKind[]; yardTrees?: number;
  shops: string[]; village?: boolean; lamps?: 'globes';
  /** Lit figures on the lamp posts of the central streets. */
  festive?: Motif;
  /** How far people can walk to the left and to the right of the avenue. */
  limit?: [number, number];
  /** Where the player appears and what they look at. */
  spawn: [number, number, number, number];
  looks: Partial<Record<BlockKind, Look | Look[]>>;
  /** Named blocks that landmarks build on their own. */
  own?: string[];
  /** Individual looks for the block nearest to a point; zero floors leave the block out. */
  special?: [number, number, Partial<Look> & { floors?: number }][];
  horizon?: FacadeStyle | 'pine';
  /** Rectangles kept free of mapped blocks, because a landmark stands there. */
  empty?: [number, number, number, number][];
  /** Preferred places of the coffee kiosk along the avenue. */
  kiosk?: number[];
  /** Where the avenue stops, for streets that end at the river. */
  roadEnd?: number;
  build(c: StreetCtx): void;
}

const S = (style: FacadeStyle, colors: string[], o: Partial<Look> = {}): Look[] => colors.map((color) => ({ style, color, ...o }));
const LOOKS: Record<BlockKind, Look[]> = {
  stalin: S('stalin', ['#d9b77e', '#d8c79a', '#cfa27a', '#c9a88c'], { roof: 'hip', balconies: 'iron' }), brick: S('brick', ['#a86a4f', '#9c5a45', '#b9a890'], { roof: 'hip', fh: 3.1 }),
  block: [...S('silicate', ['#c9c2b0', '#d3cfc4', '#b98a6c'], { roof: 'low', balconies: 'box' }), ...S('panel', ['#bcc3c6', '#cfc6b8'], { roof: 'flat', balconies: 'box' })],
  panel: S('panel', ['#c8cbca', '#bcc3c6', '#cfc6b8', '#b7c2bd'], { roof: 'flat' }), tower: S('tower', ['#d08a4a', '#7f98a8', '#c2b8a6', '#a9564a'], { roof: 'flat' }),
  office: S('office', ['#b9bcbc', '#a9b2b6', '#c9c2b4'], { roof: 'flat', fh: 3.3 }), mall: S('mall', ['#c9ced1', '#b8a58c', '#8f9aa2'], { roof: 'flat', fh: 4.2 }), plant: S('plant', ['#9a5a48', '#a9a296'], { roof: 'flat', fh: 4 }),
  izba: S('izba', ['#7d5f45', '#5f4a38', '#6f7a66', '#8d6a48'], { roof: 'hip', fh: 2.9 }), shed: S('garage', ['#8f8f88', '#a98a72', '#7f8a8c'], { roof: 'flat', fh: 2.7 }), church: S('brick', ['#a8553a'], { roof: 'hip', fh: 4 }),
};
interface Preset { rig: Omit<Rig, 'rects' | 'points' | 'sunDir'>; sky: Parameters<Sky['set']>[0]; /** Brightness and share of lit rooms, daylight in the dark ones, light of the shops. */ windows: [number, number, number, number]; lamps: number; snow: number; smoke: number; spark: number }
export const PRESETS: Record<DayTime, Preset> = {
  day: { rig: { sky: 0xdfe6f0, ground: 0xd6d6da, hemi: 0.95, sun: 6.2, sunColor: 0xffe3bd, fog: 0xc9d6e5, fogD: 0.0025, env: 0.55, exposure: 0.98, bloom: 0.06, ao: 1, glow: [0xffe3b4, 0.34] }, sky: { top: 0x3a74bd, mid: 0x86b3de, horizon: 0xd2e0ee, glow: 0xffe2b0, stars: 0, cloud: 0xf6f8fb, frost: 1, belt: 0 }, windows: [0.6, 0.08, 1, 0.34], lamps: 0, snow: 0xffffff, smoke: 0xe9eef2, spark: 1 },
  dusk: { rig: { sky: 0x7d93cf, ground: 0x9a93b4, hemi: 0.86, sun: 1.7, sunColor: 0xff8a4c, fog: 0x7f86ae, fogD: 0.005, env: 0.7, exposure: 1.1, bloom: 0.13, ao: 1, glow: [0xff9a62, 0.85] }, sky: { top: 0x152750, mid: 0x4a609c, horizon: 0xa99ab4, glow: 0xff8040, stars: 0.3, cloud: 0x6d6c94, frost: 0, belt: 1 }, windows: [1.1, 0.44, 0.12, 0.9], lamps: 1, snow: 0xd3dcf2, smoke: 0xb3a8bd, spark: 0.4 },
  night: { rig: { sky: 0x56628c, ground: 0x84767a, hemi: 1.18, sun: 0.6, sunColor: 0xa9c0ff, fog: 0x383545, fogD: 0.0052, env: 0.8, exposure: 1.42, bloom: 0.16, ao: 1, glow: [0x6a78a4, 0.1] }, sky: { top: 0x0b1226, mid: 0x222844, horizon: 0x6a5658, glow: 0x24304e, stars: 1.1, cloud: 0x343650, frost: 0, belt: 0 }, windows: [1.05, 0.4, 0, 0.95], lamps: 1.1, snow: 0xaebbe0, smoke: 0x6d6b80, spark: 0.35 },
};
/** Colour of the air in a blizzard; at night the lamps of the city light it from below. */
const VEIL: Record<DayTime, number> = { day: 0xc3cad2, dusk: 0x6d6f88, night: 0x4b423d };
/** Direction to a light at a given azimuth and height, degrees, on an avenue turned away from the north by a. */
const toLight = (az: number, high: number, a: number): [number, number, number] => { const t = ((az + a) * Math.PI) / 180, h = (high * Math.PI) / 180; return [Math.sin(t) * Math.cos(h), Math.sin(h), -Math.cos(t) * Math.cos(h)]; };
/** The sun of late December over Barnaul: 13 degrees high at noon, down in the south-west by half past four. The hour within the day is chosen so that it shines along the street and not into the eyes. */
function suns(a: number, [sx, sz, tx, tz]: StreetPlan['spawn']): Record<DayTime, [number, number, number]> {
  const l = Math.hypot(tx - sx, tz - sz) || 1; let best = -9, day = toLight(180, 13.4, a);
  for (let az = 150; az <= 210; az += 5) { const d = toLight(az, 13.4 - ((az - 180) ** 2) * 0.005, a), into = (d[0] * (tx - sx) + d[2] * (tz - sz)) / l, k = -Math.abs(Math.abs(d[2]) - 0.8) - Math.max(0, into) * 0.7 + Math.min(0.5, -into) * 0.3; if (k > best) { best = k; day = d; } }
  return { day, dusk: toLight(225, 2.8, a), night: toLight(112, 36, a) };
}

/** Cut a rectangle with a hole into plain rectangles. */
function around(x0: number, z0: number, x1: number, z1: number, h: [number, number, number, number]): [number, number, number, number][] {
  const [a, c, d, e] = h;
  return ([[x0, z0, x1, c], [x0, e, x1, z1], [x0, c, a, e], [d, c, x1, e]] as [number, number, number, number][]).filter((q) => q[2] - q[0] > 0.01 && q[3] - q[1] > 0.01);
}

export class Street {
  readonly group = new THREE.Group();
  traffic!: Traffic;
  tick: ((t: number, dt: number) => void)[] = [];
  walk: P2[] = [];
  /** Outlines that people walk around. */
  readonly pools: P2[][] = [];
  /** Squares for walking: x0, z0, x1, z1. */
  readonly squares: [number, number, number, number][] = [];
  /** Men fishing on the ice: place and direction. */
  readonly anglers: [x: number, z: number, ry: number][] = [];
  /** Bus stops of the avenue. */
  stops: Stop[] = [];
  private forest!: Forest;
  time: DayTime = 'dusk'; weather: Weather = 'snow';
  spawn: [number, number, number, number] = [17.8, -56, 30, -86];
  /** Ice slide of the square, if there is one. */
  slide: Slide | null = null;
  /** Coffee kiosk by the main exit, if the plan has room for it. */
  kiosk: P2 | null = null;
  /** Information stand near the main exit. */
  stand: P2 = [0, 0];
  private lamps: { x: number; y: number; z: number }[] = [];
  private su = { t: { value: 0 }, col: { value: new THREE.Color() } };
  private snow = new Snowfall();
  private sky = new Sky(); private beams: THREE.Mesh | null = null;
  private lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  private ground!: Ground;
  private suns!: Record<DayTime, [number, number, number]>;
  private salute = new Fireworks(); private flock: Pigeons | null = null; private last: P2 = [0, 0];
  /** Sounds of the street, with the distance to them in metres. */
  noise: (kind: Noise, d: number) => void = () => {};
  private ear: P2 = [0, 0];
  private haloMat = new THREE.PointsMaterial({ map: haloTexture(), size: 3.4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, fog: false });
  private halos: { x: number; y: number; z: number; c: THREE.Color; s: number }[] = [];

  constructor(readonly info: StationInfo, private world: World) {}

  /** Built in slices; yields let the train ride stay smooth. */
  async build(breathe: () => Promise<void>) {
    const { world } = this, r = rng(hashStr(this.info.id) + 9), plan = PLANS[this.info.id], b = new Builder(), g = this.group, pl = place(this.info.id);
    this.spawn = plan.spawn; this.suns = suns(pl.turn, plan.spawn);
    const lanes: Lanes = { w: 3.4, n: 3, from: 0, mid: 0, clear: 0.9, marks: true, ...(plan.village ? { w: 4.2, n: 1, clear: 0.18, marks: false } : {}), ...plan.lanes }, ground = (this.ground = new Ground(lanes, rng(77)));
    const trees: Spot[] = [], cars: Parked[] = [];
    const add = (o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); };
    const snow = ground.mat, kerb = M('stone', 0xb9bdc0, { rough: 0.8, snow: 0.6 }), [LL, LR] = plan.limit ?? [96, 96];

    // ---- what is taken: one cell per metre
    const Q0 = -300, Q1 = 148, GX = 190, GZ0 = -300, GZ1 = 150, W = GX * 2, taken = new Uint8Array(W * (GZ1 - GZ0)), mark1 = (x: number, z: number) => { const i = Math.floor(x + GX), k = Math.floor(z - GZ0); if (i >= 0 && i < W && k >= 0 && k < GZ1 - GZ0) taken[k * W + i] = 1; };
    const claim: StreetCtx['claim'] = (x0, z0, x1, z1) => { for (let x = Math.max(-GX, x0); x < Math.min(GX, x1); x++) for (let z = Math.max(GZ0, z0); z < Math.min(GZ1, z1); z++) mark1(x, z); };
    const line = (p: P2[], w: number) => { for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az)); for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; for (let u = -w; u <= w; u++) for (let v = -w; v <= w; v++) mark1(x + u, z + v); } } };
    claim(-WALK, GZ0, WALK, GZ1); for (const q of pl.roads) line(q.p, Math.ceil(q.w / 2)); for (const q of [...pl.trams, ...pl.tracks]) line(q, 2);
    for (const q of [...pl.blocks, ...pl.water.map((p) => ({ p }))]) { const xs = q.p.map((p) => p[0]), zs = q.p.map((p) => p[1]); for (let x = Math.max(-GX, Math.min(...xs)); x <= Math.min(GX, Math.max(...xs)); x++) for (let z = Math.max(GZ0, Math.min(...zs)); z <= Math.min(GZ1, Math.max(...zs)); z++) if (inside(x, z, q.p)) mark1(x, z); }
    const free: StreetCtx['free'] = (x, z, d = 1) => { for (let u = -d; u <= d; u++) for (let v = -d; v <= d; v++) { const i = Math.floor(x + u + GX), k = Math.floor(z + v - GZ0); if (i < 0 || i >= W || k < 0 || k >= GZ1 - GZ0 || taken[k * W + i]) return false; } return true; };

    // ---- cross streets break the pavement, kerbs and lamp rows
    const gaps: Record<string, [number, number][]> = { '1': [], '-1': [] };
    for (const q of pl.roads) if (!q.foot) for (const e of [0, 1]) {
      const a = e ? q.p[q.p.length - 1] : q.p[0], c = e ? q.p[q.p.length - 2] : q.p[1]; if (Math.abs(a[0]) > 20) continue;
      // Carry the street on to the carriageway.
      const s = Math.sign(a[0]), k = Math.abs(a[0] - c[0]) < 0.5 ? 0 : (a[1] - c[1]) / (a[0] - c[0]), z = a[1] + (s * (ROAD - 0.6) - a[0]) * Math.max(-1, Math.min(1, k)); if (e) q.p.push([s * (ROAD - 0.6), z]); else q.p.unshift([s * (ROAD - 0.6), z]);
      gaps[s].push([Math.min(z, a[1]) - q.w / 2 - 1.2, Math.max(z, a[1]) + q.w / 2 + 1.2]);
    }
    const clear = (s: number, z: number, m = 0) => !gaps[s].some(([a, c]) => z + m > a && z - m < c);
    this.stops = avenueStops(pl, plan.bus, clear); // the plough leaves no bank in front of a stop
    const pocket = (s: number): [number, number][] => this.stops.filter((q) => q.s === s).map(({ z }) => [z - 7, z + 7]);
    const runs = (s: number, z0: number, z1: number, more: [number, number][] = []): [number, number][] => { let list: [number, number][] = [[z0, z1]]; for (const [a, c] of [...gaps[s], ...more]) list = list.flatMap(([p, q]): [number, number][] => (c <= p || a >= q ? [[p, q]] : [[p, Math.min(q, a)], [Math.max(p, c), q]])).filter(([p, q]) => q - p > 0.5); return list; };

    // ---- ground: the floor to walk on is flat, the snow around it is only drawn
    const holes = ways(this.info.id).map(({ s, hole: [a, za, c, zb] }): [number, number, number, number] => [Math.min(s * a, s * c), za, Math.max(s * a, s * c), zb]);
    for (const h of holes) for (const [x0, z0, x1, z1] of around(h[0] > 0 ? ROAD : -WALK, Z0 - 40, h[0] > 0 ? WALK : -ROAD, Z1 + 40, h)) world.floor(x0, z0, x1, z1, G, { surface: 'snow' });
    world.floor(-ROAD, Z0 - 40, ROAD, Z1 + 40, G - 0.1, { surface: 'snow' }); world.floor(-LL - 4, Z0 - 40, -WALK, Z1 + 40, G, { surface: 'snow' }); world.floor(WALK, Z0 - 40, LR + 4, Z1 + 40, G, { surface: 'snow' });
    const QE = Math.min(Q1, plan.roadEnd ?? Q1); // no pavement on the river
    const WALKED: Paint = plan.village ? [0, 0.85, 0.1] : [0.14, 1, 0.24];
    ground.rect(-ROAD - 0.6, Q0, ROAD + 0.6, QE, [0.1, 1, 0.6]);
    for (const s of [1, -1]) {
      if (plan.village) { ground.rect(s * 15.5, Q0, s * 22, QE, WALKED); ground.rect(s * 13, OPEN[0], s * 30, OPEN[1], WALKED); } else { ground.rect(s * LAWN[1], Q0, s * WALK, QE, WALKED); ground.rect(s * ROAD, OPEN[0], s * WALK, OPEN[1], WALKED); }
      for (const z of [-60, -130]) ground.rect(s * ROAD, z - 2.6, s * WALK, z + 2.6, WALKED);
      for (const [a, c] of runs(s, Z0 - 40, Z1 + 40)) b.span(kerb, s * ROAD, G - 0.25, a, s * (ROAD + 0.22), G + 0.03, c);
      for (const [a, c] of [[Z0 - 50, -133], [-127, -63], [-57, Z1 + 50]]) for (const [p, q] of runs(s, a, c, pocket(s))) if (q - p > 3) ground.bank([[s * 13.55, p], [s * 13.55, q]], 2.0, 0.5, s * (plan.village ? 0.35 : 0.85));
    }
    for (const q of pl.roads) if (q.foot) ground.stroke(q.p, Math.max(1.5, q.w * 0.75), [0.04, 0.9, 0.14]); else ground.road(q.p, q.w, q.clear);
    for (const q of pl.lots) ground.fill(q, [0.3, 1, 0.45]); for (const q of pl.pitches) ground.fill(q.p, [0, 0.6, 0]);
    for (const q of pl.water) if (!isPool(q)) { ground.fill(q, ICE); reeds(b, q, pl, r); }
    // Rails: metal on a dark groove, level with the road or with the snow.
    const steelRail = M('metal', 0x9aa1a7, { rough: 0.35, metal: 0.9 }), groove = M(null, 0x2f3135, { rough: 0.9 });
    const lay = (p: P2[], train: boolean) => {
      const f: P2[] = [p[0]]; for (let i = 1; i < p.length; i++) { const n = Math.ceil(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / 4); for (let k = 1; k <= n; k++) f.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / n]); }
      let run: P2[] = [], on = Math.abs(f[0][0]) < ROAD; const flush = () => { if (run.length > 1) { const y = on ? G - 0.1 : G + 0.022; if (train) b.ribbon(M('concrete', 0x6f6c68, { rough: 0.95, snow: 0.5 }), run, 3, y); for (const s of [-0.76, 0.76]) { const q = offset(run, s); b.ribbon(groove, q, 0.24, y + 0.014); b.ribbon(steelRail, q, 0.08, y + (train ? 0.09 : 0.024)); } } };
      for (const q of f) { const o = Math.abs(q[0]) < ROAD; run.push(q); if (o !== on) { flush(); run = [q]; on = o; } } flush();
    };
    for (const p of pl.trams) { lay(p, false); ground.stroke(p, 3.1, [0.12, 1, 0.3]); } for (const p of pl.tracks) { lay(p, true); ground.stroke(p, 3.6, [0.1, 1, 0.5]); }
    await breathe();

    // ---- helpers for the plan
    const solid: StreetCtx['solid'] = (x0, z0, x1, z1, h = 4) => { world.box(x0, G - 1, z0, x1, G + h, z1); };
    const lampPost: StreetCtx['lampPost'] = (x, z, h = 8.4) => {
      const old = plan.lamps === 'globes' && h > 6, pole = M('metal', old ? 0x1d1f22 : 0x4a5056, { rough: 0.5, metal: 0.6, snow: old ? 0.2 : 0.7 }), e = Math.sign(x) || 1, tall = h > 6 && !old; if (old) h = 4.6;
      b.cyl(pole, x, G + h / 2, z, tall ? 0.1 : 0.06, tall ? 0.06 : 0.045, h, 9); b.cyl(pole, x, G + 0.25, z, 0.17, 0.13, 0.5, 10);
      if (old) { // cast-iron post with five globes
        b.lathe(pole, x, G, z, [[0.36, 0], [0.36, 0.12], [0.22, 0.3], [0.26, 0.7], [0.13, 1.0], [0.1, 1.6], [0.13, 1.7], [0.08, 1.85], [0.07, 3.9], [0.14, 4.1], [0.06, 4.3]], 12);
        for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, cx = Math.cos(a), cz = Math.sin(a); b.tube(pole, [x, G + 4.0, z], [x + cx * 0.4, G + 3.95, z + cz * 0.4], 0.03, 6); b.tube(pole, [x + cx * 0.4, G + 3.95, z + cz * 0.4], [x + cx * 0.62, G + 4.2, z + cz * 0.62], 0.03, 6); b.sphere(this.lampMat, x + cx * 0.62, G + 4.4, z + cz * 0.62, 0.2, 14); } b.sphere(this.lampMat, x, G + 4.82, z, 0.23, 14);
        this.lamps.push({ x, y: G + 4.6, z }); this.halos.push({ x, y: G + 4.55, z, c: new THREE.Color(1, 0.86, 0.62), s: 4.4 }); this.poolAt(x, z, 6, 0.36);
      } else if (tall) { b.tube(pole, [x, G + h - 0.1, z], [x - e * 2.2, G + h + 0.45, z], 0.045, 7); b.box(pole, x - e * 2.45, G + h + 0.46, z, 0.75, 0.09, 0.26, { bevel: 0.03 }); b.box(this.lampMat, x - e * 2.45, G + h + 0.405, z, 0.62, 0.02, 0.2); this.lamps.push({ x: x - e * 2.45, y: G + h + 0.3, z }); this.halos.push({ x: x - e * 2.45, y: G + h + 0.33, z, c: new THREE.Color(1, 0.74, 0.42), s: 3.4 }); this.poolAt(x - e * 3.4, z, 13, 0.2); this.poolAt(x - e * 2.6, z, 5.5, 0.12); }
      else { b.sphere(this.lampMat, x, G + h + 0.16, z, 0.19, 14); this.lamps.push({ x, y: G + h + 0.1, z }); this.halos.push({ x, y: G + h + 0.16, z, c: new THREE.Color(1, 0.84, 0.6), s: 2.2 }); this.poolAt(x, z, 4.6, 0.3); }
      solid(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 3);
    };
    const doors: [number, number, number, number][] = [], plates = new Plates(), bulbs = new Bulbs();
    const ctx: StreetCtx = {
      b, g, world, r, st: this.info, add, solid, lampPost, lampMat: this.lampMat, plates, bulbs,
      light: (x, y, z, kind) => { if (kind === 'stop' || kind === 'porch' || kind === 'shop') { this.poolAt(x, z, kind === 'shop' ? 4.6 : 3.4, kind === 'shop' ? 0.09 : 0.1); return; } if (kind === 'mast') { this.lamps.push({ x, y, z }); this.poolAt(x, z, 24, 0.22); this.poolAt(x, z, 11, 0.08); return; } this.lamps.push({ x, y, z }); this.halos.push({ x, y: y + 0.08, z, c: new THREE.Color(1, kind === 'road' ? 0.74 : 0.86, kind === 'road' ? 0.42 : 0.66), s: 3.4 }); this.poolAt(x - Math.sign(x) * (kind === 'road' ? 1 : 0), z, 13, 0.2); this.poolAt(x, z, 5.5, 0.12); },
      tick: this.tick, sound: (kind, x, z) => this.noise(kind, Math.hypot(x - this.ear[0], z - this.ear[1])), walk: this.walk, pools: this.pools, squares: this.squares, anglers: this.anglers, place: pl, free, claim,
      find: (name) => pl.blocks.find((q) => q.name === name)!,
      tree: (kind, x, z, s = 1) => { if (pl.trams.some((t) => toLine(t, x, z) < 2.9)) return; trees.push({ kind, x, z, s, y: G - 0.02 }); if (Math.abs(x) < Math.max(LL, LR)) solid(x - 0.18 * s, z - 0.18 * s, x + 0.18 * s, z + 0.18 * s, 3); },
      wash: (ax, az, bx, bz, k = 0.6) => ground.wash(ax, az, bx, bz, k),
      halo: (x, y, z, color, size) => { this.halos.push({ x, y, z, c: new THREE.Color(color), s: size }); },
      smoke: (x, y, z, size, h) => { g.add(smoke(x, y, z, size, h, this.su)); },
      pave: (x0, z0, x1, z1, road) => { if (!road) this.squares.push([x0, z0, x1, z1]); const [a, c] = [x0, x1].map((v) => (Math.abs(v) > WALK && Math.abs(v) < WALK + 2.6 ? Math.sign(v) * (WALK - 0.4) : v)); x0 = a; x1 = c; ground.rect(x0, z0, x1, z1, road ? [0.72, 1, 0.42] : [0.16, 1, 0.18]); claim(x0, z0, x1, z1); },
      snow, ground, door: (x, z, nx, nz) => { doors.push([x, z, nx, nz]); },
      car: (x, z, ry, o = {}) => { cars.push({ ...o, x, z, ry }); const { L, W: B } = sizeOf(o.model ?? (o.van ? 'gazelle' : 'lada')), l = o.model || o.van ? L / 2 : 2.15, w = o.model || o.van ? B / 2 : 0.9, c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hx = l * s + w * c, hz = l * c + w * s; claim(x - hx, z - hz, x + hx, z + hz); ground.rect(x - hx - 0.5, z - hz - 0.5, x + hx + 0.5, z + hz + 0.5, [0.2, 1, 0.4]); solid(x - hx, z - hz, x + hx, z + hz, 1.5); },
    };

    // ---- blocks from the map
    const near = (q: Block) => q.p.some(([x, z]) => x > -LL - 14 && x < LR + 14 && z > Z0 - 8 && z < Z1 + 12), special = new Map((plan.special ?? []).map(([x, z, o]) => [pl.blocks.reduce((a, c) => (Math.hypot(c.cx - x, c.cz - z) < Math.hypot(a.cx - x, a.cz - z) ? c : a)), o]));
    let slice = 0;
    for (const q of pl.blocks) {
      if ((q.name && plan.own?.includes(q.name)) || special.get(q)?.floors === 0 || plan.empty?.some(([x0, z0, x1, z1]) => q.cx > x0 && q.cx < x1 && q.cz > z0 && q.cz < z1)) continue; const n = near(q), set = plan.looks[q.kind] ?? LOOKS[q.kind], list = Array.isArray(set) ? set : [set], look: Look = { shops: ['stalin', 'block', 'panel', 'tower', 'office', 'brick'].includes(q.kind) ? plan.shops : undefined, ...list[hashStr(`${q.cx | 0}${q.cz | 0}`) % list.length], ...special.get(q) }, fl = special.get(q)?.floors;
      if (q.kind === 'izba' && n && q.area < 260) izba(ctx, frame(q.p), q.floors, r); else raise(ctx, fl ? { ...q, floors: fl } : q, look, n);
      if (n && ++slice % 12 === 0) await breathe();
    }
    await breathe();
    for (const w of ways(this.info.id)) entrance(ctx, w, this.info.name, (x, z, r2, k) => this.poolAt(x, z, r2, k)); const { kiosk, posts, stand } = furniture(ctx, plan, lanes, clear, this.stops, () => this.traffic?.clock ?? 0); this.kiosk = kiosk; this.stand = stand;
    await breathe();
    // Whatever a landmark claims is walked on, so the snow there is flat.
    ctx.claim = (x0, z0, x1, z1) => { claim(x0, z0, x1, z1); ground.rect(x0, z0, x1, z1, [0, 0.55, 0.04]); }; plan.build(ctx); ctx.claim = claim; this.slide = ctx.slide ?? null; for (const q of pl.water) if (isPool(q)) pool(ctx, q); yards(ctx, plan, lanes, clear, this.stops);
    await breathe();

    // Village streets are lined with solid fences and gates.
    const homes = pl.blocks.filter((q) => q.kind === 'izba' && Math.abs(q.cx) < 62), vacant = (x: number, z: number) => plan.empty?.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
    if (homes.length) for (const s of [1, -1]) {
      let col = 0, left = 0, m = M('wood', 0x4d7a72, { rough: 0.85, snow: 0.6 });
      for (let z = Z0 + 4; z < Z1 - 2; z += 2.4) {
        if (left-- <= 0) { left = 5 + Math.floor(r() * 5); col = pick(r, [0x4d7a72, 0x6b5a48, 0x2f7f78, 0x7a4a38, 0x5d7a55, 0x6e7478]); m = M('wood', col, { rough: 0.85, snow: 0.6 }); }
        const x = s * 33.4; if (!clear(s, z, 1.3) || !free(s * 34.5, z, 1) || vacant(s * 34.5, z) || !homes.some((q) => Math.sign(q.cx) === s && Math.abs(q.cz - z) < 15)) continue; const gate = left === 2, h = gate ? 2.3 : 1.85; b.box(m, x, G + h / 2, z, gate ? 0.09 : 0.05, h, 2.38); if (gate) { for (const e of [-1.2, 1.2]) b.box(m, x, G + 1.35, z + e, 0.2, 2.7, 0.2); b.box(M('metal', 0x5a4a44, { snow: 1 }), x, G + 2.75, z, 0.8, 0.08, 3.0); } solid(x - 0.1, z - 1.2, x + 0.1, z + 1.2, 2);
      }
    }
    // Yards: trees wherever the ground is free.
    const kinds = plan.yard, want = plan.yardTrees ?? 170; for (let i = 0, n = 0; i < want * 6 && n < want; i++) { const x = (34 + r() * 135) * (r() < 0.5 ? 1 : -1), z = -270 + r() * 380; if (!free(x, z, 2)) continue; ctx.tree(pick(r, kinds), x, z, 0.7 + r() * 0.5); claim(x - 2, z - 2, x + 2, z + 2); n++; }
    for (const w of pl.woods) for (let i = 0; i < 90; i++) { const f = frame(w), x = f.x + (r() - 0.5) * Math.max(f.w, f.d), z = f.z + (r() - 0.5) * Math.max(f.w, f.d); if (inside(x, z, w) && free(x, z, 2)) { ctx.tree('pine', x, z, 0.7 + r() * 0.5); claim(x - 2, z - 2, x + 2, z + 2); } }
    // Skyline beyond the mapped blocks.
    if (plan.horizon === 'pine') for (let i = 0; i < 260; i++) { const a = r() * 6.283, d = 210 + r() * 90; ctx.tree('pine', Math.cos(a) * d, -80 + Math.sin(a) * d, 1 + r() * 0.6); }
    else for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.283 + r() * 0.1, d = 330 + r() * 50, x = Math.cos(a) * d, z = -80 + Math.sin(a) * d; if (Math.abs(x) < 26) continue; const w = 14 + r() * 40, l = 13 + r() * 10, st = plan.horizon ?? 'panel'; raise(ctx, { p: [[x - w / 2, z - l / 2], [x - w / 2, z + l / 2], [x + w / 2, z + l / 2], [x + w / 2, z - l / 2]], kind: 'panel', floors: 5 + Math.floor(r() * (st === 'tower' ? 14 : 5)), cx: x, cz: z, area: w * l }, { style: st as FacadeStyle, color: pick(r, LOOKS[st === 'tower' ? 'tower' : 'panel']).color }, false); }

    // World edges: a gentle stop where the detailed part ends.
    for (const [x, s] of [[-LL, -1], [LR, 1]]) { world.box(x, G - 2, Z0 - 40, x + s * 3, G + 30, Z1 + 40); for (let z = Z0; z < Z1; z += 8) if (free(x + s, z + 4, 4)) ground.bank([[x + s, z], [x + s, z + 8.4]], 3.4, 1.1, 0.15); }
    for (const z of [Z0 + 6, Z1 - 6]) {
      world.box(-LL, G - 2, z - 0.4, LR, G + 5, z + 0.4);
      for (const s of [1, -1]) for (let x = ROAD + 0.8; x < 30; x += 2.4) b.box(M(null, Math.round(x * 5) % 2 ? 0xe0352b : 0xf1f1ee, { rough: 0.6, snow: 0.8 }), s * x, G + 0.5, z, 2.3, 0.28, 0.08); for (const s of [1, -1]) for (let x = ROAD + 0.8; x < 30; x += 4.8) b.box(darkSteel(), s * x, G + 0.33, z, 0.08, 0.7, 0.4);
      for (const s of [1, -1]) for (let x = 32; x < (s > 0 ? LR : LL); x += 8) if (free(s * (x + 4), z, 4)) ground.bank([[s * x, z], [s * (x + 8.2), z]], 2.8, 0.9, 0.15);
    }

    this.paths(pl, doors); this.banks(pl, free);
    ground.build(g, { road: ROAD, roadEnd: plan.roadEnd, holes, dip: (x, z) => { const s = Math.sign(x), k = 1 - smooth(12.8, 16.5, Math.abs(x)); return k <= 0 ? 0 : 0.1 * k * gaps[s].reduce((m, [a, c]) => Math.max(m, smooth(a - 0.6, a + 0.9, z) * (1 - smooth(c - 0.9, c + 0.6, z))), 0); } });
    await breathe();
    if (plan.festive) dress(ctx, plan.festive, posts, trees); bulbs.build(g, festive); g.add(this.salute.points);
    this.forest = new Forest(g, trees, r);
    b.build(g, { cast: true, receive: true }); plates.build(g);
    if (cars.length) g.add(parkedCars(cars, r));
    await breathe();

    // Lamp halos as size-varied points.
    const hp = new Float32Array(this.halos.length * 3), hc = new Float32Array(this.halos.length * 3), hs = new Float32Array(this.halos.length);
    this.halos.forEach((h, i) => { hp.set([h.x, h.y, h.z], i * 3); hc.set([h.c.r, h.c.g, h.c.b], i * 3); hs[i] = h.s * 1.35; });
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(hc, 3)); hg.setAttribute('hs', new THREE.BufferAttribute(hs, 1));
    this.haloMat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float hs;\nvoid main() {').replace('gl_PointSize = size;', 'gl_PointSize = hs;'); };
    const hpts = new THREE.Points(hg, this.haloMat); hpts.frustumCulled = false; hpts.renderOrder = 7; g.add(hpts); g.add((this.beams = pillars(this.halos)));

    const drive = Array.from({ length: lanes.n }, (_, i) => lanes.n - 1 - i).flatMap((i): { x: number; dir: 1 | -1 }[] => { const o = lanes.from + (i + 0.5) * lanes.w; return [{ x: lanes.mid - o, dir: 1 }, { x: lanes.mid + o, dir: -1 }]; });
    const id = this.info.id; this.traffic = new Traffic({ lanes: drive, end: plan.roadEnd, edge: plan.village || lanes.n < 2 ? 0 : ROAD, cars: plan.cars, stops: this.stops.map(({ s, z }) => ({ z, dir: -s as 1 | -1 })), light: LIGHT, zebra: ZEBRA, buses: lanes.n > 1 || plan.village ? routes(id, 'bus') : [], trolleys: wired(id) ? routes(id, 'trolley') : [], trams: routes(id, 'tram'), rails: pl.trams.filter((t) => t.length > 1 && lengthOf(t) > 120), railStops: pl.stops.filter((q) => q.tram).map((q): P2 => [q.x, q.z]), z0: -290, z1: 150, y: G - 0.1 }, r);
    g.add(this.traffic.group, this.snow.points, this.sky.mesh); world.dynamic.push(this.traffic.boxes);
    this.walk.push([21, -20], [21, -150], [-21, -20], [-21, -150], [19.5, -70], [-19.5, -70], [19.5, -112], [-19.5, -112], [23, -45], [-23, -45], [23, -132], [-23, -132], [29.5, -75], [-29.5, -75], [29.5, -105], [-29.5, -105]);
    // Pigeons keep to the open pavement near the main exit.
    const open: P2[] = []; for (let x = 19.4; x < 30; x += 0.7) for (let z = -76; z < -14; z += 0.7) if (clear(1, z, 1) && !world.boxes.some((q) => q.y1 > G + 0.2 && q.y0 < G + 2 && x > q.x0 - 0.35 && x < q.x1 + 0.35 && z > q.z0 - 0.35 && z < q.z1 + 0.35)) open.push([x, z]);
    if (open.length > 40) { this.flock = new Pigeons(open, 15, (x, z) => this.noise('wings', Math.hypot(x - this.ear[0], z - this.ear[1]))); g.add(this.flock.group); }
    this.setTime(this.time, this.weather);
  }

  /** Light of a lamp on the snow and on everything that stands in it. */
  private poolAt(x: number, z: number, R: number, k: number) { this.ground.lamp(x, z, R * 1.5, Math.min(1, k * 1.9)); }

  /** Paths from doors to the nearest road or path. */
  private paths(pl: Place, doors: [number, number, number, number][]) {
    const { ground } = this, lines = pl.roads.map((q) => q.p), clear = (a: P2, c: P2) => { const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 1.2); for (let i = 0; i <= n; i++) { const x = a[0] + ((c[0] - a[0]) * i) / n, z = a[1] + ((c[1] - a[1]) * i) / n; if (pl.blocks.some((q) => Math.abs(q.cx - x) < 90 && Math.abs(q.cz - z) < 90 && inside(x, z, q.p))) return false; } return true; };
    for (const [x, z, nx, nz] of doors) {
      const a: P2 = [x + nx * 1.8, z + nz * 1.8]; let best: P2 | null = null, bd = 34;
      const see = (px: number, pz: number) => { const d = Math.hypot(px - a[0], pz - a[1]); if (d < bd && clear(a, [px, pz])) { bd = d; best = [px, pz]; } };
      for (const p of lines) for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], [bx, bz] = p[i], l = (bx - ax) ** 2 + (bz - az) ** 2; if (Math.min(Math.abs(ax - x), Math.abs(bx - x)) > 90 || !l) continue; const u = Math.max(0, Math.min(1, ((a[0] - ax) * (bx - ax) + (a[1] - az) * (bz - az)) / l)); see(ax + (bx - ax) * u, az + (bz - az) * u); }
      if (Math.abs(x) < 70) see(Math.sign(x) * 30, a[1]);
      ground.spot(a[0], a[1], 2.6, [0.1, 1, 0.2]); if (best) ground.stroke([[x, z], a, best], 1.25, [0.02, 0.85, 0.1]);
    }
  }
  /** What the plough leaves along the streets behind the first houses, and heaps where there is room. */
  private banks(pl: Place, free: StreetCtx['free']) {
    const { ground } = this, r = rng(5);
    for (const q of pl.roads) if (!q.foot) for (const s of [-1, 1]) {
      let run: P2[] = []; const flush = () => { if (run.length > 3) ground.bank(run, 1.5, 0.22 + q.clear * 0.3, -s * (0.25 + q.clear * 0.5)); run = []; }, line: P2[] = [];
      for (let i = 1; i < q.p.length; i++) { const [ax, az] = q.p[i - 1], [bx, bz] = q.p[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.5)); for (let k = i > 1 ? 1 : 0; k <= n; k++) line.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); }
      for (const p of offset(line, s * (q.w / 2 + 1.1))) { const ax = Math.abs(p[0]); if (ax > 32 && ax < 125 && p[1] > -215 && p[1] < 55 && ground.trodden(p[0], p[1]) < 0.3 && !pl.blocks.some((h) => Math.abs(h.cx - p[0]) < 90 && Math.abs(h.cz - p[1]) < 90 && inside(p[0], p[1], h.p))) run.push(p); else flush(); } flush();
    }
    for (let i = 0, n = 0; i < 400 && n < 12; i++) { const x = (34 + r() * 80) * (r() < 0.5 ? 1 : -1), z = -190 + r() * 220, R = 1.6 + r() * 1.6; if (!free(x, z, Math.ceil(R)) || [0, 1, 2, 3, 4, 5].some((k) => ground.trodden(x + Math.cos(k * 1.047) * R * 0.8, z + Math.sin(k * 1.047) * R * 0.8) > 0.3)) continue; ground.heap(x, z, R, R * (0.45 + r() * 0.25), 0.3 + r() * 0.5); n++; }
  }

  setTime(t: DayTime, w: Weather = this.weather) {
    this.time = t; this.weather = w; const p = PRESETS[t], A = AIR[w], veil = A.veil > 0; this.snow.set(w); treeUniforms.uSway.value = 1 + A.veil * 2.4;
    this.sky.set({ ...p.sky, frost: p.sky.frost * A.halo, veil: A.veil, ...(veil ? { horizon: VEIL[t], stars: 0 } : {}) }, this.suns[t], t === 'night'); const gloom = veil && t === 'day'; setWindowGlow(gloom ? 0.9 : p.windows[0], gloom ? 0.3 : p.windows[1], gloom ? 0.6 : p.windows[2]); setShopGlow(gloom ? 0.62 : p.windows[3]);
    if (this.beams) { this.beams.visible = A.crystal > 0 && t !== 'day'; (this.beams.material as THREE.ShaderMaterial).uniforms.k.value = t === 'night' ? 1 : 0.7; }
    const on = p.lamps > 0; this.lampMat.color.setRGB(on ? 6 : 0.5, on ? 4.6 : 0.5, on ? 3.1 : 0.48);
    this.haloMat.color.setScalar(p.lamps * 0.8); this.haloMat.visible = on; this.ground.mat.userData.uSpark.value = p.spark; this.light(); const dark = { day: gloom ? 0.35 : 0, dusk: 0.8, night: 1 }[t]; vehicleUniforms.uDark.value = dark; festive.on.value = 0.14 + dark * 0.86; paneUniforms.uPane.value = { day: 0, dusk: 0.85, night: 1 }[t]; plateUniforms.uBack.value = 0.12 + dark * 1.3; this.traffic?.dark(dark);
    this.su.col.value.setHex(p.smoke); this.snowColor.setHex(p.snow);
  }
  /** Light on falling snow and on breath. */
  readonly snowColor = new THREE.Color();
  /** Reflections outdoors, one set for each time of day that was asked for. */
  private envs = new Map<string, THREE.WebGLRenderTarget>();
  env(gl: THREE.WebGLRenderer): THREE.Texture {
    const key = `${this.time}:${AIR[this.weather].veil}`; let t = this.envs.get(key); if (!t) { const p = PRESETS[this.time], c = new THREE.Color(p.rig.ground).multiplyScalar(this.time === 'day' ? 0.8 : 0.42); this.envs.set(key, (t = skyEnv(gl, this.sky.mesh, c, new THREE.Color(AIR[this.weather].veil ? VEIL[this.time] : p.rig.fog).multiplyScalar(0.42)))); } return t.texture;
  }
  /** Lamps of this street light up everything near them; call it when the street comes into view. */
  light() { setLampMap(this.ground.light(), PRESETS[this.time].lamps * 4.2); }
  /** Show every tree for one frame, while the wide shadow map is drawn. */
  whole(on: boolean, cam: THREE.PerspectiveCamera) { if (on) this.forest.all(); else this.forest.update(cam, true); }

  /** Street light preset; the two point lights sit in the nearest lamp posts. */
  rig(px: number, pz: number): Rig {
    const p = PRESETS[this.time], near = [...this.lamps].sort((a, c) => (a.x - px) ** 2 + (a.z - pz) ** 2 - (c.x - px) ** 2 - (c.z - pz) ** 2);
    const pt = (i: number) => { const l = near[i], d = l ? Math.hypot(l.x - px, l.z - pz) : 99; return { x: l?.x ?? 0, y: l?.y ?? 0, z: l?.z ?? 0, color: 0xffb870, k: p.lamps * 50 * Math.max(0, 1 - d / 26), dist: 24 }; };
    const A = AIR[this.weather], v = VEIL[this.time];
    return { ...p.rig, sun: p.rig.sun * A.sun, hemi: p.rig.hemi * A.sky, fogD: p.rig.fogD + (A.fog - 1) * 0.0026, ...(A.veil ? { fog: v, sky: v, sunColor: v, glow: [v, 0] as [number, number] } : {}), sunDir: this.suns[this.time], rects: [noRect(), noRect()], points: [pt(0), pt(1)] };
  }

  update(t: number, dt: number, camera: THREE.PerspectiveCamera, px: number, pz: number) {
    const cam = camera.position; this.forest.update(camera);
    this.su.t.value = treeUniforms.uTime.value = roomUniforms.uRoomT.value = t; this.sky.m.uniforms.t.value = t; this.sky.mesh.position.copy(cam);
    this.snow.update(t, dt, cam, this.snowColor);
    this.traffic.update(dt, px, pz); festive.t.value = t; this.ear = [px, pz]; this.salute.update(t, this.time === 'night' && this.weather !== 'storm', px, pz, (d) => this.noise('boom', d));
    this.flock?.update(t, dt, px, pz, dt > 0 && Math.hypot(px - this.last[0], pz - this.last[1]) / dt > 4.2); this.last = [px, pz];
    for (const f of this.tick) f(t, dt);
  }
  dispose() { this.flock?.dispose(); this.lampMat.dispose(); this.haloMat.dispose(); this.ground.dispose(); for (const t of this.envs.values()) t.dispose(); }
}
