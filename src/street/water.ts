/** Ponds and pools in winter: reeds stick out of the ice along a natural shore, men sit at their holes, a pool in a square keeps its granite rim. */
import type { Builder, P2 } from '../gfx/Builder';
import { M, steel } from '../gfx/materials';
import type { Rng } from '../core/math';
import { GROUND as G } from '../world/layout';
import { inside, toLine, type Place } from './places';
import type { StreetCtx } from './Street';
import { statue } from './pieces';
import { Act } from '../people/Pose';
import { Opt } from '../people/Model';

const area = (p: P2[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
/** Small simple outlines on the map are fountains and pools. */
export const isPool = (p: P2[]) => p.length < 12 && area(p) < 900;

/** Does the way from one point to another lead through an outline? */
export const crosses = (x0: number, z0: number, x1: number, z1: number, p: P2[]) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0)); for (let i = 0; i <= n; i++) { const k = i / (n || 1); if (inside(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, p)) return true; } return false; };

/** Dry reeds with brown heads in uneven clumps. */
export function reeds(b: Builder, p: P2[], pl: Place, r: Rng) {
  const straw = M(null, 0xb89c68, { rough: 0.95, snow: 0.15 }), pale = M(null, 0xcdb88a, { rough: 0.95, snow: 0.15 }), head = M(null, 0x4a2f1c, { rough: 1, snow: 0.3 });
  p.forEach((a, i) => {
    const c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]);
    for (let s = r() * 3; s < l; s += 1.2 + r() * r() * 9) {
      const x = a[0] + ((c[0] - a[0]) * s) / l + (r() - 0.5) * 2.4, z = a[1] + ((c[1] - a[1]) * s) / l + (r() - 0.5) * 2.4;
      if (Math.abs(x) < 34 || Math.abs(x) > 135 || z < -230 || z > 70 || pl.roads.some((q) => toLine(q.p, x, z) < q.w / 2 + 1.6)) continue;
      for (let k = 6 + r() * 14; k > 0; k--) {
        const u = x + (r() - 0.5) * 1.7, v = z + (r() - 0.5) * 1.7, h = 0.9 + r() * 1.15, rx = (r() - 0.5) * 0.34, rz = (r() - 0.5) * 0.34;
        b.cyl(r() < 0.5 ? straw : pale, u, G + h / 2, v, 0.011, 0.004, h, 3, { rx, rz }); if (r() < 0.36) b.cyl(head, u - Math.sin(rz) * h * 0.52, G + h * 1.0, v + Math.sin(rx) * h * 0.52, 0.02, 0.018, 0.17, 5, { rx, rz });
      }
    }
  });
}

/** Granite rim around a drained pool; circles are left out where a fountain stands on it. */
export function pool(c: StreetCtx, p: P2[], skip: [x: number, z: number, r: number][] = []) {
  const { b } = c, stone = M('stone', 0xa56a5a, { rough: 0.45, snow: 0.8 }); c.ground.fresh(p); c.pools.push(p);
  p.forEach((a, i) => {
    const e = p[(i + 1) % p.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]), n = Math.max(1, Math.round(l / 1.7)), ux = (e[0] - a[0]) / l, uz = (e[1] - a[1]) / l, ry = Math.atan2(ux, uz);
    for (let k = 0; k < n; k++) {
      const s = ((k + 0.5) * l) / n, x = a[0] + ux * s, z = a[1] + uz * s, d = l / n; if (skip.some(([u, v, r]) => Math.hypot(x - u, z - v) < r)) continue;
      b.box(stone, x, G + 0.2, z, 0.4, 0.5, d - 0.012, { ry, bevel: 0.015 }); b.box(stone, x, G + 0.49, z, 0.56, 0.1, d - 0.012, { ry, bevel: 0.02 });
      const hx = Math.abs(ux) * d / 2 + Math.abs(uz) * 0.28, hz = Math.abs(uz) * d / 2 + Math.abs(ux) * 0.28; c.solid(x - hx, z - hz, x + hx, z + hz, 0.9);
    }
  });
}

/** Seat of an angler above the ice. */
export const BOX = 0.42;
/** A man on his tackle box beside a hole in the ice; far away a still figure does. */
export function angler(c: StreetCtx, x: number, z: number, ry: number, far = false) {
  const { b, r } = c, slush = M('snow', 0xe9f1f7, { rough: 0.7 }), water = M(null, 0x0c1a22, { rough: 0.05, env: 1.4 }), red = M(null, 0xc23b22, { rough: 0.45 }), hole = (u: number, v: number) => { b.cyl(water, u, 0.008, v, 0.085, 0.085, 0.012, 14); b.lathe(slush, u, 0, v, [[0.3, 0], [0.17, 0.028], [0.1, 0.012]], 13); for (let k = 0; k < 9; k++) { const a = k * 0.7 + r(), d = 0.14 + r() * 0.13; b.sphere(slush, u + Math.cos(a) * d, 0.016, v + Math.sin(a) * d, 0.018 + r() * 0.026, 6); } };
  b.at(x, G, z, ry, () => {
    b.box(M(null, r() < 0.5 ? 0x2f6a8a : 0xb8642a, { rough: 0.6 }), 0, 0.19, -0.1, 0.52, 0.36, 0.32, { bevel: 0.02 }); b.box(M('fabric', 0x23262b, { rough: 0.95 }), 0, 0.385, -0.1, 0.48, 0.05, 0.3, { bevel: 0.02 });
    hole(0, 0.86); hole(-1.5, 1.4 + r()); hole(1.3 + r() * 0.8, -1.1);
    // A short winter rod, the line and the auger.
    b.tube(red, [-0.12, 0.7, 0.5], [-0.04, 0.8, 0.84], 0.008, 5); b.tube(M(null, 0xe8ecee, { rough: 0.5 }), [-0.04, 0.8, 0.84], [0, 0, 0.86], 0.0016, 3);
    b.at(0.8, 0, 0.45, 0.4, () => { b.cyl(steel(), 0, 0.56, 0, 0.014, 0.014, 1.16, 7); for (let k = 0; k < 8; k++) b.cyl(red, 0, 0.05 + k * 0.066, 0, 0.066, 0.066, 0.006, 12, { rx: 0.28 }); b.tube(steel(), [0, 1.14, 0], [0.16, 1.14, 0], 0.012, 6); b.tube(steel(), [0.16, 1.14, 0], [0.16, 1.32, 0], 0.012, 6); b.cyl(M(null, 0x1c1d20, { rough: 0.7 }), 0.16, 1.28, 0, 0.02, 0.02, 0.12, 8); b.sphere(M(null, 0x1c1d20, { rough: 0.7 }), 0, 1.17, 0, 0.035, 8); });
    if (!far) for (let k = 0; k < 4; k++) { const u = 0.42 + k * 0.07 + r() * 0.03, v = 0.2 + r() * 0.3, a = r() * 3; b.cyl(M(null, k % 2 ? 0x7d8a5e : 0x97a3a8, { rough: 0.3 }), u, 0.024, v, 0.024, 0.006, 0.15, 7, { rz: Math.PI / 2, ry: a }); }
  });
  if (far) { statue(c, r() < 0.5 ? 'm-old' : 'm-worker', x, G, z, 1.74, M('fabric', r() < 0.5 ? 0x2b3138 : 0x3a4034, { rough: 1 }), ry, { sit: BOX, act: Act.Clerk, worn: [Opt.Hat, Opt.Scarf], seed: r() }); return; }
  c.anglers.push([x, z, ry]); c.solid(x - 0.34, z - 0.34, x + 0.34, z + 0.34, 1.2); c.ground.spot(x, z, 3.4, [0, 0.5, 0.05]);
}
