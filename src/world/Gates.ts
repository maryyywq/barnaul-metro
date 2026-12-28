/** Turnstile line: four entry and four exit gates with glass flaps and a small status display. */
import * as THREE from 'three';
import { Builder } from '../gfx/Builder';
import { M, lamp, steel, glass, rubber } from '../gfx/materials';
import { canvas, canvasTexture } from '../gfx/textures';
import { TEXT } from '../gfx/signs';
import type { Box, World } from '../core/Physics';
import { RISE, type Layout } from './layout';
import { FARE } from '../data/network';

type Face = 'ready' | 'go' | 'deny' | 'closed';

const faces = new Map<Face, THREE.MeshBasicMaterial>();
function face(f: Face) {
  let m = faces.get(f);
  if (m) return m;
  const [c, g] = canvas(128, 128), col = { ready: '#1f6fd1', go: '#1f9d55', deny: '#cf2f24', closed: '#cf2f24' }[f];
  g.fillStyle = col; g.fillRect(0, 0, 128, 128); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 13; g.lineCap = g.lineJoin = 'round'; g.beginPath();
  if (f === 'ready') { g.strokeRect(34, 30, 60, 40); g.font = `700 21px ${TEXT}`; g.textAlign = 'center'; g.fillText(`${FARE} ₽`, 64, 106); } else if (f === 'go') { g.moveTo(64, 98); g.lineTo(64, 32); g.moveTo(36, 58); g.lineTo(64, 30); g.lineTo(92, 58); g.stroke(); } else { g.moveTo(38, 38); g.lineTo(90, 90); g.moveTo(90, 38); g.lineTo(38, 90); g.stroke(); }
  m = new THREE.MeshBasicMaterial({ map: canvasTexture(c), color: new THREE.Color(1.6, 1.6, 1.6) });
  faces.set(f, m);
  return m;
}

export class Gate {
  open = 0; timer = 0; denied = 0;
  wings: THREE.Object3D[] = [];
  screens: THREE.Mesh[] = [];
  constructor(readonly x: number, readonly kind: 'in' | 'out', readonly box: Box) {}
  /** Let one person through. */
  admit(sec = 5) { this.timer = Math.max(this.timer, sec); this.denied = 0; }
  deny() { this.denied = 1.6; }
  get passable() { return this.open > 0.5; }
}

export class Gates {
  readonly list: Gate[] = [];

  constructor(group: THREE.Group, b: Builder, world: World, layout: Layout) {
    const xs = Array.from({ length: layout.gates }, (_, i) => 2.85 + i * 0.95), end = xs[xs.length - 1] + 0.6, X = layout.half;
    const y = RISE, z = layout.gateZ, body = M('metal', 0xd4d8db, { rough: 0.35, metal: 0.8 }), dark = M(null, 0x1c2126, { rough: 0.35 });
    const cab = (x: number) => {
      b.box(body, x, y + 0.5, z, 0.26, 0.96, 1.7, { bevel: 0.03 }); b.box(dark, x, y + 1.0, z, 0.27, 0.05, 1.72, { bevel: 0.02 });
      world.box(x - 0.13, y, z - 0.85, x + 0.13, y + 1.05, z + 0.85);
    };
    const wingB = new Builder(), wg = new THREE.Group();
    wingB.box(glass(0xd8eef2, 0.32), 0.15, 0.66, 0, 0.29, 0.86, 0.014); wingB.box(lamp(0xff5a48, 1.2), 0.15, 1.1, 0, 0.29, 0.02, 0.018); wingB.box(rubber(), 0.295, 0.66, 0, 0.012, 0.86, 0.02);
    const wing = wingB.build(wg);
    for (const [list, kind] of [[xs.map((q) => -q).reverse(), 'in'], [xs, 'out']] as const) {
      cab(list[0] - 0.475); for (const x of list) cab(x + 0.475);
      for (const x of list) {
        const g = new Gate(x, kind, world.box(x - 0.36, y, z - 0.08, x + 0.36, y + 1.2, z + 0.08));
        for (const s of [-1, 1]) {
          const o = new THREE.Group(); for (const m of wing) o.add(new THREE.Mesh(m.geometry, m.material));
          o.position.set(x + s * 0.345, y, z); o.rotation.y = s > 0 ? Math.PI : 0; group.add(o); g.wings.push(o);
        }
        // Reader on the right-hand cabinet as seen by the passenger (+z travel puts the right hand at -x).
        const e = kind === 'in' ? -1 : 1, rx = x + (kind === 'in' ? -0.475 : 0.475);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2).rotateX(-Math.PI / 2), face(kind === 'in' ? 'ready' : 'go'));
        scr.position.set(rx, y + 1.028, z + e * 0.62); if (kind === 'in') scr.rotation.y = Math.PI; group.add(scr); g.screens.push(scr);
        b.cyl(M(null, 0xf0c22c, { rough: 0.4, glow: 0.3 }), rx, y + 1.03, z + e * 0.36, 0.085, 0.085, 0.015, 24); b.torus(lamp(0xffffff, 1.6), rx, y + 1.036, z + e * 0.36, 0.088, 0.006, 28, { rx: Math.PI / 2 });
        for (const q of [-1, 1]) {
          // Arrow or cross at each end of the cabinet.
          const f = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), face((q < 0) === (kind === 'in') ? 'go' : 'closed'));
          f.position.set(rx, y + 0.72, z + q * 0.856); if (q < 0) f.rotation.y = Math.PI; group.add(f);
        }
        this.list.push(g);
      }
    }
    // Glass fences to the walls and around the attendant's booth.
    for (const [x0, x1] of [[-X, -end], [end, X], [-2.25, -1.5], [1.5, 2.25]]) {
      b.span(glass(0xcfe3e6, 0.2), x0, y + 0.12, z - 0.012, x1, y + 1.25, z + 0.012); b.span(steel(), x0, y + 1.25, z - 0.03, x1, y + 1.3, z + 0.03); b.span(steel(), x0, y, z - 0.03, x1, y + 0.1, z + 0.03);
      const n = Math.max(1, Math.round((x1 - x0) / 1.6)); for (let i = 0; i <= n; i++) b.box(steel(), x0 + ((x1 - x0) * i) / n, y + 0.63, z, 0.045, 1.26, 0.06);
      world.box(x0, y, z - 0.1, x1, y + 1.6, z + 0.1);
    }
  }

  update(dt: number) {
    for (const g of this.list) {
      g.timer = Math.max(0, g.timer - dt); g.denied = Math.max(0, g.denied - dt);
      const want = g.timer > 0 ? 1 : 0;
      g.open += Math.sign(want - g.open) * Math.min(Math.abs(want - g.open), dt * 4);
      g.box.on = g.open < 0.5;
      g.wings.forEach((w, i) => { w.rotation.y = (i ? Math.PI : 0) + (i ? 1 : -1) * g.open * 1.45 * (g.kind === 'in' ? 1 : -1); });
      if (g.kind === 'in') g.screens[0].material = face(g.denied > 0 ? 'deny' : g.timer > 0 ? 'go' : 'ready');
    }
  }
}
