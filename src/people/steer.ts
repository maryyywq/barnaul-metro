/** Way round benches, columns, posts and machines: walls are left to the routes, small things are walked round. */
import type { Box, World } from '../core/Physics';

/** Room a person needs, size of a square of the index and how far ahead people look. */
const R = 0.3, CELL = 4, AHEAD = 3;
interface P { x: number; z: number }
const key = (x: number, z: number) => (Math.floor(x / CELL) + 512) * 4096 + Math.floor(z / CELL) + 512;

/** Share of the way from a to b at which it enters the rectangle, or -1. */
function enters(a: P, b: P, x0: number, z0: number, x1: number, z1: number): number {
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[a.x, b.x - a.x, x0, x1], [a.z, b.z - a.z, z0, z1]]) {
    if (Math.abs(d) < 1e-6) { if (p <= lo || p >= hi) return -1; continue; }
    const q = (lo - p) / d, r = (hi - p) / d; t0 = Math.max(t0, Math.min(q, r)); t1 = Math.min(t1, Math.max(q, r)); if (t0 >= t1) return -1;
  }
  return t0;
}

export class Things {
  private cells = new Map<number, Box[]>();
  survey(world: World) {
    this.cells.clear();
    for (const b of world.boxes) {
      if (b.x1 - b.x0 > 7 || b.z1 - b.z0 > 7 || b.y1 - b.y0 < 0.35) continue;
      for (let x = Math.floor((b.x0 - AHEAD) / CELL); x <= Math.floor((b.x1 + AHEAD) / CELL); x++) for (let z = Math.floor((b.z0 - AHEAD) / CELL); z <= Math.floor((b.z1 + AHEAD) / CELL); z++) { const k = key(x * CELL, z * CELL), l = this.cells.get(k); if (l) l.push(b); else this.cells.set(k, [b]); }
    }
  }
  private near(x: number, y: number, z: number) { return (this.cells.get(key(x, z)) ?? []).filter((b) => b.on && b.y1 > y + 0.45 && b.y0 < y + 1.4); }
  /** Is there something at this place? */
  taken(x: number, y: number, z: number, r = 0.22): boolean { return this.near(x, y, z).some((b) => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r); }

  /** Where to turn on the way to a goal: the corner of the first thing that stands in the way, or null when the way is free. */
  detour(p: { x: number; y: number; z: number }, to: P): P | null {
    const d = Math.hypot(to.x - p.x, to.z - p.z), k = Math.min(1, AHEAD / (d || 1)), end = { x: p.x + (to.x - p.x) * k, z: p.z + (to.z - p.z) * k }; let hit: Box | null = null, best = 1;
    for (const b of this.near(p.x, p.y, p.z)) { if (to.x > b.x0 - R && to.x < b.x1 + R && to.z > b.z0 - R && to.z < b.z1 + R) continue; const t = enters(p, end, b.x0 - R, b.z0 - R, b.x1 + R, b.z1 + R); if (t >= 0 && t < best) { best = t; hit = b; } }
    if (!hit) return null;
    // Corners in a circle; from each of them the rest of the way goes along the sides until the goal can be seen.
    const x0 = hit.x0 - R, z0 = hit.z0 - R, x1 = hit.x1 + R, z1 = hit.z1 + R, e = 0.05, i = 0.02, cs: P[] = [{ x: x0 - e, z: z0 - e }, { x: x1 + e, z: z0 - e }, { x: x1 + e, z: z1 + e }, { x: x0 - e, z: z1 + e }];
    const far = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z), free = (a: P, b: P) => enters(a, b, x0 + i, z0 + i, x1 - i, z1 - i) < 0, sees = cs.map((c) => free(c, to));
    const rest = (n: number): [number, P] => { if (sees[n]) return [far(cs[n], to), to]; let out: [number, P] = [Infinity, to]; for (const s of [1, 3]) { let l = 0, j = n; do { const q = (j + s) % 4; l += far(cs[j], cs[q]); j = q; } while (!sees[j] && j !== n); if (j !== n && l + far(cs[j], to) < out[0]) out = [l + far(cs[j], to), cs[(n + s) % 4]]; } return out; };
    // Close to the side of the thing only its own two corners can be reached.
    const sides = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], m = Math.min(...sides), open = m > i ? [[0, 3], [1, 2], [0, 1], [3, 2]][sides.indexOf(m)] : [0, 1, 2, 3].filter((n) => free(p, cs[n]));
    let turn: P | null = null, way = Infinity; for (const n of open) { const l = far(p, cs[n]), [r, next] = rest(n); if (l + r < way) { way = l + r; turn = l < 0.16 ? next : cs[n]; } } return turn;
  }
}
