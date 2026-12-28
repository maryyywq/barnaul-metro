/**
 * Train car geometry. Local axes: z runs along the car, y = 0 is the car floor (flush with the platform),
 * the local +x side always opens towards the platform.
 */
import * as THREE from 'three';
import { Builder, type P2 } from '../gfx/Builder';
import { M, lamp, glass, steel, blackMat, rubber } from '../gfx/materials';
import { clamp } from '../core/math';
import { LINES, type LineId } from '../data/network';
import { FACE, livery, type Print } from './livery';

export const CAR_PITCH = 19.5;
export const CARS = 4;
export const CAR_HALF = 9.55;
export const DOOR_Z = [-6.9, -2.3, 2.3, 6.9];
export const DOOR_HALF = 0.7;
const WALL = 1.24, OUT = 1.35, WIN0 = 0.86, WIN1 = 1.98;
const BENCH: P2[] = [[-6.2, -3.0], [-1.6, 1.6], [3.0, 6.2]];

/** Seat positions of one car, car-local: x, z and the side the seat is attached to. */
export const SEATS: { x: number; z: number; side: 1 | -1 }[] = [];
for (const side of [1, -1] as const) for (const [a] of BENCH) for (let i = 0; i < 6; i++) SEATS.push({ x: side * 0.98, z: a + 0.475 + i * 0.45, side });
/** Standing spots of one car. */
export const STANDS: P2[] = [];
for (const z of DOOR_Z) STANDS.push([0.42, z - 0.38], [-0.45, z + 0.32], [-0.92, z - 0.3]);
for (const [a, b] of BENCH) STANDS.push([0.28, a + 0.8], [-0.3, b - 0.8]);

/** Hanging straps of one car along z; they hang at x = 0.62 on both sides. */
export const STRAPS = BENCH.flatMap(([a]) => Array.from({ length: 5 }, (_, k) => a + 0.55 + k * 0.52));

/** Interior cross-section, matches the swept walls and ceiling. */
const SALOON: P2[] = [[-1.24, 0], [-1.24, 1.98], [-1.2, 2.13], [-1.0, 2.3], [-0.5, 2.345], [0, 2.35], [0.5, 2.345], [1.0, 2.3], [1.2, 2.13], [1.24, 1.98], [1.24, 0]];

/** Where the driver sits, car-local. */
export const DRIVER = { x: 0.34, z: 8.72, seat: 0.56 };
/** How far the nose reaches beyond the body. */
export const NOSE = 0.95;

export interface TrainLook { screen: THREE.Material; route: THREE.Material; ticker: THREE.Material }

/** Right half of the outline of the body, upwards. */
const SIDE: P2[] = [[1.24, -0.52], [OUT, -0.1], [OUT, WIN1], [1.325, 2.28], [1.2, 2.53], [0.86, 2.7], [0.42, 2.77], [0, 2.78]];
const halfAt = (y: number) => { for (let i = 1; i < SIDE.length; i++) if (y <= SIDE[i][1]) { const [x0, y0] = SIDE[i - 1], [x1, y1] = SIDE[i]; return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0); } return 0; };
/** Surface of the nose: leans back towards the roof and is rounded at the corners. */
const noseDepth = (y: number) => NOSE * (1 - 0.38 * clamp((y - 0.7) / 2.08, 0, 1) ** 1.35) * (y > 1.8 ? (1 - Math.min(1, (y - 1.8) / 0.98) ** 3) ** (1 / 3) : 1) * (1 - 0.1 * clamp((0.2 - y) / 0.72, 0, 1) ** 2);
export const noseZ = (x: number, y: number) => CAR_HALF + noseDepth(y) * (1 - Math.min(1, Math.abs(x) / (halfAt(y) || 1)) ** 3.4) ** (1 / 3.4);
function noseShell(): THREE.BufferGeometry {
  const rows = [-0.52, -0.3, -0.1, 0.15, 0.4, 0.65, 0.9, 1.15, 1.4, 1.65, 1.9, 2.05, 2.18, 2.28, 2.38, 2.46, 2.53, 2.59, 2.64, 2.68, 2.72, 2.75, 2.77, 2.78], n = 36, pos: number[] = [], uv: number[] = [], ix: number[] = [];
  for (const y of rows) for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * Math.PI, x = halfAt(y) * Math.sign(a) * Math.abs(Math.sin(a)) ** (2 / 3.4); pos.push(x, y, noseZ(x, y)); uv.push((x + FACE.x) / (2 * FACE.x), (y - FACE.y0) / (FACE.y1 - FACE.y0)); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Band that follows the nose along a line given from the front. */
function onNose(b: Builder, mat: THREE.Material, line: P2[], w: number, lift = 0.008) {
  const at = ([x, y]: P2): [number, number, number] => [x, y, noseZ(x, y) + lift], N = 6;
  for (let i = 0; i < line.length - 1; i++) {
    const [p, q] = [line[i], line[i + 1]], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), nx = (-dy / l) * w / 2, ny = (dx / l) * w / 2;
    for (let k = 0; k < N; k++) { const s = k / N, t = (k + 1) / N, a: P2 = [p[0] + dx * s, p[1] + dy * s], c: P2 = [p[0] + dx * t, p[1] + dy * t]; b.quad(mat, at([a[0] - nx, a[1] - ny]), at([c[0] - nx, c[1] - ny]), at([c[0] + nx, c[1] + ny]), at([a[0] + nx, a[1] + ny]), 'unit'); }
  }
}

const interior = () => ({
  wall: M('plaster', 0xe3e6e6, { rough: 0.45, glow: 0.16, bump: 0.15 }),
  ceil: M(null, 0xf2f4f4, { rough: 0.5, glow: 0.24 }),
  floor: M('lino', 0x7a8086, { rough: 0.55, glow: 0.06 }),
  trim: M(null, 0x2a2f34, { rough: 0.5, glow: 0.05 }),
  pole: M(null, 0xf0b61f, { rough: 0.35, metal: 0.1, glow: 0.12 }),
});

/** One car body. head: a driver's cab at the +z end. */
export function buildCar(line: LineId, head: boolean, look: TrainLook): THREE.Group {
  const g = new THREE.Group(), b = new Builder();
  const accent = LINES[line].color;
  const body = M(null, 0xeef1f3, { rough: 0.3, metal: 0.15, env: 1.3 });
  const stripe = M(null, accent, { rough: 0.32, metal: 0.1, env: 1.2 });
  const ribbon = M(null, 0x0d1013, { rough: 0.16, metal: 0.2, env: 1.5 });
  const under = M('metal', 0x26292c, { rough: 0.8, metal: 0.4 });
  const roof = M('metal', 0x8f969b, { rough: 0.6, metal: 0.4 });
  const seat = M('fabric', { 1: 0x8f2b2b, 2: 0x27508f, 3: 0x7c5a2a }[line], { rough: 0.9, glow: 0.1 });
  const I = interior(), rub = rubber(), gl = M(null, 0xa9bcc4, { rough: 0.04, opacity: 0.16, env: 1.8, double: true }), dark = M('plaster', 0x4a5157, { rough: 0.8, bump: 0.2 });
  const P = livery(line);
  /** A print on the wall: its middle and the direction it faces. */
  const stick = (p: Print, x: number, y: number, z: number, ry: number, k = 1) => b.card(P.print, x, y, z, p.w * k, p.h * k, p.uv, { ry });

  const side = (s: 1 | -1, mat: THREE.Material, pts: P2[], z0: number, z1: number, inner = false) => {
    const q = pts.map(([x, y]): P2 => [x * s, y]);
    if (s < 0) q.reverse();
    b.sweep(mat, q, z0, z1, { flip: inner, smooth: true });
  };
  const zEnd = head ? 7.72 : CAR_HALF, CAB = 7.77, tinted = M(null, 0x1a2329, { rough: 0.05, opacity: 0.5, env: 1.6, double: true });
  const L = CAR_HALF;

  for (const s of [1, -1] as const) {
    // Exterior bands that run the full length.
    side(s, body, [[1.24, -0.52], [OUT, -0.1], [OUT, -0.02]], -L, L);
    side(s, body, [[OUT, WIN1 + 0.04], [1.325, 2.28], [1.2, 2.53]], -L, L);
    side(s, roof, [[1.2, 2.53], [0.86, 2.7], [0.42, 2.77], [0, 2.78]], -L, L);
    // Interior cove above the windows and doors.
    side(s, I.wall, [[WALL, WIN1], [1.2, 2.13], [1.0, 2.3]], -L, zEnd, true);
    side(s, I.ceil, [[1.0, 2.3], [0.5, 2.345], [0, 2.35]], -L, zEnd, true);

    // Wall panels between the doors.
    const spans: P2[] = [[-L, DOOR_Z[0] - DOOR_HALF]];
    for (let i = 0; i < 3; i++) spans.push([DOOR_Z[i] + DOOR_HALF, DOOR_Z[i + 1] - DOOR_HALF]);
    spans.push([DOOR_Z[3] + DOOR_HALF, L]);
    spans.forEach(([a, c], i) => {
      const cab = head && i === 4;
      side(s, body, [[OUT, -0.02], [OUT, 0.56]], a, c);
      side(s, stripe, [[OUT, 0.56], [OUT, 0.78]], a, c);
      side(s, ribbon, [[OUT, 0.78], [OUT, WIN0]], a, c);
      side(s, ribbon, [[OUT, WIN1], [OUT, WIN1 + 0.04]], a, c);
      side(s, cab ? dark : I.wall, [[WALL, 0], [WALL, WIN0]], cab ? CAB : a, Math.min(c, cab ? L : zEnd), true);
      const inner = c - a > 2.5;
      const wins: P2[] = inner ? [[a + 0.12, (a + c) / 2 - 0.05], [(a + c) / 2 + 0.05, c - 0.12]] : [[a + 0.42, c - 0.2]];
      if (i === 4) wins[0] = [a + 0.2, c - 0.42];
      let z = a;
      for (const [w0, w1] of [...wins, [c, c] as P2]) {
        if (w0 > z) {
          side(s, ribbon, [[OUT, WIN0], [OUT, WIN1]], z, w0);
          side(s, cab ? dark : I.wall, [[WALL, WIN0], [WALL, WIN1]], cab ? Math.max(z, CAB) : z, w0, true);
        }
        if (w1 > w0) {
          // Window: rubber frame and a double-sided pane.
          const x0 = s * WALL, x1 = s * OUT, f = 0.025;
          b.span(rub, x0, WIN0, w0, x1, WIN0 + f, w1); b.span(rub, x0, WIN1 - f, w0, x1, WIN1, w1);
          b.span(rub, x0, WIN0, w0, x1, WIN1, w0 + f); b.span(rub, x0, WIN0, w1 - f, x1, WIN1, w1);
          side(s, cab ? tinted : gl, [[OUT - 0.03, WIN0], [OUT - 0.03, WIN1]], w0, w1);
          if (inner) b.span(I.trim, x0 - s * 0.02, WIN1 - 0.3, w0, x0, WIN1 - 0.285, w1);
        }
        z = w1;
      }
    });

    // Door portals: reveals, sill, lintel, screens, call panels.
    DOOR_Z.forEach((dz, i) => {
      for (const e of [-1, 1]) b.span(I.trim, s * (WALL - 0.02), 0, dz + e * DOOR_HALF, s * OUT, WIN1, dz + e * (DOOR_HALF + 0.035));
      b.span(steel(), s * 0.98, -0.03, dz - DOOR_HALF, s * (OUT + 0.02), 0.004, dz + DOOR_HALF);
      b.span(M(null, 0xf2c21a, { rough: 0.6, glow: 0.12 }), s * 0.93, -0.02, dz - DOOR_HALF, s * 0.985, 0.005, dz + DOOR_HALF);
      b.span(I.trim, s * (WALL - 0.03), WIN1 - 0.02, dz - DOOR_HALF, s * OUT, WIN1 + 0.06, dz + DOOR_HALF);
      const y0 = 2.06, y1 = 2.24, x0 = 1.185, x1 = 1.04;
      b.quad(look.screen, [s * x0, y0, dz - s * 0.62], [s * x0, y0, dz + s * 0.62], [s * x1, y1, dz + s * 0.62], [s * x1, y1, dz - s * 0.62], 'unit');
      if (i % 2 === 0) {
        b.box(M(null, 0xd8372c, { rough: 0.5, glow: 0.2 }), s * (WALL - 0.012), 1.32, dz + 0.86, 0.02, 0.22, 0.13, { bevel: 0.008 });
        b.box(lamp(0x9fffc0, 1.4), s * (WALL - 0.026), 1.38, dz + 0.86, 0.006, 0.02, 0.05);
        stick(P.sos, s * (WALL - 0.004), 1.52, dz + 0.88, (-s * Math.PI) / 2);
      }
      // Lamp above the door outside, frame around the opening.
      b.box(lamp(0xffb640, 1.6), s * (OUT + 0.012), WIN1 + 0.12, dz, 0.02, 0.035, 0.2, { bevel: 0.006 });
      for (const e of [-1, 1]) b.span(rub, s * OUT, -0.02, dz + e * DOOR_HALF, s * (OUT + 0.012), WIN1 + 0.05, dz + e * (DOOR_HALF + 0.03));
      b.span(rub, s * OUT, WIN1 + 0.03, dz - DOOR_HALF - 0.03, s * (OUT + 0.012), WIN1 + 0.06, dz + DOOR_HALF + 0.03);
    });
    // Name of the metro and the number of the car.
    for (const z of [-4.6, 4.6]) stick(P.brand, s * (OUT + 0.004), 0.27, z, (s * Math.PI) / 2);
    for (const z of [-8.55, head ? 8.4 : 8.55]) stick(P.number, s * (OUT + 0.004), 0.3, z, (s * Math.PI) / 2);
    b.span(M(null, 0x9aa1a6, { rough: 0.6 }), s * OUT, 0.035, -L, s * (OUT + 0.006), 0.05, L);
    // Slope above the windows: the map of the line between two advertisements.
    BENCH.forEach(([a, c], i) => {
      const at = (p: Print, z: number) => { const h = p.w / 2; b.quad(P.print, [s * 1.182, 2.055, z - s * h], [s * 1.182, 2.055, z + s * h], [s * 1.048, 2.217, z + s * h], [s * 1.048, 2.217, z - s * h], p.uv); }, m = (a + c) / 2, k = (i + (s > 0 ? 3 : 0)) * 2;
      at(P.route, m); at(P.strips[k % P.strips.length], m - 1.19); at(P.strips[(k + 1) % P.strips.length], m + 1.19);
      b.quad(I.trim, [s * 1.194, 2.036, m - s * 1.6], [s * 1.194, 2.036, m + s * 1.6], [s * 1.184, 2.05, m + s * 1.6], [s * 1.184, 2.05, m - s * 1.6]);
      // Places for those who need them most are next to the doors.
      for (const z of [a + 0.42, c - 0.42]) stick(P.seats, s * (OUT - 0.045), 0.99, z, (-s * Math.PI) / 2, 0.8);
    });
    // Open space at the ends of the car: a rail to lean on and a sign for prams.
    for (const e of head ? [-1] : [-1, 1]) {
      const z0 = e * 7.72, z1 = e * 9.25; b.tube(I.pole, [s * 1.14, 0.82, z0], [s * 1.14, 0.82, z1], 0.016); for (const z of [z0, z1]) b.tube(I.pole, [s * 1.14, 0.82, z], [s * WALL, 0.82, z], 0.012, 6);
      stick(P.stroller, s * (WALL - 0.004), 0.42, e * 8.5, (-s * Math.PI) / 2);
    }

    // Benches with glass wind screens.
    for (const [a, c] of BENCH) {
      for (let k = 0; k < 6; k++) {
        const z = a + 0.475 + k * 0.45;
        b.box(seat, s * 0.985, 0.43, z, 0.44, 0.09, 0.425, { bevel: 0.03 });
        b.box(seat, s * 1.185, 0.72, z, 0.08, 0.5, 0.425, { bevel: 0.03, rz: -s * 0.1 });
      }
      b.span(I.trim, s * 0.86, 0.12, a + 0.25, s * WALL, 0.385, c - 0.25);
      b.span(lamp(0xfff0d8, 1.1), s * 0.845, 0.13, a + 0.3, s * 0.86, 0.145, c - 0.3);
      for (const z of [a + 0.17, c - 0.17]) {
        b.span(gl, s * 0.76, 0.5, z - 0.008, s * WALL, 1.72, z + 0.008);
        b.tube(I.pole, [s * 0.74, 0, z], [s * 0.74, 2.32, z], 0.017);
        b.tube(I.pole, [s * 0.74, 0.5, z], [s * WALL, 0.5, z], 0.012); b.tube(I.pole, [s * 0.74, 1.72, z], [s * WALL, 1.72, z], 0.012);
      }
      // Overhead rail with straps.
      b.tube(I.pole, [s * 0.62, 1.93, a + 0.17], [s * 0.62, 1.93, c - 0.17], 0.016);
      for (const z of [a + 0.17, (a + c) / 2, c - 0.17]) b.tube(I.pole, [s * 0.62, 1.93, z], [s * 0.62, 2.34, z], 0.012, 6);
      for (let k = 0; k < 5; k++) {
        const z = a + 0.55 + k * 0.52;
        b.box(rub, s * 0.62, 1.83, z, 0.012, 0.2, 0.028);
        b.torus(M(null, 0xe9ecee, { rough: 0.4, glow: 0.15 }), s * 0.62, 1.67, z, 0.062, 0.011, 16, { ry: Math.PI / 2 });
      }
    }
    // Ceiling light line.
    b.quad(lamp(0xfff3e2, 2.3), [s * 0.8 - 0.06, 2.312, -L + 0.2], [s * 0.8 + 0.06, 2.312, -L + 0.2], [s * 0.8 + 0.06, 2.312, zEnd - 0.2], [s * 0.8 - 0.06, 2.312, zEnd - 0.2], 'unit');
  }

  // Cameras and loudspeakers on the ceiling.
  for (const z of head ? [-8.6, 0, 6.2] : [-8.6, 0, 8.6]) { b.cyl(I.wall, 0.42, 2.338, z, 0.07, 0.075, 0.02, 20); b.sphere(M(null, 0x14181b, { rough: 0.08, env: 1.6 }), 0.42, 2.33, z, 0.045, 14); }
  for (const z of [-5.7, -1.1, 3.5]) { b.cyl(I.wall, -0.44, 2.341, z, 0.085, 0.085, 0.012, 20); b.cyl(I.trim, -0.44, 2.334, z, 0.066, 0.066, 0.004, 20); }
  // Floor, chassis, ceiling grille, door poles.
  b.floor(I.floor, -WALL, -L, WALL, zEnd, 0.001);
  b.span(under, -1.28, -0.5, -L + 0.1, 1.28, -0.01, L - 0.1);
  for (const z of [-3.4, 0.2, 3.6]) b.box(under, 0, -0.68, z, 1.9, 0.42, 2.2, { bevel: 0.04 });
  for (let z = -L + 0.8; z < zEnd - 0.6; z += 1.15) { b.box(I.wall, 0, 2.342, z, 0.56, 0.016, 0.96, { bevel: 0.005 }); for (let k = -2; k <= 2; k++) b.box(I.trim, k * 0.09, 2.333, z, 0.02, 0.006, 0.8); }
  for (const z of DOOR_Z) if (z < zEnd - 0.3) b.tube(I.pole, [0, 0, z], [0, 2.35, z], 0.018, 10);
  for (const z of [-5.2, 5.2]) b.box(roof, 0, 2.79, z, 1.3, 0.2, 2.4, { bevel: 0.05 });
  for (const bz of [-6.3, 6.3]) {
    b.box(under, 0, -0.62, bz, 1.9, 0.24, 2.7, { bevel: 0.05 });
    for (const w of [-1.05, 1.05]) for (const s of [-1, 1]) b.cyl(M('metal', 0x5b5f63, { rough: 0.45, metal: 0.9 }), s * 0.76, -0.64, bz + w, 0.4, 0.4, 0.12, 20, { rz: Math.PI / 2 });
  }

  const gangway = (z: number, e: 1 | -1) => {
    // End wall with an open passage and half of the bellows.
    const prof = SALOON;
    const hole: P2[] = [[-0.62, 0.0], [0.62, 0.0], [0.62, 1.98], [-0.62, 1.98]];
    b.shape(I.wall, prof, 0.05, 0, 0, e > 0 ? z - 0.05 : z, {}, [hole.map(([x, y]): P2 => [x, Math.max(y, 0.002)])]);
    const ext: P2[] = [[-1.22, -0.4], [-OUT, 0], [-OUT, 2], [-1.2, 2.5], [-0.8, 2.7], [0.8, 2.7], [1.2, 2.5], [OUT, 2], [OUT, 0], [1.22, -0.4]];
    b.shape(rub, ext, 0.02, 0, 0, e > 0 ? z : z - 0.02, {}, [hole.map(([x, y]): P2 => [x, y - 0.0])]);
    const z0 = Math.min(z, z + e * 0.2), z1 = Math.max(z, z + e * 0.2);
    b.sweep(M('ribbed', 0x33383c, { rough: 0.85, glow: 0.05 }), [[-0.62, 0], [-0.62, 1.98], [0.62, 1.98], [0.62, 0]], z0, z1);
    b.sweep(rub, [[-0.95, -0.2], [-0.95, 2.3], [0.95, 2.3], [0.95, -0.2]], z0, z1, { flip: true });
    b.floor(steel(), -0.62, z0, 0.62, z1, 0.004);
    for (const s of [-1, 1]) b.tube(I.pole, [s * 0.68, 0.5, z - e * 0.07], [s * 0.68, 1.7, z - e * 0.07], 0.014);
    // Posters beside the passage, running text above it, an extinguisher in the corner.
    const ry = e > 0 ? Math.PI : 0, zi = z - e * 0.056, right = -e;
    for (const s of [-1, 1]) { const p = P.posters[(e > 0 ? 0 : 2) + (s > 0 ? 0 : 1)]; b.box(I.trim, s * 0.96, 1.48, z - e * 0.052, p.w + 0.03, p.h + 0.03, 0.006); stick(p, s * 0.96, 1.48, zi - e * 0.002, ry); }
    b.box(I.trim, 0, 2.13, z - e * 0.065, 0.96, 0.15, 0.03, { bevel: 0.008 }); b.card(look.ticker, 0, 2.13, z - e * 0.082, 0.9, 0.1125, undefined, { ry });
    stick(P.plate, right * 0.96, 1.86, zi, ry); stick(P.camera, -right * 0.96, 1.9, zi, ry);
    b.cyl(M(null, 0xc8261d, { rough: 0.35, glow: 0.1 }), right * 1.1, 0.3, z - e * 0.15, 0.065, 0.065, 0.42, 16); b.cyl(blackMat(), right * 1.1, 0.545, z - e * 0.15, 0.02, 0.03, 0.07, 10); b.box(I.trim, right * 1.1, 0.35, z - e * 0.15, 0.15, 0.025, 0.15);
  };
  gangway(-L, -1);
  if (!head) gangway(L, 1);
  else {
    // Bulkhead between the saloon and the cab.
    b.shape(I.wall, SALOON, 0.05, 0, 0, 7.72);
    b.box(I.trim, 0, 0.98, 7.71, 0.78, 1.92, 0.03, { bevel: 0.01 });
    b.box(I.ceil, 0, 0.98, 7.695, 0.7, 1.84, 0.02);
    b.box(steel(), 0.27, 1.0, 7.67, 0.03, 0.16, 0.05, { bevel: 0.01 });
    stick(P.cab, 0, 1.5, 7.682, Math.PI); for (const s of [-1, 1]) { b.box(I.trim, s * 0.82, 1.48, 7.716, 0.63, 0.45, 0.008); stick(P.map, s * 0.82, 1.48, 7.71, Math.PI); }
    b.box(I.trim, 0, 2.13, 7.705, 0.96, 0.15, 0.03, { bevel: 0.008 }); b.card(look.ticker, 0, 2.13, 7.688, 0.9, 0.1125, undefined, { ry: Math.PI });
    stick(P.plate, 0.82, 1.78, 7.712, Math.PI); stick(P.camera, -0.82, 1.82, 7.712, Math.PI);
    // Cab: desk with three screens, the chair and a dark lining.
    const desk = M(null, 0x20262b, { rough: 0.6 }), chair = M('fabric', 0x2b333b, { rough: 0.95 }), D = DRIVER;
    b.box(dark, 0, 1.17, 7.785, 2.46, 2.34, 0.02); b.floor(M('lino', 0x3a3f44, { rough: 0.8 }), -WALL, CAB, WALL, L + 0.6, 0.002);
    for (const s of [1, -1] as const) side(s, dark, [[WALL, WIN1], [1.2, 2.13], [1.0, 2.3], [0, 2.35]], CAB, L + 0.1, true);
    b.span(desk, -1.12, 0, L + 0.02, 1.12, 0.76, L + 0.5); b.box(desk, 0, 0.8, L + 0.05, 2.2, 0.05, 0.62, { rx: 0.2, bevel: 0.015 }); b.span(desk, -1.0, 0.76, L + 0.28, 1.0, 0.98, L + 0.46);
    P.desk.forEach((p, i) => { const x = D.x + (1 - i) * 0.36; b.box(desk, x, 0.985, L + 0.2, 0.33, 0.23, 0.03, { rx: 0.35, bevel: 0.01 }); b.card(P.glow, x, 0.982, L + 0.18, 0.3, 0.2, p.uv, { ry: Math.PI, rx: -0.35 }); });
    b.cyl(blackMat(), D.x - 0.42, 0.9, L - 0.1, 0.018, 0.024, 0.14, 10); b.sphere(M(null, 0xc8261d, { rough: 0.3 }), D.x - 0.42, 0.99, L - 0.1, 0.035, 12);
    b.box(chair, D.x, D.seat - 0.09, D.z, 0.5, 0.1, 0.48, { bevel: 0.03 }); b.box(chair, D.x, D.seat + 0.3, D.z - 0.27, 0.46, 0.7, 0.1, { bevel: 0.04, rx: -0.12 }); b.box(chair, D.x, D.seat + 0.78, D.z - 0.33, 0.26, 0.18, 0.08, { bevel: 0.03, rx: -0.12 }); b.cyl(blackMat(), D.x, 0.22, D.z, 0.05, 0.16, 0.44, 14);
    // Nose: one painted surface with a windscreen, its dark inner side and the display of the route.
    const shell = noseShell(); b.geo(P.nose, shell, null, 'keep'); b.geo(P.shell, shell, null, 'keep'); shell.dispose();
    const y0 = 2.285, y1 = 2.445, r0 = noseZ(0.4, y0) + 0.012, r1 = noseZ(0.4, y1) + 0.012;
    b.quad(look.route, [-0.5, y0, r0], [0.5, y0, r0], [0.5, y1, r1], [-0.5, y1, r1], 'unit');
    b.box(under, 0, -0.42, L + NOSE, 0.36, 0.26, 0.42, { bevel: 0.04 }); b.box(steel(), 0, -0.42, L + NOSE + 0.22, 0.22, 0.18, 0.04, { bevel: 0.02 }); b.span(under, -1.15, -0.5, L - 0.1, 1.15, -0.3, L + 0.7);
  }
  b.build(g);
  g.traverse((o) => { o.userData.shared = true; });
  return g;
}

/** Lamps on the nose: white in front, red at the rear. */
export function buildLights(front: boolean): THREE.Group {
  const g = new THREE.Group(), b = new Builder(), m = front ? lamp(0xf4f8ff, 9) : lamp(0xff2214, 4);
  for (const s of [-1, 1]) {
    // A thin line around the corner of the mask, two round headlights below it.
    const bar: P2[] = [[0.62, 0.86], [1.02, 0.86], [1.17, 0.98], [1.22, 1.42]]; onNose(b, m, s > 0 ? bar : bar.map(([x, y]): P2 => [-x, y]).reverse(), 0.03);
    for (const x of [0.75, 0.93]) { const y = 0.655 + (x - 0.84) * 0.12; b.cyl(front ? m : M(null, 0xb9c2c8, { rough: 0.1, metal: 0.6, env: 1.8 }), s * x, y, noseZ(x, y) + 0.004, 0.052, 0.052, 0.02, 20, { rx: Math.PI / 2 }); }
  }
  b.build(g);
  g.traverse((o) => { o.userData.shared = true; });
  return g;
}

/** Sliding leaf, symmetric so that one geometry serves both halves. Origin: bottom centre. */
export function buildLeaf(line: LineId): THREE.Mesh[] {
  const b = new Builder(), g = new THREE.Group(), w = DOOR_HALF - 0.004, h = WIN1 - 0.02;
  const paint = M(null, LINES[line].color, { rough: 0.35, metal: 0.1, glow: 0.06 });
  b.span(paint, -0.018, 0.01, -w / 2, 0.018, 0.72, w / 2);
  b.span(paint, -0.018, h - 0.16, -w / 2, 0.018, h, w / 2);
  for (const s of [-1, 1]) {
    b.span(paint, -0.018, 0.72, s * (w / 2 - 0.1), 0.018, h - 0.16, s * (w / 2 - 0.012));
    b.span(blackMat(), -0.02, 0.01, s * (w / 2 - 0.014), 0.02, h, s * (w / 2));
  }
  b.span(rubber(), -0.021, 0.7, -w / 2 + 0.09, 0.021, 0.73, w / 2 - 0.09); b.span(rubber(), -0.021, h - 0.17, -w / 2 + 0.09, 0.021, h - 0.14, w / 2 - 0.09);
  b.span(glass(0xa9bcc4, 0.2), -0.006, 0.72, -w / 2 + 0.1, 0.006, h - 0.16, w / 2 - 0.1);
  const L = livery(line); for (const s of [-1, 1]) b.card(L.print, s * 0.009, 1.52, 0, L.lean.w, L.lean.h, L.lean.uv, { ry: (s * Math.PI) / 2 });
  return b.build(g);
}
