/** Street traffic: cars, buses, trolleybuses and trams on fixed tracks. They keep their distance, obey the lights, call at stops and brake for people. */
import * as THREE from 'three';
import type { P2 } from '../gfx/Builder';
import { glowTexture } from '../gfx/textures';
import { pick, smooth, type Rng } from '../core/math';
import type { Box } from '../core/Physics';
import { GROUND } from '../world/layout';
import { ROAD } from './avenue';
import type { Route } from './transit';
import { boardSheet, COATS, Fleet, parkModel, sizeOf, type CarModel, type Model } from './vehicles';

/** Band under the windows of a tram: mostly red, now and then one that carries an advertisement. */
const BAND = [0xc4202a, 0xc4202a, 0xc4202a, 0x1f5fa8, 0xc4202a, 0x2a7a4a];
export const lengthOf = (p: P2[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
/** A vehicle that stands still. */
export interface Parked { x: number; z: number; ry: number; y?: number; van?: boolean; model?: Model; color?: number; /** 0 for a vehicle that stood under a roof. */ snow?: number }
/** Standing vehicles under more or less snow; those behind the houses are drawn from a simple model. */
export function parkedCars(list: Parked[], r: Rng): THREE.Group {
  const g = new THREE.Group(), m = new THREE.Matrix4(), by = new Map<string, { k: Model; lite: boolean; own: Parked[] }>();
  for (const c of list) { const k = c.model ?? (c.van ? 'gazelle' : parkModel(r)), lite = !c.model && (Math.abs(c.x) > 62 || c.z > 40 || c.z < -200), key = k + lite, q = by.get(key) ?? { k, lite, own: [] }; q.own.push(c); by.set(key, q); }
  for (const { k, lite, own } of by.values()) { const f = new Fleet(k, own.length, undefined, lite); own.forEach((c, i) => { f.paint(i, c.color ?? (k === 'tram' ? pick(r, BAND) : k === 'gazelle' && r() < 0.8 ? 0xf0f1f1 : pick(r, COATS))); f.set(i, m.makeRotationY(c.ry).setPosition(c.x, GROUND + (c.y ?? (Math.abs(c.x) < ROAD ? -0.09 : 0.02)), c.z), r() * 6, 0, c.snow ?? (r() < 0.3 ? 0.12 : 0.5 + r() * 0.5)); }); f.flush(); f.mesh.castShadow = !lite; g.add(f.mesh); }
  return g;
}

interface Pose { x: number; z: number; dx: number; dz: number }
/** A line that vehicles follow from s = 0 to its end. */
interface Track { len: number; at(s: number, o: Pose): Pose; /** Stop lines of the lights, open zebras and stops. */ lights: number[]; zebras: number[]; stops: number[]; wide: number; tram: boolean; /** Level crossings, filled in when all lines are known. */ cross?: Cross[]; cuts?: Cut[]; /** Free space beside the lane at the stops. */ room?: number }
/** Stretch of a lane that rails run across; a car goes in only when no tram is near and there is room behind the rails. */
interface Cross { s0: number; s1: number; rails: { rail: Track; t0: number; t1: number }[] }
/** The same place for the tram: it waits until the cars have left. */
interface Cut { t0: number; road: Track; s0: number; s1: number }
interface Car extends Pose { f: Fleet; i: number; t: Track; s: number; v: number; cruise: number; L: number; W: number; R: number; spin: number; dwell: number; served: number; off: number; on: boolean; boxes: Box[]; lines: number[] }

export interface TrafficPlan {
  /** Lanes of the avenue; when it ends at end, cars turn round there. */
  lanes: { x: number; dir: 1 | -1 }[]; end?: number; /** Kerb where buses pull in, 0 when they stop in their lane. */ edge: number; cars: number; y: number; z0: number; z1: number;
  /** Places of the bus stops for both directions. */
  stops: { z: number; dir: 1 | -1 }[]; light: number | null; zebra: number;
  buses: Route[]; trolleys: Route[]; trams: Route[]; rails: P2[][]; railStops: P2[];
}
/** DWELL: seconds at a stop. */
const FADE = 24, CYCLE = 44, DWELL = 9;
/** What the lights show at a moment of their cycle. */
export interface Signal { red: boolean; amber: boolean; green: boolean; walk: boolean; /** Seconds until the walk sign changes. */ left: number }
export function signal(t: number): Signal { const k = t % CYCLE; return { red: k >= 27 && k < 43, amber: (k >= 24 && k < 27) || k >= 41, green: k < 21.5 || (k < 24 && k % 1 < 0.5), walk: k >= 28.5 && k < 40, left: Math.ceil(k < 28.5 ? 28.5 - k : k < 40 ? 40 - k : CYCLE - k + 28.5) }; }

export class Traffic {
  readonly group = new THREE.Group(); readonly boxes: Box[] = []; readonly cars: Car[] = [];
  clock = 4; private fleets: Fleet[] = []; private m = new THREE.Matrix4(); private q = new THREE.Matrix4(); private glow: THREE.Points; private beams: THREE.InstancedMesh; private pose: Pose = { x: 0, z: 0, dx: 0, dz: 1 };
  readonly glowMat: THREE.PointsMaterial; readonly beamMat: THREE.MeshBasicMaterial;

  constructor(private plan: TrafficPlan, private r: Rng) {
    const { z0, z1, end, light, zebra } = plan, rows: { no: string; to: string }[] = [], pair = (l: Route[]) => l.slice(0, 4).map((q) => { rows.push({ no: q.no, to: q.far }, { no: q.no, to: q.near }); return rows.length - 2; }), big = { bus: pair(plan.buses), trolley: pair(plan.trolleys), tram: pair(plan.trams) }, sheet = boardSheet(rows);
    // ---- tracks
    const tracks: Track[] = [], left = plan.lanes.filter((l) => l.dir > 0), right = plan.lanes.filter((l) => l.dir < 0), rank = (x: number, l: typeof left) => l.map((q) => -q.x * q.dir).sort((a, b) => b - a).indexOf(-x * l[0].dir);
    const along = (x: number, dir: 1 | -1): Track => { const at0 = dir > 0 ? z0 : z1, s = (z: number) => (z - at0) * dir; return { len: z1 - z0, tram: false, wide: 0, at: (d, o) => { o.x = x; o.z = at0 + d * dir; o.dx = 0; o.dz = dir; return o; }, lights: light === null ? [] : [s(light - dir * 4.2)], zebras: [s(zebra - dir * 4.2)], stops: plan.stops.filter((q) => q.dir === dir).map((q) => s(q.z)) }; };
    if (end === undefined) for (const l of plan.lanes) tracks.push({ ...along(l.x, l.dir), wide: rank(l.x, l.dir > 0 ? left : right) });
    // Inner lanes turn a little earlier than the outer ones, so that the loops do not touch.
    else left.forEach((l) => {
      // Down one lane, round the loop at the river and back up the lane across.
      const back = right[rank(l.x, left)] ?? right[0], cx = (l.x + back.x) / 2, R = Math.abs(back.x - l.x) / 2, end1 = end - rank(l.x, left) * 9, A = end1 - R - z0, arc = Math.PI * R, a = along(l.x, 1), turn = (z: number) => A + arc + (end1 - R - z);
      tracks.push({ len: A * 2 + arc, tram: false, wide: rank(l.x, left), at: (d, o) => { if (d < A) return a.at(d, o); if (d > A + arc) { o.x = back.x; o.z = end1 - R - (d - A - arc); o.dx = 0; o.dz = -1; return o; } const t = (d - A) / R; o.x = cx - Math.cos(t) * R * Math.sign(back.x - l.x); o.z = end1 - R + Math.sin(t) * R; o.dx = Math.sin(t) * Math.sign(back.x - l.x); o.dz = Math.cos(t); return o; }, lights: light === null ? [] : [light - 4.2 - z0, turn(light + 4.2)], zebras: [zebra - 4.2 - z0, turn(zebra + 4.2)], stops: plan.stops.map((q) => (q.dir > 0 ? q.z - z0 : turn(q.z))) });
    });
    const fleet = (k: Model, n: number) => { const f = new Fleet(k, n, sheet); this.fleets.push(f); f.mesh.layers.set(1); this.group.add(f.mesh); if (f.boards) { f.boards.layers.set(1); this.group.add(f.boards); } return f; };
    const put = (f: Fleet, i: number, t: Track, s: number, v: number, lines: number[] = []) => { const { L, W, R } = sizeOf(f.model), boxes = Array.from({ length: L > 13 ? 3 : 1 }, (): Box => ({ x0: 0, y0: plan.y, z0: 0, x1: 0, y1: plan.y + (L > 6 ? 3 : 1.5), z1: 0, on: true })); this.boxes.push(...boxes); this.cars.push({ f, i, t, s, v, cruise: v, L, W, R, spin: 0, dwell: 0, served: -1, off: 0, on: true, boxes, lines, x: 0, z: 0, dx: 0, dz: 1 }); };
    // ---- cars, then the long ones in the lane by the kerb
    const kinds: CarModel[] = []; for (let i = 0; i < plan.cars; i++) kinds.push(parkModel(r)); const have = new Map<CarModel, Fleet>(); for (const k of new Set(kinds)) have.set(k, fleet(k, kinds.filter((q) => q === k).length)); const used = new Map<Fleet, number>();
    kinds.forEach((k, i) => { const f = have.get(k)!, n = used.get(f) ?? 0; used.set(f, n + 1); f.paint(n, this.coat(k)); const t = tracks[i % tracks.length]; put(f, n, t, ((i * 0.618 + r() * 0.08) % 1) * t.len, 9.5 + r() * 4); });
    const outer = tracks.filter((t) => t.wide === 0), long = (k: 'bus' | 'paz' | 'trolley', l: number[], n: number, shift: number) => { if (!l.length) return; const f = fleet(k, n); for (let i = 0; i < n; i++) { const t = outer[i % outer.length], own = l.map((q) => q + (t.at(0, this.pose).dz > 0 ? 1 : 0)); f.paint(i, k === 'trolley' ? 0x2f62ad : pick(r, [0x2b6a4d, 0x2f66b0, 0xb5382e, 0xd9b83a, 0x3f7fb5]), own[i % own.length]); put(f, i, t, t.len * ((shift + (i / n) * 0.93) % 1), 8.5, own); } };
    const n = outer.length > 1 ? 2 : 1; long('bus', big.bus.slice(0, 3), n, 0.3); long('paz', big.bus.slice(-2), n, 0.68); long('trolley', big.trolley, n, 0.5);
    const rails = plan.rails.slice(0, 4); if (rails.length && big.tram.length) {
      const f = fleet('tram', rails.length); rails.forEach((p, i) => {
        const len = lengthOf(p), on = (s: number): P2 => { let d = Math.max(0, Math.min(len - 0.01, s)); for (let k = 1; k < p.length; k++) { const [ax, az] = p[k - 1], [bx, bz] = p[k], l = Math.hypot(bx - ax, bz - az); if (d <= l) return [ax + ((bx - ax) * d) / l, az + ((bz - az) * d) / l]; d -= l; } return p[p.length - 1]; };
        // Two bogies give the heading on curves.
        const stops: number[] = []; for (const q of plan.railStops) { let best = 0, bd = 6; for (let s = 0; s < len; s += 2) { const [x, z] = on(s), d = Math.hypot(x - q[0], z - q[1]); if (d < bd) { bd = d; best = s; } } if (best > 20 && best < len - 20 && !stops.some((s) => Math.abs(s - best) < 40)) stops.push(best); }
        const far = p[p.length - 1][1] < p[0][1], own = big.tram.map((q) => q + (far ? 0 : 1)); f.paint(i, i % 3 ? BAND[0] : BAND[1], own[i % own.length]);
        put(f, i, { len, tram: true, wide: 0, lights: [], zebras: [], stops, at: (s, o) => { const a = on(s + 3.2), b = on(s - 3.2), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; o.x = (a[0] + b[0]) / 2; o.z = (a[1] + b[1]) / 2; o.dx = (a[0] - b[0]) / l; o.dz = (a[1] - b[1]) / l; return o; } }, len * (0.22 + 0.42 * (i % 2)), 8, own);
      });
    }
    // ---- nobody starts inside another one
    for (const q of new Set(this.cars.map((c) => c.t))) { const l = this.cars.filter((c) => c.t === q).sort((a, b) => b.s - a.s); for (let i = 1; i < l.length; i++) l[i].s = Math.min(l[i].s, l[i - 1].s - (l[i].L + l[i - 1].L) / 2 - 5); for (const c of l) if (c.s < 0) { c.s = 0; c.on = false; } }
    // ---- level crossings: where a lane comes closer to the rails than a car and a tram need
    const p: Pose = { x: 0, z: 0, dx: 0, dz: 1 }, rail = [...new Set(this.cars.filter((c) => c.t.tram).map((c) => c.t))].map((t) => { const pts: [number, number, number, number, number][] = []; for (let d = 0; d < t.len; d++) { t.at(d, p); if (Math.abs(p.x) < 16) pts.push([d, p.x, p.z, p.dx, p.dz]); } return { t, pts }; });
    if (rail.some((q) => q.pts.length)) for (const t of tracks) {
      const found: Cross[] = []; for (const { t: q, pts } of rail) { let run: Cross | null = null; for (let s = 0; s < t.len; s++) { t.at(s, p); let bd = 7.6, at = -1; for (const [d, x, z, dx, dz] of pts) { const e = (x - p.x) ** 2 + (z - p.z) ** 2; if (e < bd && Math.abs(dx * p.dz - dz * p.dx) > 0.06) { bd = e; at = d; } } if (at < 0) continue; if (!run || s - run.s1 > 6) found.push((run = { s0: s, s1: s, rails: [{ rail: q, t0: at, t1: at }] })); run.s1 = s; run.rails[0].t0 = Math.min(run.rails[0].t0, at); run.rails[0].t1 = Math.max(run.rails[0].t1, at); } }
      t.cross = found.sort((a, b) => a.s0 - b.s0).reduce<Cross[]>((l, q) => { const e = l[l.length - 1]; if (e && q.s0 < e.s1 + 9) { e.s1 = Math.max(e.s1, q.s1); e.rails.push(...q.rails); } else l.push(q); return l; }, []);
      // Buses pull in as far as the kerb, or as far as the rails in front of it.
      if (t.wide === 0) for (const s of t.stops) { t.at(s, p); const { x, z, dx, dz } = p; for (const { pts } of rail) for (const [, u, v] of pts) { const d = -(u - x) * dz + (v - z) * dx; if (Math.abs((u - x) * dx + (v - z) * dz) < 30 && d > 0) t.room = Math.min(t.room ?? 99, Math.max(0, d - 3)); } }
      for (const q of t.cross) for (const e of q.rails) (e.rail.cuts ??= []).push({ t0: e.t0, road: t, s0: q.s0, s1: q.s1 });
    }
    // ---- lamps: halos for the distance, a patch of light on the road
    const N = this.cars.length, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12), 3).setUsage(THREE.DynamicDrawUsage)); const col = new Float32Array(N * 12); for (let i = 0; i < N * 4; i++) col.set(i % 4 < 2 ? [1, 0.93, 0.78] : [0.62, 0.05, 0.03], i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.glowMat = new THREE.PointsMaterial({ map: glowTexture(), size: 1.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, fog: false }); this.glow = new THREE.Points(g, this.glowMat); this.glow.frustumCulled = false; this.glow.renderOrder = 7; this.glow.layers.set(1);
    const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2); this.beamMat = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); this.beamMat.userData.own = true; this.beamMat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = vec2( position.x * 2.0, 0.5 + position.z );'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <color_fragment>', 'float w = 0.25 + vB.y * 0.7, e = ( abs( vB.x ) - 0.2 ) / w, a = exp( - e * e * 2.2 ) * smoothstep( 0.0, 0.1, vB.y ) * pow( clamp( 1.0 - vB.y, 0.0, 1.0 ), 1.6 ) * ( 1.0 - smoothstep( 0.75, 1.0, abs( vB.x ) ) ); diffuseColor.rgb *= a;'); }; this.beamMat.customProgramCacheKey = () => 'beam';
    this.beams = new THREE.InstancedMesh(plane, this.beamMat, N); this.beams.frustumCulled = false; this.beams.matrixAutoUpdate = false; this.beams.renderOrder = 4; this.beams.layers.set(1); this.group.add(this.glow, this.beams); this.sheet = sheet; this.dark(0);
    // The first seconds sort out those who were put on a crossing together.
    for (let i = 0; i < 90; i++) this.update(0.1, 999, 999);
  }
  private sheet: THREE.Texture;
  private coat(k: CarModel) { return k === 'gazelle' && this.r() < 0.75 ? 0xf0f1f1 : pick(this.r, COATS); }
  /** Lamps by the hour, 0..1. */
  dark(k: number) { this.glowMat.color.setScalar(0.25 + k * 0.85); this.glowMat.size = 0.7 + k * 0.9; this.beamMat.color.setRGB(0.95 * k, 0.86 * k, 0.68 * k); this.beams.visible = k > 0; }

  /** A car is on the crossing. */
  private busy(q: Cut) { return this.cars.some((o) => o.on && o.t === q.road && o.s + o.L / 2 > q.s0 && o.s - o.L / 2 < q.s1); }
  /** A tram is on the crossing or gets there before this car has left it. */
  private taken(c: Car, q: Cross) {
    const d = q.s1 - c.s + c.L / 2 + 2, a = c.lines.length ? 1.2 : 2.1, up = Math.max(0, c.cruise - c.v) / a, run = ((c.v + c.cruise) / 2) * up, time = 0.6 + (run >= d ? (Math.sqrt(c.v * c.v + 2 * a * d) - c.v) / a : up + (d - run) / c.cruise);
    return this.cars.some((o) => { if (!o.on || !o.t.tram) return false; const g = o.dwell > 0 ? time - DWELL + o.dwell : time, far = g > 0 ? Math.max(9, Math.min(o.cruise * g, o.v * g + 0.6 * g * g) + 2) : 0; return q.rails.some((e) => e.rail === o.t && o.s + o.L / 2 + far > e.t0 && o.s - o.L / 2 < e.t1 + 1.5); });
  }

  update(dt: number, px: number, pz: number) {
    const { y } = this.plan; this.clock += dt; const sig = signal(this.clock), stopNow = !sig.green, onZebra = Math.abs(px) < 13.5, pos = this.glow.geometry.attributes.position as THREE.BufferAttribute; let k = 0;
    for (const c of this.cars) {
      const { t } = c; let gap = 99; const ahead = (s: number, slack = 0) => { const d = s - c.s - c.L / 2 + slack; if (d > -1.2 && d < gap) gap = d; };
      if (c.on) {
        for (const o of this.cars) { if (o === c || !o.on) continue; if (o.t === t) { const d = o.s - c.s - (o.L + c.L) / 2; if (o.s > c.s && d < gap) gap = Math.max(0, d); } else if (o.t.tram !== t.tram && c.dx * o.dx + c.dz * o.dz > 0.8) { const ex = o.x - c.x, ez = o.z - c.z, f = ex * c.dx + ez * c.dz; if (f > 0 && Math.abs(ex * c.dz - ez * c.dx) < (o.W + c.W) / 2 + 0.1) gap = Math.min(gap, Math.max(0, f - (o.L + c.L) / 2)); } }
        const nose = c.s + c.L / 2; for (const q of t.cross ?? []) { const d = q.s0 - nose; if (d < (c.v * c.v) / 11 - 0.8 || d < -0.4 || d > 60) continue; if (this.cars.some((o) => o.on && o.t === t && o.s > c.s && o.v < 2.5 && o.s - o.L / 2 < q.s1 + c.L + 2) || this.taken(c, q)) ahead(q.s0, 1); }
        for (const q of t.cuts ?? []) { const d = q.t0 - nose; if (d > -0.5 && d < 60 && this.busy(q)) ahead(q.t0, 1); }
        if (stopNow) for (const s of t.lights) { const d = s - c.s - c.L / 2; if (d > (c.v * c.v) / 9 - 0.8) ahead(s, 1.2); }
        if (onZebra && this.plan.light !== null && Math.abs(pz - this.plan.light) < 3.4) for (const s of t.lights) ahead(s, 1.2); if (onZebra && Math.abs(pz - this.plan.zebra) < 3.4) for (const s of t.zebras) ahead(s, 1.2);
        // People in the way.
        const ex = px - c.x, ez = pz - c.z, f = ex * c.dx + ez * c.dz, l = Math.abs(ex * c.dz - ez * c.dx); if (l < c.W / 2 + 1 && f > 0 && f - c.L / 2 < 34) gap = Math.min(gap, Math.max(0, f - c.L / 2 - 1.5));
        if (c.lines.length) for (const s of t.stops) { if (s === c.served) continue; const d = s - c.s; if (d < -2 || d > 60) continue; gap = Math.min(gap, d + 1.7); if (c.v < 0.15 && d < 2.4) { c.dwell += dt; if (c.dwell > DWELL) { c.served = s; c.dwell = 0; } } }
      }
      const want = gap < 1.8 ? 0 : Math.min(c.cruise, Math.sqrt(2 * 2.6 * Math.max(0, gap - 1.6))); c.v = Math.max(0, c.v + Math.max(-6.5 * dt, Math.min((c.lines.length ? 1.2 : 2.1) * dt, want - c.v))); if (c.on) { c.s += c.v * dt; c.spin = (c.spin + (c.v * dt) / c.R) % 6.2832; }
      if (c.s > t.len - 1) { // Out of sight: come back at the start of the line as another car.
        c.s = 0; c.on = false; c.served = -1; if (c.lines.length) c.f.paint(c.i, t.tram ? pick(this.r, BAND) : c.f.model === 'trolley' ? 0x2f62ad : pick(this.r, [0x2b6a4d, 0x2f66b0, 0xb5382e, 0xd9b83a, 0x3f7fb5]), pick(this.r, c.lines)); else c.f.paint(c.i, this.coat(c.f.model as CarModel));
      }
      if (!c.on && !t.cross?.some((q) => q.s0 < 26 && this.taken(c, q)) && !t.cuts?.some((q) => q.t0 < 26 && this.busy(q)) && !this.cars.some((o) => o !== c && o.on && o.t === t && o.s < 14 + (o.L + c.L) / 2)) { c.on = true; c.v = c.cruise * 0.8; }
      t.at(c.s, c); let slip = 0; if (c.lines.length && !t.tram) for (const s of t.stops) slip = Math.max(slip, smooth(s - 40, s - 7, c.s) * (1 - smooth(s + 6, s + 34, c.s))); slip *= Math.min(c.f.model === 'trolley' ? 3.4 : 9, t.room ?? 99, Math.max(0, this.plan.edge - 1.95 + c.x * c.dz));
      const yaw = (slip - c.off) / Math.max(0.02, c.v * dt); c.off = slip; const w = Math.max(-0.2, Math.min(0.2, c.v > 0.3 ? yaw : 0)); c.x -= c.dz * slip; c.z += c.dx * slip;
      const size = c.on ? Math.min(1, Math.max(0.001, c.s / FADE), Math.max(0.001, (t.len - c.s) / FADE)) : 0.001, up = t.tram && Math.abs(c.x) > 12.5 ? y + 0.12 : y; this.m.makeRotationY(Math.atan2(c.dx, c.dz) - w).setPosition(c.x, up, c.z); if (size < 1) this.m.scale(new THREE.Vector3(size, size, size)); c.f.set(c.i, this.m, c.spin, 1, c.L > 6 ? 0.25 : 0.08);
      const n = c.boxes.length; c.boxes.forEach((b, i) => { const o = n > 1 ? (i - 1) * 4.7 : 0, h = n > 1 ? 2.35 : c.L / 2, x = c.x + c.dx * o, z = c.z + c.dz * o, hx = (c.W / 2) * Math.abs(c.dz) + h * Math.abs(c.dx), hz = (c.W / 2) * Math.abs(c.dx) + h * Math.abs(c.dz); b.x0 = x - hx; b.x1 = x + hx; b.z0 = z - hz; b.z1 = z + hz; b.on = c.on; });
      const lo = (c.L > 6 ? 0.95 : 0.7) * size, e = c.W * 0.36 * size, h = (c.L / 2 + 0.06) * size; for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) pos.setXYZ(k++, c.x + c.dz * e * sx + c.dx * h * sz, up + lo, c.z - c.dx * e * sx + c.dz * h * sz);
      this.q.makeRotationY(Math.atan2(c.dx, c.dz)).setPosition(c.x + c.dx * (c.L / 2 + 8.2), up + 0.035, c.z + c.dz * (c.L / 2 + 8.2)).scale(new THREE.Vector3(6.5 * size, 1, 16 * size)); this.beams.setMatrixAt(k / 4 - 1, this.q);
    }
    pos.needsUpdate = true; this.beams.instanceMatrix.needsUpdate = true; for (const f of this.fleets) f.flush();
  }
  /** Distance to the nearest moving vehicle, for the sound mix. */
  nearest(x: number, z: number): { d: number; v: number } { let d = 999, v = 0; for (const c of this.cars) { const q = c.on ? Math.hypot(c.x - x, c.z - z) : 999; if (q < d) { d = q; v = c.v; } } return { d, v }; }
  dispose() { this.sheet.dispose(); }
}
