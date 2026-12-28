/** Signs, boards, maps and posters drawn on canvas. */
import * as THREE from 'three';
import { canvas, canvasTexture } from './textures';
import { LINES, RING, STATIONS, headsign, nextStation, type Dir, type LineId, type StationId } from '../data/network';
import { rng } from '../core/math';

export const TEXT = '"Onest Variable", system-ui, sans-serif';
export const DISPLAY = '"Unbounded Variable", "Onest Variable", sans-serif';
type G = CanvasRenderingContext2D;

export interface PanelOpt { glow?: number; alpha?: boolean; rough?: number; metal?: number; double?: boolean }

/** Flat panel w x h metres facing +Z; draw works in pixels at ppm pixels per metre. */
export function panel(w: number, h: number, ppm: number, draw: (g: G, W: number, H: number) => void, o: PanelOpt = {}): THREE.Mesh {
  const W = Math.round(w * ppm), H = Math.round(h * ppm);
  const [c, g] = canvas(W, H);
  draw(g, W, H);
  const map = canvasTexture(c);
  const side = o.double ? THREE.DoubleSide : THREE.FrontSide;
  let mat: THREE.Material;
  if (o.glow) mat = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(o.glow, o.glow, o.glow), transparent: !!o.alpha, side });
  else mat = new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? 0.55, metalness: o.metal ?? 0, transparent: !!o.alpha, side });
  if (o.alpha) mat.depthWrite = false;
  mat.userData.own = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.userData.canvas = c;
  return m;
}
export const redraw = (m: THREE.Mesh, draw: (g: G, W: number, H: number) => void) => {
  const c = m.userData.canvas as HTMLCanvasElement;
  draw(c.getContext('2d')!, c.width, c.height);
  (m.material as THREE.MeshBasicMaterial).map!.needsUpdate = true;
};

/** Round clock face on the visitor's own time. It draws itself again when the minute has changed and somebody looks at it. */
export function clockFace(size: number, bg: string, ink: string, o: { ppm?: number; glow?: number; minutes?: boolean } = {}): THREE.Mesh {
  const m = panel(size, size, o.ppm ?? 130, () => {}, { glow: o.glow ?? 1.3, alpha: true }); let last = -1;
  const show = () => {
    const d = new Date(), min = d.getMinutes(); if (min === last) return; last = min;
    redraw(m, (g, W) => {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.translate(W / 2, W / 2); g.fillStyle = bg; g.beginPath(); g.arc(0, 0, W * 0.49, 0, 7); g.fill(); g.strokeStyle = ink;
      for (let i = 0; i < 60; i++) { const big = i % 5 === 0; if (big || o.minutes) { g.lineCap = o.minutes ? 'butt' : 'round'; g.lineWidth = W * (big ? (i % 15 ? 0.022 : 0.036) : 0.012); g.beginPath(); g.moveTo(0, -W * 0.45); g.lineTo(0, -W * (big ? 0.37 : 0.42)); g.stroke(); } g.rotate(Math.PI / 30); }
      const hand = (a: number, l: number, k: number) => { g.save(); g.rotate(a); g.lineWidth = W * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, W * 0.06); g.lineTo(0, -W * l); g.stroke(); g.restore(); };
      hand(((d.getHours() % 12) + min / 60) * (Math.PI / 6), 0.24, 0.045); hand(min * (Math.PI / 30), 0.37, 0.028);
    });
  };
  show(); m.onBeforeRender = show; return m;
}

/** Largest font size that still fits the width. */
export function fit(g: G, text: string, max: number, size: number, font: string, weight = 600): number {
  let s = size;
  do { g.font = `${weight} ${s}px ${font}`; if (g.measureText(text).width <= max) break; s -= 1; } while (s > 6);
  return s;
}

/** Logo: the letter M drawn as two Altai peaks above a river wave. */
export function logo(g: G, x: number, y: number, s: number, bg = '#e0352b', fg = '#ffffff') {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(-50, -50, 100, 100, 24); g.fill(); }
  g.fillStyle = fg;
  g.beginPath();
  g.moveTo(-36, 18); g.lineTo(-18, -30); g.lineTo(0, -4); g.lineTo(18, -30); g.lineTo(36, 18);
  g.lineTo(22, 18); g.lineTo(15, -3); g.lineTo(0, 18); g.lineTo(-15, -3); g.lineTo(-22, 18); g.closePath(); g.fill();
  g.strokeStyle = fg; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-33, 31); g.bezierCurveTo(-22, 23, -11, 23, 0, 31); g.bezierCurveTo(11, 39, 22, 39, 33, 31); g.stroke();
  g.restore();
}

function arrow(g: G, x: number, y: number, s: number, ang: number, color = '#fff') {
  g.save(); g.translate(x, y); g.rotate(ang); g.strokeStyle = color; g.lineWidth = s * 0.17; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-s * 0.42, 0); g.lineTo(s * 0.42, 0); g.moveTo(s * 0.06, -s * 0.34); g.lineTo(s * 0.42, 0); g.lineTo(s * 0.06, s * 0.34); g.stroke();
  g.restore();
}
export function lineBadge(g: G, x: number, y: number, r: number, line: LineId) {
  g.fillStyle = LINES[line].color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = LINES[line].ink; g.font = `800 ${r * 1.25}px ${TEXT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(line), x, y + r * 0.08);
}

/** Station name in separate metal-like letters. */
export const nameLetters = (name: string, w: number, h: number, color: string, glow = 0): THREE.Mesh =>
  panel(w, h, 190, (g, W, H) => {
    const s = fit(g, name.toUpperCase(), W * 0.98, H * 0.8, DISPLAY, 700);
    g.font = `700 ${s}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!glow) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(name.toUpperCase(), W / 2 + s * 0.035, H / 2 + s * 0.05); }
    g.fillStyle = color; g.fillText(name.toUpperCase(), W / 2, H / 2);
  }, { alpha: true, glow, rough: 0.35, metal: 0.3 });

/** Route strip on the track wall: past stops are dimmed, the current one is enlarged. */
export const routeStrip = (line: LineId, st: StationId, dir: Dir, w = 9, h = 0.72): THREE.Mesh =>
  panel(w, h, 150, (g, W, H) => {
    g.fillStyle = '#f4f6f7'; g.fillRect(0, 0, W, H);
    g.fillStyle = LINES[line].color; g.fillRect(0, 0, H * 0.2, H);
    const all = LINES[line].stations, ring = LINES[line].ring;
    let order = dir > 0 ? all : [...all].reverse();
    // On the ring the strip starts here and shows one full lap.
    if (ring) { const i = order.indexOf(st); order = [...order.slice(i), ...order.slice(0, i)]; }
    // Trains always leave towards the viewer's left, so the strip runs right to left.
    const cur = order.indexOf(st), x0 = W - H * 0.9, step = -(W - H * 1.8) / (order.length - 1), y = H * 0.36;
    g.lineWidth = H * 0.11; g.lineCap = 'round';
    g.strokeStyle = '#c2c9ce'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + step * cur, y); g.stroke();
    g.strokeStyle = LINES[line].color; g.beginPath(); g.moveTo(x0 + step * cur, y); g.lineTo(ring ? 0 : x0 + step * (order.length - 1), y); g.stroke();
    order.forEach((id, i) => {
      const x = x0 + step * i, past = i < cur, here = i === cur;
      g.fillStyle = past ? '#c2c9ce' : LINES[line].color; g.beginPath(); g.arc(x, y, here ? H * 0.19 : H * 0.12, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, here ? H * 0.1 : H * 0.055, 0, 7); g.fill();
      if (STATIONS[id].lines.length > 1) {
        const other = STATIONS[id].lines.find((l) => l !== line)!;
        g.fillStyle = LINES[other].color; g.beginPath(); g.arc(x + H * 0.26, y - H * 0.14, H * 0.075, 0, 7); g.fill();
      }
      g.fillStyle = past ? '#98a1a8' : '#12181d'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const s = fit(g, STATIONS[id].name, -step * 0.92, H * 0.19, TEXT, here ? 800 : 500);
      g.font = `${here ? 800 : 500} ${s}px ${TEXT}`; g.fillText(STATIONS[id].name, x, H * 0.78);
    });
  }, { rough: 0.4 });

/** Hanging direction sign over the platform. */
export const hangingSign = (line: LineId, st: StationId, facing: 1 | -1, exitAhead: boolean, transfer: boolean): THREE.Mesh =>
  panel(6.6, 0.6, 180, (g, W, H) => {
    g.fillStyle = '#10171f'; g.fillRect(0, 0, W, H);
    // Looking along +Z the viewer has track 1 on the right hand.
    const left: Dir = facing > 0 ? -1 : 1, right: Dir = facing > 0 ? 1 : -1;
    const side = (d: Dir, isLeft: boolean) => {
      const nx = nextStation(line, st, d), track = d > 0 ? 1 : 2;
      const x = isLeft ? H * 0.5 : W - H * 0.5;
      arrow(g, x, H * 0.5, H * 0.46, isLeft ? Math.PI : 0);
      g.textAlign = isLeft ? 'left' : 'right'; g.textBaseline = 'middle';
      const tx = isLeft ? H * 0.95 : W - H * 0.95;
      g.fillStyle = '#9fb0bd'; g.font = `500 ${H * 0.2}px ${TEXT}`;
      g.fillText(!nx ? `Путь ${track}` : LINES[line].ring ? `Путь ${track}, по кольцу в сторону` : `Путь ${track}, поезда до станции`, tx, H * 0.27);
      g.fillStyle = '#fff'; const t = nx ? STATIONS[headsign(line, st, d)!].name : 'Посадки нет';
      const s = fit(g, t, W * 0.275, H * 0.34, TEXT, 700); g.font = `700 ${s}px ${TEXT}`; g.fillText(t, tx, H * 0.64);
    };
    side(left, true); side(right, false);
    g.fillStyle = exitAhead ? '#1f8a4c' : '#26323c'; g.beginPath(); g.roundRect(W * 0.39, H * 0.12, W * 0.22, H * 0.76, H * 0.1); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center';
    if (transfer) {
      const other = STATIONS[st].lines.find((l) => l !== line)!;
      lineBadge(g, W * 0.42, H * 0.5, H * 0.2, other);
      g.fillStyle = '#fff'; g.font = `700 ${H * 0.25}px ${TEXT}`; g.textAlign = 'left'; g.fillText('Переход', W * 0.447, H * 0.51); arrow(g, W * 0.588, H * 0.5, H * 0.32, -Math.PI / 2);
    } else {
      g.font = `700 ${H * 0.25}px ${TEXT}`; g.fillText(exitAhead ? 'Выход в город' : 'Выход сзади', W * 0.488, H * 0.51);
      arrow(g, W * 0.592, H * 0.5, H * 0.32, exitAhead ? -Math.PI / 2 : Math.PI / 2);
    }
  }, { glow: 1.15 });

export const textSign = (w: number, h: number, text: string, o: { bg?: string; fg?: string; sub?: string; arrow?: number; glow?: number; badge?: LineId; ppm?: number; font?: string; align?: 'left' | 'center' } = {}): THREE.Mesh =>
  panel(w, h, o.ppm ?? 180, (g, W, H) => {
    g.fillStyle = o.bg ?? '#10171f'; g.fillRect(0, 0, W, H);
    let x = H * 0.28;
    if (o.arrow !== undefined) { arrow(g, x + H * 0.22, H / 2, H * 0.5, o.arrow, o.fg ?? '#fff'); x += H * 0.72; }
    if (o.badge) { lineBadge(g, x + H * 0.26, H / 2, H * 0.27, o.badge); x += H * 0.72; }
    const c = o.align === 'center' && o.arrow === undefined && !o.badge;
    g.textAlign = c ? 'center' : 'left'; g.textBaseline = 'middle'; g.fillStyle = o.fg ?? '#fff';
    const tx = c ? W / 2 : x, mw = c ? W * 0.9 : W - x - H * 0.25, f = o.font ?? TEXT;
    const s = fit(g, text, mw, H * (o.sub ? 0.4 : 0.5), f, 700); g.font = `700 ${s}px ${f}`;
    g.fillText(text, tx, H * (o.sub ? 0.38 : 0.53));
    if (o.sub) { g.globalAlpha = 0.72; const s2 = fit(g, o.sub, mw, H * 0.22, TEXT, 500); g.font = `500 ${s2}px ${TEXT}`; g.fillText(o.sub, tx, H * 0.74); g.globalAlpha = 1; }
  }, { glow: o.glow ?? 1.1, alpha: o.bg === 'rgba(0,0,0,0)' });

/** Line shapes on the diagram, in its own units. The ring is drawn separately as a circle. */
export const SCHEMA_PATHS: [LineId, [number, number][]][] = [
  [1, LINES[1].stations.map((i) => STATIONS[i].schema)],
  [2, [STATIONS.sovetov.schema, [530, 450], [200, 450], STATIONS.vlasikha.schema]],
];
export const RIVER: [number, number][] = [[1110, 820], [1110, 350], [930, 170], [930, 40]];
/** Label lines of a station on the diagram: text, offset from the dot, alignment. */
export function schemaLabel(id: StationId): { t: string; dx: number; dy: number; a: 'left' | 'right' | 'center' }[] {
  const { name, label } = STATIONS[id], w = name.split(' ');
  if (label === 'r') return [{ t: name, dx: 30, dy: 0, a: 'left' }];
  if (label === 'l') return [{ t: name, dx: -28, dy: 0, a: 'right' }];
  if (label === 't') return [{ t: name, dx: 0, dy: -35, a: 'center' }];
  if (label === 'rr') return w.map((t, i) => ({ t, dx: 32, dy: i * 27 - 12, a: 'left' }));
  if (label === 'bl') return w.map((t, i) => ({ t, dx: -20, dy: 38 + i * 27, a: 'right' }));
  return w.map((t, i) => ({ t, dx: 0, dy: 40 + i * 27, a: 'center' }));
}

/** Network diagram, shared by wall posters. */
export function drawSchema(g: G, W: number, H: number, here: StationId | null) {
  g.fillStyle = '#f7f8f8'; g.fillRect(0, 0, W, H);
  const k = Math.min(W / 1140, (H * 0.88) / 720), ox = (W - 1140 * k) / 2 - 20 * k, oy = H * 0.12 - 70 * k;
  const poly = (p: [number, number][]) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(ox + x * k, oy + y * k) : g.moveTo(ox + x * k, oy + y * k))); g.stroke(); };
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#cfe2ef'; g.lineWidth = 46 * k; poly(RIVER);
  g.fillStyle = '#5f8fae'; g.font = `600 ${22 * k}px ${TEXT}`; g.textAlign = 'center'; g.fillText('Обь', ox + 990 * k, oy + 140 * k);
  g.lineWidth = 15 * k; g.strokeStyle = LINES[3].color; g.beginPath(); g.arc(ox + RING.x * k, oy + RING.y * k, RING.r * k, 0, 7); g.stroke();
  for (const [l, p] of [...SCHEMA_PATHS].reverse()) { g.strokeStyle = LINES[l].color; poly(p); }
  for (const id of Object.keys(STATIONS) as StationId[]) {
    const st = STATIONS[id], x = ox + st.schema[0] * k, y = oy + st.schema[1] * k, big = st.lines.length > 1;
    g.fillStyle = '#fff'; g.strokeStyle = big ? '#151c22' : LINES[st.lines[0]].color; g.lineWidth = 6 * k;
    g.beginPath(); g.arc(x, y, (big ? 17 : 12) * k, 0, 7); g.fill(); g.stroke();
    if (id === here) { g.fillStyle = '#e0352b'; g.beginPath(); g.arc(x, y, 7.5 * k, 0, 7); g.fill(); }
    g.fillStyle = '#151c22'; g.font = `${id === here ? 800 : 600} ${24 * k}px ${TEXT}`; g.textBaseline = 'middle';
    for (const l of schemaLabel(id)) { g.textAlign = l.a; g.fillText(l.t, x + l.dx * k, y + l.dy * k); }
  }
}
export const mapPoster = (here: StationId, w = 1.8, h = 1.25): THREE.Mesh => panel(w, h, 420, (g, W, H) => {
  drawSchema(g, W, H, here);
  g.fillStyle = '#10171f'; g.fillRect(0, 0, W, H * 0.1); logo(g, H * 0.07, H * 0.05, H * 0.07);
  g.fillStyle = '#fff'; g.font = `700 ${H * 0.04}px ${DISPLAY}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('Барнаульское метро', H * 0.13, H * 0.053);
}, { rough: 0.25 });

/** LED board: next train on a track. */
export function drawBoard(g: G, W: number, H: number, title: string, eta: string, clock: string) {
  g.fillStyle = '#07090b'; g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle'; g.fillStyle = '#ffb648'; g.textAlign = 'left';
  const s = fit(g, title, W * 0.62, H * 0.34, TEXT, 700); g.font = `700 ${s}px ${TEXT}`; g.fillText(title, H * 0.2, H * 0.33);
  g.font = `600 ${H * 0.25}px ${TEXT}`; g.fillStyle = '#d98a2b'; g.fillText(clock, H * 0.2, H * 0.74);
  g.textAlign = 'right'; g.fillStyle = '#ffd08a';
  const e = fit(g, eta, W * 0.4, H * 0.46, TEXT, 800); g.font = `800 ${e}px ${TEXT}`; g.fillText(eta, W - H * 0.2, H * 0.52);
}

// ---------- posters ----------
type Poster = (g: G, W: number, H: number) => void;
/** Segments of a digit, clockwise from the top, then the middle one. */
const SEGMENTS = [0b0111111, 0b0000110, 0b1011011, 0b1001111, 0b1100110, 0b1101101, 0b1111101, 0b0000111, 0b1111111, 0b1101111];
/** Clock of light segments above a tunnel: the time and how long ago the last train left. */
export function drawInterval(g: G, W: number, H: number, now: Date, since: number) {
  g.fillStyle = '#060807'; g.fillRect(0, 0, W, H); const two = (n: number) => String(n).padStart(2, '0'), h = H * 0.68, w = h * 0.52, t = h * 0.13, y = (H - h) / 2;
  const put = (text: string, x: number, color: string, k: number) => {
    const hh = h * k, ww = w * k, tt = t * k, y0 = y + (h - hh); for (const ch of text) {
      if (ch === ':') { g.fillStyle = color; for (const q of [0.3, 0.7]) g.fillRect(x + tt * 0.4, y0 + hh * q - tt / 2, tt, tt); x += tt * 2.6; continue; }
      const m = SEGMENTS[Number(ch)] ?? 0, bars: [number, number, number, number][] = [[tt * 0.6, 0, ww - tt * 1.2, tt], [ww - tt, tt * 0.6, tt, hh / 2 - tt * 0.8], [ww - tt, hh / 2 + tt * 0.2, tt, hh / 2 - tt * 0.8], [tt * 0.6, hh - tt, ww - tt * 1.2, tt], [0, hh / 2 + tt * 0.2, tt, hh / 2 - tt * 0.8], [0, tt * 0.6, tt, hh / 2 - tt * 0.8], [tt * 0.6, hh / 2 - tt / 2, ww - tt * 1.2, tt]];
      bars.forEach(([a, b, c, d], i) => { g.fillStyle = (m >> i) & 1 ? color : 'rgba(255,255,255,0.045)'; g.fillRect(x + a, y0 + b, c, d); }); x += ww * 1.26;
    }
  };
  const s = Math.min(599, Math.floor(since)); put(`${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`, W * 0.045, '#53ff7a', 0.94); put(`${Math.floor(s / 60)}:${two(s % 60)}`, W * 0.69, '#ffb03a', 0.94);
}
const big = (g: G, W: number, y: number, s: number, lines: string[], color: string, font = DISPLAY) => {
  g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  lines.forEach((t, i) => { const z = fit(g, t, W * 0.84, s, font, 700); g.font = `700 ${z}px ${font}`; g.fillText(t, W * 0.08, y + i * s * 1.12); });
};
const small = (g: G, W: number, y: number, s: number, lines: string[], color: string) => {
  g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `500 ${s}px ${TEXT}`;
  lines.forEach((t, i) => g.fillText(t, W * 0.08, y + i * s * 1.35));
};
export const POSTERS: Poster[] = [
  (g, W, H) => { // honey
    g.fillStyle = '#f4b52c'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#e09a12'; const r = W * 0.11;
    for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { g.beginPath(); for (let a = 0; a < 6; a++) { const t = a * Math.PI / 3 + Math.PI / 6; g.lineTo(W * 0.1 + i * r * 1.9 + (j % 2) * r * 0.95 + Math.cos(t) * r * 0.94, H * 0.52 + j * r * 1.65 + Math.sin(t) * r * 0.94); } g.fill(); }
    big(g, W, H * 0.16, H * 0.085, ['Алтайский', 'мёд'], '#2a1a05'); small(g, W, H * 0.34, H * 0.034, ['Собран пчёлами,', 'одобрен медведями'], '#4a3009');
  },
  (g, W, H) => { // mountains
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#123a5c'); s.addColorStop(0.7, '#e98a5b'); g.fillStyle = s; g.fillRect(0, 0, W, H);
    const layer = (y: number, a: number, c: string, sd: number) => { const r = rng(sd); g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 8; i++) g.lineTo(W * i / 8, y - (i % 2 ? a : a * 0.25) * (0.6 + r() * 0.6)); g.lineTo(W, H); g.fill(); };
    layer(H * 0.68, H * 0.24, '#e8eef3', 3); layer(H * 0.76, H * 0.18, '#5d7f9a', 8); layer(H * 0.88, H * 0.14, '#1d3f55', 5);
    big(g, W, H * 0.15, H * 0.075, ['Горы ближе,', 'чем кажется'], '#fff'); small(g, W, H * 0.32, H * 0.032, ['Автобусы в Горный Алтай', 'от автовокзала каждый день'], '#dfeaf2');
  },
  (g, W, H) => { // dumplings
    g.fillStyle = '#b3261e'; g.fillRect(0, 0, W, H); g.fillStyle = '#f7ead2';
    for (const [x, y, q] of [[0.3, 0.7, 0], [0.66, 0.64, 0.5], [0.5, 0.86, -0.3]]) { g.save(); g.translate(W * x, H * y); g.rotate(q); g.beginPath(); g.ellipse(0, 0, W * 0.2, W * 0.14, 0, 0, 7); g.fill(); g.strokeStyle = '#d9b98a'; g.lineWidth = W * 0.012; g.beginPath(); g.arc(0, W * 0.02, W * 0.13, 3.5, 5.9); g.stroke(); g.restore(); }
    big(g, W, H * 0.15, H * 0.082, ['Пельмени', 'после', 'полуночи'], '#f7ead2'); small(g, W, H * 0.45, H * 0.032, ['Проспект Ленина,', 'вход со двора'], '#f0c9a8');
  },
  (g, W, H) => { // theatre
    g.fillStyle = '#efe7da'; g.fillRect(0, 0, W, H); g.fillStyle = '#1c1a18'; g.beginPath(); g.arc(W * 0.62, H * 0.7, W * 0.3, 0, 7); g.fill();
    g.fillStyle = '#c33f27'; g.fillRect(W * 0.1, H * 0.55, W * 0.34, W * 0.34); g.fillStyle = '#efe7da'; g.beginPath(); g.arc(W * 0.62, H * 0.7, W * 0.14, 0, 7); g.fill();
    big(g, W, H * 0.16, H * 0.1, ['Чудик'], '#1c1a18'); small(g, W, H * 0.24, H * 0.036, ['По рассказам', 'Василия Шукшина'], '#1c1a18'); small(g, W, H * 0.95, H * 0.03, ['Премьера 14 января'], '#1c1a18');
  },
  (g, W, H) => { // new year
    g.fillStyle = '#0f2b46'; g.fillRect(0, 0, W, H); const r = rng(4); g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + r() * 0.7; g.beginPath(); g.arc(r() * W, r() * H, W * 0.004 + r() * W * 0.006, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = '#1e7a4d'; for (let i = 0; i < 4; i++) { const y = H * (0.5 + i * 0.1), w = W * (0.12 + i * 0.07); g.beginPath(); g.moveTo(W / 2, y - H * 0.06); g.lineTo(W / 2 + w, y + H * 0.09); g.lineTo(W / 2 - w, y + H * 0.09); g.fill(); }
    g.fillStyle = '#ffcf4d'; g.beginPath(); g.arc(W / 2, H * 0.43, W * 0.03, 0, 7); g.fill();
    big(g, W, H * 0.14, H * 0.075, ['Ёлка на', 'площади'], '#fff'); small(g, W, H * 0.3, H * 0.032, ['Метро работает всю ночь', '31 декабря'], '#a9c7df');
  },
  (g, W, H) => { // forest
    g.fillStyle = '#dfe8dc'; g.fillRect(0, 0, W, H); const r = rng(9);
    for (let i = 0; i < 9; i++) { const x = W * (i + r() * 0.8) / 9; g.fillStyle = i % 2 ? '#2f5a3c' : '#477a52'; g.fillRect(x, H * 0.4, W * 0.035, H * 0.6); for (let j = 0; j < 3; j++) { g.beginPath(); g.ellipse(x + W * 0.018, H * (0.4 + j * 0.05), W * (0.05 + j * 0.02), H * 0.03, 0, 0, 7); g.fill(); } }
    big(g, W, H * 0.14, H * 0.07, ['Бор один', 'на всех'], '#1f3d28'); small(g, W, H * 0.29, H * 0.032, ['Заберите мусор с собой'], '#1f3d28');
  },
  (g, W, H) => { // reading
    g.fillStyle = '#2f3fd0'; g.fillRect(0, 0, W, H); const c = ['#ff6a3d', '#ffd23f', '#f3f3ee', '#8fd3ff', '#ff6a3d'];
    c.forEach((q, i) => { g.fillStyle = q; g.save(); g.translate(W * 0.5, H * (0.9 - i * 0.075)); g.rotate((i % 2 ? 1 : -1) * 0.03 * i); g.fillRect(-W * 0.3, -H * 0.034, W * 0.6, H * 0.066); g.restore(); });
    big(g, W, H * 0.15, H * 0.08, ['Две станции —', 'один рассказ'], '#fff'); small(g, W, H * 0.33, H * 0.032, ['Краевая библиотека', 'открыта до 20:00'], '#cfd6ff');
  },
  (g, W, H) => { // safety
    g.fillStyle = '#f3f3ee'; g.fillRect(0, 0, W, H); g.fillStyle = '#e0352b'; g.fillRect(0, H * 0.5, W, H * 0.5);
    g.strokeStyle = '#fff'; g.lineWidth = W * 0.05; g.lineJoin = 'round'; g.beginPath(); g.moveTo(W * 0.1, H * 0.88); g.lineTo(W * 0.3, H * 0.88); for (let i = 0; i < 4; i++) { const x = W * (0.3 + i * 0.14), y = H * (0.88 - i * 0.075); g.lineTo(x, y - H * 0.075); g.lineTo(x + W * 0.14, y - H * 0.075); } g.stroke();
    big(g, W, H * 0.14, H * 0.074, ['Стойте справа,', 'проходите', 'слева'], '#161616');
  },
];
export const poster = (i: number, w = 1.0, h = 1.5, glow = 0): THREE.Mesh =>
  panel(w, h, 260, POSTERS[((i % POSTERS.length) + POSTERS.length) % POSTERS.length], { glow, rough: 0.3 });

/** Picture laid out of small tiles: drawn at low resolution, then broken into tesserae. */
export const mosaicPanel = (w: number, h: number, draw: (g: G, W: number, H: number) => void, seed = 3): THREE.Mesh => {
  const cols = Math.round(w * 24), rows = Math.round(h * 24), px = Math.min(8, Math.floor(2040 / cols));
  const [, s] = canvas(cols, rows); draw(s, cols, rows);
  const d = s.getImageData(0, 0, cols, rows).data, r = rng(seed);
  return panel(w, h, (cols * px) / w, (g, W, H) => {
    g.fillStyle = '#4a4740'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4, k = 0.84 + r() * 0.32;
      g.fillStyle = `rgb(${Math.min(255, d[i] * k)},${Math.min(255, d[i + 1] * k)},${Math.min(255, d[i + 2] * k)})`;
      g.fillRect(x * px + r() * 0.8, y * px + r() * 0.8, px - 1.1, px - 1.1);
    }
  }, { rough: 0.35 });
};
