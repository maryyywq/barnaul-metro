/** Statues: one of the baked people, posed once, skinned on the CPU and cast in bronze or stone. */
import * as THREE from 'three';
import { BONES, Opt, type Cast } from './Model';
import { Act, Rig, type Posed } from './Pose';

let cast: Cast | null = null;
export const setCast = (c: Cast) => { cast = c; };

export interface FigureOpt {
  act?: Act;
  /** Length of the frozen step, as walking speed; 0 stands still. */
  pace?: number; phase?: number;
  worn?: Opt[];
  /** Height of the point the figure looks at, relative to its own eyes, and how far it turns. */
  up?: number; side?: number;
  /** Point for the right hand: right, up and forward, in body heights. */
  reach?: [number, number, number];
  seed?: number;
  /** Height of the seat for a sitting figure. */
  sit?: number;
}
/** Figure of the given height, feet at the origin, face towards +z. */
export function figure(name: string, h: number, o: FigureOpt = {}): THREE.BufferGeometry | null {
  const m = cast?.models.find((q) => q.name === name); if (!m) return null;
  const rig = new Rig(m, o.seed ?? 0.3), rows = new Float32Array(BONES * 12), H = m.height, r = o.reach;
  const p: Posed = { model: m, scale: 1, x: 0, y: 0, z: 0, ry: 0, dy: 0, dz: 0, pace: o.pace ?? 0, sit: o.sit ? 1 : 0, seat: o.sit ?? 0.45, act: o.act ?? Act.Free, look: { x: o.side ?? 0, y: H * 0.93 + (o.up ?? 0), z: 6 }, reach: r ? { x: -r[0] * H, y: r[1] * H, z: r[2] * H } : null, talking: false, bag: false, step: null };
  rig.phase = o.phase ?? 0.02; rig.update(p, 1e-4, rows, 0);
  const A = m.attributes, P = A.position.array, N = A.normal.array, B = A.aBone.array, W = A.aWeight.array, T = A.aTag.array, worn = new Set<number>([Opt.Always, ...(o.worn ?? [])]);
  const ix: number[] = [], to = new Map<number, number>(), pos: number[] = [], nor: number[] = [], S = h / H;
  const put = (i: number) => {
    const hit = to.get(i); if (hit !== undefined) return hit;
    const q = [0, 0, 0], n = [0, 0, 0]; let sum = 0;
    for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]; if (!w) continue; sum += w; const b = B[i * 4 + k] * 12; for (let a = 0; a < 3; a++) { const R = b + a * 4; q[a] += w * (rows[R] * P[i * 3] + rows[R + 1] * P[i * 3 + 1] + rows[R + 2] * P[i * 3 + 2] + rows[R + 3]); n[a] += w * (rows[R] * N[i * 4] + rows[R + 1] * N[i * 4 + 1] + rows[R + 2] * N[i * 4 + 2]); } }
    const l = Math.hypot(n[0], n[1], n[2]) || 1; for (let a = 0; a < 3; a++) { pos.push((q[a] / sum) * S); nor.push(n[a] / l); }
    to.set(i, to.size); return to.size - 1;
  };
  const near = m.near.array; for (let i = 0; i < near.length; i += 3) if (worn.has(T[near[i] * 4 + 2])) ix.push(put(near[i]), put(near[i + 1]), put(near[i + 2]));
  return finish(pos, nor, ix);
}
/** Cloak that falls from the shoulders of a figure of the given height. */
export function cloak(h: number): THREE.BufferGeometry {
  const n = 40, k = 14, pos: number[] = [], ix: number[] = [];
  for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) {
    const t = j / k, a = Math.PI * (1.0 + 0.16 * (1 - t)) * (i / n - 0.5) + Math.PI, fold = Math.sin(i * 1.55 + Math.sin(t * 2.2) * 1.2) * 0.013 * t, wx = 0.118 + 0.07 * Math.sqrt(t) + fold, wz = 0.062 + 0.085 * t + fold;
    pos.push(Math.sin(a) * wx * h, (0.845 - 0.1 * Math.abs(Math.sin(a)) ** 3 * (1 - t) - 0.66 * t) * h, (Math.cos(a) * wz - 0.012 - 0.04 * t * t) * h);
  }
  for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, c, b, d, c, a, c, b, b, c, d); }
  const g = finish(pos, null, ix); return g;
}
function finish(pos: number[], nor: number[] | null, ix: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = pos.length / 3, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = pos[i * 3] + pos[i * 3 + 2]; uv[i * 2 + 1] = pos[i * 3 + 1]; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  g.setIndex(ix); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals();
  return g;
}
