import { describe, expect, it } from 'vitest';
import { FACTS, STORIES } from '../src/data/facts';
import { STATIONS, type StationId } from '../src/data/network';
import { inside, place, toLine } from '../src/street/places';
import { ROAD } from '../src/street/avenue';
import { signal } from '../src/street/Traffic';
import { crosses, isPool } from '../src/street/water';
import { moonPhase } from '../src/street/nature';
import { routes } from '../src/street/transit';

const IDS = Object.keys(STATIONS) as StationId[];

describe('stories', () => {
  it('tells one about every station and names its source', () => {
    expect(STORIES).toBe(IDS.length); expect(new Set(IDS.map((id) => FACTS[id].title)).size).toBe(IDS.length);
    for (const id of IDS) { expect(FACTS[id].text.length).toBeGreaterThan(80); expect(FACTS[id].from).toMatch(/\S/); }
  });
});

describe('streets', () => {
  it('keeps mapped houses off the carriageway', () => { for (const id of IDS) for (const b of place(id).blocks) for (const [x, z] of b.p) if (z > -176 && z < 16) expect(Math.abs(x), `${id} ${x} ${z}`).toBeGreaterThan(ROAD); });
  it('sends some kind of bus to every station, with both ends of the route or with the number alone', () => { for (const id of IDS) { const all = (['bus', 'trolley', 'tram'] as const).flatMap((k) => routes(id, k)); expect(all.length, id).toBeGreaterThan(0); for (const r of all) { expect(r.no).toMatch(/\d/); expect(!!r.far).toBe(!!r.near); } } });
  it('never lets cars and people go at the same time', () => {
    let walk = 0, green = 0; for (let t = 0; t < 120; t += 0.1) { const s = signal(t); if (s.walk) { walk++; expect(s.green).toBe(false); expect(s.red).toBe(true); } if (s.green) green++; expect(s.red || s.amber || s.green || !s.walk).toBe(true); } expect(walk).toBeGreaterThan(0); expect(green).toBeGreaterThan(walk);
  });
  it('measures the way to a line and through an outline', () => {
    expect(toLine([[0, 0], [10, 0], [10, 10]], 5, 3)).toBeCloseTo(3, 5); expect(toLine([[0, 0], [10, 0], [10, 10]], 13, 14)).toBeCloseTo(5, 5);
    const p: [number, number][] = [[0, 0], [0, 10], [40, 10], [40, 0]]; expect(inside(20, 5, p)).toBe(true); expect(crosses(20, -5, 20, 15, p)).toBe(true); expect(crosses(-5, -5, 45, -5, p)).toBe(false); expect(isPool(p)).toBe(true); expect(isPool(p.map(([x, z]) => [x * 4, z * 4]))).toBe(false);
  });
});

describe('sky', () => {
  it('shows the real phase of the moon', () => { expect(moonPhase(new Date('2026-12-24T01:28:00Z'))).toBeCloseTo(0.5, 1); const k = moonPhase(new Date('2026-08-12T17:37:00Z')); expect(Math.min(k, 1 - k)).toBeLessThan(0.05); });
});
