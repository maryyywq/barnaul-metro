/** What every ticket hall has whatever its style: wet mats by the doors, the security point, the attendant's booth, fire cabinets, boards, cameras, machines and New Year lights. */
import * as THREE from 'three';
import type { P2 } from '../gfx/Builder';
import { M, blackMat, darkSteel, glass, lamp, steel } from '../gfx/materials';
import { DISPLAY, TEXT, fit, panel, textSign } from '../gfx/signs';
import { canvas, canvasTexture } from '../gfx/textures';
import { Bulbs, COLD, RED, WARM, WHITE, fir } from '../gfx/festoon';
import { hashStr, rng } from '../core/math';
import { LOBBY } from './Hall';
import { ROOM, type Layout, type Spot } from './layout';
import { SIDES } from './parts';
import type { Vest } from './Vestibule';

type G = CanvasRenderingContext2D;
const PI = Math.PI, E = PI / 2;
/** Lane through the security point; those who leave walk past it on the other side. */
export const CHECK = { frame: -4, belt: -2.32, z: -94.6 };
/** The side of the hall with the ticket windows. */
const deskSide = (L: Layout) => (L.kiosk ? 1 : Math.sign(L.windows[0].x));
/** Coffee machine by the doors. */
export const vending = (L: Layout): Spot => ({ x: deskSide(L) * (L.half - 1.5), z: ROOM.z0 + 0.42, ry: 0 });
export const DUTY = { z: -0.5, seat: 0.66 };

// ---------- pictures
const lines = (g: G, text: string, x: number, y: number, w: number, step: number) => { let row = ''; for (const q of text.split(' ')) { if (row && g.measureText(`${row} ${q}`).width > w) { g.fillText(row, x, y); y += step; row = q; } else row = row ? `${row} ${q}` : q; } g.fillText(row, x, y); return y + step; };
const RULES = ['Один билет — одна поездка. Проезд также по карте «Алтын».', 'На эскалаторе стойте справа, проходите слева, держитесь за поручень.', 'Не заходите за ограничительную линию, пока поезд не остановился.', 'Сначала выпустите пассажиров, потом входите сами.', 'Уступайте места пожилым людям, беременным и пассажирам с детьми.', 'Уронили вещь на путь? Не спускайтесь за ней, позовите дежурного.', 'О забытых вещах сообщайте дежурному или машинисту.', 'Курить в метро нельзя.'];
const rules = (g: G, W: number, H: number) => {
  g.fillStyle = '#f7f7f3'; g.fillRect(0, 0, W, H); g.fillStyle = '#c9301f'; g.fillRect(0, 0, W, H * 0.15); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; const f = fit(g, 'Правила пользования', W * 0.88, H * 0.05, DISPLAY, 700); g.font = `700 ${f}px ${DISPLAY}`; g.fillText('Правила пользования', W * 0.06, H * 0.052); g.fillText('метро', W * 0.06, H * 0.108);
  let y = H * 0.2; RULES.forEach((t, i) => { g.fillStyle = '#c9301f'; g.beginPath(); g.arc(W * 0.105, y + H * 0.004, W * 0.045, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 ${W * 0.052}px ${TEXT}`; g.fillText(String(i + 1), W * 0.105, y + H * 0.006); g.textAlign = 'left'; g.fillStyle = '#23282d'; g.font = `500 ${W * 0.046}px ${TEXT}`; y = lines(g, t, W * 0.18, y, W * 0.76, H * 0.036) + H * 0.026; });
};
const plan = (g: G, W: number, H: number) => {
  g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f8a4c'; g.fillRect(0, 0, W, H * 0.17); g.fillStyle = '#fff'; g.font = `700 ${H * 0.085}px ${TEXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('План эвакуации', W / 2, H * 0.09);
  g.strokeStyle = '#33393f'; g.lineWidth = H * 0.012; g.strokeRect(W * 0.24, H * 0.26, W * 0.52, H * 0.46); g.strokeRect(W * 0.06, H * 0.76, W * 0.88, H * 0.13); g.fillStyle = '#9aa2a8'; for (let i = 0; i < 9; i++) if (i !== 4) g.fillRect(W * (0.3 + i * 0.05), H * 0.45, W * 0.012, H * 0.05); g.fillStyle = '#cfd5d9'; g.fillRect(W * 0.41, H * 0.2, W * 0.18, H * 0.06);
  g.strokeStyle = g.fillStyle = '#1f8a4c'; g.lineWidth = H * 0.018; const go = (p: P2[]) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H))); g.stroke(); const [[a, c], [x, y]] = p.slice(-2), q = Math.atan2(y - c, x - a), k = H * 0.045; g.beginPath(); g.moveTo(x * W + Math.cos(q) * k, y * H + Math.sin(q) * k); for (const d of [2.5, -2.5]) g.lineTo(x * W + Math.cos(q + d) * k, y * H + Math.sin(q + d) * k); g.fill(); };
  go([[0.5, 0.3], [0.5, 0.42]]); go([[0.5, 0.54], [0.5, 0.68]]); for (const s of [-1, 1]) go([[0.5 + s * 0.04, 0.825], [0.5 + s * 0.36, 0.825]]); g.fillStyle = '#d2301f'; g.beginPath(); g.arc(W * 0.68, H * 0.68, H * 0.024, 0, 7); g.fill(); g.font = `600 ${H * 0.045}px ${TEXT}`; g.textAlign = 'right'; g.fillText('Вы здесь', W * 0.73, H * 0.62);
};
/** Four pictures from the cameras of the station. */
const cctv = (seed: number) => (g: G, W: number, H: number) => {
  const r = rng(seed); g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H); const w = W / 2, h = H / 2;
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * w + 2, y = (i >> 1) * h + 2, a = w - 4, c = h - 4, vx = x + a * (0.35 + r() * 0.3), vy = y + c * 0.34; g.save(); g.beginPath(); g.rect(x, y, a, c); g.clip(); const q = g.createLinearGradient(0, y, 0, y + c); q.addColorStop(0, '#4d565c'); q.addColorStop(0.4, '#767f84'); q.addColorStop(1, '#a5adb0'); g.fillStyle = q; g.fillRect(x, y, a, c);
    g.strokeStyle = 'rgba(20,26,30,.55)'; g.lineWidth = 1.5; for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(vx, vy); g.lineTo(vx + k * a * 0.24, y + c); g.stroke(); } if (i < 2) { g.fillStyle = 'rgba(15,18,22,.75)'; g.beginPath(); g.moveTo(vx, vy); g.lineTo(x + a, y + c * 0.62); g.lineTo(x + a, y + c); g.lineTo(x + a * 0.72, y + c); g.fill(); }
    for (let k = 0; k < 7; k++) { const t = 0.15 + r() * 0.85, px = vx + (r() - 0.5) * a * 0.8 * t, py = vy + c * 0.62 * t, s = c * 0.3 * t; g.fillStyle = `rgba(${18 + r() * 40},${20 + r() * 36},${26 + r() * 40},.95)`; g.beginPath(); g.ellipse(px, py - s * 0.42, s * 0.16, s * 0.42, 0, 0, 7); g.fill(); g.beginPath(); g.arc(px, py - s * 0.93, s * 0.1, 0, 7); g.fill(); }
    g.fillStyle = '#e9f3ea'; g.font = `600 ${c * 0.11}px ${TEXT}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(['ПЛАТФОРМА 1', 'ПЛАТФОРМА 2', 'ВЕСТИБЮЛЬ', 'ПЕРЕХОД'][i], x + 4, y + 4); g.restore();
  }
};
/** What the scanner sees: cloth is orange, metal is blue, glass is green. */
const xray = (g: G, W: number, H: number) => {
  g.fillStyle = '#eef3f6'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'multiply'; const box = (x: number, y: number, w: number, h: number, c: string, k = 0.12) => { g.fillStyle = c; g.beginPath(); g.roundRect(x * W, y * H, w * W, h * H, k * H); g.fill(); };
  box(0.14, 0.2, 0.5, 0.62, '#f4c48a'); box(0.18, 0.27, 0.42, 0.48, '#f0b06a'); box(0.22, 0.32, 0.2, 0.2, '#e58f3c'); box(0.45, 0.3, 0.07, 0.38, '#7fce8a', 0.03); box(0.26, 0.58, 0.14, 0.07, '#4a78d0', 0.02); box(0.33, 0.12, 0.13, 0.08, '#5c86d6', 0.03); g.strokeStyle = '#3c66c4'; g.lineWidth = H * 0.018; g.beginPath(); g.arc(W * 0.29, H * 0.68, H * 0.03, 0, 7); g.moveTo(W * 0.32, H * 0.68); g.lineTo(W * 0.38, H * 0.7); g.stroke(); box(0.72, 0.42, 0.22, 0.36, '#f3cfa0', 0.05); box(0.76, 0.5, 0.12, 0.05, '#5c86d6', 0.01); g.globalCompositeOperation = 'source-over';
};
const coffee = (g: G, W: number, H: number) => {
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#5b3320'); q.addColorStop(1, '#1d0f09'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = '#ffe9c8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${W * 0.12}px ${DISPLAY}`; g.fillText('Горячий', W / 2, H * 0.09); g.fillText('кофе', W / 2, H * 0.16);
  g.fillStyle = '#f6f1e7'; g.beginPath(); g.moveTo(W * 0.3, H * 0.44); g.lineTo(W * 0.7, H * 0.44); g.lineTo(W * 0.64, H * 0.8); g.quadraticCurveTo(W * 0.5, H * 0.83, W * 0.36, H * 0.8); g.fill(); g.fillStyle = '#c9402f'; g.fillRect(W * 0.327, H * 0.55, W * 0.346, H * 0.1); g.fillStyle = '#3a1d0e'; g.beginPath(); g.ellipse(W * 0.5, H * 0.44, W * 0.2, H * 0.025, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = W * 0.022; g.lineCap = 'round'; for (const d of [-0.08, 0, 0.08]) { g.beginPath(); g.moveTo(W * (0.5 + d), H * 0.4); g.bezierCurveTo(W * (0.45 + d), H * 0.35, W * (0.56 + d), H * 0.31, W * (0.5 + d), H * 0.24); g.stroke(); }
};
const cash = (g: G, W: number, H: number) => { g.fillStyle = '#0d6b52'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * 0.13}px ${TEXT}`; g.fillText('Вставьте карту', W / 2, H * 0.24); ['Снять наличные', 'Баланс', 'Пополнить'].forEach((t, i) => { g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(W * 0.08, H * (0.4 + i * 0.19), W * 0.84, H * 0.15, H * 0.03); g.fill(); g.fillStyle = '#fff'; g.font = `600 ${H * 0.09}px ${TEXT}`; g.fillText(t, W / 2, H * (0.48 + i * 0.19)); }); };
/** String of paper flags, a letter on each. */
const flags = (text: string) => (g: G, W: number, H: number) => {
  const n = text.length, w = W / (n + 0.6), sag = (x: number) => H * 0.06 + H * 0.3 * (1 - (2 * (x / W) - 1) ** 2), pal = ['#d8322a', '#f2b632', '#2f74c9', '#2f9a5c']; g.strokeStyle = '#e8e2d6'; g.lineWidth = H * 0.018; g.beginPath(); for (let i = 0; i <= 24; i++) g.lineTo((W * i) / 24, sag((W * i) / 24)); g.stroke(); let k = 0;
  [...text].forEach((ch, i) => { if (ch === ' ') return; const x = w * (i + 0.8), y = sag(x), h = H * 0.6; g.fillStyle = pal[k++ % 4]; g.beginPath(); g.moveTo(x - w * 0.45, sag(x - w * 0.45)); g.lineTo(x + w * 0.45, sag(x + w * 0.45)); g.lineTo(x + w * 0.45, y + h * 0.78); g.lineTo(x, y + h); g.lineTo(x - w * 0.45, y + h * 0.78); g.fill(); g.fillStyle = '#fff'; g.font = `800 ${Math.min(w * 0.72, h * 0.62)}px ${DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x, y + h * 0.44); });
};

// ---------- the booth
/** Attendant's booth in the middle of the gate line: a counter all round, screens, a telephone, a stool. */
export function booth(v: Vest, bulbs: Bulbs) {
  const { b, look, L, Y } = v, z = L.gateZ, { shape, body, cap } = look.booth, up = { rx: -E }, desk = M('wood', 0xa9774a, { rough: 0.5 }), dk = darkSteel(), blk = blackMat(), hex = shape === 'hex', n = hex ? 6 : 40, R = hex ? 1.46 : 1.36;
  const rim = (d: number): P2[] => shape === 'box' ? [[-1.45 + d, -1.15 + d], [1.45 - d, -1.15 + d], [1.45 - d, 1.15 - d], [-1.45 + d, 1.15 - d]] : Array.from({ length: n }, (_, i) => { const a = (i * 2 * PI) / n, r = R - d / (hex ? 0.866 : 1); return [Math.cos(a) * r, Math.sin(a) * r]; });
  const flip = (p: P2[]) => [...p].reverse(), turn = { ry: hex ? PI / 6 : 0 };
  if (shape === 'round') b.lathe(body, 0, Y, z, [[R, 0], [R, 1.0], [R - 0.08, 1.0], [R - 0.08, 0]], 40); else b.shape(body, rim(0), 1.0, 0, Y, z, up, [flip(rim(0.08))]);
  b.shape(desk, rim(-0.03), 0.035, 0, Y + 1.0, z, { ...up, bevel: 0.006 }, [flip(rim(0.56))]);
  if (shape === 'box') { b.box(glass(0xc4dbe0, 0.2), 0, Y + 1.57, z, 2.8, 1.08, 2.2); b.box(cap, 0, Y + 2.2, z, 3.0, 0.24, 2.4, { bevel: 0.04 }); for (const x of [-1.38, 1.38]) for (const q of [-1.08, 1.08]) b.box(look.frame, x, Y + 1.6, z + q, 0.06, 1.2, 0.06); }
  else { b.cyl(glass(0xc4dbe0, 0.2), 0, Y + 1.57, z, R - 0.06, R - 0.06, 1.08, n, turn); b.cyl(cap, 0, Y + 2.2, z, R + 0.1, R + 0.1, 0.24, n, turn); b.torus(look.light, 0, Y + 2.07, z, R + 0.02, 0.018, 40, { rx: E }); for (let i = 0; i < 6; i++) { const a = (i * PI) / 3; b.cyl(look.frame, Math.cos(a) * (R - 0.05), Y + 1.55, z - Math.sin(a) * (R - 0.05), 0.03, 0.03, 1.1, 8); } }
  b.box(lamp(0xfff2e0, 2.4), 0, Y + 2.07, z, 1.4, 0.03, 0.4);
  // Desk of the attendant, who looks towards the doors.
  const top = Y + 1.035, seat = z + DUTY.z, screen = (x: number, dz: number, i: number) => { const ry = Math.atan2(-x, seat - (z + dz)); b.at(x, top, z + dz, ry, () => { b.box(dk, 0, 0.012, -0.05, 0.2, 0.016, 0.16); b.box(dk, 0, 0.1, -0.06, 0.04, 0.2, 0.03); b.box(blk, 0, 0.3, -0.03, 0.5, 0.31, 0.035, { bevel: 0.008 }); }); v.add(panel(0.47, 0.275, 620, cctv(hashStr(v.info.id) + i), { glow: 0.95 }), x - Math.sin(ry) * 0.01, top + 0.3, z + dz - Math.cos(ry) * 0.01, ry); };
  screen(-0.66, -0.9, 1); screen(0.66, -0.9, 2);
  b.box(M(null, 0xc62b22, { rough: 0.35 }), -0.16, top + 0.03, z - 1.05, 0.15, 0.06, 0.19, { bevel: 0.01 }); b.box(M(null, 0xa8201a, { rough: 0.3 }), -0.16, top + 0.08, z - 1.05, 0.055, 0.045, 0.23, { bevel: 0.015 }); b.box(blk, 0.18, top + 0.015, z - 1.03, 0.12, 0.03, 0.12, { bevel: 0.008 }); b.tube(dk, [0.18, top + 0.02, z - 1.05], [0.16, top + 0.27, z - 0.98], 0.006, 6); b.sphere(blk, 0.157, top + 0.285, z - 0.972, 0.024, 10);
  b.box(M(null, 0xf6f4ec, { rough: 0.8 }), 0.0, top + 0.008, z - 0.88, 0.3, 0.014, 0.2, { ry: 0.08 }); b.cyl(M(null, 0x2f6fb5, { rough: 0.3 }), 0.4, top + 0.045, z - 1.08, 0.036, 0.034, 0.09, 14); b.box(M(null, 0x3a4048, { rough: 0.5 }), -0.98, top + 0.035, z - 0.05, 0.22, 0.07, 0.34, { bevel: 0.01 }); for (let i = 0; i < 8; i++) b.box(lamp([0x5dffa0, 0xff5a44, 0xffc04a][i % 3], 1.6), -0.93 + (i % 2) * -0.08, top + 0.075, z - 0.16 + (i >> 1) * 0.075, 0.022, 0.008, 0.022);
  b.cyl(M('fabric', 0x2c3a4a, { rough: 0.9 }), 0, Y + DUTY.seat - 0.05, seat, 0.21, 0.21, 0.07, 18); b.cyl(dk, 0, Y + 0.32, seat, 0.03, 0.03, 0.58, 8); b.cyl(dk, 0, Y + 0.03, seat, 0.24, 0.24, 0.04, 16); fir(b, bulbs, 0.98, z + 0.18, 0.46, top, 16);
  v.world.box(-1.5, Y, z - 1.2, 1.5, Y + 2.3, z + 1.2);
  // Lights hang from the roof like icicles.
  const e = rim(-0.13), warm = hashStr(v.info.id) % 2 ? WARM : COLD; let run = 0; for (let i = 0; i < e.length; i++) { const p = e[i], q = e[(i + 1) % e.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); for (; run < l; run += 0.13) { const t = run / l, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, k = Math.round((i * l + run) / 0.13); for (let j = 0; j < 1 + ((k * 7) % 4); j++) bulbs.add(x, Y + 2.07 - j * 0.06, z - y, k % 5 ? warm : WHITE, j ? -1 : (k * 0.31) % 1, 0.55); } run -= l; }
  const d = shape === 'box' ? 1.21 : shape === 'round' ? 1.47 : 1.37; for (const s of SIDES) v.add(textSign(shape === 'box' ? 2.2 : 1.2, 0.19, shape === 'box' ? 'Дежурный по станции' : 'Дежурный', { bg: look.sign, fg: look.signInk, align: 'center', glow: 1.1 }), 0, Y + 2.2, z + s * d, s > 0 ? 0 : PI);
}

// ---------- by the doors
/** Melted snow: puddles near the mat and wet prints on the way to the gates. */
function wet(v: Vest) {
  const r = rng(hashStr(v.info.id) + 7), w = 10.4, z0 = v.z0 + 1.95, d = v.L.gateZ - 1.4 - z0, K = 56, [c, g] = canvas(Math.round(w * K), Math.round(d * K)); g.scale(K, K); g.translate(w / 2, 0);
  const blot = (x: number, y: number, R: number, a: number) => { g.save(); g.translate(x, y); g.rotate(r() * 3); g.scale(1, 0.55 + r() * 0.35); const q = g.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(0.7, `rgba(0,0,0,${a * 0.75})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(-R, -R, R * 2, R * 2); g.restore(); };
  for (let i = 0; i < 90; i++) { const y = r() ** 2.4 * 5.4; blot((r() - 0.5) * 9.6, y, 0.12 + r() * 0.5, 0.8 * (1 - y / 6.4)); }
  const foot = (x: number, y: number, a: number, k: number) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgba(0,0,0,${k})`; g.beginPath(); g.ellipse(0, 0.075, 0.046, 0.088, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, -0.085, 0.036, 0.046, 0, 0, 7); g.fill(); g.restore(); };
  for (let i = 0; i < 38; i++) { const x0 = i % 4 ? CHECK.frame + (r() - 0.5) * 0.7 : (r() - 0.5) * 8, x1 = -(2.85 + r() * 2.6), y0 = r() * 0.5, far = 3 + r() * d, n = Math.floor(far / 0.66), a = Math.atan2(x1 - x0, d); for (let k = 0; k < n; k++) { const t = (k * 0.66) / d, s = k % 2 ? 1 : -1; foot(x0 + (x1 - x0) * t + s * 0.09, y0 + k * 0.66, -a, 0.95 * (1 - (k * 0.66) / far) ** 0.8); } }
  const m = new THREE.MeshStandardMaterial({ map: canvasTexture(c), transparent: true, depthWrite: false, roughness: 0.05, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.userData.own = true;
  const q = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-E), m); q.layers.set(1); q.receiveShadow = true; q.renderOrder = 1; v.add(q, 0, v.Y + 0.007, z0 + d / 2);
}

function security(v: Vest) {
  const { b, Y } = v, { belt: x, z } = CHECK, pale = M(null, 0xd7dcdf, { rough: 0.4 }), blue = M(null, 0x24508c, { rough: 0.4 }), blk = blackMat(), dk = darkSteel(), st = steel(), rub = M('ribbed', 0x1b1d20, { rough: 0.75 });
  // Signs on the frames.
  for (const q of [-4, 4]) for (const s of SIDES) v.add(textSign(1.04, 0.14, s < 0 ? 'Досмотр' : 'Выход в город', { bg: s < 0 ? '#1756a8' : '#1f8a4c', align: 'center', glow: 1.1, ppm: 260 }), q, Y + 2.26, z + s * 0.279, s < 0 ? PI : 0);
  // Scanner: a belt through a box with lead curtains.
  b.at(x, Y, z, 0, () => {
    b.box(pale, 0, 0.36, 0, 0.74, 0.5, 2.1, { bevel: 0.015 }); b.box(dk, 0, 0.06, 0, 0.66, 0.12, 2.0); b.box(rub, 0, 0.64, 0, 0.6, 0.05, 2.24); for (const s of SIDES) { b.box(st, s * 0.33, 0.65, 0, 0.04, 0.09, 2.26, { bevel: 0.01 }); b.cyl(st, 0, 0.635, s * 1.13, 0.032, 0.032, 0.6, 12, { rz: E }); }
    b.box(pale, 0, 1.03, 0.02, 0.86, 0.72, 0.98, { bevel: 0.03 }); b.box(blue, 0, 1.31, 0.02, 0.87, 0.12, 0.99, { bevel: 0.02 }); for (const s of SIDES) { b.box(blk, 0, 0.9, 0.02 + s * 0.489, 0.62, 0.44, 0.012); for (let k = 0; k < 8; k++) b.box(M(null, 0x23262a, { rough: 0.55 }), -0.266 + k * 0.076, 0.89, 0.02 + s * (0.5 + (k % 2) * 0.004), 0.07, 0.42, 0.006); }
    b.cyl(lamp(0x46ff8e, 2.4), 0.3, 1.43, -0.3, 0.03, 0.03, 0.08, 10); b.tube(dk, [0.42, 1.34, 0.16], [0.5, 1.62, 0.16], 0.016, 8); b.box(blk, 0.5, 1.68, 0.16, 0.035, 0.34, 0.5, { bevel: 0.008 });
    // Something on its way through, and a stack of trays.
    b.box(M('fabric', 0x7a2f35, { rough: 0.85 }), 0.02, 0.8, -0.82, 0.3, 0.28, 0.42, { bevel: 0.06, ry: 0.1 }); b.torus(blk, 0.02, 0.96, -0.82, 0.07, 0.011, 14, { ry: E }, PI); for (let k = 0; k < 4; k++) b.box(M(null, 0x8b949b, { rough: 0.6 }), 0, 0.695 + k * 0.035, 0.86, 0.42, 0.03, 0.34, { bevel: 0.01 });
  });
  v.add(panel(0.45, 0.29, 560, xray, { glow: 0.95 }), x + 0.52, Y + 1.68, z + 0.16, E); v.add(textSign(0.8, 0.1, 'Досмотр багажа', { bg: 'rgba(0,0,0,0)', glow: 1, align: 'center', ppm: 300 }), x, Y + 1.31, z - 0.482, PI); v.solid(x - 0.45, z - 1.18, x + 0.45, z + 1.18, 1.4);
}

function mats(v: Vest) {
  const { b, Y, z0 } = v, m = M('ribbed', 0x43474b, { rough: 0.95 }), al = M('metal', 0x9aa0a4, { rough: 0.5, metal: 0.8 }); b.floor(m, -4.9, z0 + 0.06, 4.9, z0 + 1.9, Y + 0.005); for (const z of [z0 + 0.05, z0 + 1.91]) b.floor(al, -4.94, z - 0.03, 4.94, z + 0.03, Y + 0.008); for (const s of SIDES) b.floor(al, s * 4.92 - 0.03, z0 + 0.05, s * 4.92 + 0.03, z0 + 1.91, Y + 0.008);
  // Folding sign on the wet floor.
  const y = M(null, 0xf2c21d, { rough: 0.5 }); b.at(3.7, Y, z0 + 4.1, 0.5, () => { for (const s of SIDES) b.box(y, 0, 0.3, s * 0.11, 0.3, 0.62, 0.018, { rx: -s * 0.34, bevel: 0.006 }); }); const sign = (g: G, W: number, H: number) => { g.fillStyle = '#f2c21d'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181a'; g.beginPath(); g.moveTo(W / 2, H * 0.1); g.lineTo(W * 0.86, H * 0.52); g.lineTo(W * 0.14, H * 0.52); g.fill(); g.fillStyle = '#f2c21d'; g.font = `800 ${H * 0.28}px ${TEXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', W / 2, H * 0.4); g.fillStyle = '#16181a'; g.font = `800 ${W * 0.17}px ${TEXT}`; g.fillText('Мокрый', W / 2, H * 0.68); g.fillText('пол', W / 2, H * 0.82); };
  for (const s of SIDES) { const p = panel(0.26, 0.42, 420, sign); p.rotation.order = 'YXZ'; p.rotation.x = -0.34; const ry = 0.5 + (s > 0 ? 0 : PI), k = 0.122; v.add(p, 3.7 + Math.sin(ry) * k, Y + 0.32, z0 + 4.1 + Math.cos(ry) * k, ry); } v.solid(3.52, z0 + 3.9, 3.88, z0 + 4.3, 0.6);
}

// ---------- along the walls
/** Red cabinet with a hose and an extinguisher under its own sign. */
function fire(v: Vest, x: number, z: number, ry: number) {
  const { b, Y } = v, red = M(null, 0xc3271d, { rough: 0.4 }), cs = Math.cos(ry), sn = Math.sin(ry), at = (u: number, d: number): P2 => [x + u * cs + d * sn, z - u * sn + d * cs];
  b.at(x, Y, z, ry, () => { b.box(red, 0, 1.35, 0.09, 0.62, 0.78, 0.18, { bevel: 0.012 }); b.box(M(null, 0xe9ecee, { rough: 0.4 }), 0, 1.35, 0.182, 0.55, 0.71, 0.01); b.box(steel(), 0.23, 1.35, 0.195, 0.025, 0.1, 0.02); b.cyl(red, 0.52, 0.52, 0.12, 0.075, 0.075, 0.44, 18); b.sphere(red, 0.52, 0.74, 0.12, 0.074, 16); b.cyl(blackMat(), 0.52, 0.83, 0.12, 0.018, 0.024, 0.07, 10); b.box(blackMat(), 0.52, 0.88, 0.15, 0.03, 0.025, 0.13); b.tube(blackMat(), [0.545, 0.84, 0.14], [0.605, 0.5, 0.17], 0.011, 6); b.box(steel(), 0.52, 0.58, 0.02, 0.18, 0.03, 0.05); });
  const label = (g: G, W: number, H: number) => { g.fillStyle = '#c3271d'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = `800 ${H * 0.62}px ${TEXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ПК', W / 2, H * 0.54); }, ext = (g: G, W: number, H: number) => { g.fillStyle = '#c3271d'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(W * 0.36, H * 0.34, W * 0.28, H * 0.5, W * 0.08); g.fill(); g.fillRect(W * 0.45, H * 0.2, W * 0.1, H * 0.16); g.fillRect(W * 0.45, H * 0.18, W * 0.3, H * 0.06); g.beginPath(); g.moveTo(W * 0.72, H * 0.2); g.lineTo(W * 0.86, H * 0.42); g.lineTo(W * 0.74, H * 0.44); g.fill(); };
  const p = at(0, 0.189), q = at(0.52, 0.008); v.add(panel(0.26, 0.17, 420, label), p[0], Y + 1.45, p[1], ry); v.add(panel(0.2, 0.2, 420, ext), q[0], Y + 1.3, q[1], ry);
}

/** Post for calling the attendant. */
function help(v: Vest, x: number, z: number, ry: number) {
  const { b, Y } = v; b.at(x, Y, z, ry, () => { b.box(M(null, 0x1b4f98, { rough: 0.35 }), 0, 0.95, 0, 0.36, 1.9, 0.24, { bevel: 0.05 }); b.box(M(null, 0xd0312a, { rough: 0.35 }), 0, 1.98, 0, 0.37, 0.26, 0.25, { bevel: 0.05 }); b.box(steel(), 0, 1.28, 0.12, 0.24, 0.5, 0.02, { bevel: 0.005 }); for (const [y, c] of [[1.2, 0xff3a2a], [1.08, 0x3f8cff]]) b.cyl(lamp(c, 1.5), 0, y, 0.135, 0.032, 0.032, 0.02, 18, { rx: E }); for (let k = 0; k < 5; k++) b.box(blackMat(), 0, 1.38 + k * 0.024, 0.132, 0.14, 0.008, 0.004); b.sphere(blackMat(), 0, 1.68, 0.115, 0.035, 14); });
  v.add(textSign(0.32, 0.18, 'SOS', { bg: 'rgba(0,0,0,0)', align: 'center', glow: 1.2, font: DISPLAY, ppm: 300 }), x + Math.sin(ry) * 0.128, Y + 1.98, z + Math.cos(ry) * 0.128, ry); v.add(textSign(0.3, 0.09, 'Вызов дежурного', { bg: 'rgba(0,0,0,0)', align: 'center', glow: 1, ppm: 420 }), x + Math.sin(ry) * 0.124, Y + 0.93, z + Math.cos(ry) * 0.124, ry); v.solid(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 2);
}

function machines(v: Vest) {
  const { b, Y, L } = v, { x, z } = vending(L), s = deskSide(L), blk = blackMat(), slot = lamp(0x5dffa0, 2);
  b.at(x, Y, z, 0, () => { b.box(M(null, 0x2a1a14, { rough: 0.35 }), 0, 0.96, 0, 0.84, 1.92, 0.7, { bevel: 0.03 }); b.box(blk, 0, 0.62, 0.345, 0.3, 0.26, 0.03); b.box(lamp(0xffe2b8, 1.6), 0, 0.74, 0.352, 0.24, 0.012, 0.02); b.cyl(M(null, 0xf6f1e7, { rough: 0.6 }), 0, 0.545, 0.35, 0.036, 0.028, 0.09, 14); b.box(steel(), 0.33, 0.9, 0.352, 0.1, 0.24, 0.02, { bevel: 0.006 }); b.box(slot, 0.33, 0.96, 0.364, 0.06, 0.01, 0.01); for (let k = 0; k < 4; k++) b.box(lamp(k ? 0xffc46a : 0x6affa8, 1.3), 0.33, 1.14 + k * 0.09, 0.352, 0.07, 0.035, 0.012); });
  v.add(panel(0.56, 1.0, 360, coffee, { glow: 0.9 }), x - 0.1, Y + 1.36, z + 0.352); v.solid(x - 0.44, z - 0.4, x + 0.44, z + 0.36, 2);
  if (v.info.id === 'malakhova') return; const X = x - s * 1.1; // a mosaic takes the place there
  b.at(X, Y, z, 0, () => { b.box(M(null, 0x0f5a46, { rough: 0.35 }), 0, 0.86, 0, 0.76, 1.72, 0.62, { bevel: 0.03 }); b.box(M(null, 0xe7ebea, { rough: 0.35 }), 0, 1.0, 0.28, 0.64, 0.62, 0.08, { bevel: 0.015 }); b.box(blk, 0, 1.38, 0.305, 0.56, 0.4, 0.03, { bevel: 0.01 }); b.box(steel(), -0.12, 0.98, 0.34, 0.2, 0.18, 0.03, { rx: -0.5, bevel: 0.006 }); for (let k = 0; k < 9; k++) b.box(blk, -0.17 + (k % 3) * 0.05, 1.02 - Math.floor(k / 3) * 0.045, 0.358 + Math.floor(k / 3) * 0.024, 0.034, 0.012, 0.03, { rx: -0.5 }); b.box(slot, 0.2, 1.03, 0.324, 0.12, 0.012, 0.01); b.box(blk, 0.02, 0.76, 0.322, 0.36, 0.05, 0.02); });
  v.add(panel(0.5, 0.33, 520, cash, { glow: 1 }), X, Y + 1.38, z + 0.322); v.add(textSign(0.7, 0.14, 'Банкомат', { bg: '#0f5a46', align: 'center', glow: 1.1, ppm: 300 }), X, Y + 1.65, z + 0.313); v.solid(X - 0.4, z - 0.4, X + 0.4, z + 0.34, 2);
}

/** Camera on a bracket, looking at a point of the hall. */
function camera(v: Vest, x: number, z: number, tx: number, tz: number) {
  const { b, Y } = v, y = Y + 3.28, ry = Math.atan2(tx - x, tz - z), white = M(null, 0xe4e7e9, { rough: 0.45 }); b.at(x, y, z, ry, () => { b.box(white, 0, 0, 0.12, 0.085, 0.08, 0.24, { rx: 0.35, bevel: 0.015 }); b.cyl(blackMat(), 0, -0.043, 0.24, 0.03, 0.03, 0.02, 14, { rx: E + 0.35 }); b.tube(white, [0, 0.03, 0.06], [0, 0.12, -0.14], 0.014, 6); });
}

export function fittings(v: Vest, bulbs: Bulbs) {
  const { b, Y, X, T, z0, z1, L, look } = v, s = deskSide(L), white = M(null, 0xe4e7e9, { rough: 0.5 });
  mats(v); wet(v); security(v); machines(v);
  // Boards by the doors.
  v.add(panel(0.96, 1.36, 460, rules, { rough: 0.3 }), s * 6, Y + 1.62, z0 + 0.05); b.box(look.frame, s * 6, Y + 1.62, z0 + 0.02, 1.04, 1.44, 0.04, { bevel: 0.01 }); v.add(panel(0.56, 0.42, 620, plan, { glow: 0.5 }), -s * 5.56, Y + 1.6, z0 + 0.03); b.box(M(null, 0xe4e7e9, { rough: 0.5 }), -s * 5.56, Y + 1.6, z0 + 0.012, 0.6, 0.46, 0.024, { bevel: 0.006 });
  fire(v, s > 0 ? -6.42 : 6.18, z0, 0); fire(v, X, -76.95, -E); help(v, -X + 0.3, -79.15, E);
  // Way out, seen from inside.
  for (const e of SIDES) { v.add(textSign(4.3, 0.44, v.info.exits[e > 0 ? 0 : 1], { sub: `Выход ${e > 0 ? 1 : 2}`, arrow: e > 0 ? 0 : PI, bg: '#1f8a4c', glow: 1.15 }), e * 2.4, Y + 3.06, z0 + 0.07); b.box(blackMat(), e * 2.4, Y + 3.06, z0 + 0.03, 4.4, 0.52, 0.06, { bevel: 0.01 }); }
  for (const e of SIDES) { camera(v, e * (X - 0.22), z0 + 0.22, 0, -86); camera(v, e * (X - 0.2), L.gateZ + 2.2, e * 2, -90); b.box(white, e * (X - 0.06), Y + 3.05, -79.6, 0.12, 0.52, 0.16, { bevel: 0.02 }); b.box(M(null, 0x9ea6ab, { rough: 0.9 }), e * (X - 0.121), Y + 3.05, -79.6, 0.006, 0.46, 0.11); }
  // New Year: a tree in the corner, lights round the arch, a string of flags over the booth.
  const spot = ([[-1, -73.6], [1, -73.5], [1, L.gateZ + 1.7]] as P2[]).map(([e, z]): P2 => [e * (X - 1.15), z]).find(([x, z]) => !v.world.boxes.some((q) => q.y1 > Y + 0.3 && q.y0 < Y + 2 && x > q.x0 - 0.66 && x < q.x1 + 0.66 && z > q.z0 - 0.66 && z < q.z1 + 0.66)), h = Math.min(2.7, T - Y - 0.9);
  if (spot) { const [x, z] = spot; b.cyl(M('fabric', 0xa8231c, { rough: 0.9 }), x, Y + 0.07, z, 0.5, 0.34, 0.14, 24); fir(b, bulbs, x, z, h, Y + 0.05); [[0.55, 0.42, 0x2f74c9, 0xf3efe4], [-0.4, 0.62, 0xd8322a, 0xf2c24a], [0.62, -0.32, 0x2f9a5c, 0xd8322a]].forEach(([dx, dz, c, t], i) => { const q = 0.22 + i * 0.04, u = -Math.sign(x) * dx, y = Y + q * 0.4; b.box(M(null, c, { rough: 0.35 }), x + u, y, z + dz * 0.8, q, q * 0.8, q, { ry: i, bevel: 0.006 }); b.box(M(null, t, { rough: 0.3 }), x + u, y, z + dz * 0.8, q + 0.006, q * 0.8 + 0.006, 0.035, { ry: i }); b.box(M(null, t, { rough: 0.3 }), x + u, y, z + dz * 0.8, 0.035, q * 0.8 + 0.006, q + 0.006, { ry: i }); }); v.solid(x - 0.55, z - 0.55, x + 0.55, z + 0.55, 3); }
  const warm = hashStr(v.info.id) % 2 ? WARM : COLD; for (let i = 1; i < LOBBY.length; i++) { const [ax, ay] = LOBBY[i - 1], [bx, by] = LOBBY[i], k = 1.022; bulbs.line([ax * k, Y + ay * k, z1 - 0.1], [bx * k, Y + by * k, z1 - 0.1], 0.13, i % 3 ? warm : i % 2 ? RED : WHITE, i % 3 ? -1 : 0.2 * i, 0.7); }
  const w = 2 * (2.85 + (L.gates - 1) * 0.475 - 1.95) - 0.06; for (const e of SIDES) v.add(panel(w, w * 0.17, 200, flags('С НОВЫМ ГОДОМ!'), { alpha: true, glow: 0.8 }), 0, Y + 3.18 - w * 0.085, L.gateZ + e * 0.004, e > 0 ? 0 : PI);
}
