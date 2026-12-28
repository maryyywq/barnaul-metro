/** Geometry accumulator: batches primitives by material and emits one mesh per material. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export type P2 = [number, number];
type V3 = [number, number, number];

class Bucket {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = [];
}

const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), tmpM = new THREE.Matrix4();
const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
const geoCache = new Map<string, THREE.BufferGeometry>();
const cached = (k: string, f: () => THREE.BufferGeometry) => {
  let g = geoCache.get(k);
  if (!g) geoCache.set(k, (g = f()));
  return g;
};

export interface Opt {
  /** Rotation around the vertical axis. */
  ry?: number; rx?: number; rz?: number;
  /** Edge rounding, metres. */
  bevel?: number;
  /** Vertex shading: [bottom, top]. */
  grad?: [number, number];
  /** Overall vertex brightness multiplier. */
  tint?: number;
}

/** How many times a texture goes round a part; thick parts get a whole number, so that no seam is left. */
const around = (R: number, tile: number) => { const k = (2 * Math.PI * R) / tile; return k < 0.8 ? k : Math.round(k); };

export class Builder {
  private buckets = new Map<THREE.Material, Bucket>();
  private stack: THREE.Matrix4[] = [];
  private m = new THREE.Matrix4();

  private bucket(mat: THREE.Material) {
    let b = this.buckets.get(mat);
    if (!b) this.buckets.set(mat, (b = new Bucket()));
    return b;
  }

  /** Local coordinate system for the duration of fn. */
  at(x: number, y: number, z: number, ry: number, fn: () => void, sx = 1) {
    this.stack.push(this.m.clone());
    this.m.multiply(tmpM.makeRotationY(ry).setPosition(x, y, z));
    if (sx !== 1) this.m.scale(e1.set(sx, sx, sx));
    fn();
    this.m = this.stack.pop()!;
  }

  /** Arbitrary geometry. "world" maps UVs in metres along the dominant axis. */
  /** uvMode as a number is the radius of a turned part: its texture goes round it instead of being projected from the sides. */
  geo(mat: THREE.Material, g: THREE.BufferGeometry, mx: THREE.Matrix4 | null, uvMode: 'world' | 'keep' | number = 'world', o: Opt = {}) {
    const b = this.bucket(mat), base = b.pos.length / 3;
    const p = g.attributes.position, no = g.attributes.normal, uv = g.attributes.uv;
    const full = mx ? this.m.clone().multiply(mx) : this.m;
    nm.getNormalMatrix(full);
    const flip = full.determinant() < 0;
    const tile = (mat.userData.tile as number) || 1, turns = typeof uvMode === 'number' ? around(uvMode, tile) : 0, lift = mx && mx.elements[5] > 0.9999 ? mx.elements[13] : 0;
    let y0 = 0, y1 = 1;
    if (o.grad) { g.computeBoundingBox(); y0 = g.boundingBox!.min.y; y1 = g.boundingBox!.max.y; }
    for (let i = 0; i < p.count; i++) {
      const ly = p.getY(i);
      v.fromBufferAttribute(p as THREE.BufferAttribute, i);
      n.fromBufferAttribute(no as THREE.BufferAttribute, i);
      if (turns && Math.abs(n.y) < 0.75) b.uv.push(uv.getX(i) * turns, (v.y + lift) / tile);
      else if (uvMode !== 'keep') {
        // Pick the projection after rotation, or turned walls would smear the texture.
        const wx = mx ? e1.copy(v).applyMatrix4(mx) : v, wn = mx ? e2.copy(n).transformDirection(mx) : n;
        const ax = Math.abs(wn.x), ay = Math.abs(wn.y), az = Math.abs(wn.z);
        if (ay >= ax && ay >= az) b.uv.push(wx.x / tile, -wx.z / tile);
        else if (ax >= az) b.uv.push((wn.x > 0 ? -wx.z : wx.z) / tile, wx.y / tile);
        else b.uv.push((wn.z > 0 ? wx.x : -wx.x) / tile, wx.y / tile);
      } else b.uv.push(uv.getX(i), uv.getY(i));
      v.applyMatrix4(full); n.applyMatrix3(nm).normalize();
      b.pos.push(v.x, v.y, v.z); b.nor.push(n.x, n.y, n.z);
      let c = o.tint ?? 1;
      if (o.grad) c *= o.grad[0] + (o.grad[1] - o.grad[0]) * ((ly - y0) / (y1 - y0 || 1));
      b.col.push(c, c, c);
    }
    const ix = g.index;
    const cnt = ix ? ix.count : p.count;
    for (let i = 0; i < cnt; i += 3) {
      const a = ix ? ix.getX(i) : i, c = ix ? ix.getX(i + 1) : i + 1, d = ix ? ix.getX(i + 2) : i + 2;
      if (flip) b.idx.push(base + a, base + d, base + c); else b.idx.push(base + a, base + c, base + d);
    }
  }

  private mx(x: number, y: number, z: number, o: Opt) {
    const m = new THREE.Matrix4();
    if (o.rx || o.ry || o.rz) m.makeRotationFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ'));
    return m.setPosition(x, y, z);
  }

  /** Box by centre and size. */
  box(mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, o: Opt = {}) {
    const bv = Math.min(o.bevel ?? 0, sx * 0.49, sy * 0.49, sz * 0.49);
    const g = bv > 0
      ? cached(`r${sx.toFixed(3)},${sy.toFixed(3)},${sz.toFixed(3)},${bv.toFixed(3)}`, () => new RoundedBoxGeometry(sx, sy, sz, bv > 0.035 ? 2 : 1, bv))
      : cached(`b${sx.toFixed(3)},${sy.toFixed(3)},${sz.toFixed(3)}`, () => new THREE.BoxGeometry(sx, sy, sz));
    this.geo(mat, g, this.mx(x, y, z, o), 'world', o);
  }
  /** Box by bounds. */
  span(mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, o: Opt = {}) {
    this.box(mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), o);
  }
  cyl(mat: THREE.Material, x: number, y: number, z: number, r0: number, r1: number, h: number, seg = 16, o: Opt = {}) {
    this.geo(mat, cached(`c${r0},${r1},${h.toFixed(3)},${seg}`, () => new THREE.CylinderGeometry(r1, r0, h, seg)), this.mx(x, y, z, o), Math.max(r0, r1), o);
  }
  /** Picture facing +z that shows a part of the texture: left, bottom, right, top. */
  card(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, [u0, v0, u1, v1]: [number, number, number, number] = [0, 0, 1, 1], o: Opt = {}) {
    const g = cached(`p${w.toFixed(3)},${h.toFixed(3)},${u0},${v0},${u1},${v1}`, () => { const q = new THREE.PlaneGeometry(w, h), t = q.getAttribute('uv'); for (let i = 0; i < 4; i++) t.setXY(i, t.getX(i) ? u1 : u0, t.getY(i) ? v1 : v0); return q; }); this.geo(mat, g, this.mx(x, y, z, o), 'keep', o);
  }
  /** Tube between two points. */
  tube(mat: THREE.Material, a: V3, b: V3, r: number, seg = 8) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, L, 1));
    this.geo(mat, cached(`t${r},${seg}`, () => new THREE.CylinderGeometry(r, r, 1, seg)), m, 'keep');
  }
  sphere(mat: THREE.Material, x: number, y: number, z: number, r: number, seg = 16, sy = 1, o: Opt = {}) {
    const m = this.mx(x, y, z, o).scale(new THREE.Vector3(r, r * sy, r));
    this.geo(mat, cached(`s${seg}`, () => new THREE.SphereGeometry(1, seg, Math.max(6, seg >> 1))), m, 'world', o);
  }
  torus(mat: THREE.Material, x: number, y: number, z: number, R: number, r: number, seg = 32, o: Opt = {}, arc = Math.PI * 2) {
    this.geo(mat, cached(`o${R},${r},${seg},${arc}`, () => new THREE.TorusGeometry(R, r, 8, seg, arc)), this.mx(x, y, z, o), 'world', o);
  }
  lathe(mat: THREE.Material, x: number, y: number, z: number, pts: P2[], seg = 20, o: Opt = {}) {
    const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), uv = g.attributes.uv, tile = (mat.userData.tile as number) || 1, k = around(Math.max(...pts.map((p) => p[0])), tile), run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / tile);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, run[Math.round(uv.getY(i) * (pts.length - 1))]);
    this.geo(mat, g, this.mx(x, y, z, o), 'keep', o);
    g.dispose();
  }
  /** Flat shape with thickness: outline in XY, extruded along Z. */
  shape(mat: THREE.Material, pts: P2[], depth: number, x: number, y: number, z: number, o: Opt = {}, holes: P2[][] = []) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel, bevelThickness: o.bevel, bevelSegments: 1, steps: 1 });
    this.geo(mat, g, this.mx(x, y, z, o), 'world', o);
    g.dispose();
  }

  /** Quad: a,b,c,d counter-clockwise as seen by the viewer. UVs in metres, [0..1] or a part of the texture: left, bottom, right, top. */
  quad(mat: THREE.Material, a: V3, b: V3, c: V3, d: V3, uvMode: 'meters' | 'unit' | [number, number, number, number] = 'meters', tint: number | [number, number, number, number] = 1) {
    const k = this.bucket(mat), base = k.pos.length / 3;
    const tile = (mat.userData.tile as number) || 1;
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); e2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    const lu = e1.length() / tile, lv = e2.length() / tile;
    nm.getNormalMatrix(this.m);
    n.crossVectors(e1, e2).applyMatrix3(nm).normalize();
    const [u0, v0, u1, v1] = uvMode === 'unit' ? [0, 0, 1, 1] : uvMode === 'meters' ? [0, 0, lu, lv] : uvMode, uv = [u0, v0, u1, v0, u1, v1, u0, v1];
    [a, b, c, d].forEach((p, i) => {
      v.set(...p).applyMatrix4(this.m);
      k.pos.push(v.x, v.y, v.z); k.nor.push(n.x, n.y, n.z);
      const t = typeof tint === 'number' ? tint : tint[i];
      k.col.push(t, t, t);
    });
    k.uv.push(...uv);
    k.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  /** Upright wall from p to q (x, z), seen with p on the left; UVs are given in metres of texture. */
  wall(mat: THREE.Material, p: P2, q: P2, y0: number, y1: number, u0: number, u1: number, v0: number, v1: number) {
    const k = this.bucket(mat), base = k.pos.length / 3, tile = (mat.userData.tile as number) || 1;
    n.set(p[1] - q[1], 0, q[0] - p[0]).normalize().transformDirection(this.m);
    for (const [a, y, uu, vv] of [[p, y0, u0, v0], [q, y0, u1, v0], [q, y1, u1, v1], [p, y1, u0, v1]] as const) {
      v.set(a[0], y, a[1]).applyMatrix4(this.m); k.pos.push(v.x, v.y, v.z); k.nor.push(n.x, n.y, n.z); k.uv.push(uu / tile, vv / tile); k.col.push(1, 1, 1);
    }
    k.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  /** Flat polygon facing up, given as (x, z) points in either order. */
  poly(mat: THREE.Material, pts: P2[], y: number, tint = 1) {
    const k = this.bucket(mat), base = k.pos.length / 3, tile = (mat.userData.tile as number) || 1;
    n.set(0, 1, 0).transformDirection(this.m);
    for (const [x, z] of pts) { v.set(x, y, z).applyMatrix4(this.m); k.pos.push(v.x, v.y, v.z); k.nor.push(n.x, n.y, n.z); k.uv.push(x / tile, -z / tile); k.col.push(tint, tint, tint); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const [A, B, C] = [pts[a], pts[b], pts[c]], up = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) < 0;
      k.idx.push(base + a, base + (up ? b : c), base + (up ? c : b));
    }
  }
  /** Flat strip of constant width along a line of (x, z) points. The texture follows the map, so that crossing strips match. */
  ribbon(mat: THREE.Material, pts: P2[], w: number, y: number) {
    // Map data repeats a point here and there; a zero-length step has no direction.
    pts = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.01); if (pts.length < 2) return;
    const k = this.bucket(mat), tile = (mat.userData.tile as number) || 1, base = k.pos.length / 3;
    n.set(0, 1, 0).transformDirection(this.m);
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]), l2 = Math.hypot(c[0] - p[0], c[1] - p[1]);
      const d1 = l1 ? [(p[0] - a[0]) / l1, (p[1] - a[1]) / l1] : [(c[0] - p[0]) / l2, (c[1] - p[1]) / l2], d2 = l2 ? [(c[0] - p[0]) / l2, (c[1] - p[1]) / l2] : d1;
      let tx = d1[0] + d2[0], tz = d1[1] + d2[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      // Mitre, limited on sharp bends.
      const m = Math.min(1.6, 1 / Math.max(0.3, tx * d1[0] + tz * d1[1])) * (w / 2);
      for (const s of [-1, 1]) { const x = p[0] - tz * m * s, z = p[1] + tx * m * s; v.set(x, y, z).applyMatrix4(this.m); k.pos.push(v.x, v.y, v.z); k.nor.push(n.x, n.y, n.z); k.uv.push(v.x / tile, -v.z / tile); k.col.push(1, 1, 1); }
    });
    for (let i = 0; i < pts.length - 1; i++) { const q = base + i * 2; k.idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  }
  /** Horizontal rectangle facing up (or down), UVs in world metres. */
  floor(mat: THREE.Material, x0: number, z0: number, x1: number, z1: number, y: number, down = false, tint = 1) {
    const k = this.bucket(mat), base = k.pos.length / 3, tile = (mat.userData.tile as number) || 1;
    const c: P2[] = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
    n.set(0, down ? -1 : 1, 0).transformDirection(this.m);
    for (const [x, z] of c) {
      v.set(x, y, z).applyMatrix4(this.m);
      k.pos.push(v.x, v.y, v.z); k.nor.push(n.x, n.y, n.z); k.uv.push(x / tile, -z / tile); k.col.push(tint, tint, tint);
    }
    if (down) k.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    else k.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /**
   * Sweep a profile along Z. Walking up the left wall, right across the ceiling and down the right
   * wall yields inward normals; flip turns them outward. shade darkens vertices by point index.
   */
  sweep(mat: THREE.Material, pts: P2[], z0: number, z1: number, o: { flip?: boolean; smooth?: boolean; segs?: number; shade?: (i: number, z: number) => number; pts1?: P2[] } = {}) {
    const k = this.bucket(mat), tile = (mat.userData.tile as number) || 1;
    const sgn = o.flip ? -1 : 1, segs = o.segs ?? 1, end = o.pts1 ?? pts;
    nm.getNormalMatrix(this.m);
    const N: P2[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1;
      N.push([dy / l, -dx / l]);
    }
    let arc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let na = N[i], nb = N[i];
      if (o.smooth) {
        const avg = (p: P2 | undefined, q: P2): P2 => {
          if (!p || p[0] * q[0] + p[1] * q[1] < 0.6) return q;
          const x = p[0] + q[0], y = p[1] + q[1], l = Math.hypot(x, y) || 1;
          return [x / l, y / l];
        };
        na = avg(N[i - 1], N[i]); nb = avg(N[i + 1], N[i]);
      }
      const base = k.pos.length / 3;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs, z = z0 + (z1 - z0) * t;
        const push = (q: P2, q1: P2, nn: P2, al: number, pi: number) => {
          v.set(q[0] + (q1[0] - q[0]) * t, q[1] + (q1[1] - q[1]) * t, z).applyMatrix4(this.m);
          n.set(nn[0] * sgn, nn[1] * sgn, 0).applyMatrix3(nm).normalize();
          k.pos.push(v.x, v.y, v.z); k.nor.push(n.x, n.y, n.z); k.uv.push(z / tile, al / tile);
          const c = o.shade ? o.shade(pi, z) : 1;
          k.col.push(c, c, c);
        };
        push(a, end[i], na, arc, i); push(b, end[i + 1], nb, arc + len, i + 1);
      }
      for (let s = 0; s < segs; s++) {
        const q = base + s * 2;
        // front face matches the (dy, -dx) normal
        if (sgn > 0) k.idx.push(q, q + 1, q + 3, q, q + 3, q + 2); else k.idx.push(q, q + 3, q + 1, q, q + 2, q + 3);
      }
      arc += len;
    }
  }

  /** Emit the finished meshes into a group. */
  build(group: THREE.Object3D, o: { cast?: boolean; receive?: boolean; layer?: number } = {}) {
    const out: THREE.Mesh[] = [];
    for (const [mat, b] of this.buckets) {
      if (!b.idx.length) continue;
      // The winter ground reads other things from the colour; plain snow has none of them.
      if (mat.userData.bare) b.col.fill(0);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = (o.cast ?? false) && !mat.transparent;
      mesh.receiveShadow = o.receive ?? false;
      mesh.matrixAutoUpdate = false;
      if (mat.userData.order) mesh.renderOrder = mat.userData.order;
      group.add(mesh);
      out.push(mesh);
    }
    this.buckets.clear();
    return out;
  }
}

/** Elliptic arc from (x0,y0) to (x1,y0) peaking at top, left to right. */
export function archPts(x0: number, x1: number, y0: number, top: number, seg: number): P2[] {
  const c = (x0 + x1) / 2, r = (x1 - x0) / 2, out: P2[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI * (1 - i / seg);
    out.push([c + Math.cos(a) * r, y0 + Math.sin(a) * (top - y0)]);
  }
  return out;
}

export function disposeGroup(g: THREE.Object3D) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !m.userData.shared) {
      m.geometry.dispose();
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat?.userData?.own) { mat.map?.dispose(); mat.dispose(); }
    }
    if ((o as THREE.Points).isPoints) { (o as THREE.Points).geometry.dispose(); ((o as THREE.Points).material as THREE.Material).dispose(); }
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
  g.removeFromParent();
}
