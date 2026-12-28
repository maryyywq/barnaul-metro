/** A four-car train: model, doors, colliders, seats and on-board displays. */
import * as THREE from 'three';
import { buildCar, buildLeaf, buildLights, CAR_HALF, CAR_PITCH, CARS, DOOR_HALF, DOOR_Z, DRIVER, NOSE, SEATS, STANDS } from './CarModel';
import { canvas, canvasTexture } from '../gfx/textures';
import { DISPLAY, TEXT, fit } from '../gfx/signs';
import { LINES, STATIONS, terminus, type Dir, type LineId, type StationId } from '../data/network';
import type { Box } from '../core/Physics';
import type { Person } from '../people/Crowd';

export const TRACK_X = 7.5;
export const TRAIN_HALF = (CARS * CAR_PITCH) / 2;

/** hold: what a standing passenger can grab; pz is the pole's place along the train. */
export interface Slot { x: number; z: number; ry: number; sit: boolean; hold?: 'strap' | 'pole'; pz?: number; who: Person | 'player' | null }

export class Train {
  readonly group = new THREE.Group();
  /** Offset along the track from the stopping point, m. */
  z = 0;
  speed = 0;
  /** 0 closed, 1 open. */
  door = 0;
  doorTarget = 0;
  /** The train is on this track right now. group.visible only says whether it is worth drawing. */
  present = false;
  /** Origin of the track in world space. */
  ox = 0; oy = 0; oz = 0;
  readonly slots: Slot[] = [];
  /** Chair in the front cab. */
  readonly cab: Slot = { x: DRIVER.x, z: ((CARS - 1) / 2) * CAR_PITCH + DRIVER.z, ry: 0, sit: true, who: null };
  readonly boxes: Box[] = [];
  private doorBoxes: { b: Box; z: number }[] = [];
  private leaves: THREE.InstancedMesh[] = [];
  private screen: { g: CanvasRenderingContext2D; t: THREE.CanvasTexture; W: number; H: number };
  private route: { g: CanvasRenderingContext2D; t: THREE.CanvasTexture; W: number; H: number };
  private ticker: { g: CanvasRenderingContext2D; t: THREE.CanvasTexture; W: number; H: number };
  private rel: { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number; b: Box }[] = [];
  private lastDoor = -1;

  constructor(readonly line: LineId, readonly dir: Dir) {
    const mk = (W: number, H: number) => { const [c, g] = canvas(W, H); return { g, t: canvasTexture(c), W, H }; };
    this.screen = mk(1240, 180); this.route = mk(496, 80); this.ticker = mk(768, 96);
    const look = {
      screen: new THREE.MeshBasicMaterial({ map: this.screen.t, color: new THREE.Color(1.25, 1.25, 1.25) }),
      route: new THREE.MeshBasicMaterial({ map: this.route.t, color: new THREE.Color(2, 2, 2) }),
      ticker: new THREE.MeshBasicMaterial({ map: this.ticker.t, color: new THREE.Color(1.5, 1.5, 1.5) }),
    };
    const head = buildCar(line, true, look), mid = buildCar(line, false, look);
    for (let i = 0; i < CARS; i++) {
      const c = (i === 0 || i === CARS - 1 ? head : mid).clone();
      c.position.z = (i - (CARS - 1) / 2) * CAR_PITCH;
      if (i === 0) c.rotation.y = Math.PI;
      this.group.add(c);
      const flip = i === 0 ? -1 : 1, cz = c.position.z;
      const cab = i === 0 ? -1 : i === CARS - 1 ? 1 : 0;
      for (const s of SEATS) this.slots.push({ x: s.x * flip, z: cz + s.z * flip, ry: s.side * flip > 0 ? -Math.PI / 2 : Math.PI / 2, sit: true, who: null });
      for (const [x, z] of STANDS) {
        const door = DOOR_Z.find((d) => Math.abs(d - z) < 0.6), pole = door !== undefined && (cab === 0 || door * cab < 7) && Math.abs(x) < 0.6;
        this.slots.push({ x, z: cz + z, ry: 0, sit: false, hold: door === undefined ? 'strap' : pole ? 'pole' : undefined, pz: pole ? cz + door : undefined, who: null });
      }
      this.addWalls(cz, cab);
    }
    const front = buildLights(true), rear = buildLights(false);
    front.position.z = ((CARS - 1) / 2) * CAR_PITCH;
    rear.position.z = -front.position.z; rear.rotation.y = Math.PI;
    this.group.add(front, rear);

    for (const m of buildLeaf(line)) {
      const im = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, CARS * DOOR_Z.length * 4);
      im.frustumCulled = false; im.renderOrder = m.renderOrder; im.userData.shared = true;
      this.leaves.push(im); this.group.add(im);
    }
    this.group.rotation.y = dir > 0 ? 0 : Math.PI;
    this.group.visible = false;
    this.placeLeaves();
    const end = terminus(line, dir); this.drawRoute(end ? STATIONS[end].name : 'Кольцевая');
  }

  private wall(x0: number, z0: number, x1: number, z1: number, y0 = 0, y1 = 2.4): Box {
    const b: Box = { x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, on: true };
    this.rel.push({ x0, z0, x1, z1, y0, y1, b }); this.boxes.push(b);
    return b;
  }
  private addWalls(cz: number, cab: number) {
    const L = CAR_HALF + 0.2;
    for (const s of [-1, 1]) {
      const a = s * 1.22, c = s * 1.36;
      let z = -L;
      for (const d of [...DOOR_Z, 99]) { const e = Math.min(L, d - DOOR_HALF); this.wall(Math.min(a, c), cz + z, Math.max(a, c), cz + e); z = d + DOOR_HALF; if (z > L) break; }
      for (const d of DOOR_Z) { const b = this.wall(Math.min(a, c), cz + d - DOOR_HALF, Math.max(a, c), cz + d + DOOR_HALF); if (s > 0) this.doorBoxes.push({ b, z: cz + d }); }
      for (const [b0, b1] of [[-6.2, -3], [-1.6, 1.6], [3, 6.2]]) this.wall(Math.min(s * 0.8, a), cz + b0 + 0.14, Math.max(s * 0.8, a), cz + b1 - 0.14, 0, 0.95);
      for (const e of [-1, 1]) if (e !== cab) this.wall(Math.min(s * 0.62, a), cz + e * CAR_HALF - 0.05, Math.max(s * 0.62, a), cz + e * (CAR_HALF + 0.2) + 0.05 * e);
    }
    if (cab) { const e = cab * (CAR_HALF + NOSE + 0.05); this.wall(-1.3, cz + Math.min(cab * 7.68, e), 1.3, cz + Math.max(cab * 7.68, e)); }
    for (const d of DOOR_Z) if (cab === 0 || d * cab < 7) this.wall(-0.02, cz + d - 0.02, 0.02, cz + d + 0.02);
  }

  /** Track centre in world space. */
  get wx() { return this.ox + (this.dir > 0 ? -TRACK_X : TRACK_X); }
  get wz() { return this.oz + this.z * this.dir; }

  toWorld(lx: number, lz: number): [number, number] { return [this.wx + lx * this.dir, this.wz + lz * this.dir]; }
  toLocal(x: number, z: number): [number, number] { return [(x - this.wx) * this.dir, (z - this.wz) * this.dir]; }
  contains(x: number, y: number, z: number, pad = 0): boolean {
    if (!this.present || Math.abs(y - this.oy) > 1.2) return false;
    const [lx, lz] = this.toLocal(x, z);
    return Math.abs(lx) < 1.3 + pad && Math.abs(lz) < TRAIN_HALF;
  }
  /** World z of every platform-side door at the stopping point. */
  doorStops(): number[] { return this.doorBoxes.map((d) => this.oz + d.z * this.dir); }
  /** Nearest platform-side door to a world z. */
  doorNear(z: number): [number, number] {
    const lz = (z - this.wz) * this.dir;
    let best = 0, bd = 1e9;
    for (const d of this.doorBoxes) { const q = Math.abs(d.z - lz); if (q < bd) { bd = q; best = d.z; } }
    return this.toWorld(1.35, best);
  }
  /** Someone stands in a doorway: closing would pinch them. */
  blocked(x: number, z: number): boolean {
    const [lx, lz] = this.toLocal(x, z);
    return lx > 0.92 && lx < 1.75 && this.doorBoxes.some((d) => Math.abs(d.z - lz) < DOOR_HALF + 0.1);
  }

  place() {
    this.group.position.set(this.wx, this.oy, this.wz);
    for (const r of this.rel) {
      const [ax, az] = this.toWorld(r.x0, r.z0), [bx, bz] = this.toWorld(r.x1, r.z1);
      r.b.x0 = Math.min(ax, bx); r.b.x1 = Math.max(ax, bx); r.b.z0 = Math.min(az, bz); r.b.z1 = Math.max(az, bz);
      r.b.y0 = this.oy + r.y0; r.b.y1 = this.oy + r.y1;
    }
  }
  update(dt: number) {
    const d = this.doorTarget - this.door;
    this.door += Math.sign(d) * Math.min(Math.abs(d), dt / 1.5);
    if (this.door !== this.lastDoor) { this.placeLeaves(); this.lastDoor = this.door; for (const q of this.doorBoxes) q.b.on = this.door < 0.55; }
    this.place();
  }
  setVisible(v: boolean) { this.present = this.group.visible = v; for (const r of this.rel) r.b.on = v; if (v) this.lastDoor = -1; }

  private placeLeaves() {
    const m = new THREE.Matrix4(), t = this.door, e = t * t * (3 - 2 * t);
    let i = 0;
    for (let c = 0; c < CARS; c++) for (const z of DOOR_Z) for (const s of [1, -1]) for (const h of [-1, 1]) {
      const o = s > 0 ? e : 0, out = Math.min(1, o * 8) * 0.075;
      m.makeTranslation(s * (1.325 + out), 0, (c - (CARS - 1) / 2) * CAR_PITCH + z + h * (DOOR_HALF / 2 + o * (DOOR_HALF - 0.03)));
      for (const l of this.leaves) l.setMatrixAt(i, m);
      i++;
    }
    for (const l of this.leaves) l.instanceMatrix.needsUpdate = true;
  }

  private drawRoute(text: string) {
    const { g, t, W, H } = this.route;
    g.fillStyle = '#050607'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffb23e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const s = fit(g, text, W * 0.92, H * 0.6, TEXT, 700); g.font = `700 ${s}px ${TEXT}`; g.fillText(text, W / 2, H * 0.54);
    t.needsUpdate = true;
  }

  /** Display above the doors: line progress on the left, message on the right. */
  drawScreen(next: StationId | null, atStation: boolean, message: string, blink: boolean) {
    const { g, t, W, H } = this.screen, { color: col, ink, ring } = LINES[this.line];
    g.fillStyle = '#0a0f14'; g.fillRect(0, 0, W, H);
    let order = this.dir > 0 ? LINES[this.line].stations : [...LINES[this.line].stations].reverse();
    // The ring has no first stop: show the lap from the previous station on.
    if (ring && next) { const i = (order.indexOf(next) + order.length - 1) % order.length; order = [...order.slice(i), ...order.slice(0, i)]; }
    const cur = next ? order.indexOf(next) : -1, x0 = 60, step = (W * 0.6 - 90) / (order.length - 1), y = H * 0.36;
    g.lineWidth = 12; g.lineCap = 'round';
    g.strokeStyle = '#39444d'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + step * (order.length - 1), y); g.stroke();
    if (cur >= 0) { g.strokeStyle = col; g.beginPath(); g.moveTo(x0 + step * cur, y); g.lineTo(ring ? W * 0.64 : x0 + step * (order.length - 1), y); g.stroke(); }
    order.forEach((id, i) => {
      const x = x0 + step * i, on = i > cur || (i === cur && (atStation || blink));
      g.fillStyle = i < cur ? '#39444d' : on ? '#fff' : col; g.beginPath(); g.arc(x, y, i === cur ? 19 : 12, 0, 7); g.fill();
      g.fillStyle = i < cur ? '#5d6a74' : i === cur ? '#fff' : '#b9c5ce'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const parts = STATIONS[id].name.split(' ');
      parts.forEach((p, k) => { const s = fit(g, p, step * 0.98, 27, TEXT, i === cur ? 700 : 500); g.font = `${i === cur ? 700 : 500} ${s}px ${TEXT}`; g.fillText(p, x, H * 0.68 + k * 28); });
    });
    g.fillStyle = col; g.fillRect(W * 0.63, 0, W * 0.37, H);
    g.fillStyle = ink; g.globalAlpha = 0.85; g.textAlign = 'left'; g.font = `500 28px ${TEXT}`; g.fillText(message, W * 0.655, H * 0.3); g.globalAlpha = 1;
    if (next) {
      const parts = STATIONS[next].name.split(' ');
      g.fillStyle = ink;
      parts.forEach((p, k) => { const s = fit(g, p, W * 0.32, parts.length > 1 ? 40 : 52, DISPLAY, 700); g.font = `700 ${s}px ${DISPLAY}`; g.fillText(p, W * 0.655, H * (parts.length > 1 ? 0.55 : 0.64) + k * 44); });
    }
    t.needsUpdate = true; this.drawTicker(next, message);
  }
  /** Running text above the passages: the clock, the line and the station take turns. */
  private drawTicker(next: StationId | null, message: string) {
    const { g, t, W, H } = this.ticker, d = new Date(), n = Math.floor(d.getTime() / 3000) % 3, clock = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    const text = n === 0 || !next ? `${clock}   ${LINES[this.line].name}` : n === 1 ? `${message}: ${STATIONS[next].name}` : 'Не прислоняйтесь к дверям';
    g.fillStyle = '#050706'; g.fillRect(0, 0, W, H); g.fillStyle = '#7dff8e'; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = fit(g, text, W * 0.95, H * 0.62, TEXT, 700); g.font = `700 ${s}px ${TEXT}`; g.fillText(text, W / 2, H * 0.54);
    // Dots of the matrix.
    g.fillStyle = 'rgba(3,5,4,0.55)'; for (let x = 0; x < W; x += 5) g.fillRect(x, 0, 1.6, H); for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1.6); t.needsUpdate = true;
  }
}
