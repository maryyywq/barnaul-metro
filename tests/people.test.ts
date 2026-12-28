import { describe, expect, it } from 'vitest';
import { Player } from '../src/core/Player';
import { World } from '../src/core/Physics';
import { Things } from '../src/people/steer';
import people from '../src/data/people/people.bin?url&inline';

const things = (...boxes: [number, number, number, number][]) => { const w = new World(), t = new Things(); for (const [x0, z0, x1, z1] of boxes) w.box(x0, 0, z0, x1, 1, z1); t.survey(w); return t; };
/** Walk to a goal in short steps and turn where the way is blocked. */
const stroll = (t: Things, from: [number, number], to: [number, number]) => {
  const p = { x: from[0], y: 0, z: from[1] }, goal = { x: to[0], z: to[1] }; let way = 0;
  for (let i = 0; i < 900; i++) { const g = t.detour(p, goal) ?? goal, d = Math.hypot(g.x - p.x, g.z - p.z), k = Math.min(1, 0.05 / (d || 1)); p.x += (g.x - p.x) * k; p.z += (g.z - p.z) * k; way += d * k; if (t.taken(p.x, 0, p.z, 0.05)) return { way, hit: true, there: false }; if (Math.hypot(goal.x - p.x, goal.z - p.z) < 0.06) return { way, hit: false, there: true }; }
  return { way, hit: false, there: false };
};

describe('people', () => {
  it('walk around a bench on the shorter side', () => { const r = stroll(things([-0.3, -1.2, 0.3, 1.0]), [-4, 0], [4, 0]); expect(r.there).toBe(true); expect(r.hit).toBe(false); expect(r.way).toBeLessThan(9.6); });
  it('get past two things that stand close together', () => { const r = stroll(things([-0.3, -1, 0.3, 1], [1.6, -2.4, 2.2, 0.4]), [-4, 0.1], [5, -0.4]); expect(r.there).toBe(true); expect(r.hit).toBe(false); });
  it('go straight when nothing is in the way', () => { const t = things([0, 3, 1, 4]); expect(t.detour({ x: -4, y: 0, z: 0 }, { x: 4, z: 0 })).toBeNull(); expect(t.taken(0.5, 0, 3.5)).toBe(true); expect(t.taken(0.5, 0, 1)).toBe(false); });
});

describe('ice slide', () => {
  it('takes the player to its end, only downhill, and lets go there', () => {
    const w = new World(), p = new Player(); w.floor(-20, -20, 40, 20, 0); p.place(0, 3, 0, 0); p.glide([[0, 3, 0], [6, 0.4, 0], [18, 0, 0]]); expect(p.sliding).toBe(true); let y = 3, sec = 0;
    while (p.sliding && sec < 30) { p.update(1 / 30, w, null, false); expect(p.y).toBeLessThanOrEqual(y + 1e-6); y = p.y; sec += 1 / 30; } expect(sec).toBeGreaterThan(1.5); expect(sec).toBeLessThan(15); expect([p.x, p.y, p.z]).toEqual([18, 0, 0]);
  });
});

describe('baked figures', () => {
  it('have no skin above the hair', async () => {
    const packed = Uint8Array.from(atob(people.slice(people.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    const raw = new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), size = new DataView(raw.buffer).getUint32(0, true), data = raw.subarray(4 + size);
    const list = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + size))) as { name: string; parts: { k: string; n: number; v: number }[] }[];
    // Heights are the second row of differences, 16 bits in two planes of bytes, a tenth of a millimetre each.
    const top = (p: { n: number; v: number }) => { let v = 0, t = -Infinity; for (let i = 0; i < p.n; i++) { const q = p.v + p.n + i; v = (v + (data[q] | (data[q + p.n * 3] << 8))) & 0xffff; t = Math.max(t, v < 0x8000 ? v : v - 0x10000); } return t / 10; };
    let seen = 0; for (const c of list) { const hair = c.parts.filter((p) => p.k.startsWith('hair')); if (!hair.length) continue; seen++; expect(top(c.parts.find((p) => p.k === 'head')!), c.name).toBeLessThan(Math.max(...hair.map(top)) - 3); }
    expect(seen).toBeGreaterThan(10);
  });
});
