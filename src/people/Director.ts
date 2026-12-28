/** Behaviour of passengers: they come from the street, queue for tickets, wait beside the doors, let others off, ride, leave and stroll. */
import type { Crowd, Person } from './Crowd';
import type { Station } from '../world/Station';
import { HALL_B } from '../world/Station';
import type { Track } from '../train/Dispatcher';
import type { Slot } from '../train/Train';
import type { Gate } from '../world/Gates';
import { DRIVER, STRAPS } from '../train/CarModel';
import { footOnBelt, footOnStairs, rampY, stepCentre, type Lane } from '../world/ramp';
import { CHANGE } from '../world/passages';
import { changeLanes } from '../world/Vestibule';
import { CHECK, DUTY } from '../world/fittings';
import { SPIRAL, spiralAt, streetLanes, wayAt } from '../world/ways';
import { ESC_Z0, ESC_Z1, GROUND, RISE, clerk, front, type Spot } from '../world/layout';
import { EDGE } from '../world/parts';
import { clamp, damp, pick, rng } from '../core/math';
import { isTerminal, type LineId, type Dir } from '../data/network';
import { Act } from './Pose';
import { Things } from './steer';
import { BOX, crosses } from '../street/water';
import { Opt } from './Model';

interface Way { x: number; z: number; gate?: Gate; /** Acceptable distance. */ r?: number; /** Escalator to take. */ lane?: Lane }
/** follow: keeps beside a companion; queue: stands in line; still: staff and people who only stand and talk. */
type Mode = 'walk' | 'wait' | 'ride' | 'still' | 'stroll' | 'queue' | 'follow';
interface Agent {
  p: Person; mode: Mode; path: Way[]; speed: number; track: string | null; train: Track | null; slot: Slot | null;
  /** Called when the path ends. */
  done: (() => void) | null;
  stuck: number; ghost: number; last: number; pause: number; boarding: boolean; seat: { taken: boolean } | null;
  /** Waiting place on the platform. */
  place: Place | null;
  /** Companion: they face each other, talk and walk together. */
  mate: Agent | null;
  desk: Desk | null; served: number;
  /** Side of the escalator step and whether this person walks on it. */
  lane: Lane | null; hurry: boolean;
  /** Seconds until the next change of pose. */
  idle: number; habit: number; glance: number;
  /** On the way out: disappears once nobody can see it. */
  leaving: boolean;
  /** The driver stays in the cab. */
  driver: boolean;
  /** Heading to return to while standing; what the hand holds inside a train; door being left through. */
  home: number; held: { x: number; y: number; z: number } | null; exit: number | null;
  /** Own copy of the point being looked at. */
  eye: { x: number; y: number; z: number }; hand: { x: number; y: number; z: number };
}
/** A machine or a ticket window with its line. */
interface Desk { s: Spot; kind: 'machine' | 'window'; line: Agent[]; clerk: Agent | null }
interface Place { x: number; z: number; door: number; who: Agent | null }

const key = (line: LineId, dir: Dir) => `${line}${dir}`;
const DESK_AT = { machine: 0.86, window: 0.74 }, GAP = 0.78, MAX_LINE = 4;

export class Director {
  private agents = new Set<Agent>();
  private r = rng(20261225);
  private st!: Station;
  private spawnIn = 0; private t = 0;
  private desks: Desk[] = [];
  private places = new Map<string, Place[]>();
  /** Where the player is, so that people neither appear nor vanish in plain sight. */
  private eye = { x: 999, y: 0, z: 0 };
  private things = new Things();
  constructor(private crowd: Crowd) {}

  private make(x: number, y: number, z: number, staff?: 's-cashier' | 's-guard'): Agent | null {
    const p = this.crowd.spawn(this.r, staff); if (!p) return null;
    p.x = x; p.y = y; p.z = z; p.ry = this.r() * 6.28;
    const a: Agent = {
      p, mode: 'still', path: [], speed: (1.12 + this.r() * 0.42) * (1 - p.model.stoop * 0.9), track: null, train: null, slot: null, done: null, stuck: 0, ghost: 0, last: 0, pause: 0, boarding: false, seat: null, place: null, mate: null, desk: null, served: 0,
      lane: null, hurry: this.r() < 0.24 && p.model.age < 0.7, idle: this.r() * 6, habit: this.r(), glance: 0, leaving: false, driver: false, home: 0, held: null, exit: null, eye: { x: 0, y: 0, z: 0 }, hand: { x: 0, y: 0, z: 0 },
    };
    this.agents.add(a);
    return a;
  }
  private kill(a: Agent) { if (a.slot) a.slot.who = null; this.release(a); this.part(a); this.crowd.remove(a.p); this.agents.delete(a); }
  /** Give back the bench, the place at the door and the place in line. */
  private release(a: Agent) {
    if (a.seat) { a.seat.taken = false; a.seat = null; }
    if (a.place) { a.place.who = null; a.place = null; }
    if (a.desk) { const i = a.desk.line.indexOf(a); if (i >= 0) a.desk.line.splice(i, 1); a.desk = null; }
  }
  private part(a: Agent) { const m = a.mate; a.mate = null; a.p.talking = false; if (m) { m.mate = null; m.p.talking = false; if (m.mode === 'follow') { m.mode = 'stroll'; this.nextStroll(m); } } }

  /** Remove everyone except passengers of the train being ridden. */
  clear(keep: Track | null) { for (const a of [...this.agents]) if (!(keep && a.mode === 'ride' && a.train === keep)) this.kill(a); }

  enter(st: Station, tracks: Track[], ridden: Track | null) {
    this.st = st; this.things.survey(st.world);
    this.desks = [...st.layout.machines.map((s): Desk => ({ s, kind: 'machine', line: [], clerk: null })), ...st.layout.windows.map((s): Desk => ({ s, kind: 'window', line: [], clerk: null }))];
    this.places.clear();
    for (const t of tracks) this.places.set(key(t.line, t.dir), this.plan(t));
    // Passengers of the ridden train now belong to the new track object.
    if (ridden) for (const a of this.agents) if (a.train?.train === ridden.train) a.train = ridden;
    for (const t of tracks) { const no = t.train === ridden?.train ? 7 : 9; if (this.boards(t)) for (let i = 0; i < no; i++) this.placeWaiting(t); }
    for (let i = 0; i < 9; i++) this.inbound(tracks, true);
    this.staff();
    for (let i = 0; i < 12; i++) this.stroller();
    this.talkers();
  }
  private boards(t: Track) { return !isTerminal(t.line, this.st.info.id, t.dir); }
  private hallX(line: LineId) { return line === this.st.info.lines[0] ? 0 : HALL_B; }

  private staff() {
    for (const d of this.desks) if (d.kind === 'window') {
      const c = clerk(d.s), a = this.make(c.x, RISE, c.z, 's-cashier'); if (!a) continue;
      a.p.ry = c.ry; a.p.act = Act.Clerk; a.p.sit = 1; a.p.seat = 0.66; a.p.shadow = false; d.clerk = a;
    }
    const g = this.make(0, RISE, this.st.layout.gateZ + DUTY.z, 's-guard'); if (g) { g.p.ry = Math.PI; g.p.act = Act.Clerk; g.p.sit = 1; g.p.seat = DUTY.seat; g.p.shadow = false; }
    for (const [x, z, ry] of this.st.street.anglers) for (let i = 0; i < 9; i++) {
      const a = this.make(x, GROUND, z); if (!a) break; if (!a.p.model.male) { this.kill(a); continue; }
      a.p.ry = ry; a.p.act = Act.Clerk; a.p.sit = 1; a.p.seat = BOX; a.p.bag = false; a.p.worn &= ~((1 << Opt.Bag) | (1 << Opt.Pack)); a.p.look = { x: x + Math.sin(ry) * 0.86, y: GROUND, z: z + Math.cos(ry) * 0.86 }; break;
    }
    const h = this.make(CHECK.belt + 1.15, RISE, CHECK.z + 0.25, 's-guard'); if (h) { h.p.ry = -Math.PI / 2; h.p.act = Act.Guard; }
  }

  // ---------- paths
  /** Places beside the stopping points of the doors; the middle of each door stays free. */
  private plan(t: Track): Place[] {
    const out: Place[] = [], s = -t.dir, x0 = this.hallX(t.line);
    for (const z of t.train.doorStops()) if (Math.abs(z) < 37) for (const e of [-1, 1]) for (const [dx, dz] of [[1.2, 1.15], [1.35, 1.85], [1.95, 1.35]]) { const x = x0 + s * (EDGE - dx - this.r() * 0.15), q = z + e * (dz + this.r() * 0.15); if (!this.things.taken(x, 0, q)) out.push({ x, z: q, door: z, who: null }); }
    return out;
  }
  private freePlace(t: Track, near?: number): Place | null {
    const free = this.places.get(key(t.line, t.dir))!.filter((q) => !q.who); if (!free.length) return null;
    return near === undefined ? pick(this.r, free) : free.sort((a, b) => Math.abs(a.z - near) - Math.abs(b.z - near))[0];
  }
  /** Escalator way: stands on the right, walks on the left. */
  private shaft(a: Agent, down: boolean): Way[] {
    const free = this.st.layout.lanes.filter((q) => q.belt > 0 === down); if (free.length) return this.belt(a, pick(this.r, free), down);
    const x = (down ? -1 : 1) * (0.8 + this.r() * 1.9), w: Way[] = [{ x, z: ESC_Z1 - 1.6 }, { x, z: ESC_Z0 + 1.6 }]; return down ? w : w.reverse();
  }
  private belt(a: Agent, l: Lane, down: boolean): Way[] {
    const right = down ? -1 : 1, x = l.x + (a.hurry ? -right : right) * 0.26; a.lane = l;
    return down ? [{ x, z: ESC_Z1 - 2.3, r: 0.4 }, { x, z: ESC_Z1 - 0.4, r: 0.3, lane: l }, { x, z: ESC_Z0 + 2.6, r: 0.5 }] : [{ x, z: ESC_Z0 + 2.4, r: 0.4 }, { x, z: ESC_Z0 + 0.4, r: 0.3, lane: l }, { x, z: ESC_Z1 - 2.6, r: 0.5 }];
  }
  /** From the ticket hall down to the platform of a line. */
  private descend(a: Agent, line: LineId): Way[] {
    const GATE_Z = this.st.layout.gateZ, g = pick(this.r, this.st.gates.list.filter((q) => q.kind === 'in')), way = this.shaft(a, true);
    const w: Way[] = [{ x: g.x, z: GATE_Z - 1.7, r: 0.3 }, { x: g.x, z: GATE_Z - 0.78, gate: g, r: 0.16 }, { x: g.x, z: GATE_Z + 1.6 }, ...way, { x: way[1].x * 0.7, z: -43 }];
    return this.hallX(line) ? [...w, ...this.cross(1)] : w;
  }
  /** Interchange passage; way = 1 from the first hall to the second. */
  private cross(way: 1 | -1): Way[] {
    // Everybody keeps to the right.
    const a = way > 0 ? 0 : HALL_B, b = HALL_B - a, o = 1.9, z = 60.6 + way * 1.1;
    const mid: Way[] = [{ x: a + way * 3, z }, { x: b - way * 3, z }];
    if (CHANGE[this.st.info.id] === 'palace') {
      const up = changeLanes(a)[0], down = changeLanes(b)[1], { z0, z1 } = up.ramp, h = this.r() < 0.25 ? -0.26 : 0.26, xu = up.x - h, xd = down.x + h;
      return [{ x: a - o, z: 30 }, { x: xu, z: z0 - 2.4, r: 0.4 }, { x: xu, z: z0 - 0.4, r: 0.3, lane: up }, { x: xu, z: z1 + 2.8 }, ...mid, { x: xd, z: z1 + 2.5 }, { x: xd, z: z1 + 0.4, r: 0.3, lane: down }, { x: xd, z: z0 - 2.4, r: 0.5 }, { x: b + o, z: 38 }];
    }
    return [{ x: a - o, z: 30 }, { x: a - o, z: 44 }, { x: a - o, z: 58.6 }, ...mid, { x: b + o, z: 58.6 }, { x: b + o, z: 44 }, { x: b + o, z: 38 }];
  }
  private ascend(a: Agent, line: LineId): Way[] {
    const g = pick(this.r, this.st.gates.list.filter((q) => q.kind === 'out')), GATE_Z = this.st.layout.gateZ, way = this.shaft(a, false), side = this.r() < 0.5 ? 1 : -1, o = 1.5 + this.r() * 0.6;
    const w: Way[] = [{ x: way[0].x * 0.7, z: -40 }, ...way, { x: g.x, z: GATE_Z + 1.6 }, { x: g.x, z: GATE_Z + 0.7, gate: g, r: 0.2 }, { x: g.x, z: GATE_Z - 1.6 }, { x: 2.2, z: -95.6 }, { x: 2.2, z: -98.4 }, ...this.stairs(a, side, o, true)];
    return this.hallX(line) ? [...this.cross(-1), ...w] : w;
  }
  /** Between the underpass and the street on one side of the avenue; everybody keeps to the right. */
  private stairs(a: Agent | null, side: number, o: number, up: boolean): Way[] {
    const w = wayAt(this.st.info.id, side), c = side * w.door.x, e = w.door.e, t = up ? -1 : 1, z = this.aisle(up ? side : -side), far: Way = { x: side * (20.5 + this.r() * 3), z: -40 - this.r() * 30 };
    let p: Way[];
    if (w.kind === 'escalator') { const l = streetLanes(w)[up ? 0 : 1], x = l.x + (a?.hurry ? -t : t) * 0.26, { z0, z1 } = l.ramp; p = up ? [{ x, z: z0 - 2.4, r: 0.4 }, { x, z: z0 - 0.4, r: 0.3, lane: l }, { x, z: z1 + 2.6 }] : [{ x, z: z0 - 2.5 }, { x, z: z1 - 0.4 }, { x, z: z1 + 0.4, r: 0.3, lane: l }, { x, z: z1 + 2.2, r: 0.4 }]; }
    else if (w.kind === 'back') { const x1 = side * 22.42 + t * 0.6, x2 = side * 25.58 - t * 0.6; p = [{ x: x1, z: -97.9, r: 0.4 }, { x: x1, z: -90.6, r: 0.4 }, { x: x2, z: -90.5, r: 0.4 }, { x: x2, z: -98, r: 0.4 }]; }
    else if (w.kind === 'spiral') { const r = t * side < 0 ? 1.35 : 2.3; p = [{ x: side * (24 - t * side * 0.7), z: -97.9, r: 0.4 }]; for (let q = 0.15; q < SPIRAL.turn; q += 0.42) p.push({ ...spiralAt(side, q, r), r: 0.4 }); p.push({ x: side * 24, z: -86.6 }); }
    else { const x = c + t * o; p = [{ x, z: -97.8, r: 0.5 }, { x, z: w.door.z + 0.6 }]; }
    const out = p[p.length - 1], path = [{ x: side * 20.6, z }, ...p, { x: out.x, z: w.door.z + e * 4 }, ...(e < 0 ? [{ x: side * 18.4, z: w.door.z - 3 }] : []), far];
    return up ? path : path.reverse();
  }

  /** Right-hand side of the underpass for those walking towards +x or -x. */
  private aisle(way: number) { return way > 0 ? -98.9 + this.r() * 0.5 : -101 - this.r() * 0.8; }

  // ---------- waiting for a train
  private placeWaiting(t: Track) {
    const q = this.freePlace(t); if (!q) return; const a = this.make(q.x, 0, q.z); if (!a) return;
    a.track = key(t.line, t.dir);
    const hall = this.st.halls.find((h) => h.line === t.line)!, free = hall.seats.filter((s) => !s.taken);
    if (free.length && this.r() < 0.28 + a.p.model.stoop) { this.rest(a, pick(this.r, free)); return; }
    a.place = q; q.who = a; this.wait(a, t);
    // Some came together.
    if (this.r() < 0.3) { const n = this.freePlace(t, q.z), b = n && this.make(n.x, 0, n.z); if (b) { b.track = a.track; b.place = n; n!.who = b; this.wait(b, t); if (Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z) < 1.5) this.pair(a, b); } }
  }
  private rest(a: Agent, s: { x: number; z: number; ry: number; taken: boolean }) { s.taken = true; a.seat = s; a.p.x = s.x; a.p.z = s.z; a.p.ry = s.ry; a.p.sit = 1; a.p.seat = 0.46; a.mode = 'wait'; a.path = []; a.boarding = false; a.idle = 0; }
  private wait(a: Agent, t: Track) { a.mode = 'wait'; a.path = []; a.p.pace = 0; a.boarding = false; a.idle = 0; a.home = -t.dir * -Math.PI / 2 + (this.r() - 0.5) * 0.9; }
  private pair(a: Agent, b: Agent) { this.part(a); this.part(b); a.mate = b; b.mate = a; a.p.talking = true; }

  // ---------- population
  private inbound(tracks: Track[], anywhere: boolean) {
    const open = tracks.filter((t) => this.boards(t) && this.count(key(t.line, t.dir)) < 11); if (!open.length) return;
    const t = pick(this.r, open), side = this.r() < 0.5 ? 1 : -1, o = 1.5 + this.r() * 0.6;
    let a: Agent | null;
    if (anywhere) {
      const at = pick(this.r, [{ x: side * 6, y: RISE, z: -99 }, { x: -4, y: RISE, z: -92.4 }, { x: -3.5, y: RISE, z: this.st.layout.gateZ - 3 }, { x: -2.6, y: 0, z: -43 }, { x: -2, y: 0, z: -36 }]); a = this.make(at.x + (this.r() - 0.5) * 2, at.y, at.z + (this.r() - 0.5) * 1.5); if (!a) return;
      if (at.z < -97.3) { const b = a; a.path = this.checked(); a.done = () => this.toHall(b, t); } else if (at.y) this.toHall(a, t); else { a.path = this.hallX(t.line) ? this.cross(1) : []; this.toPlatform(a, t); }
    } else {
      const from = this.outOfSight({ x: side * (20.5 + this.r() * 3), z: -40 - this.r() * 30 }, side); a = this.make(from.x, GROUND, from.z); if (!a) return; const s = this.stairs(a, side, o, false);
      a.path = [...this.around(a.p, s[1]), ...s.slice(2), { x: side * 6, z: s[s.length - 1].z }, ...this.checked()]; a.mode = 'walk'; a.track = key(t.line, t.dir); const b = a; a.done = () => this.toHall(b, t);
    }
    a.track = key(t.line, t.dir); a.mode = 'walk';
  }
  /** Start of a walk that the player does not see popping up. */
  private outOfSight(w: Way, side: number): Way {
    const far = (q: { x: number; z: number }) => this.eye.y < GROUND - 3 || Math.hypot(q.x - this.eye.x, q.z - this.eye.z) > 42; if (far(w)) return w;
    const far_ = this.st.street.walk.filter((q) => q[0] * side > 0 && Math.abs(q[0]) < 34 && far({ x: q[0], z: q[1] })); if (!far_.length) return w; const q = pick(this.r, far_); return { x: q[0], z: q[1] };
  }
  /** From the underpass through the frame of the security point. */
  private checked(): Way[] { const x = CHECK.frame + (this.r() - 0.5) * 0.2; return [{ x, z: -98.8, r: 0.5 }, { x, z: CHECK.z - 0.9, r: 0.25 }, { x, z: CHECK.z + 1.1, r: 0.35 }]; }
  /** In the ticket hall: buy a ticket first or go straight to the gates. */
  private toHall(a: Agent, t: Track) {
    const go = () => { a.mode = 'walk'; a.path = this.descend(a, t.line); this.toPlatform(a, t); }, k = this.r();
    const desks = k < 0.42 ? this.desks.filter((d) => d.kind === 'machine') : k < 0.66 ? this.desks.filter((d) => d.kind === 'window') : [], d = desks.filter((q) => q.line.length < MAX_LINE).sort((p, q) => p.line.length + this.r() * 0.9 - q.line.length - this.r() * 0.9)[0];
    if (!d) { go(); return; }
    d.line.push(a); a.desk = d; a.mode = 'queue'; a.served = 0; a.path = []; a.done = go; a.idle = 0;
  }
  private toPlatform(a: Agent, t: Track) {
    const q = this.freePlace(t); if (!q) { a.done = () => this.kill(a); return; }
    a.place = q; q.who = a; a.mode = 'walk';
    const x = this.hallX(t.line), side = Math.sign(q.x - x); a.path.push({ x: x + side * 1.6, z: clamp(q.z - 5 * Math.sign(q.z + 40), -40, 40), r: 1.2 }, { x: q.x, z: q.z, r: 0.25 }); a.done = () => this.wait(a, t);
  }
  private count(k: string) { let n = 0; for (const a of this.agents) if (a.track === k) n++; return n; }

  /** Nobody stands right in front of a player who has just arrived. */
  private apart(x: number, z: number, d: number) { const [sx, sz] = this.st.street.spawn; return Math.hypot(x - sx, z - sz) > d; }
  private stroller() {
    const w = this.st.street.walk, s = pick(this.r, w.filter((q) => this.apart(q[0], q[1], 10))) ?? w[0], a = this.make(s[0] + (this.r() - 0.5) * 2, GROUND, s[1] + (this.r() - 0.5) * 6); if (!a) return;
    a.mode = 'stroll'; this.nextStroll(a);
    if (this.r() < 0.3) { const b = this.make(a.p.x + 0.7, GROUND, a.p.z); if (b) { this.pair(a, b); b.mode = 'follow'; b.speed = a.speed = Math.min(a.speed, b.speed); } }
  }
  /** Friends who stopped for a chat in the ticket hall and by the entrance. */
  private talkers() {
    const spots: [number, number, number][] = [[5.4, RISE, -92.6]]; for (const s of [-1, 1]) if (this.r() < 0.7) spots.push([s * 17.4, GROUND, -76 + this.r() * 4]);
    for (const [x, y, z] of spots) {
      if (y === GROUND && !this.apart(x, z, 7)) continue;
      const q = this.r() * 6.28, a = this.make(x, y, z), b = this.make(x + Math.sin(q) * 0.85, y, z + Math.cos(q) * 0.85); if (!a || !b) continue; this.pair(a, b);
    }
  }
  private nextStroll(a: Agent) {
    // Stay on the same side of the avenue.
    const w = this.st.street.walk.filter((q) => q[0] * a.p.x > 0), pools = this.st.street.pools; let q = pick(this.r, w); for (let i = 0; i < 6 && pools.some((p) => crosses(a.p.x, a.p.z, q[0], q[1], p)); i++) q = pick(this.r, w);
    const to: Way = { x: q[0] + (this.r() - 0.5) * 2, z: q[1] + (this.r() - 0.5) * 4, r: 1 };
    a.path = this.around(a.p, to); a.done = () => { a.pause = this.r() < 0.4 ? 3 + this.r() * 8 : 0; a.idle = 0; this.nextStroll(a); };
  }

  /** Walk around the entrance pavilion instead of falling down its stairs. */
  private around(p: { x: number; z: number }, to: Way): Way[] {
    const s = Math.sign(p.x) || 1, [x0, z0, x1, z1] = wayAt(this.st.info.id, s).keep, hits = (a: { x: number; z: number }, b: { x: number; z: number }) => { for (let i = 0; i <= 40; i++) { const x = (a.x + ((b.x - a.x) * i) / 40) * s, z = a.z + ((b.z - a.z) * i) / 40; if (x > x0 && x < x1 && z > z0 && z < z1) return true; } return false; };
    if (!hits(p, to)) return [to];
    const c: Way[] = [[x0 - 0.8, z1 + 1], [x1 + 0.8, z1 + 1], [x0 - 0.8, z0 - 1], [x1 + 0.8, z0 - 1]].map(([x, z]) => ({ x: x * s, z }));
    for (const q of c) if (!hits(p, q) && !hits(q, to)) return [q, to];
    for (const q of c) for (const k of c) if (q !== k && !hits(p, q) && !hits(q, k) && !hits(k, to)) return [q, k, to];
    return [];
  }

  // ---------- trains
  /** Fill an arriving train. */
  populate(t: Track) {
    const d = this.make(0, 0, 0, 's-guard'); if (d) { d.driver = true; this.settle(d, t, t.train.cab); d.p.act = Act.Clerk; d.p.seat = DRIVER.seat; }
    const n = this.fresh(t) ? 0 : 26;
    for (let i = 0; i < n; i++) this.seatOne(t);
  }
  /** A train that starts its route here comes in empty. */
  private fresh(t: Track) { return isTerminal(t.line, this.st.info.id, -t.dir as Dir); }
  private seatOne(t: Track) {
    const free = t.train.slots.filter((s) => !s.who && (s.sit || this.r() < 0.3)); if (!free.length) return;
    const s = pick(this.r, free), a = this.make(0, 0, 0); if (!a) return; this.settle(a, t, s);
  }
  private settle(a: Agent, t: Track, s: Slot) {
    this.release(a); a.mode = 'ride'; a.train = t; a.slot = s; s.who = a.p; a.track = null; a.path = []; a.boarding = false; a.done = null; a.p.pace = 0; a.p.sit = s.sit ? 1 : 0; a.p.seat = 0.475; a.p.shadow = !s.sit; a.idle = 0;
    this.grab(a); this.pin(a);
  }
  /** Turn a standing passenger to a strap or a pole within reach of the right hand. */
  private grab(a: Agent) {
    const s = a.slot!, p = a.p; a.held = null; if (s.sit) return;
    const bend = Math.PI / 2;
    if (s.hold === 'strap') {
      const e = Math.sign(s.x), c = Math.round(s.z / 19.5 + 1.5) * 19.5 - 29.25, z = s.z + e * 0.12, near = STRAPS.map((q) => c + q).sort((q, w) => Math.abs(q - z) - Math.abs(w - z))[0];
      a.held = { x: e * 0.62, y: 1.66, z: near }; a.home = e * bend;
    } else if (s.hold === 'pole') { a.held = { x: 0, y: 1.28 + a.habit * 0.2, z: s.pz! }; a.home = Math.atan2(-s.x, s.pz! - s.z) + 0.65; } else a.home = Math.sign(-s.x) * bend;
    p.act = a.held ? Act.Strap : a.habit < 0.6 ? Act.Phone : Act.Pockets;
  }
  private pin(a: Agent) {
    const t = a.train!.train, s = a.slot!, p = a.p, [x, z] = t.toWorld(s.x, s.z), flip = t.dir > 0 ? 0 : Math.PI; p.x = x; p.y = t.oy; p.z = z;
    p.ry = (s.sit ? s.ry : a.home) + flip;
    if (a.held) { const [hx, hz] = t.toWorld(a.held.x, a.held.z); a.hand.x = hx; a.hand.y = t.oy + a.held.y; a.hand.z = hz; p.reach = a.hand; } else p.reach = null;
  }

  /** Doors opened: some get off, then those waiting get on. */
  opened(t: Track) {
    const riders = [...this.agents].filter((a) => a.mode === 'ride' && a.train === t && !a.driver), all = !this.boards(t), n = all ? riders.length : Math.min(riders.length, 5 + Math.floor(this.r() * 7));
    // Those already on their feet leave first; at each door they go one by one.
    riders.sort((a, b) => (a.slot!.sit ? 1 : 0) - (b.slot!.sit ? 1 : 0) + (this.r() - 0.5) * 0.8);
    const turn = new Map<number, number>(), x0 = this.hallX(t.line), out = -t.dir;
    for (const a of riders.slice(0, n)) {
      const [, dz] = t.train.doorNear(a.p.z), k = turn.get(dz) ?? 0, sat = a.slot!.sit; turn.set(dz, k + 1);
      a.pause = 1.1 + k * 0.62 + (sat ? 0.5 : 0); a.mode = 'walk'; a.slot!.who = null; a.slot = null; a.held = null; a.p.sit = 0; a.p.act = Act.Free; a.p.reach = null; a.p.look = null; a.p.shadow = true; a.exit = dz;
      a.path = [...(sat ? [{ x: t.train.wx + (a.p.x - t.train.wx) * 0.3, z: a.p.z, r: 0.2 }] : []), { x: t.train.wx - out * 0.1, z: dz + (this.r() - 0.5) * 0.3, r: 0.3 }, { x: x0 + out * (EDGE - 1.1), z: dz + (this.r() - 0.5) * 0.4, r: 0.35 }, { x: x0 + out * 2, z: dz + (x0 ? 4 : -4) }, ...this.ascend(a, t.line)]; a.train = null; a.done = () => this.leave(a);
    }
    if (!this.boards(t)) return;
    for (const a of this.agents) if (a.mode === 'wait' && a.track === key(t.line, t.dir)) { a.pause = 1.4 + this.r() * 1.2; a.boarding = true; }
  }
  private leave(a: Agent) { a.leaving = true; a.mode = 'stroll'; this.nextStroll(a); }
  /** Someone still has to come out of this door. */
  private coming(t: Track, dz: number) { for (const a of this.agents) if (a.exit === dz && a.mode === 'walk' && Math.abs(a.p.y) < 0.6 && Math.abs(a.p.x - t.train.wx) < 2.2 && Math.abs(a.p.z - dz) < 6) return true; return false; }
  private inDoorway(t: Track, dz: number, me: Agent) { for (const a of this.agents) if (a !== me && a.mode === 'walk' && a.train === t && Math.abs(a.p.z - dz) < 0.8 && Math.abs(a.p.x - t.train.wx) < 1.95 && Math.abs(a.p.x - t.train.wx) > 0.7) return true; return false; }

  private board(a: Agent, t: Track) {
    const [, dz] = t.train.doorNear(a.p.z), out = -t.dir, wide = a.p.bag ? 0.8 : 0, free = t.train.slots.filter((s) => !s.who).map((s) => ({ s, d: Math.abs(t.train.toWorld(s.x, s.z)[1] - dz) + (s.sit ? 0 : 2 - wide - a.habit) + this.r() * 3 })).sort((p, q) => p.d - q.d);
    if (!free.length) { a.boarding = false; return; }
    const s = free[0].s; s.who = a.p; a.slot = s; this.release(a);
    const [sx, sz] = t.train.toWorld(s.x, s.z), o = (this.r() - 0.5) * 0.4; a.p.sit = 0; a.p.act = Act.Free; a.mode = 'walk'; a.boarding = false; a.train = t; a.exit = null; this.part(a);
    a.path = [{ x: t.train.wx + out * 2.1, z: dz + o + clamp(a.p.z - dz, -0.25, 0.25), r: 0.4 }, { x: t.train.wx - out * 0.1, z: dz + o, r: 0.35 }, { x: t.train.wx + (sx - t.train.wx) * 0.25, z: sz, r: 0.3 }]; a.done = () => this.settle(a, t, s);
  }
  /** A passenger is crossing the door line. */
  inDoor(t: Track): boolean { for (const a of this.agents) if (a.mode === 'walk' && a.p.y < 1 && t.train.blocked(a.p.x, a.p.z)) return true; return false; }
  cleared(t: Track) { for (const a of [...this.agents]) if (a.train === t) this.kill(a); }

  // ---------- small habits
  /** What to do with the hands while nothing happens. */
  private fidget(a: Agent, dt: number) {
    a.idle -= dt; if (a.idle > 0) return; const p = a.p, k = this.r(), h = a.habit;
    a.idle = 5 + this.r() * 14; if (p.model.staff || a.mate) return;
    if (p.sit) p.act = k < 0.3 + h * 0.45 && p.model.age < 0.8 ? Act.Phone : Act.Sit;
    else p.act = k < 0.12 + h * 0.4 && p.model.age < 0.8 ? Act.Phone : k < 0.62 ? Act.Pockets : k < 0.74 ? Act.Cross : Act.Free;
  }
  private gaze(a: Agent, x: number, y: number, z: number) { a.eye.x = x; a.eye.y = y; a.eye.z = z; a.p.look = a.eye; }
  private face(a: Agent, x: number, z: number, dt: number, k = 3) { a.p.ry = turn(a.p.ry, Math.atan2(x - a.p.x, z - a.p.z), k * dt); }
  /** Companions face each other and take turns to speak. */
  private chat(a: Agent, dt: number, stand: boolean) {
    const b = a.mate!, p = a.p, q = b.p; this.gaze(a, q.x, q.y + 1.52 * q.scale * (q.model.height / 1.72) * (q.sit ? 0.76 : 1), q.z);
    if (stand && !p.sit) this.face(a, q.x + Math.sin(a.habit * 9) * 0.4, q.z, dt); p.act = Act.Talk;
    if (a.p.id < b.p.id) { a.idle -= dt; if (a.idle < 0) { a.idle = 2 + this.r() * 4.5; const me = this.r() < 0.5, both = this.r() < 0.16; p.talking = me && !both; q.talking = !me && !both; } }
  }
  /** Strangers glance at whoever comes close. */
  private notice(a: Agent, dt: number): boolean {
    const p = a.p, e = this.eye, d = Math.hypot(e.x - p.x, e.z - p.z); a.glance -= dt;
    if (d < 2.4 && Math.abs(e.y - p.y) < 1 && a.glance < -6 && this.r() < dt * 0.9) a.glance = 0.9 + this.r() * 1.3;
    if (a.glance <= 0 || d > 3.2) return false; this.gaze(a, e.x, e.y + 1.62, e.z); return true;
  }

  private waiting(a: Agent, t: Track | undefined, dt: number) {
    const p = a.p; p.pace = 0; p.look = null;
    const near = t && t.train.present && (t.state === 'arriving' || t.state === 'open');
    if (a.mate && !(near && t.state === 'arriving' && t.train.z > -45)) this.chat(a, dt, true);
    else {
      this.fidget(a, dt); p.talking = false;
      if (!p.sit) p.ry = turn(p.ry, a.home, 2 * dt);
      if (near && t.state === 'arriving') {
        // Everyone looks along the track at the coming train; those on benches get up.
        if (p.act === Act.Phone && a.habit < 0.75) { p.act = Act.Free; a.idle = 6; }
        if (p.act !== Act.Phone) { const nose = t.train.wz + t.dir * 38; this.gaze(a, t.train.wx, 1.7, (nose - p.z) * t.dir < 0 ? nose : p.z + t.dir * -3); }
        if (a.seat && t.train.z > -32 - a.habit * 20) { const q = this.freePlace(t, p.z); if (q) { this.release(a); a.place = q; q.who = a; p.sit = 0; p.act = Act.Free; a.mode = 'walk'; a.pause = 0.7; a.path = [{ x: q.x, z: q.z, r: 0.25 }]; a.done = () => { this.wait(a, t); if (t.state === 'open') { a.boarding = true; a.pause = 0.3; } }; return; } }
      } else if (!this.notice(a, dt) && !p.sit && a.habit > 0.4 && a.idle < 3 && p.act !== Act.Phone) this.gaze(a, p.x + Math.sin(a.home) * 9, 2.6, p.z + 6 * Math.sin(a.habit * 40)); // the board above the track
    }
    if (!a.boarding || a.pause > 0) return;
    if (!t || t.state !== 'open' || t.t > 15.5) { a.boarding = false; return; }
    const [, dz] = t.train.doorNear(p.z); if (t.t < 11 && (this.coming(t, dz) || this.inDoorway(t, dz, a))) { a.pause = 0.25 + this.r() * 0.35; return; }
    this.board(a, t);
  }

  private queueing(a: Agent, dt: number): Way | null {
    const d = a.desk!, i = d.line.indexOf(a), p = a.p, f = front(d.s, DESK_AT[d.kind] + i * GAP), wob = i ? Math.sin(a.habit * 30) * 0.12 : 0, to = { x: f.x + Math.cos(d.s.ry) * wob, z: f.z - Math.sin(d.s.ry) * wob, r: 0.12 }, off = Math.hypot(to.x - p.x, to.z - p.z);
    if (off > (p.pace > 0.1 ? 0.12 : 0.3)) { if (off > 1.4) p.look = null; if (p.act !== Act.Free && p.act !== Act.Phone) p.act = Act.Free; return to; }
    p.pace = 0; p.reach = null; this.face(a, d.s.x, d.s.z, dt, 4);
    if (i) { this.fidget(a, dt); const n = d.line[0].p; if (!this.notice(a, dt)) { if (a.idle % 5 < 1.6) this.gaze(a, n.x, n.y + 1.4, n.z); else p.look = null; } return null; }
    a.served += dt; const h = front(d.s, 0.43);
    if (d.kind === 'machine') { a.hand.x = h.x; a.hand.y = RISE + 1.36; a.hand.z = h.z; p.reach = a.hand; p.act = a.served > 6.2 + a.habit * 4 ? Act.Tap : Act.Touch; if (p.act === Act.Tap) a.hand.y = RISE + 0.98; this.gaze(a, h.x, RISE + 1.4, h.z); } else {
      const c = d.clerk?.p; p.talking = a.served % 3.4 < 1.5; p.act = a.served > 5 + a.habit * 4 ? Act.Tap : p.act === Act.Tap || p.act === Act.Phone ? Act.Free : p.act;
      if (c) { this.gaze(a, c.x, RISE + 1.42, c.z); this.gaze(d.clerk!, p.x, p.y + 1.5, p.z); c.talking = !p.talking && a.served > 1.4; } if (p.act === Act.Tap) { a.hand.x = h.x; a.hand.y = RISE + 1.08; a.hand.z = h.z; p.reach = a.hand; }
    }
    if (a.served > 7.5 + a.habit * 6) { const done = a.done!; if (d.clerk) { d.clerk.p.talking = false; d.clerk.p.look = null; } this.release(a); a.done = null; p.talking = false; p.reach = null; p.look = null; p.act = Act.Free; done(); }
    return null;
  }

  update(dt: number, tracks: Track[], px: number, py: number, pz: number) {
    if (!this.st || dt <= 0) return;
    this.t += dt; this.eye.x = px; this.eye.y = py; this.eye.z = pz;
    this.spawnIn -= dt; if (this.spawnIn < 0) { this.spawnIn = 2.0 + this.r() * 2.4; this.inbound(tracks, false); }
    const list = [...this.agents];
    for (const a of list) {
      const p = a.p; if (!p.alive) continue;
      a.pause = Math.max(0, a.pause - dt);
      if (a.mode === 'ride') { this.riding(a, dt); continue; }
      if (a.mode === 'still') { p.pace = 0; if (a.mate) this.chat(a, dt, true); else if (p.act !== Act.Clerk && !this.notice(a, dt)) p.look = null; continue; }
      if (a.leaving && (Math.abs(py - p.y) > 4 || Math.hypot(px - p.x, pz - p.z) > 46)) { this.kill(a); continue; }
      if (a.mode === 'wait') { this.waiting(a, tracks.find((k) => key(k.line, k.dir) === a.track), dt); continue; }
      let w: Way | undefined | null;
      if (a.mode === 'queue') { w = this.queueing(a, dt); if (!w) continue; }
      else if (a.mode === 'follow') { const m = a.mate!.p, s = Math.sin(m.ry), c = Math.cos(m.ry); w = { x: m.x + c * 0.66 + s * 0.12, z: m.z - s * 0.66 + c * 0.12, r: 0 }; this.chat(a, dt, false); }
      else {
        // Standing inside a train that has already left: just take the slot.
        if (a.train && a.slot && a.train.state !== 'open' && a.train.state !== 'closing') { this.settle(a, a.train, a.slot); continue; }
        if (a.pause > 0 || !a.path.length) {
          p.pace = damp(p.pace, 0, 9, dt); if (a.mode === 'stroll') { if (a.mate) this.chat(a, dt, true); else { this.fidget(a, dt); if (!this.notice(a, dt)) p.look = null; } }
          if (a.pause <= 0 && !a.path.length && a.done) { const d = a.done; a.done = null; d(); } continue;
        }
        w = a.path[0]; if (a.mate) this.chat(a, dt, false); else { p.look = null; if (p.act !== Act.Free && p.act !== Act.Rail && p.act !== Act.Tap && !(p.act === Act.Pockets && a.habit < 0.5)) p.act = Act.Free; this.notice(a, dt); }
      }
      this.go(a, w, dt, list, tracks);
    }
  }

  private riding(a: Agent, dt: number) {
    const p = a.p, t = a.train!; this.pin(a); if (a.driver) { this.gaze(a, p.x, 1.3, p.z + t.dir * 14); return; } if (p.sit) this.fidget(a, dt);
    if (!this.notice(a, dt)) { if (t.state === 'arriving' && t.train.z > -60 && p.act !== Act.Phone) this.gaze(a, p.x + (a.habit - 0.5) * 2 - t.dir * -3, 1.7, p.z - t.dir * 2); else p.look = null; }
  }

  /** One step along the way: steering, escalators, stairs and gates. */
  private go(a: Agent, w: Way, dt: number, list: Agent[], tracks: Track[]) {
    const p = a.p, dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz), world = this.st.world;
    const g = world.ground(p.x, p.z, p.y + 0.1), on = g?.floor, k = on?.k ?? 1; p.step = null;
    if (on?.lane) { this.belted(a, w, on.lane, dt, list); return; }
    if (p.act === Act.Rail) { p.act = Act.Free; p.reach = null; }
    if (on?.ramp && on.tread) p.step = footOnStairs(on.ramp, on.tread, p.y, p.z);

    if (w.gate && !w.gate.passable) {
      if (d < 0.62 && w.gate.kind === 'in') { p.act = Act.Tap; a.hand.x = w.gate.x - 0.475; a.hand.y = RISE + 1.05; a.hand.z = this.st.layout.gateZ - 0.36; p.reach = a.hand; this.gaze(a, a.hand.x, a.hand.y, a.hand.z); }
      if (d < 0.3) { p.pace = damp(p.pace, 0, 9, dt); p.ry = turn(p.ry, w.gate.kind === 'in' ? 0 : Math.PI, 6 * dt); a.stuck = 0; a.served += dt; if (a.served > (w.gate.kind === 'in' ? 0.55 : 0.05)) w.gate.admit(2.2); return; }
    } else if (d < (w.r ?? 0.7) && a.mode !== 'follow' && a.mode !== 'queue') {
      if (w.gate) { w.gate.admit(1.8); a.served = 0; p.act = Act.Free; p.reach = null; } a.path.shift(); a.stuck = 0; a.last = 999; if (!a.path.length && a.done) { const f = a.done; a.done = null; f(); } return;
    }
    let sp = a.speed * (a.hurry && a.mode === 'walk' ? 1.12 : 1), ux = dx / (d || 1), uz = dz / (d || 1);
    // The train is standing with open doors: run for it.
    if (a.mode === 'walk' && a.place && p.y < 0.5 && a.path.length <= 2 && !a.train) {
      const t = tracks.find((k) => key(k.line, k.dir) === a.track); if (t && t.state === 'open') { const far = Math.hypot(t.train.wx - p.x, a.place.z - p.z); if (far / 2.5 < 14.5 - t.t) { sp = p.model.stoop > 0.1 ? 1.5 : 2.5; if (far < 6 && t.t > 3) { this.board(a, t); return; } } }
    }
    if (!w.gate && !w.lane && !a.train && a.exit === null && a.ghost <= 0 && !(p.y > RISE - 1 && p.y < RISE + 1 && Math.abs(p.z - this.st.layout.gateZ) < 1.7)) { const c = this.things.detour(p, w); if (c) { const l = Math.hypot(c.x - p.x, c.z - p.z) || 1; ux = (c.x - p.x) / l; uz = (c.z - p.z) / l; } }
    if (a.mode === 'follow') { sp = clamp(d * 2.2, 0, 2.2); if (d < 0.12) sp = 0; }
    else if (a.mate?.mode === 'follow') { const m = a.mate.p; if (Math.hypot(m.x - p.x, m.z - p.z) > 1.8) sp *= 0.5; }
    if (a.mode === 'queue') sp = Math.min(sp, 0.35 + d * 1.6);
    // Leave room on the step in front before getting on.
    if (w.lane && d < 0.75) for (const o of list) if (o !== a && Math.abs(o.p.x - w.x) < 0.3 && Math.abs(o.p.z - w.z) < 0.4 + 0.55 / w.lane.ramp.k && (o.p.z - p.z) * w.lane.belt > 0.05) { sp = 0; a.stuck = 0; break; }
    if (a.ghost <= 0) {
      // Steer around others, wait behind a queue.
      for (const o of list) if (o !== a && o !== a.mate && Math.abs(o.p.y - p.y) < 1 && o.mode !== 'ride') {
        const ox = o.p.x - p.x, oz = o.p.z - p.z, od = Math.hypot(ox, oz); if (od > 1.15 || od < 1e-3) continue;
        const f = (ox * ux + oz * uz) / od, k = (1.15 - od) * (a.mode === 'queue' ? 0.2 : 0.5);
        // Slow down behind others; step to the right of those who stand or come towards.
        const along = o.p.pace > 0.25 ? Math.sin(o.p.ry) * ux + Math.cos(o.p.ry) * uz : 0; if (f > 0.72 && along > 0.3) sp *= clamp((od - 0.46) / 0.5, 0.05, 1);
        const pass = f > 0.5 && along < 0.3 ? 1.5 : 0; ux -= (ox / od) * k + (oz / od) * k * pass; uz -= (oz / od) * k - (ox / od) * k * pass;
      }
      const qx = this.eye.x - p.x, qz = this.eye.z - p.z, qd = Math.hypot(qx, qz);
      if (qd < 1.2 && Math.abs(this.eye.y - p.y) < 1) { const f = (qx * ux + qz * uz) / (qd || 1); if (f > 0.6) sp *= clamp((qd - 0.5) / 0.6, 0.05, 1); ux -= (qx / (qd || 1)) * 0.6; uz -= (qz / (qd || 1)) * 0.6; }
    }
    const ul = Math.hypot(ux, uz) || 1, x0 = p.x, z0 = p.z; p.x += ((ux / ul) * sp + (on?.belt ?? 0)) * dt; p.z += ((uz / ul) * sp * dt) / k;
    if (a.ghost <= 0 && !w.gate && !a.train && a.exit === null) world.resolve(p, 0.2);
    if (a.exit !== null && Math.abs(p.x - this.hallX(this.st.info.lines[Math.abs(p.x) > HALL_B / 2 ? 1 : 0])) < EDGE - 0.6) a.exit = null;
    a.ghost = Math.max(0, a.ghost - dt); a.stuck += dt; if (a.stuck > 1.6) { if (Math.abs(a.last - d) < 0.35 && a.mode !== 'follow' && a.mode !== 'queue') { if (a.mode === 'stroll') this.nextStroll(a); else a.ghost = 2.4; } a.last = d; a.stuck = 0; }
    if (g) p.y = damp(p.y, g.y, 14, dt);
    // The legs show the real speed; on slow shuffles the body keeps its direction.
    const v = Math.hypot(p.x - x0 - (on?.belt ?? 0) * dt, (p.z - z0) * k) / dt; p.pace = damp(p.pace, v < 0.08 ? 0 : v, 9, dt);
    if (v > 0.12) p.ry = turn(p.ry, a.mode === 'follow' && d < 0.4 ? a.mate!.p.ry : Math.atan2(p.x - x0, p.z - z0), 6 * dt);
  }

  /** On the escalator: right side stands with a hand on the rail, left side walks. */
  private belted(a: Agent, w: Way, l: Lane, dt: number, list: Agent[]) {
    const p = a.p, r = l.ramp, belt = l.belt, e = Math.sign(belt), off = p.x - l.x, right = off * -e > 0, y = (z: number) => rampY(r, z);
    if (a.path[0]?.lane) a.path.shift();
    let walk = a.hurry && !right ? 0.72 : 0; if (walk) for (const o of list) if (o !== a && Math.abs(o.p.x - p.x) < 0.35 && Math.abs(o.p.y - p.y) < 1) { const q = (o.p.z - p.z) * e * r.k; if (q > 0.05 && q < 0.95) { walk = 0; break; } }
    p.z += (belt + (e * walk) / r.k) * dt; const flat = p.y < r.y0 + 0.25 || p.y > r.y1 - 0.25;
    // Those who stand settle on the middle of a step.
    if (!walk && !flat) p.z = damp(p.z, stepCentre(l, p.z, this.clock), 2.5, dt);
    p.x = damp(p.x, l.x + (right ? -e : e) * 0.26, 3, dt); p.pace = damp(p.pace, walk, 8, dt); p.ry = turn(p.ry, e > 0 ? 0 : Math.PI, 5 * dt);
    p.y = damp(p.y, y(p.z), 18, dt); p.step = walk ? footOnBelt(l, p.y, p.z, this.clock) : null;
    // The rail is 0.3 m ahead; the slope is the same on the plan and in reality.
    if (right) { p.act = Act.Rail; a.hand.x = l.x - e * 0.57; a.hand.y = y(p.z + e * 0.3) + 0.99; a.hand.z = p.z + e * 0.3; p.reach = a.hand; } else { p.act = Act.Free; p.reach = null; }
    if (!p.look) { const z = p.z + e * 6; this.gaze(a, p.x + (a.habit - 0.5) * 7, y(z) + 1.6, z); }
    if (Math.abs(w.z - p.z) < 0.3) a.path.shift();
  }
  /** Time that drives the steps of the escalators. */
  clock = 0;

  /** Soft push so the player does not walk through people. */
  push(b: { x: number; y: number; z: number }, dt: number) {
    for (const a of this.agents) { if (Math.abs(a.p.y - b.y) > 1 || (a.mode === 'ride' && a.p.sit)) continue; const dx = b.x - a.p.x, dz = b.z - a.p.z, d = Math.hypot(dx, dz); if (d < 0.5 && d > 1e-3) { const k = Math.min(0.5 - d, 4 * dt); b.x += (dx / d) * k; b.z += (dz / d) * k; } }
  }
  get size() { return this.agents.size; }
}

function turn(a: number, b: number, k: number) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + clamp(d, -k, k); }
