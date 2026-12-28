/** The game loop: ties the station, trains, people, player, light, sound and interface together. */
import * as THREE from 'three';
import { Renderer, type Quality } from '../gfx/Renderer';
import { LightRig, makeEnv, type Rig } from '../gfx/LightRig';
import { warmSurfaces } from '../gfx/textures';
import { LINES, STATIONS, nextStation, type StationId } from '../data/network';
import { HALL_B, Station } from '../world/Station';
import { Tunnels } from '../world/Tunnels';
import { HINT, wayAt } from '../world/ways';
import { hallRig, transferRig, trainRig, vestRig } from '../world/Rigs';
import type { Gate } from '../world/Gates';
import { GROUND, RISE } from '../world/layout';
import { Dispatcher, type Track } from '../train/Dispatcher';
import { TRAIN_HALF, type Slot } from '../train/Train';
import { Crowd } from '../people/Crowd';
import { Director } from '../people/Director';
import { Player } from '../core/Player';
import { Wallet } from '../core/Wallet';
import { clamp, smooth } from '../core/math';
import { AudioEngine, Voice } from './Audio';
import { UI, type Host, type Settings } from '../ui/UI';

type Zone = 'street' | 'vest' | 'hall' | 'transfer' | 'train';
interface Action { text: string; run(): void }
const COFFEE = 120, STORE = 'barnaul-metro';

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class Game implements Host {
  readonly R: Renderer;
  readonly scene = new THREE.Scene();
  readonly player = new Player();
  readonly wallet = new Wallet();
  readonly audio = new AudioEngine();
  readonly voice = new Voice();
  readonly ui: UI;
  readonly dispatcher: Dispatcher;
  readonly director: Director;
  settings: Settings = { quality: 'medium', volume: 0.7, voice: true, time: 'dusk', mouse: 1 };
  station: Station | null = null;
  /** Track whose train carries the player. */
  riding: Track | null = null;
  playing = false;
  time = 0;
  zone: Zone = 'street';
  private lights!: LightRig; private crowd = new Crowd(); private tunnels!: Tunnels;
  private seatSlot: Slot | null = null; private hallSeat: { taken: boolean } | null = null;
  private paid = false; private action: Action | null = null; private nextUp: { id: StationId; ready: Promise<Station>; got: Station | null } | null = null;
  private busy = false; private last = 0; private boardT = 0; private hot = 0; private coffee = 0; private frames = 0; private lastPlate = ''; private vis = { d: 999, speed: 0 }; private warned = 0; private readonly focus = new THREE.Vector3();

  constructor(private canvas: HTMLCanvasElement, root: HTMLElement) {
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(STORE) ?? '{}')); } catch { /* storage may be blocked */ }
    this.ui = new UI(root, this);
    this.R = new Renderer(canvas);
    this.director = new Director(this.crowd);
    this.dispatcher = new Dispatcher({
      say: (text, t, kind) => this.announce(text, t, kind),
      sound: (n, t) => { const k = clamp(1 - Math.max(0, this.trackDist(t) - 4) / 60, 0, 1) * (this.riding === t ? 1 : 0.7); if (n === 'warn') this.audio.warn(k); else this.audio.doors(n === 'doors-open', k); },
      populate: (t) => this.director.populate(t),
      opened: (t) => this.director.opened(t),
      cleared: (t) => this.director.cleared(t),
      blocked: (t) => this.director.inDoor(t) || t.train.blocked(this.player.x, this.player.z) && Math.abs(this.player.y - t.train.oy) < 1,
      aboard: (t) => this.riding === t,
      enterTunnel: (_t, next) => { void this.prepare(next); },
    });
    this.player.onStep = (s, run) => this.audio.step(s, run);
    this.bind();
  }

  // ---------- loading
  async load() {
    const ui = this.ui;
    ui.progress(0.03, 'Загружаем шрифты');
    await Promise.all(['700 20px "Onest Variable"', '700 20px "Unbounded Variable"'].map((f) => document.fonts.load(f, 'Жж')));
    this.R.setQuality(this.settings.quality);
    this.scene.environment = makeEnv(this.R.gl);
    this.lights = new LightRig(this.scene, this.R.shadowSize);
    this.R.gl.shadowMap.autoUpdate = false;
    ui.progress(0.08, 'Полируем мрамор и гранит');
    await warmSurfaces((k) => ui.progress(0.08 + k * 0.34, 'Полируем мрамор и гранит'), frame);
    ui.progress(0.43, 'Собираем пассажиров'); await frame(); await this.crowd.load();
    ui.progress(0.44, 'Выводим поезда из депо'); await frame();
    for (const t of this.dispatcher.trains()) { this.scene.add(t.group); await frame(); }
    this.tunnels = new Tunnels(); this.tunnels.group.traverse((o) => o.layers.set(1)); this.scene.add(this.tunnels.group, this.crowd.group);
    this.audio.volume = this.settings.volume; this.voice.enabled = this.settings.voice; this.voice.volume = this.settings.volume; this.player.sensitivity = this.settings.mouse;
    await this.open('sovetov', (k) => ui.progress(0.5 + k * 0.3, 'Строим станцию'));
    ui.progress(0.82, 'Настраиваем свет');
    await this.compile((k) => ui.progress(0.82 + k * 0.17, 'Настраиваем свет'));
    ui.showMenu('sovetov');
    this.last = performance.now(); this.R.gl.setAnimationLoop((t) => this.loop(t));
    await frame(); ui.progress(1, 'Готово'); ui.loaded();
  }

  /** Compile every shader up front, with everything visible, so that walking does not stutter. */
  private async compile(step?: (k: number) => void) {
    const all: THREE.Object3D[] = []; this.scene.traverse((o) => { if (!o.visible) { all.push(o); o.visible = true; } });
    this.R.camera.updateMatrixWorld();
    const job = this.R.gl.compileAsync(this.scene, this.R.camera); let done = false; void job.then(() => { done = true; });
    for (let k = 0; !done && k < 400; k++) { step?.(1 - Math.exp(-k / 25)); await wait(50); }
    for (const o of all) o.visible = false;
  }

  private build(id: StationId, breathe: () => Promise<void>) { return Station.build(id, this.settings.time, breathe); }

  private async open(id: StationId, step?: (k: number) => void) {
    let n = 0; const total = STATIONS[id].lines.length > 1 ? 11 : 9;
    const st = await this.build(id, async () => { step?.(Math.min(1, ++n / total)); await frame(); });
    this.attach(st, null);
  }

  /** Swap the world for another station. keep: the track the player is riding on. */
  private attach(st: Station, keep: Track | null) {
    const old = this.station;
    this.director.clear(keep);
    this.station = st; this.scene.add(st.group);
    st.street.setTime(this.settings.time);
    this.dispatcher.open(st, keep);
    this.riding = keep ? this.dispatcher.tracks.find((t) => t.train === keep.train) ?? null : null;
    this.tunnels.setTracks(st.halls.flatMap((h) => [{ x: h.ox - 7.5, side: -1 as const }, { x: h.ox + 7.5, side: 1 as const }]), true);
    this.director.enter(st, this.dispatcher.tracks, this.riding);
    this.boardT = 0;
    if (old) { this.scene.remove(old.group); setTimeout(() => old.dispose(), 400); }
  }

  /** Build the next station piece by piece while the train is moving. */
  private prepare(id: StationId): Promise<Station> {
    if (this.nextUp?.id === id) return this.nextUp.ready;
    this.dropNext();
    const slot = { id, got: null as Station | null, ready: null as unknown as Promise<Station> };
    slot.ready = this.build(id, () => wait(this.hot > 0 ? 20 : 260)).then(async (s) => {
      // Upload textures one by one ahead of time.
      const seen = new Set<THREE.Texture>(); s.group.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; for (const t of [m?.map, m?.normalMap, m?.roughnessMap]) if (t) seen.add(t); });
      let k = 0; for (const t of seen) { this.R.gl.initTexture(t); if (++k % 6 === 0) await wait(30); }
      await this.R.gl.compileAsync(s.group, this.R.camera, this.scene).catch(() => undefined);
      slot.got = s; return s;
    });
    this.nextUp = slot;
    return slot.ready;
  }

  /** Forget a station that was being prepared but will not be needed. */
  private dropNext() { const old = this.nextUp; this.nextUp = null; if (old) void old.ready.then((s) => { if (s !== this.station) s.dispose(); }); }

  // ---------- Host
  here() { return this.station?.info.id ?? null; }
  sound(n: 'click' | 'coins' | 'print' | 'deny' | 'ok') { this.audio[n](); }
  apply(s: Partial<Settings>) {
    Object.assign(this.settings, s);
    try { localStorage.setItem(STORE, JSON.stringify(this.settings)); } catch { /* storage may be blocked */ }
    if (s.quality) { this.R.setQuality(s.quality as Quality); this.lights.sun.shadow.mapSize.setScalar(this.R.shadowSize); this.lights.sun.shadow.map?.dispose(); this.lights.sun.shadow.map = null; }
    if (s.volume !== undefined) { this.audio.setVolume(s.volume); this.voice.volume = s.volume; }
    if (s.voice !== undefined) { this.voice.enabled = s.voice; if (!s.voice) this.voice.stop(); }
    if (s.mouse !== undefined) this.player.sensitivity = s.mouse;
    if (s.time) this.station?.street.setTime(s.time);
  }
  begin(id: StationId) { this.audio.start(); this.audio.click(); void this.travel(id, 'street'); }
  async travel(id: StationId, place: 'street' | 'platform') {
    if (this.busy) return; this.busy = true;
    this.unseat(); this.riding = null; this.paid = false; this.dropNext(); this.voice.stop();
    if (id !== this.station?.info.id) {
      this.playing = false; this.ui.progress(0.1, `Едем на станцию «${STATIONS[id].name}»`); await wait(60);
      await this.open(id, (k) => this.ui.progress(0.1 + k * 0.7, `Едем на станцию «${STATIONS[id].name}»`));
      await this.compile((k) => this.ui.progress(0.8 + k * 0.2, 'Настраиваем свет'));
      this.ui.loaded();
    }
    if (place === 'street') { const [sx, sz, tx, tz] = this.station!.street.spawn; this.player.place(sx, GROUND, sz, Math.atan2(-(tx - sx), -(tz - sz))); this.player.pitch = 0.08; } else { const [x, z] = this.freeSpot(); this.player.place(x, 0, z, Math.PI); }
    this.ui.hideMenu(); this.playing = true; this.busy = false; this.lastPlate = '';
    this.ui.close(); this.resume();
  }
  /** A place on the platform with a clear view along the hall. */
  private freeSpot(): [number, number] {
    const w = this.station!.world;
    for (const len of [9, 6, 3]) for (let z = -38; z < -18; z += 1.5) for (const x of [0, 1.6, -1.6, 3, -3]) if (!w.boxes.some((b) => b.y0 < 1.7 && b.y1 > 0.3 && b.x0 < x + 0.8 && b.x1 > x - 0.8 && b.z0 < z + len && b.z1 > z - 0.6)) return [x, z];
    return [0.6, -34];
  }
  /** Start by the avenue, looking at the entrance with the landmark behind it. */
  resume() { if (this.playing) this.lock(); }
  toMenu() { this.playing = false; this.unseat(); if (this.riding) { const id = this.station!.info.id; this.riding = null; void this.open(id); } this.dropNext(); this.unlock(); this.voice.stop(); this.ui.showMenu(this.station!.info.id); }

  // ---------- input
  private lock() {
    this.canvas.focus({ preventScroll: true }); if (document.pointerLockElement === this.canvas) return;
    try { const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => this.ui.needClick(true)); } catch { this.ui.needClick(true); }
  }
  private unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  private bind() {
    const c = this.canvas, p = this.player; let drag = false, moved = 0;
    document.addEventListener('pointerlockchange', () => {
      p.locked = document.pointerLockElement === c;
      if (p.locked) { this.ui.needClick(false); return; }
      // The browser may drop and regain the lock in one go: open the pause menu only when it stays lost.
      setTimeout(() => { if (!document.pointerLockElement && this.playing && !this.ui.modal && !this.busy && document.hasFocus()) { p.keys.clear(); this.ui.showPause(); } }, 140);
    });
    c.addEventListener('pointerdown', () => { if (!this.playing) return; drag = true; moved = 0; this.audio.start(); if (!p.locked) this.lock(); });
    window.addEventListener('pointerup', () => { if (drag && p.locked && moved < 4 && this.action) this.action.run(); drag = false; });
    window.addEventListener('mousemove', (e) => { if (!this.playing || this.ui.modal) return; if (p.locked || drag) { p.look(e.movementX, e.movementY); moved += Math.abs(e.movementX) + Math.abs(e.movementY); } });
    window.addEventListener('blur', () => p.keys.clear());
    window.addEventListener('keydown', (e) => {
      if (!this.playing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.ui.modal) { if (e.code === 'Escape' || (e.code === 'KeyM' && this.ui.modal === 'map')) { e.preventDefault(); this.ui.close(); } return; }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      p.keys.add(e.code); if (e.repeat) return;
      if (e.code === 'KeyE') this.action?.run();
      else if (e.code === 'KeyM') { this.dialog(() => this.ui.showMap()); }
      else if (e.code === 'KeyT') { const o = ['day', 'dusk', 'night'] as const, n = o[(o.indexOf(this.settings.time) + 1) % 3]; this.apply({ time: n }); this.ui.toast({ day: 'День', dusk: 'Сумерки', night: 'Ночь' }[n], '', 1.6); }
      else if (e.code === 'Escape' && !p.locked) this.dialog(() => this.ui.showPause());
    });
    window.addEventListener('keyup', (e) => p.keys.delete(e.code));
    document.addEventListener('visibilitychange', () => { this.audio.suspend(document.hidden); this.last = performance.now(); });
  }
  /** Show a dialog first, then release the mouse, so that the release does not open the pause menu. */
  private dialog(show: () => void) { this.player.keys.clear(); this.ui.prompt(null); show(); this.unlock(); }

  // ---------- helpers
  private trackDist(t: Track) { const p = this.player, x = Math.abs(p.x - t.train.wx), z = Math.max(0, Math.abs(p.z - t.train.wz) - TRAIN_HALF); return Math.hypot(x, z, (p.y - t.train.oy) * 1.4); }
  private hallIndex() { return this.station!.halls.length > 1 && this.player.x > HALL_B / 2 ? 1 : 0; }
  private announce(text: string, t: Track, kind: 'platform' | 'train') {
    if (!this.playing) return;
    const on = kind === 'train' ? this.riding === t : !this.riding && this.zone === 'hall' && this.player.y < 3 && this.station!.halls[this.hallIndex()].line === t.line;
    if (!on) return; this.audio.gong(); this.ui.subtitle(text); setTimeout(() => this.voice.say(text), 950);
  }
  private unseat() { if (this.seatSlot) this.seatSlot.who = null; if (this.hallSeat) this.hallSeat.taken = false; this.seatSlot = this.hallSeat = null; this.player.stand(); }

  /** What E would do right now. */
  private findAction(): Action | null {
    const p = this.player, st = this.station!, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const faces = (x: number, z: number, reach: number, cone = 0.45) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); return d < reach && (d < 0.5 || (dx * fx + dz * fz) / d > cone); };
    if (p.seat) return { text: 'Встать', run: () => this.unseat() };
    if (this.riding) {
      const t = this.riding.train; let best: Slot | null = null, bd = 1.6;
      for (const s of t.slots) { if (!s.sit || s.who) continue; const [x, z] = t.toWorld(s.x, s.z), d = Math.hypot(x - p.x, z - p.z); if (d < bd && faces(x, z, 1.6, 0.6)) { bd = d; best = s; } }
      return best && { text: 'Сесть', run: () => { const s = best!; s.who = 'player'; this.seatSlot = s; const [x, z] = t.toWorld(s.x, s.z); p.sit({ x, y: t.oy, z, ry: s.ry + (t.dir > 0 ? 0 : Math.PI) }); } };
    }
    if (p.y > GROUND - 1) {
      if (st.street.kiosk && faces(...st.street.kiosk, 2.6)) return { text: `Купить кофе, ${COFFEE} ₽`, run: () => { if (this.coffee > 0) { this.ui.toast('Стаканчик ещё полный'); return; } if (this.wallet.spend(COFFEE)) { this.coffee = 40; this.audio.coins(); this.ui.toast('Горячий кофе в морозный вечер. Спасибо!', 'good'); } } };
      return null;
    }
    if (p.y > RISE - 0.5 && p.y < RISE + 0.5) {
      const GATE_Z = st.layout.gateZ, g = st.gates.list.find((q) => q.kind === 'in' && p.z < GATE_Z && faces(q.x - 0.2, GATE_Z - 0.6, 1.5, 0.2) && Math.abs(q.x - p.x) < 0.62);
      if (g) return this.paid ? null : { text: this.wallet.card !== null && this.wallet.card >= 40 ? 'Приложить карту «Алтын»' : this.wallet.tickets ? 'Приложить билет' : 'Приложить билет (его пока нет)', run: () => this.tap(g) };
      if (st.layout.machines.some((m) => faces(m.x, m.z, 2.1))) return { text: 'Билетный автомат', run: () => this.dialog(() => this.ui.showMachine()) };
      if (st.layout.windows.some((w) => faces(w.x, w.z, 1.9))) return { text: 'Обратиться в кассу', run: () => this.dialog(() => this.ui.showCash()) };
      return null;
    }
    if (p.y < 1) for (const h of st.halls) for (const s of h.seats) if (!s.taken && faces(s.x, s.z, 1.3, 0.4)) return { text: 'Сесть на скамью', run: () => { s.taken = true; this.hallSeat = s; p.sit({ x: s.x, y: 0, z: s.z, ry: s.ry }); } };
    return null;
  }
  private tap(g: Gate) {
    const r = this.wallet.tap();
    if (r.ok) { this.paid = true; g.admit(8); this.audio.ok(); this.ui.toast(r.text, 'good'); } else { g.deny(); this.audio.deny(); this.ui.toast(r.text, 'bad'); }
  }

  /** The gate line is one-way for the player: in only after paying, out only through the exit side. */
  private gateRules(z0: number) {
    const p = this.player, st = this.station!, GATE_Z = st.layout.gateZ; if (Math.abs(p.y - RISE) > 0.6 || Math.abs(p.z - GATE_Z) > 3) return;
    const lane = p.x < 0 ? 'in' : 'out', S = 0.42;
    if (lane === 'in') {
      if (this.paid) { for (const g of st.gates.list) if (g.kind === 'in' && Math.abs(g.x - p.x) < 0.5 && p.z < GATE_Z + 0.4) g.admit(0.7); if (p.z > GATE_Z + 0.9) this.paid = false; }
      else if (z0 <= GATE_Z - S + 0.02 && p.z > GATE_Z - S) { p.z = GATE_Z - S; this.scold('Сначала приложите билет: наведите взгляд на турникет и нажмите E'); }
      if (z0 >= GATE_Z + S - 0.02 && p.z < GATE_Z + S && !this.paid) { p.z = GATE_Z + S; this.scold('Выход через турникеты с другой стороны от будки'); }
    } else {
      if (z0 <= GATE_Z - S + 0.02 && p.z > GATE_Z - S) { p.z = GATE_Z - S; this.scold('Здесь только выход. Вход через турникеты с другой стороны от будки'); }
      for (const g of st.gates.list) if (g.kind === 'out' && Math.abs(g.x - p.x) < 0.5 && p.z > GATE_Z - 0.3 && p.z < GATE_Z + 1.7) g.admit(0.8);
    }
  }
  private scold(t: string) { if (this.time - this.warned < 4) return; this.warned = this.time; this.audio.deny(); this.ui.toast(t, 'bad', 4.5); }

  // ---------- the loop
  private loop(now: number) {
    const real = Math.min(0.25, Math.max(0, (now - this.last) / 1000)); this.last = now;
    if (document.hidden) return;
    const dt = Math.min(real, 0.08); this.frames++;
    this.R.adapt(real);
    if (this.playing) this.step(this.ui.modal === 'pause' ? 0 : dt); else this.idle(dt);
    this.draw(dt);
  }
  /** Menu backdrop: a slow look around the square. */
  private idle(dt: number) {
    this.time += dt; this.director.clock = this.time; if (!this.station) return;
    this.dispatcher.update(dt); this.station.gates.update(dt); this.director.update(dt, this.dispatcher.tracks, 999, 0, 0);
    const a = this.time * 0.05, c = this.R.camera, p = this.player; p.x = 30 + Math.sin(a) * 6; p.z = -66 + Math.cos(a) * 5; p.y = GROUND; c.rotation.order = 'YXZ';
    c.position.set(p.x, GROUND + 6.4, p.z); c.rotation.set(0.04, -0.75 + Math.sin(a * 0.9) * 0.5, 0);
  }

  step(dt: number) {
    const p = this.player, st = this.station!; if (dt <= 0) return;
    this.time += dt; this.director.clock = this.time; this.ui.tick(dt); this.coffee = Math.max(0, this.coffee - dt);
    // F speeds the ride up; physics keeps small steps.
    const fast = this.riding && this.riding.state !== 'open' && p.keys.has('KeyF'), n = fast ? 5 : 1; this.hot = fast ? 1 : 0;
    for (let i = 0; i < n; i++) this.ride(dt);
    if (this.station !== st) return;
    const inside = this.riding, sealed = inside && inside.train.door < 0.3, z0 = p.z;
    p.update(dt, st.world, sealed ? inside.train.boxes : null, !!this.ui.modal);
    st.gates.update(dt); this.gateRules(z0);
    this.director.push(p, dt);
    if (inside && sealed) { const [lx, lz] = inside.train.toLocal(p.x, p.z), [x, z] = inside.train.toWorld(clamp(lx, -1, 1), clamp(lz, -TRAIN_HALF + 1.5, TRAIN_HALF - 1.5)); p.x = x; p.z = z; }
    if (!p.seat && (this.seatSlot || this.hallSeat)) { if (this.seatSlot) this.seatSlot.who = null; if (this.hallSeat) this.hallSeat.taken = false; this.seatSlot = this.hallSeat = null; }
    const was = this.riding; this.riding = this.dispatcher.tracks.find((t) => t.train.contains(p.x, p.y, p.z)) ?? null;
    if (this.riding && this.riding !== was) this.ui.setTask('', []);
    this.director.update(dt, this.dispatcher.tracks, p.x, p.y, p.z);
    if (this.riding && (this.riding.state === 'closing' || this.riding.state === 'departing')) { const nx = nextStation(this.riding.line, st.info.id, this.riding.dir); if (nx && this.riding.train.doorTarget === 0) void this.prepare(nx); }
    this.zoneNow(); this.hud(dt);
    p.camera(this.R.camera, inside ? inside.train.speed / 17 : 0, this.time);
  }

  /** Trains move here; whoever is aboard moves along. Swaps the station deep in the tunnel. */
  private ride(dt: number) {
    const r = this.riding, p = this.player, loc = r ? r.train.toLocal(p.x, p.z) : null;
    this.dispatcher.update(dt);
    if (!r || !loc) return;
    const n = this.nextUp;
    if (r.state === 'tunnel' && n?.got && r.t > 5) {
      this.dispatcher.rewind(r.train); this.nextUp = null;
      this.attach(n.got, r); r.train.place(); this.lastPlate = '';
    }
    const [x, z] = r.train.toWorld(loc[0], loc[1]); p.x = x; p.z = z;
    if (p.seat && this.seatSlot) { const [sx, sz] = r.train.toWorld(this.seatSlot.x, this.seatSlot.z); p.seat.x = p.x = sx; p.seat.z = p.z = sz; }
  }

  private zoneNow() {
    const p = this.player;
    this.zone = this.riding ? 'train' : p.y > 13.8 ? 'street' : p.y > 9.8 ? 'vest' : p.z > 43 ? 'transfer' : 'hall';
  }

  private hud(dt: number) {
    const p = this.player, st = this.station!, ui = this.ui, info = st.info, r = this.riding;
    this.action = ui.modal ? null : this.findAction(); ui.prompt(this.action?.text ?? null);
    const hall = st.halls[this.hallIndex()], nx = r && nextStation(r.line, info.id, r.dir), moving = r && (r.state === 'departing' || r.state === 'tunnel');
    if (r) ui.setWhere(r.line, moving && nx ? `Следующая: ${STATIONS[nx].name}` : info.name, moving ? LINES[r.line].name : r.state === 'arriving' ? 'Подъезжаем' : nx ? 'Поезд стоит на станции' : 'Конечная');
    else if (this.zone === 'street') ui.setWhere(null, info.name, 'Улица'); else if (this.zone === 'vest') ui.setWhere(null, info.name, 'Вестибюль'); else if (this.zone === 'transfer') ui.setWhere(null, info.name, 'Переход между линиями'); else ui.setWhere(hall.line, info.name, LINES[hall.line].name);
    const plate = `${info.id}${this.zone === 'hall' ? hall.line : this.zone}`;
    if (this.zone !== 'vest' && this.zone !== 'transfer' && this.zone !== 'train' && plate !== this.lastPlate) { this.lastPlate = plate; ui.plate(info.name, this.zone === 'street' ? `Выход ${p.x > 0 ? 1 : 2}. ${info.exits[p.x > 0 ? 0 : 1]}` : hall.spec ? info.theme : ''); }
    const w = this.wallet, ticket = w.tickets > 0 || (w.card ?? 0) >= 40;
    if (r) ui.setTask(moving ? 'Едем. Можно сесть или постоять у окна.' : r.state === 'arriving' ? 'Подъезжаем к станции.' : nx ? 'Поезд отправится через несколько секунд.' : 'Поезд дальше не идёт: выйдите на платформу.', moving ? [['F', 'держать, чтобы ускорить']] : []);
    else if (this.zone === 'street') ui.setTask(`Вход в метро — ${HINT[wayAt(info.id, p.x).house]}. Ищите красный знак «М».`, [['M', 'карта метро'], ['T', 'время суток']]);
    else if (this.zone === 'vest') ui.setTask(p.z > st.layout.gateZ ? 'Эскалатор вниз — к поездам, выход в город — правые турникеты.' : ticket ? 'Приложите билет к турникету слева от будки.' : 'Купите билет в автомате или в кассе.', [['M', 'карта метро']]);
    else ui.setTask(this.zone === 'transfer' ? 'Идите по указателям на другую линию.' : 'Время до поезда — на табло над платформой.', [['M', 'карта метро']]);
    // Departure boards tick once a second.
    this.boardT -= dt; if (this.boardT <= 0) { this.boardT = 1; const d = new Date(); for (const t of this.dispatcher.tracks) { st.halls.find((q) => q.line === t.line)!.board(t.dir, this.dispatcher.eta(t), d, t.since); if (this.riding === t) this.dispatcher.refresh(t, Math.floor(this.time) % 2 === 0); } }
  }

  /** Light, visibility, mirror and sound for the place the camera is in. */
  private draw(dt: number) {
    const st = this.station; if (!st) return;
    const p = this.player, r = this.riding, cam = this.R.camera, y = p.y, hi = this.hallIndex(), hall = st.halls[hi], under = y > RISE - 0.5 && Math.abs(p.x) > 11.6;
    const deep = !!r && Math.abs(r.train.wz) > 125, street = !r && (y > RISE + 0.4 && p.z < -84 || under || y > 13);
    const vest = !r && y > 12.4 ? true : !r && (hi === 0 && p.z < 20 || y > 8), hallsOn = !deep && (y < 10.7 || p.z > -73.6);
    const { shaft } = st.layout, share = shaft.share(p.x, y, p.z), upper = share >= 0.5 ? 1 : 0; st.settle(upper, [this.tunnels.group]);
    if (this.playing) { cam.position.y += (share - upper) * shaft.dy; cam.position.z += (share - upper) * shaft.dz; }
    st.street.group.visible = street; st.vest.visible = st.shaft.visible = vest; st.transfer.visible = !deep && st.halls.length > 1 && y < 7 && p.z > -10 && (p.z > 40 || !r);
    st.halls.forEach((h, i) => { h.group.visible = hallsOn && y < 13 && (i === hi || (y > 0.8 && p.z > 44)); });
    this.tunnels.group.visible = y < 9 && (!!r || p.z > -50); this.tunnels.follow(r ? p.z : clamp(p.z, -30, 30)); this.tunnels.dim(r && !st.halls.some((h) => h.group.visible && Math.abs(r.train.wz) < 70) ? 0.36 : 1);
    for (const t of this.dispatcher.tracks) { t.train.group.visible = t.train.present && y < 10.7 && (this.riding === t || !deep && t.train.ox === hall.ox); t.train.group.position.set(t.train.wx, t.train.oy - upper * shaft.dy, t.train.wz - upper * shaft.dz); }
    // Light
    let a: Rig, b: Rig, k = 0; const base = hallRig(hall.spec, hall.ox);
    if (r) { const [lx] = r.train.toLocal(p.x, p.z); a = b = trainRig(r.train.wx, r.train.oy, r.train.wz); if (r.train.door > 0.5 && lx > 0.85) { a = base; k = 1 - smooth(0.9, 1.3, lx) * 0.5; } }
    else if (y > 11.4) { a = vestRig(st.look); b = st.street.rig(p.x, p.z); k = smooth(11.6, 15.6, y); }
    else if (p.z > 43) { a = base; b = transferRig(HALL_B); k = smooth(0.8, 5, y); }
    else { a = base; b = vestRig(st.look); k = smooth(1.5, 9.5, y); }
    this.lights.apply(a, b, k, this.focus.set(p.x, y, p.z));
    // The middle of a long shaft is far from the lamps of both halls.
    if (!r && share > 0 && share < 1) this.lights.follow(cam.position, Math.min(1, Math.min(share, 1 - share) * shaft.depth * 0.22));
    this.R.exposure = this.lights.exposure; this.R.bloom = this.lights.bloom; this.R.aoAmount = this.lights.ao;
    this.R.mirrorY = street && y > 12 ? null : r ? (Math.abs(r.train.z) < 60 ? 0 : null) : y > 9 ? RISE : p.z > 43 && y > 2.8 ? 5.4 : 0;
    this.R.gl.shadowMap.needsUpdate = street && this.frames % 2 === 0;
    // Things that move
    if (vest) st.escalators.update(this.time); if (vest || st.transfer.visible) for (const f of st.tick) f(this.time);
    if (hallsOn) for (const f of hall.tick) f(this.time, dt);
    if (street) st.street.update(this.time, dt, cam, p.x, p.z);
    this.crowd.update(cam, dt, this.R.mirrorY, shaft, upper);
    // Sound
    let near = r; if (!near) { let bd = 1e9; for (const t of this.dispatcher.tracks) if (t.train.present) { const d = this.trackDist(t); if (d < bd) { bd = d; near = t; } } }
    this.vis.d = near ? this.trackDist(near) : 999; this.vis.speed = near ? near.train.speed : 0;
    const outdoors = this.playing ? smooth(11.5, 15.5, y) : 0.6;
    this.audio.update(dt, this.time, { speed: this.vis.speed, dist: y > 8 ? 999 : this.vis.d, aboard: !!r, street: outdoors, hall: r ? 0.15 : 1 - outdoors, escalator: r ? 0 : clamp(1 - Math.max(0, Math.abs(p.z + 60) - 10) / 22, 0, 1) * (Math.abs(p.x) < 14 ? 1 : 0) * (1 - outdoors), car: outdoors > 0.05 ? st.street.traffic.nearest(p.x, p.z) : { d: 999, v: 0 } });
    this.R.render(this.scene, this.time);
  }
}
