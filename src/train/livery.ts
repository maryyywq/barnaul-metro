/** Everything painted or printed on a train: the nose, maps, advertisements and stickers. One sheet for each line. */
import * as THREE from 'three';
import { canvas, canvasTexture } from '../gfx/textures';
import { DISPLAY, POSTERS, TEXT, drawSchema, fit, lineBadge, logo } from '../gfx/signs';
import { LINES, STATIONS, type LineId } from '../data/network';

type G = CanvasRenderingContext2D;
export type UV = [number, number, number, number];
/** A picture on the sheet and its real size in metres. */
export interface Print { uv: UV; w: number; h: number }
const N = 2048, GAP = 4;

class Sheet {
  readonly c: HTMLCanvasElement; private g: G; private x = 0; private y = 0; private row = 0;
  constructor() { [this.c, this.g] = canvas(N, N); this.g.clearRect(0, 0, N, N); }
  cell(w: number, h: number, ppm: number, draw: (g: G, W: number, H: number) => void): Print {
    const W = Math.round(w * ppm), H = Math.round(h * ppm), g = this.g; if (this.x + W > N) { this.x = 0; this.y += this.row + GAP; this.row = 0; }
    const { x, y } = this; g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.translate(x, y); draw(g, W, H); g.restore(); this.x += W + GAP; this.row = Math.max(this.row, H);
    return { uv: [(x + 0.5) / N, 1 - (y + H - 0.5) / N, (x + W - 0.5) / N, 1 - (y + 0.5) / N], w, h };
  }
}
const say = (g: G, t: string, x: number, y: number, size: number, max: number, o: { color?: string; weight?: number; font?: string; align?: CanvasTextAlign } = {}) => {
  const f = o.font ?? TEXT, w = o.weight ?? 600, s = fit(g, t, max, size, f, w); g.font = `${w} ${s}px ${f}`; g.textAlign = o.align ?? 'left'; g.textBaseline = 'middle'; g.fillStyle = o.color ?? '#15191d'; g.fillText(t, x, y);
};
const fill = (g: G, W: number, H: number, c: string) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };

/** Long narrow advertisements for the slope above the windows. */
const STRIPS: ((g: G, W: number, H: number) => void)[] = [
  (g, W, H) => { fill(g, W, H, '#f4b52c'); g.fillStyle = '#e09a12'; for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const x = W * 0.62 + i * H * 0.36 + (j % 2) * H * 0.18, y = H * (0.18 + j * 0.32); g.beginPath(); for (let a = 0; a < 6; a++) g.lineTo(x + Math.cos(a * 1.0472 + 0.5236) * H * 0.18, y + Math.sin(a * 1.0472 + 0.5236) * H * 0.18); g.fill(); } say(g, 'Алтайский мёд', H * 0.3, H * 0.4, H * 0.42, W * 0.56, { color: '#2a1a05', font: DISPLAY, weight: 700 }); say(g, 'Собран пчёлами, одобрен медведями', H * 0.3, H * 0.76, H * 0.2, W * 0.56, { color: '#4a3009' }); },
  (g, W, H) => { fill(g, W, H, '#1c4fb8'); logo(g, H * 0.52, H * 0.5, H * 0.66, '#fff', '#1c4fb8'); say(g, 'Карта «Алтын»', H * 1.05, H * 0.37, H * 0.38, W - H * 1.3, { color: '#fff', font: DISPLAY, weight: 700 }); say(g, 'Приложили к турникету — и поехали', H * 1.05, H * 0.74, H * 0.21, W - H * 1.3, { color: '#cfdcff' }); },
  (g, W, H) => { fill(g, W, H, '#f3f4f1'); g.fillStyle = '#1e7a4d'; g.fillRect(0, 0, H * 0.16, H); say(g, 'Уступайте места', H * 0.42, H * 0.34, H * 0.36, W * 0.9, { color: '#16402b', font: DISPLAY, weight: 700 }); say(g, 'пожилым людям, пассажирам с детьми и инвалидам', H * 0.42, H * 0.72, H * 0.22, W * 0.88, { color: '#2d4a3b' }); },
  (g, W, H) => { const s = g.createLinearGradient(0, 0, W, 0); s.addColorStop(0, '#123a5c'); s.addColorStop(1, '#e98a5b'); g.fillStyle = s; g.fillRect(0, 0, W, H); g.fillStyle = '#eef3f6'; g.beginPath(); g.moveTo(W * 0.52, H); [[0.6, 0.42], [0.65, 0.62], [0.73, 0.16], [0.8, 0.58], [0.86, 0.36], [1, 0.9]].forEach(([x, y]) => g.lineTo(W * x, H * y)); g.lineTo(W, H); g.fill(); say(g, 'Горы ближе, чем кажется', H * 0.3, H * 0.36, H * 0.32, W * 0.52, { color: '#fff', font: DISPLAY, weight: 700 }); say(g, 'Автобусы в Горный Алтай каждый день', H * 0.3, H * 0.74, H * 0.2, W * 0.48, { color: '#dfeaf2' }); },
  (g, W, H) => { fill(g, W, H, '#e0352b'); g.strokeStyle = '#fff'; g.lineWidth = H * 0.07; for (const e of [-1, 1]) { g.strokeRect(H * (0.56 + e * 0.17) - H * 0.13, H * 0.18, H * 0.26, H * 0.64); } say(g, 'Не прислоняйтесь к дверям', H * 1.15, H * 0.36, H * 0.32, W - H * 1.4, { color: '#fff', font: DISPLAY, weight: 700 }); say(g, 'и не держите их: поезд ждут на следующей станции', H * 1.15, H * 0.73, H * 0.2, W - H * 1.4, { color: '#ffdcd8' }); },
  (g, W, H) => { fill(g, W, H, '#2f3fd0'); ['#ff6a3d', '#ffd23f', '#f3f3ee', '#8fd3ff', '#1e7a4d', '#ff6a3d'].forEach((c, i) => { g.fillStyle = c; g.fillRect(W * 0.76 + i * H * 0.17, H * (0.14 + (i % 3) * 0.05), H * 0.14, H); }); say(g, 'Две станции — один рассказ', H * 0.3, H * 0.36, H * 0.33, W * 0.7, { color: '#fff', font: DISPLAY, weight: 700 }); say(g, 'Краевая библиотека, читальный зал открыт до 20:00', H * 0.3, H * 0.73, H * 0.19, W * 0.68, { color: '#cfd6ff' }); },
];

function routeMap(g: G, W: number, H: number, line: LineId) {
  const { color, stations, ring } = LINES[line], n = stations.length, x0 = H * 1.5, x1 = W - H * 0.75, y = H * 0.36; fill(g, W, H, '#f6f7f7'); lineBadge(g, H * 0.52, H * 0.5, H * 0.3, line);
  g.strokeStyle = color; g.lineWidth = H * 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 - (ring ? H * 0.5 : 0), y); g.lineTo(x1 + (ring ? H * 0.5 : 0), y); g.stroke();
  stations.forEach((id, i) => {
    const x = x0 + ((x1 - x0) * i) / (n - 1), st = STATIONS[id], other = st.lines.find((l) => l !== line), step = (x1 - x0) / (n - 1); g.fillStyle = '#fff'; g.strokeStyle = color; g.lineWidth = H * 0.05; g.beginPath(); g.arc(x, y, H * 0.09, 0, 7); g.fill(); g.stroke(); if (other) lineBadge(g, x + H * 0.17, y - H * 0.2, H * 0.08, other);
    st.name.split(' ').forEach((t, k) => say(g, t, x, H * (0.66 + k * 0.17), H * 0.15, step * 0.96, { align: 'center' }));
  });
}
/** A grown-up and a child. */
function family(g: G, H: number, c: string) { g.fillStyle = c; for (const [x, k] of [[0.28, 1], [0.62, 0.68]] as const) { g.beginPath(); g.arc(H * x, H * (0.94 - 0.74 * k), H * 0.11 * k, 0, 7); g.fill(); g.beginPath(); g.roundRect(H * (x - 0.13 * k), H * (0.94 - 0.6 * k), H * 0.26 * k, H * 0.58 * k, H * 0.08 * k); g.fill(); } }

export interface Livery {
  /** Lit by the lamps around; glow: shines by itself, for screens in the cab. */
  print: THREE.MeshStandardMaterial; glow: THREE.MeshBasicMaterial;
  strips: Print[]; posters: Print[]; route: Print; map: Print; lean: Print; seats: Print; cab: Print; camera: Print; sos: Print; stroller: Print; brand: Print; number: Print; plate: Print; desk: Print[];
  nose: THREE.MeshStandardMaterial; shell: THREE.MeshStandardMaterial;
}

const done = new Map<LineId, Livery>();
export function livery(line: LineId): Livery {
  const old = done.get(line); if (old) return old;
  const { color, ink } = LINES[line], s = new Sheet(), no = 100 + line * 37, code = `0${line} ${no}`;
  const L = {
    map: s.cell(0.6, 0.42, 1300, (g, W, H) => { drawSchema(g, W, H, null); g.fillStyle = '#10171f'; g.fillRect(0, 0, W, H * 0.1); logo(g, H * 0.07, H * 0.05, H * 0.07); say(g, 'Барнаульское метро', H * 0.13, H * 0.053, H * 0.045, W * 0.6, { color: '#fff', font: DISPLAY, weight: 700 }); }),
    posters: [0, 1, 2, 3].map((i) => s.cell(0.36, 0.54, 800, POSTERS[(line * 3 + i * 2 + (i > 1 ? 1 : 0)) % POSTERS.length])),
    route: s.cell(1.5, 0.21, 1300, (g, W, H) => routeMap(g, W, H, line)),
    strips: STRIPS.map((f) => s.cell(0.78, 0.21, 1000, f)),
    brand: s.cell(1.9, 0.24, 600, (g, W, H) => { logo(g, H * 0.5, H * 0.5, H * 0.92, color, ink); say(g, 'Барнаульское метро', H * 1.16, H * 0.53, H * 0.56, W - H * 1.3, { color: '#1b2126', font: DISPLAY, weight: 700 }); }),
    number: s.cell(0.62, 0.12, 700, (g, W, H) => say(g, code, W / 2, H * 0.54, H * 0.92, W * 0.96, { color: '#1b2126', weight: 700, align: 'center' })),
    plate: s.cell(0.22, 0.05, 1200, (g, W, H) => { fill(g, W, H, '#c9ced1'); say(g, `Вагон ${code}`, W / 2, H * 0.54, H * 0.62, W * 0.9, { align: 'center' }); }),
    lean: s.cell(0.44, 0.05, 1100, (g, W, H) => say(g, 'НЕ ПРИСЛОНЯТЬСЯ', W / 2, H * 0.55, H * 0.9, W * 0.98, { color: '#fff', weight: 700, align: 'center' })),
    seats: s.cell(0.3, 0.12, 1000, (g, W, H) => { g.fillStyle = '#1d5fae'; g.beginPath(); g.roundRect(0, 0, W, H, H * 0.14); g.fill(); family(g, H * 0.94, '#fff'); say(g, 'Места для инвалидов,', H * 0.95, H * 0.3, H * 0.2, W - H * 1.05, { color: '#fff' }); say(g, 'пожилых и пассажиров', H * 0.95, H * 0.53, H * 0.2, W - H * 1.05, { color: '#fff' }); say(g, 'с детьми', H * 0.95, H * 0.76, H * 0.2, W - H * 1.05, { color: '#fff' }); }),
    cab: s.cell(0.4, 0.13, 900, (g, W, H) => { fill(g, W, H, '#d3322a'); say(g, 'Служебное помещение', W / 2, H * 0.34, H * 0.3, W * 0.92, { color: '#fff', weight: 700, align: 'center' }); say(g, 'Посторонним вход воспрещён', W / 2, H * 0.7, H * 0.22, W * 0.92, { color: '#ffe1de', align: 'center' }); }),
    camera: s.cell(0.14, 0.14, 900, (g, W, H) => { fill(g, W, H, '#f2c21a'); g.fillStyle = '#17191b'; g.fillRect(W * 0.2, H * 0.24, W * 0.44, H * 0.24); g.beginPath(); g.moveTo(W * 0.66, H * 0.36); g.lineTo(W * 0.82, H * 0.24); g.lineTo(W * 0.82, H * 0.48); g.fill(); g.fillRect(W * 0.36, H * 0.48, W * 0.08, H * 0.12); say(g, 'Ведётся', W / 2, H * 0.7, H * 0.14, W * 0.9, { align: 'center', weight: 700 }); say(g, 'видеонаблюдение', W / 2, H * 0.85, H * 0.12, W * 0.92, { align: 'center' }); }),
    sos: s.cell(0.16, 0.09, 1100, (g, W, H) => { fill(g, W, H, '#fff'); say(g, 'Связь', W / 2, H * 0.3, H * 0.34, W * 0.9, { color: '#d3322a', weight: 800, align: 'center' }); say(g, 'с машинистом', W / 2, H * 0.68, H * 0.24, W * 0.92, { align: 'center' }); }),
    stroller: s.cell(0.4, 0.4, 500, (g, W, H) => { g.fillStyle = '#1d5fae'; g.beginPath(); g.roundRect(0, 0, W, H, W * 0.1); g.fill(); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = W * 0.05; g.beginPath(); g.arc(W * 0.46, H * 0.44, W * 0.25, 0, Math.PI); g.fill(); g.beginPath(); g.arc(W * 0.46, H * 0.44, W * 0.25, Math.PI, Math.PI * 1.5); g.stroke(); g.beginPath(); g.moveTo(W * 0.7, H * 0.44); g.lineTo(W * 0.84, H * 0.24); g.stroke(); for (const x of [0.32, 0.6]) { g.beginPath(); g.arc(W * x, H * 0.8, W * 0.075, 0, 7); g.fill(); } }),
    desk: [
      s.cell(0.3, 0.2, 600, (g, W, H) => { fill(g, W, H, '#071019'); g.strokeStyle = '#2c4252'; g.lineWidth = 6; g.beginPath(); g.arc(W * 0.36, H * 0.56, H * 0.34, 2.4, 7.0); g.stroke(); g.strokeStyle = '#54e08a'; g.beginPath(); g.arc(W * 0.36, H * 0.56, H * 0.34, 2.4, 4.7); g.stroke(); say(g, '40', W * 0.36, H * 0.58, H * 0.26, W, { color: '#fff', align: 'center', weight: 700 }); ['#54e08a', '#54e08a', '#ffb23e', '#2c4252'].forEach((c, i) => { g.fillStyle = c; g.fillRect(W * 0.72, H * (0.2 + i * 0.17), W * 0.2, H * 0.09); }); }),
      s.cell(0.3, 0.2, 600, (g, W, H) => { fill(g, W, H, '#0b1520'); for (let i = 0; i < 4; i++) { const x = (i % 2) * W * 0.5 + 4, y = (i >> 1) * H * 0.5 + 4, w = W * 0.5 - 8, h = H * 0.5 - 8, q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#8fa1ab'); q.addColorStop(1, '#46535b'); g.fillStyle = q; g.fillRect(x, y, w, h); g.fillStyle = '#2b3338'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * 0.42, y + h * 0.35); g.lineTo(x + w * 0.5, y + h * 0.35); g.lineTo(x + w * 0.55, y + h); g.fill(); g.fillStyle = '#e8d26a'; g.fillRect(x + w * 0.56, y + h * 0.4, 3, h * 0.6); } }),
      s.cell(0.3, 0.2, 600, (g, W, H) => { fill(g, W, H, '#07140f'); say(g, LINES[line].name, W * 0.06, H * 0.16, H * 0.12, W * 0.9, { color: '#9be8b8' }); g.strokeStyle = color; g.lineWidth = 8; g.beginPath(); g.moveTo(W * 0.1, H * 0.45); g.lineTo(W * 0.9, H * 0.45); g.stroke(); for (let i = 0; i < 5; i++) { g.fillStyle = i < 2 ? '#54e08a' : '#dfe9ee'; g.beginPath(); g.arc(W * (0.1 + i * 0.2), H * 0.45, 8, 0, 7); g.fill(); } say(g, 'Тормоза   норма', W * 0.06, H * 0.7, H * 0.11, W * 0.9, { color: '#9be8b8' }); say(g, 'Двери   закрыты', W * 0.06, H * 0.86, H * 0.11, W * 0.9, { color: '#9be8b8' }); }),
    ],
  };
  const t = canvasTexture(s.c), print = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, transparent: true, depthWrite: false, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.14, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const glow = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.5, 1.5, 1.5) }); print.userData.order = 6;
  const [skin, shine] = paintNose(color, ink, code), nose = new THREE.MeshStandardMaterial({ map: skin, roughnessMap: shine, roughness: 1, metalness: 0.12, envMapIntensity: 1.3, transparent: true });
  const shell = new THREE.MeshStandardMaterial({ map: skin, color: 0x50565c, roughness: 0.9, side: THREE.BackSide, alphaTest: 0.9 });
  const out = { ...L, print, glow, nose, shell }; done.set(line, out); return out;
}

/** Limits of the nose picture in metres: it is projected straight from the front. */
export const FACE = { x: 1.35, y0: -0.52, y1: 2.78 };
/** The front of a train: paint, the black mask, the windscreen (half transparent) and the wiper. */
function paintNose(color: string, ink: string, code: string): [THREE.Texture, THREE.Texture] {
  const W = 1024, H = 1252, k = W / (FACE.x * 2), [c, g] = canvas(W, H), [q, r] = canvas(W / 2, H / 2);
  const each = (f: (g: G, gloss: boolean) => void) => { for (const [ctx, gl, s] of [[g, false, 1], [r, true, 0.5]] as const) { ctx.save(); ctx.scale(s, s); ctx.translate(W / 2, (H * FACE.y1) / (FACE.y1 - FACE.y0)); ctx.scale(k, -H / (FACE.y1 - FACE.y0)); f(ctx, gl); ctx.restore(); } };
  const R = (v: number) => `rgb(255,${Math.round(v * 255)},0)`;
  const path = (g: G, half: [number, number][]) => { g.beginPath(); half.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); for (const [x, y] of [...half].reverse()) g.lineTo(-x, y); g.closePath(); };
  /** Rounded corners along a half outline from the bottom centre to the top centre. */
  const soft = (p: [number, number][], n = 3): [number, number][] => { for (let i = 0; i < n; i++) p = p.flatMap((a, j): [number, number][] => { const b = p[j + 1]; return !b ? [a] : j === 0 ? [a, [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]] : [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; }); return p; };
  each((g, gl) => { g.fillStyle = gl ? R(0.32) : '#eef1f3'; g.fillRect(-2, -1, 4, 4); });
  // The coloured band comes round from the sides and drops under the windscreen.
  each((g, gl) => { path(g, [[0, 0.14], [0.62, 0.14], [0.86, 0.2], [1.06, 0.42], [1.2, 0.56], [1.4, 0.56], [1.4, 0.9], [0, 0.95]]); g.fillStyle = gl ? R(0.3) : color; g.fill(); });
  each((g, gl) => { path(g, [[0, -0.6], [1.4, -0.6], [1.4, -0.24], [1.1, -0.2], [0, -0.17]]); g.fillStyle = gl ? R(0.75) : '#23282c'; g.fill(); });
  each((g, gl) => { path(g, soft([[0, 0.8], [0.7, 0.8], [1.05, 0.74], [1.42, 0.78], [1.42, 2.02], [1.24, 2.12], [1.06, 2.5], [0.7, 2.6], [0, 2.61]], 2)); g.fillStyle = gl ? R(0.1) : '#0b0e11'; g.fill(); });
  // Housings of the headlights.
  each((g, gl) => { for (const e of [-1, 1]) { g.save(); g.translate(e * 0.84, 0.665); g.rotate(e * 0.12); g.beginPath(); g.roundRect(-0.24, -0.085, 0.48, 0.17, 0.08); g.fillStyle = gl ? R(0.15) : '#14181c'; g.fill(); g.restore(); } });
  const pane = soft([[0, 0.98], [0.92, 0.98], [1.07, 1.12], [1.07, 1.7], [1.0, 2.14], [0.84, 2.2], [0, 2.2]], 3);
  g.save(); each((g, gl) => { if (gl) return; path(g, pane); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(12,20,26,0.42)'; g.fill(); g.lineWidth = 0.014; g.strokeStyle = '#000'; g.stroke(); });
  each((g, gl) => { if (gl) return; g.strokeStyle = '#07090a'; g.lineCap = 'round'; g.lineWidth = 0.022; g.beginPath(); g.moveTo(0.05, 0.94); g.lineTo(-0.42, 1.42); g.stroke(); g.lineWidth = 0.034; g.beginPath(); g.moveTo(-0.16, 1.02); g.lineTo(-0.7, 1.72); g.stroke(); });
  g.restore();
  const flat = (x: number, y: number, f: (g: G, m: number) => void) => { g.save(); g.translate(W / 2 + x * k, (H * (FACE.y1 - y)) / (FACE.y1 - FACE.y0)); f(g, k); g.restore(); };
  flat(0, 0.46, (g, m) => logo(g, 0, 0, m * 0.36, '', ink)); flat(0, -0.02, (g, m) => say(g, code, 0, 0, m * 0.13, m, { color: '#20262b', weight: 700, align: 'center' }));
  // Joints of the panels.
  each((g, gl) => { if (gl) return; g.strokeStyle = 'rgba(20,24,28,0.5)'; g.lineWidth = 0.007; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(e * 0.58, -0.17); g.lineTo(e * 0.58, 0.14); g.stroke(); } });
  const a = canvasTexture(c), b = new THREE.CanvasTexture(q); b.anisotropy = 4; return [a, b];
}
