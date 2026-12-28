/** Timetable and train movement for the tracks of the current station, including the ride itself. */
import { LINES, LINE_IDS, STATIONS, headsign, nextStation, type Dir, type LineId, type StationId } from '../data/network';
import type { Station } from '../world/Station';
import type { Floor } from '../core/Physics';
import { Train } from './Train';
import { SEG } from '../world/Tunnels';

const ACC = 1.15, VMAX = 17, START = -160, HEADWAY = 46, DWELL = 21;
export type TrackState = 'away' | 'arriving' | 'open' | 'closing' | 'departing' | 'tunnel';

export interface Track {
  line: LineId; dir: Dir; train: Train; state: TrackState;
  /** Time in the current state, or time left until the next arrival when away. */
  t: number;
  floor: Floor; warned: boolean; lastTerminal: number;
  /** Seconds since the last train left. */
  since: number;
}

export interface DispatchEvents {
  say(text: string, where: Track, kind: 'platform' | 'train'): void;
  sound(name: 'doors-open' | 'doors-close' | 'warn', where: Track): void;
  populate(t: Track): void; opened(t: Track): void; cleared(t: Track): void;
  /** Player or a passenger is in a doorway. */
  blocked(t: Track): boolean;
  aboard(t: Track): boolean;
  /** The ridden train is deep in the tunnel: prepare the next station. */
  enterTunnel(t: Track, next: StationId): void;
}

export class Dispatcher {
  private pool = new Map<string, Train>();
  tracks: Track[] = [];
  station!: Station;
  constructor(private ev: DispatchEvents) {}

  /** Train models are shared by all stations. */
  trains(): Train[] {
    if (!this.pool.size) for (const line of LINE_IDS) for (const dir of [1, -1] as const) this.pool.set(`${line}${dir}`, new Train(line, dir));
    return [...this.pool.values()];
  }

  /** Attach to a station. keep: the track the player is riding in on. */
  open(st: Station, keep: Track | null) {
    this.station = st; this.trains();
    this.tracks = [];
    for (const h of st.halls) for (const dir of [1, -1] as const) {
      const train = this.pool.get(`${h.line}${dir}`)!, riding = keep?.train === train;
      const floor = st.world.floor(0, 0, 0, 0, 0, { surface: 'train' });
      if (!riding) { train.z = START; train.speed = 0; train.door = train.doorTarget = 0; train.setVisible(false); }
      train.ox = h.ox;
      this.tracks.push({ line: h.line, dir, train, state: riding ? 'arriving' : 'away', t: riding ? 0 : 7 + (dir > 0 ? 0 : 17) + (h.ox ? 9 : 0), floor, warned: false, lastTerminal: 0, since: 52 + (dir > 0 ? 19 : 0) + h.line * 11 });
      st.world.dynamic.push(train.boxes);
    }
    for (const t of this.trains()) if (!this.tracks.some((k) => k.train === t)) t.setVisible(false);
    for (const t of this.tracks) { this.refresh(t); t.train.update(0); this.place(t); }
  }

  eta(t: Track): string {
    if (t.state === 'arriving') return 'Прибывает';
    if (t.state === 'open' || t.state === 'closing') return 'Стоит';
    const s = Math.max(0, Math.ceil((t.state === 'departing' ? HEADWAY + 8 : t.t) + 12));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  /** On-board screens. */
  refresh(t: Track, blink = true) {
    const here = this.station.info.id, nx = nextStation(t.line, here, t.dir);
    if (t.state === 'arriving' || t.state === 'open' || t.state === 'away') t.train.drawScreen(here, t.state === 'open', t.state === 'open' ? (nx ? 'Станция' : 'Конечная') : 'Следующая', blink);
    else t.train.drawScreen(nx, false, 'Следующая', blink);
  }

  private place(t: Track) {
    const f = t.floor, v = t.train.present, x = t.train.wx, z = t.train.wz;
    f.x0 = v ? x - 1.5 : 1e6; f.x1 = v ? x + 1.5 : 1e6; f.z0 = z - 39; f.z1 = z + 39;
    const g = this.station.guards.get(`${t.line}${t.dir}`);
    if (g) g.on = !((t.state === 'open' || t.state === 'closing') && t.train.door > 0.5);
  }

  private set(t: Track, s: TrackState, time = 0) { t.state = s; t.t = time; t.warned = false; this.refresh(t); }

  update(dt: number) {
    for (const k of this.tracks) {
      const tr = k.train, st = this.station.info, nx = nextStation(k.line, st.id, k.dir); k.since += dt;
      switch (k.state) {
        case 'away':
          k.t -= dt;
          if (k.t <= 0) {
            tr.z = START; tr.speed = VMAX; tr.setVisible(true); this.set(k, 'arriving'); this.ev.populate(k);
            this.ev.say(nx ? `На ${k.dir > 0 ? 'первый' : 'второй'} путь прибывает поезд ${LINES[k.line].ring ? 'Кольцевой линии в сторону станции' : 'до станции'} «${STATIONS[headsign(k.line, st.id, k.dir)!].name}».` : `На ${k.dir > 0 ? 'первый' : 'второй'} путь прибывает поезд. Посадки нет.`, k, 'platform');
          }
          break;
        case 'arriving': {
          const left = -tr.z;
          tr.speed = Math.min(VMAX, Math.max(0.12, Math.sqrt(Math.max(0, 2 * ACC * left))));
          tr.z += tr.speed * dt;
          if (tr.z >= -0.01) {
            tr.z = 0; tr.speed = 0; tr.doorTarget = 1; this.set(k, 'open'); k.lastTerminal = 0; this.ev.sound('doors-open', k); this.ev.opened(k);
            const other = st.lines.find((l) => l !== k.line);
            this.ev.say(nx ? `Станция «${st.name}».${other ? ` Переход на ${LINES[other].name.replace('ая линия', 'ую линию')}.` : ''}` : `Станция «${st.name}». Конечная. Поезд дальше не идёт, пожалуйста, выйдите из вагонов.`, k, 'train');
          }
          break;
        }
        case 'open': {
          k.t += dt;
          const dwell = nx ? DWELL : 17;
          if (!nx && this.ev.aboard(k)) { // The terminus waits until everyone has left.
            if (k.t > dwell - 6) k.t = dwell - 6;
            k.lastTerminal += dt; if (k.lastTerminal > 16) { k.lastTerminal = 0; this.ev.say('Конечная. Поезд дальше не идёт, пожалуйста, выйдите из вагонов.', k, 'train'); }
            break;
          }
          if (nx && !k.warned && k.t > dwell - 6.5) { k.warned = true; const last = nextStation(k.line, nx, k.dir) === null; this.ev.say(`Осторожно, двери закрываются. Следующая станция — «${STATIONS[nx].name}»${last ? ', конечная' : ''}.`, k, 'train'); }
          if (k.t > dwell) { if (this.ev.blocked(k)) { k.t = dwell - 1.2; } else { this.ev.sound('warn', k); this.set(k, 'closing'); } }
          break;
        }
        case 'closing':
          k.t += dt;
          if (k.t > 0.9 && tr.doorTarget === 1) { if (this.ev.blocked(k)) k.t = 0.5; else { tr.doorTarget = 0; this.ev.sound('doors-close', k); } }
          if (tr.doorTarget === 0 && tr.door > 0.1 && this.ev.blocked(k)) { tr.doorTarget = 1; k.t = -1.5; this.ev.sound('doors-open', k); }
          if (tr.door === 0 && k.t > 3.4) { this.set(k, 'departing'); k.since = 0; }
          break;
        case 'departing':
          tr.speed = Math.min(VMAX, tr.speed + ACC * dt); tr.z += tr.speed * dt;
          if (tr.z > 163) {
            if (this.ev.aboard(k) && nx) { this.set(k, 'tunnel'); this.ev.enterTunnel(k, nx); }
            else { tr.setVisible(false); tr.speed = 0; tr.z = START; this.ev.cleared(k); this.set(k, 'away', HEADWAY); }
          }
          break;
        case 'tunnel':
          k.t += dt; tr.z += tr.speed * dt;
          // The player left by the map: the train goes on without them.
          if (!this.ev.aboard(k)) { tr.setVisible(false); tr.speed = 0; tr.z = START; this.ev.cleared(k); this.set(k, 'away', HEADWAY); }
          break;
      }
      tr.update(dt); this.place(k);
    }
  }

  /** Jump back by whole tunnel segments so the arrival starts at the right distance. Returns the shift along the track. */
  rewind(tr: Train): number {
    const d = SEG * Math.ceil((tr.z - START) / SEG);
    tr.z -= d;
    return d;
  }
}
