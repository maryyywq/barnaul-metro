/** Endless tunnel: identical 12 m segments that follow the viewer, so a ride can jump by whole segments unnoticed. */
import * as THREE from 'three';
import { Builder } from '../gfx/Builder';
import { M, lamp, darkSteel, rubber } from '../gfx/materials';
import { glowTexture } from '../gfx/textures';
import { HALF, TUNNEL_R, TUNNEL_Y } from './parts';
import { trackBed, tunnelOutline } from './Hall';

export const SEG = 12;
const REACH = 14;

export class Tunnels {
  readonly group = new THREE.Group();
  private parts: THREE.InstancedMesh[] = [];
  private lines: { x: number; side: 1 | -1 }[] = [];
  private center = NaN;
  private hole = true;
  private shade: { m: THREE.MeshStandardMaterial; c: THREE.Color }[] = [];
  private k = 1;

  constructor() {
    const b = new Builder(), g = new THREE.Group();
    const lining = M('concrete', 0x6a6c6c, { rough: 0.92, bump: 1.3 }), ribM = M('concrete', 0x55585a, { rough: 0.92 });
    const o = tunnelOutline(0).reverse();
    b.sweep(lining, o, 0, SEG, { smooth: true, segs: 2 });
    for (let z = 0.6; z < SEG; z += 1.2) {
      // Tubing rings.
      const inner = o.map(([x, y]): [number, number] => [x * 0.968, TUNNEL_Y + (y - TUNNEL_Y) * 0.968]);
      b.sweep(ribM, inner, z - 0.08, z + 0.08, { smooth: true });
      for (let i = 0; i < o.length - 1; i++) for (const e of [1, -1]) {
        const zz = z + e * 0.08, a = inner[i], c = inner[i + 1], d = o[i + 1], f = o[i];
        if (e > 0) b.quad(ribM, [a[0], a[1], zz], [c[0], c[1], zz], [d[0], d[1], zz], [f[0], f[1], zz]); else b.quad(ribM, [c[0], c[1], zz], [a[0], a[1], zz], [f[0], f[1], zz], [d[0], d[1], zz]);
      }
    }
    trackBed(b, 0, 0, SEG, 1);
    // Cables on brackets on both sides, a walkway, one lamp and one distance plate per segment.
    for (const [y, r] of [[0.62, 0.03], [0.73, 0.04], [0.85, 0.028], [1.62, 0.035], [1.72, 0.024]] as const) { const x = Math.sqrt(Math.max(0, (TUNNEL_R - 0.13) ** 2 - (y - TUNNEL_Y) ** 2)); b.tube(rubber(), [x, y, 0], [x, y, SEG], r, 7); }
    for (let z = 1; z < SEG; z += 2) { b.box(darkSteel(), TUNNEL_R - 0.09, 0.74, z, 0.05, 0.42, 0.05); b.box(darkSteel(), TUNNEL_R - 0.24, 1.68, z, 0.05, 0.24, 0.05, { rz: 0.35 }); }
    b.box(M(null, 0xe9ecec, { rough: 0.5 }), TUNNEL_R - 0.12, 1.22, 4.4, 0.02, 0.24, 0.42, { bevel: 0.005 }); b.box(M(null, 0x1b2024, { rough: 0.6 }), TUNNEL_R - 0.133, 1.22, 4.4, 0.006, 0.12, 0.3);
    b.box(M('metal', 0x5d666b, { rough: 0.6, metal: 0.5 }), TUNNEL_R - 0.17, 1.15, 9.4, 0.16, 0.5, 0.36, { bevel: 0.02 }); b.box(M(null, 0xc8261d, { rough: 0.5 }), TUNNEL_R - 0.255, 1.27, 9.4, 0.01, 0.1, 0.16);
    for (const [y, r] of [[1.0, 0.035], [1.12, 0.028], [1.24, 0.04], [1.4, 0.03]] as const) b.tube(rubber(), [-TUNNEL_R + 0.12, y, 0], [-TUNNEL_R + 0.12, y, SEG], r, 7);
    for (let z = 1; z < SEG; z += 2) b.box(darkSteel(), -TUNNEL_R + 0.12, 1.2, z, 0.05, 0.6, 0.05);
    b.span(M('concrete', 0x606363, { rough: 0.95 }), -TUNNEL_R + 0.25, -1.5, 0, -1.56, -0.62, SEG);
    b.box(darkSteel(), -1.92, 2.12, 6, 0.14, 0.16, 0.62, { rz: 0.75 }); b.box(lamp(0xffd9a0, 7), -1.86, 2.06, 6, 0.08, 0.08, 0.54, { rz: 0.75 });
    b.box(lamp(0x3c7dff, 3), 1.98, 1.85, 0.6, 0.05, 0.12, 0.12);
    const meshes = b.build(g);
    // Pool of lamplight on the lining.
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 6).rotateX(Math.PI / 2).rotateZ(-0.86).translate(-1.7, 1.95, 6),
      new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(0.5, 0.33, 0.17), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, depthTest: true }));
    meshes.push(halo);
    for (const m of meshes) {
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat.isMeshStandardMaterial && mat.map) this.shade.push({ m: mat, c: mat.color.clone() });
      const im = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, REACH * 2 * 4);
      im.frustumCulled = false; im.matrixAutoUpdate = false; im.renderOrder = m === halo ? 3 : 0;
      this.parts.push(im); this.group.add(im);
    }
  }

  /** Darker lining for a ride, when the bright saloon light would otherwise wash it out. */
  dim(k: number) {
    this.k += (k - this.k) * 0.06;
    for (const s of this.shade) s.m.color.copy(s.c).multiplyScalar(this.k);
  }

  /** Track centres in world space. side is the direction of the track wall. */
  setTracks(xs: { x: number; side: 1 | -1 }[], hole: boolean) { this.lines = xs; this.hole = hole; this.center = NaN; }

  follow(z: number) {
    const c = Math.round((z - HALF) / SEG);
    if (c === this.center) return;
    this.center = c;
    const m = new THREE.Matrix4(); let n = 0;
    for (const l of this.lines) for (let i = -REACH; i < REACH; i++) {
      const z0 = HALF + (c + i) * SEG;
      if (this.hole && z0 + SEG > -HALF + 0.1 && z0 < HALF - 0.1) continue;
      // The inner side keeps the cables, the contact rail stays by the wall.
      m.makeRotationY(l.side > 0 ? 0 : Math.PI).setPosition(l.x, 0, l.side > 0 ? z0 : z0 + SEG);
      for (const p of this.parts) p.setMatrixAt(n, m);
      n++;
    }
    for (const p of this.parts) { p.count = n; p.instanceMatrix.needsUpdate = true; }
  }
}
