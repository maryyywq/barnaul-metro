/** Real surroundings of each station: outlines, roads and rails from OpenStreetMap, in the frame of the avenue. */
import type { StationId } from '../data/network';
import type { P2 } from '../gfx/Builder';
import raw from '../data/places.json';

export type BlockKind = 'stalin' | 'brick' | 'block' | 'panel' | 'tower' | 'office' | 'mall' | 'plant' | 'izba' | 'shed' | 'church';
/** A door or a sign on a wall: number of the wall and place along it, 0..1; -1 means the whole house. */
export interface Door { wall: number; u: number; main: boolean }
export interface Shop { wall: number; u: number; name: string; kind: string }
/** One building: outline with outward-facing walls when walked in order, and the number of floors. */
export interface Block { p: P2[]; kind: BlockKind; floors: number; name?: string; color?: string; street?: string; number?: string; doors?: Door[]; shops?: Shop[]; cx: number; cz: number; area: number }
/** clear tells how well a street is cleaned in winter, 0..1. */
export interface Line { p: P2[]; w: number; foot: boolean; clear: number; name?: string }
export type FenceKind = 'h' | 'w' | 'g' | 'd' | 'b' | 'c';
export interface Place {
  /** Angle from the north of the map to the far end of the avenue, degrees. */
  turn: number;
  blocks: Block[]; roads: Line[]; trams: P2[][]; tracks: P2[][]; water: P2[][]; woods: P2[][]; parks: P2[][]; trees: P2[];
  fences: { kind: FenceKind; p: P2[] }[]; lots: P2[][]; pitches: { kind: 'p' | 't' | 's'; p: P2[] }[]; stops: { x: number; z: number; tram: boolean; name: string }[];
}

interface RawBlock { k: string; h: number; g: number[]; c?: string; n?: string; a?: string; e?: number[]; i?: [number, number, string, string][] }
interface RawPlace { a: number; b: RawBlock[]; r: { w: number; f: number; g: number[]; c?: number; n?: string }[]; t: { k: string; g: number[] }[]; w: number[][]; p: { k: string; g: number[] }[]; f: { k: string; g: number[] }[]; q: number[][]; s: { k: string; g: number[] }[]; o: [number, number, string, string][]; trees: number[] }
const pairs = (g: number[]): P2[] => Array.from({ length: g.length / 2 }, (_, i) => [g[i * 2] / 10, g[i * 2 + 1] / 10]);
const signed = (p: P2[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

function block(b: RawBlock): Block {
  const p = pairs(b.g), e = b.e ?? [], [street, number] = b.a?.split('|') ?? [];
  return {
    p, kind: b.k as BlockKind, floors: b.h, name: b.n, color: b.c, street, number, area: Math.abs(signed(p)), cx: p.reduce((s, v) => s + v[0], 0) / p.length, cz: p.reduce((s, v) => s + v[1], 0) / p.length,
    doors: Array.from({ length: e.length / 3 }, (_, i) => ({ wall: e[i * 3], u: e[i * 3 + 1] / 1000, main: !!e[i * 3 + 2] })), shops: (b.i ?? []).map(([wall, u, name, kind]) => ({ wall, u: u / 1000, name, kind })),
  };
}
export function place(id: StationId): Place {
  const q = (raw as unknown as Record<StationId, RawPlace>)[id], zone = (k: string) => q.p.filter((p) => p.k === k).map((p) => pairs(p.g));
  return {
    turn: q.a, blocks: q.b.map(block), roads: q.r.map((r) => ({ p: pairs(r.g), w: r.w, foot: !!r.f, clear: (r.c ?? 0) / 100, name: r.n })),
    trams: chains(q.t.filter((t) => t.k === 't').map((t) => pairs(t.g))).map(bend), tracks: chains(q.t.filter((t) => t.k === 'r').map((t) => pairs(t.g))).map(bend),
    water: q.w.map(pairs), parks: zone('p'), woods: zone('w'), trees: pairs(q.trees), lots: q.q.map(pairs),
    fences: q.f.map((f) => ({ kind: f.k as FenceKind, p: pairs(f.g) })), pitches: q.s.map((t) => ({ kind: t.k as 'p' | 't' | 's', p: pairs(t.g) })), stops: q.o.map(([x, z, k, name]) => ({ x, z, tram: k === 't', name })),
  };
}

/** Round the corners of a rail line. */
function bend(p: P2[]): P2[] {
  for (let n = 0; n < 3; n++) p = p.flatMap((a, i): P2[] => {
    if (!i || i === p.length - 1) return [a]; const b = p[i - 1], c = p[i + 1], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l1 < 0.5 || l2 < 0.5) return [];
    // Straight joints stay as they are; corners are cut by at most nine metres.
    if (((a[0] - b[0]) * (c[0] - a[0]) + (a[1] - b[1]) * (c[1] - a[1])) / (l1 * l2) > 0.9995) return [a]; const k1 = Math.min(0.28, 9 / l1), k2 = Math.min(0.28, 9 / l2);
    return [[a[0] + (b[0] - a[0]) * k1, a[1] + (b[1] - a[1]) * k1], [a[0] + (c[0] - a[0]) * k2, a[1] + (c[1] - a[1]) * k2]];
  });
  return p;
}
/** Join pieces of track that touch end to end. */
export function chains(list: P2[][]): P2[][] {
  const out = list.map((l) => [...l]), near = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.5;
  for (let i = 0; i < out.length; i++) for (let j = 0; j < out.length; j++) {
    if (i === j || !out[i].length || !out[j].length) continue;
    const a = out[i], b = out[j], e = a[a.length - 1];
    const next = near(e, b[0]) ? b : near(e, b[b.length - 1]) ? [...b].reverse() : null; if (!next) continue;
    // Do not turn back at a switch.
    const p = a[a.length - 2], q = next[1]; if ((e[0] - p[0]) * (q[0] - e[0]) + (e[1] - p[1]) * (q[1] - e[1]) < 0) continue;
    a.push(...next.slice(1)); out[j] = []; j = -1;
  }
  return out.filter((l) => l.length > 1);
}

/** Smallest box around an outline, turned along its longest wall. */
export interface Frame { x: number; z: number; ry: number; w: number; d: number }
export function frame(p: P2[]): Frame {
  let best = 0, ang = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } });
  const c = Math.cos(ang), s = Math.sin(ang), u = p.map((q) => q[0] * c + q[1] * s), v = p.map((q) => -q[0] * s + q[1] * c), u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
  return { x: um * c - vm * s, z: um * s + vm * c, ry: -ang, w: u1 - u0, d: v1 - v0 };
}
/** Distance from a point to a broken line. */
export const toLine = (p: P2[], x: number, z: number) => p.reduce((d, v, k) => { if (!k) return d; const [ex, ez] = p[k - 1], m = (v[0] - ex) ** 2 + (v[1] - ez) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ex) * (v[0] - ex) + (z - ez) * (v[1] - ez)) / m)); return Math.min(d, Math.hypot(ex + (v[0] - ex) * t - x, ez + (v[1] - ez) * t - z)); }, Infinity);
export function inside(x: number, z: number, p: P2[]): boolean {
  let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r;
  return r;
}
/** Outline moved inwards (or outwards for negative d); null when the shape would fold over. */
export function inset(p: P2[], d: number): P2[] | null {
  const n = p.length, out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    // Inward normals: the outward one is (-dz, dx).
    const n1 = [(b[1] - a[1]) / l1, -(b[0] - a[0]) / l1], n2 = [(c[1] - b[1]) / l2, -(c[0] - b[0]) / l2], k = 1 + n1[0] * n2[0] + n1[1] * n2[1]; if (k < 0.2) return null;
    out.push([b[0] + ((n1[0] + n2[0]) / k) * d, b[1] + ((n1[1] + n2[1]) / k) * d]);
  }
  for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], q = out[i], w = out[(i + 1) % n]; if ((b[0] - a[0]) * (w[0] - q[0]) + (b[1] - a[1]) * (w[1] - q[1]) <= 0) return null; }
  return out;
}
