/** Platform hall: everything the themes have in common — floor edges, track bed, end walls, signs, boards. */
import * as THREE from 'three';
import { Builder, archPts, type P2 } from '../gfx/Builder';
import { M, lamp, steel, darkSteel, blackMat } from '../gfx/materials';
import { drawBoard, drawInterval, hangingSign, mapPoster, nameLetters, panel, poster, redraw, routeStrip, textSign } from '../gfx/signs';
import { STATIONS, headsign, nextStation, type Dir, type LineId, type StationId } from '../data/network';
import type { World } from '../core/Physics';
import { hashStr, rng } from '../core/math';
import { BED_Y, EDGE, HALF, RAIL_Y, SIDES, TUNNEL_R, TUNNEL_Y, WALLX, along, infoPost, type HallCtx, type HallSpec } from './parts';
import { THEMES } from './themes';

export interface Hall {
  line: LineId;
  ox: number;
  group: THREE.Group;
  spec: HallSpec;
  tick: ((t: number, dt: number) => void)[];
  seats: { x: number; z: number; ry: number; taken: boolean }[];
  /** Update the countdown boards and the interval clock of a track; since: seconds from the last departure. */
  board(dir: Dir, eta: string, now: Date, since: number): void;
}

/** Rails on sleepers set in concrete, the gutter between them and the contact rail for one track, between two z values. */
export function trackBed(b: Builder, x: number, z0: number, z1: number, wallSide: 1 | -1) {
  const conc = M('concrete', 0x5c5f61, { rough: 0.95 }), dusty = M('concrete', 0x5b5049, { rough: 0.95 }), wet = M('concrete', 0x34383a, { rough: 0.32 }), slp = M('wood', 0x41352b, { rough: 0.95 }), clip = M('metal', 0x3a322d, { rough: 0.8, metal: 0.5 });
  // The wheels keep the top of the rail bright, the rest of it is brown with rust and brake dust.
  const head = M('metal', 0xc9cfd3, { rough: 0.2, metal: 1, bump: 0.15 }), rust = M('metal', 0x5e4637, { rough: 0.85, metal: 0.3 }), top = RAIL_Y - 0.2;
  b.floor(conc, x - 2.4, z0, x + 2.4, z1, BED_Y); b.floor(wet, x - 0.4, z0, x + 0.4, z1, BED_Y + 0.004);
  for (const s of SIDES) {
    const r = x + s * 0.76; b.span(dusty, x + s * 0.4, BED_Y, z0, x + s * 1.3, top, z1);
    b.span(head, r - 0.034, RAIL_Y - 0.012, z0, r + 0.034, RAIL_Y, z1); b.span(rust, r - 0.036, RAIL_Y - 0.045, z0, r + 0.036, RAIL_Y - 0.012, z1);
    b.span(rust, r - 0.011, RAIL_Y - 0.15, z0, r + 0.011, RAIL_Y - 0.04, z1); b.span(rust, r - 0.07, RAIL_Y - 0.17, z0, r + 0.07, RAIL_Y - 0.15, z1);
    for (let z = z0 + 0.3; z < z1; z += 0.6) { b.box(slp, x + s * 0.84, top + 0.005, z, 0.82, 0.05, 0.24); b.box(clip, r, top + 0.04, z, 0.3, 0.02, 0.15); for (const e of SIDES) b.box(clip, r + e * 0.1, top + 0.06, z, 0.05, 0.04, 0.06); }
  }
  const c = x + wallSide * 1.45, cover = M(null, 0xc9a44a, { rough: 0.6 });
  b.span(cover, c - 0.1, -0.86, z0, c + 0.1, -0.79, z1); b.span(cover, c - wallSide * 0.1 - 0.012, -0.95, z0, c - wallSide * 0.1 + 0.012, -0.79, z1);
  b.span(head, c - 0.03, -0.98, z0, c + 0.03, -0.9, z1);
  for (let z = z0 + 1.5; z < z1; z += 3) { b.box(darkSteel(), c + wallSide * 0.12, -1.16, z, 0.05, 0.68, 0.09); b.box(M(null, 0xe4e2da, { rough: 0.25 }), c + wallSide * 0.045, -0.89, z, 0.1, 0.1, 0.12, { bevel: 0.02 }); }
}

/** Tunnel outline used both for the portal opening and the lining. An opening goes straight down beside the rails. */
export function tunnelOutline(cx: number, clampInner = 0, R = TUNNEL_R, opening = false): P2[] {
  const out: P2[] = [];
  const a0 = Math.asin(Math.min(1, (TUNNEL_Y - BED_Y) / R));
  for (let i = 0; i <= 28; i++) {
    const a = -Math.PI / 2 + (Math.PI / 2 - a0) + ((Math.PI * 2 - 2 * (Math.PI / 2 - a0)) * i) / 28;
    let x = cx + Math.cos(a) * R;
    if (clampInner) x = cx > 0 ? Math.max(x, clampInner) : Math.min(x, -clampInner);
    const y = TUNNEL_Y + Math.sin(a) * R, foot = Math.sqrt(R * R - (TUNNEL_Y + 1) ** 2);
    if (!opening || y >= -1) out.push([x, y]);
    else if (i === 0) out.push([cx + foot, BED_Y + 0.003]); else if (i === 28) out.push([cx - foot, BED_Y + 0.003]);
  }
  return out;
}

export const LOBBY: P2[] = [[-3.7, 0], ...archPts(-3.7, 3.7, 2.45, 3.9, 16), [3.7, 0]];

export function buildHall(st: StationId, line: LineId, ox: number, open: { south: boolean; north: boolean }, world: World): Hall {
  const group = new THREE.Group();
  group.position.x = ox;
  const b = new Builder(), info = STATIONS[st], tick: Hall['tick'] = [], seats: HallCtx['seats'] = [];
  const ctx: HallCtx = {
    b, g: group, st: info, line, r: rng(hashStr(st + line)), tick, seats,
    solid: (x0, y0, z0, x1, y1, z1) => { world.box(x0 + ox, y0, z0, x1 + ox, y1, z1); },
    add: (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; group.add(o); },
  };
  const spec = THEMES[st + line](ctx);

  // Platform surface with a tactile warning strip.
  b.floor(spec.floor, -5.3, -HALF, 5.3, HALF, 0);
  for (const s of SIDES) {
    const f = (m: THREE.Material, a: number, c: number) => b.floor(m, Math.min(s * a, s * c), -HALF, Math.max(s * a, s * c), HALF, 0);
    f(spec.border, 5.3, 5.42);
    f(M('tactile', 0xf0c22c, { rough: 0.7 }), 5.42, 5.72);
    f(M('stone', 0xd8dbdc, { rough: 0.55 }), 5.72, EDGE);
    const lip = s * EDGE;
    b.span(M('stone', 0xc3c7c9, { rough: 0.6 }), lip - s * 0.3, -0.22, -HALF, lip, -0.02, HALF);
    b.span(M('concrete', 0x4a4d4f, { rough: 0.95 }), lip - s * 0.4, BED_Y, -HALF, lip - s * 0.3, -0.2, HALF);
    trackBed(b, s * 7.5, -HALF, HALF, s);
    ctx.solid(s * 9.7, -2, -HALF, s * 10.2, 5, HALF);
  }
  world.floor(ox - EDGE - 0.12, -HALF - 0.4, ox + EDGE + 0.12, HALF + 0.4, 0);

  // End walls with tunnel portals. Drivers see the time and the interval above the tunnel they leave through.
  const clocks = new Map<Dir, THREE.Mesh>();
  for (const e of SIDES) {
    const hasDoor = e < 0 ? open.south : open.north;
    // Slightly narrower than the tunnel, so that the lining stays hidden within the wall.
    const holes = [-7.5, 7.5].map((x) => tunnelOutline(x, EDGE + 0.05, TUNNEL_R - 0.015, true));
    if (hasDoor) holes.push(LOBBY.map(([x, y]): P2 => [x, Math.max(y, 0.004)]));
    const wall: P2[] = [[-WALLX - 0.1, BED_Y], [WALLX + 0.1, BED_Y], [WALLX + 0.1, 8], [-WALLX - 0.1, 8]];
    b.shape(spec.end, wall, 0.3, 0, 0, e > 0 ? HALF : -HALF - 0.3, {}, holes);
    for (const s of SIDES) {
      // Portal rim, signal and a gate guarding the service walkway.
      const rim = tunnelOutline(s * 7.5, EDGE + 0.05, TUNNEL_R, true), zf = e * (HALF - 0.02);
      for (let i = 0; i < rim.length - 1; i++) b.tube(M(null, 0xf0c22c, { rough: 0.6 }), [rim[i][0], rim[i][1], zf], [rim[i + 1][0], rim[i + 1][1], zf], 0.035, 5);
      // Trains leave towards +z on the left track (x < 0) and towards -z on the right one.
      const leaving = (s < 0) === e > 0;
      b.box(blackMat(), s * 5.55, 2.5, zf - e * 0.08, 0.26, 0.62, 0.14, { bevel: 0.03 });
      b.cyl(leaving ? lamp(0x35ff8a, 4) : lamp(0x223026, 1), s * 5.55, 2.64, zf - e * 0.16, 0.075, 0.075, 0.03, 16, { rx: Math.PI / 2 });
      b.cyl(leaving ? lamp(0x301412, 1) : lamp(0xff3420, 4), s * 5.55, 2.4, zf - e * 0.16, 0.075, 0.075, 0.03, 16, { rx: Math.PI / 2 });
      ctx.solid(s * 5.9, -2, zf, s * 10, 4, zf + e * 0.4);
      if (leaving) {
        const c = panel(1.62, 0.3, 260, () => {}, { glow: 1.5 }); ctx.add(c, s * 7.5, 3.5, zf - e * 0.15, e > 0 ? Math.PI : 0); b.box(blackMat(), s * 7.5, 3.5, zf - e * 0.07, 1.72, 0.4, 0.14, { bevel: 0.02 }); clocks.set(e, c);
        // Where the first car stops.
        ctx.add(textSign(0.62, 0.62, 'Стоп', { bg: '#f4f6f7', fg: '#14181c', sub: '4 вагона', align: 'center' }), s * (WALLX - 0.2 - (spec.stripOff ?? 0)), 1.3, e * (HALF - 1.3), (-s * Math.PI) / 2);
      }
    }
    if (hasDoor) {
      const zf = e * (HALF - 0.03);
      for (let i = 0; i < LOBBY.length - 1; i++) b.tube(spec.frame, [LOBBY[i][0], LOBBY[i][1], zf], [LOBBY[i + 1][0], LOBBY[i + 1][1], zf], 0.07, 8);
      for (const s of SIDES) ctx.solid(s * 3.65, 0, zf, s * 6, 4, zf + e * 0.35);
    } else {
      ctx.solid(-6, 0, e * (HALF - 0.05), 6, 4, e * (HALF + 0.3));
      if (spec.art) {
        const { w, h, y, mesh } = spec.art, z = e * (HALF - 0.06);
        ctx.add(mesh, 0, y, z, e > 0 ? Math.PI : 0);
        for (const s of SIDES) { b.box(spec.frame, s * (w / 2 + 0.06), y, z, 0.12, h + 0.24, 0.1, { bevel: 0.02 }); b.box(spec.frame, 0, y + s * (h / 2 + 0.06), z, w, 0.12, 0.1, { bevel: 0.02 }); }
      }
    }
  }

  // Station names and route strips on the track walls.
  for (const s of SIDES) {
    const dir: Dir = s < 0 ? 1 : -1, ry = -s * Math.PI / 2, x = s * (WALLX - 0.17);
    for (const z of spec.nameZ ?? [-24, 0, 24]) ctx.add(nameLetters(info.name, spec.nameW ?? 7.6, 0.8, spec.letters, spec.lettersGlow ?? 0), x - s * (spec.nameOff ?? 0), spec.lettersY, z, ry);
    for (const z of spec.stripZ ?? [-12, 12]) {
      ctx.add(routeStrip(line, st, dir), x - s * (spec.stripOff ?? 0), 1.42, z, ry);
      b.box(steel(), s * (WALLX - 0.09 - (spec.stripOff ?? 0)), 1.42, z, 0.14, 0.8, 9.1, { bevel: 0.01 });
    }
  }

  // Direction signs hanging across the platform.
  const exitDir = open.south ? -1 : 1;
  for (const z of [-26, 0, 26]) {
    const y = spec.signY, k = spec.signScale ?? 1;
    for (const f of SIDES) {
      // f = +1: read by people walking towards +z, so the face looks at -z.
      const ahead = f === exitDir;
      const sign = hangingSign(line, st, f, ahead, info.lines.length > 1 && !ahead);
      sign.scale.setScalar(k);
      ctx.add(sign, 0, y, z - f * 0.06, f > 0 ? Math.PI : 0);
    }
    b.box(blackMat(), 0, y, z, 6.66 * k, 0.66 * k, 0.1, { bevel: 0.015 });
    for (const s of SIDES) b.tube(darkSteel(), [s * 2.4, y + 0.3, z], [s * 2.4, y + 1.6, z], 0.014, 6);
  }

  // Countdown boards, read from both sides. All boards of a track share one picture.
  const boards = new Map<Dir, THREE.Mesh>();
  for (const s of SIDES) {
    const x = s * 4.9, first = panel(1.9, 0.46, 210, () => {}, { glow: 1.7 }); boards.set(s < 0 ? 1 : -1, first);
    for (const z of [-37, -13, 13, 37]) {
      for (const e of SIDES) ctx.add(z === -37 && e > 0 ? first : new THREE.Mesh(first.geometry, first.material), x, 2.95, z + e * 0.07, e > 0 ? 0 : Math.PI);
      b.box(blackMat(), x, 2.95, z, 1.98, 0.54, 0.12, { bevel: 0.02 });
      for (const q of SIDES) b.tube(darkSteel(), [x + q * 0.7, 3.2, z], [x + q * 0.7, 6.5, z], 0.012, 6);
    }
  }
  const board: Hall['board'] = (dir, eta, now, since) => {
    const nx = nextStation(line, st, dir), title = nx ? STATIONS[headsign(line, st, dir)!].name : 'Посадки нет', clock = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
    redraw(boards.get(dir)!, (g, W, H) => drawBoard(g, W, H, title, eta, clock));
    const c = clocks.get(dir); if (c) redraw(c, (g, W, H) => drawInterval(g, W, H, now, since));
  };

  // Maps, posters and help points near the ends.
  for (const e of SIDES) {
    infoPost(ctx, 1.2 * e, 38.2 * e);
    const z = e * (HALF - 0.04), ry = e > 0 ? Math.PI : 0;
    for (const s of SIDES) ctx.add(poster(hashStr(st) + e * 2 + s, 0.9, 1.35), s * 4.7, 1.65, z, ry);
  }
  for (const s of SIDES) {
    // Freestanding map stand.
    const z = s * 33.5;
    for (const q of SIDES) { ctx.add(mapPoster(st, 1.5, 1.05), 0, 1.5, z + q * 0.035, q > 0 ? 0 : Math.PI); b.box(steel(), q * 0.79, 1.05, z, 0.05, 2.1, 0.06, { bevel: 0.01 }); }
    b.box(steel(), 0, 2.07, z, 1.6, 0.05, 0.06); b.box(steel(), 0, 0.94, z, 1.56, 0.04, 0.05); b.box(steel(), 0, 1.5, z, 1.54, 1.1, 0.05);
    ctx.solid(-0.82, 0, z - 0.06, 0.82, 2, z + 0.06);
  }
  if (!open.south) for (const s of SIDES) { b.box(M(null, 0xdfe4e7, { rough: 0.5 }), s * 5.2, 1.0, -HALF + 0.03, 0.95, 2.0, 0.06, { bevel: 0.01 }); b.box(steel(), s * 5.2 + 0.36, 1.0, -HALF + 0.08, 0.03, 0.18, 0.06); }
  along(21, (z) => { for (const s of SIDES) { b.box(M(null, 0xe9edef, { rough: 0.4 }), s * 5.0, 3.15, z + 3, 0.12, 0.12, 0.28, { bevel: 0.03 }); b.sphere(blackMat(), s * 5.0, 3.12, z + 3.14, 0.045, 8); } }, 30);
  if (info.lines.length > 1) ctx.add(textSign(2.6, 0.5, 'Переход', { sub: `Линия ${info.lines.find((l) => l !== line)}`, badge: info.lines.find((l) => l !== line), arrow: -Math.PI / 2, glow: 1.2 }), 0, 4.25, HALF - 0.08, Math.PI);

  b.build(group);
  return { line, ox, group, spec, tick, seats: seats.map((s) => ({ ...s, x: s.x + ox, taken: false })), board };
}
