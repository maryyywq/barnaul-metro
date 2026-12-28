/** Street signs: painted side by side on a few sheets, one draw call for each sheet. */
import * as THREE from 'three';
import { canvas, canvasTexture } from '../gfx/textures';
import { addLampLight } from '../gfx/lamplight';
import { fit, TEXT } from '../gfx/signs';

type G = CanvasRenderingContext2D;
export interface Cell { sheet: number; u0: number; v0: number; u1: number; v1: number }
interface Sheet { c: HTMLCanvasElement; g: G; x: number; y: number; row: number; pos: number[]; nor: number[]; uv: number[]; glow: number[]; idx: number[] }
const N = 2048, GAP = 3;
/** Shared: how bright backlit signs are now. */
export const plateUniforms = { uBack: { value: 1 } };

export class Plates {
  private sheets: Sheet[] = []; private seen = new Map<string, Cell>(); readonly textures: THREE.Texture[] = [];
  /** Paint a picture of W x H pixels once; the same key gives the same picture. */
  cell(key: string, W: number, H: number, draw: (g: G, W: number, H: number) => void): Cell {
    const old = this.seen.get(key); if (old) return old; W = Math.min(N, Math.ceil(W)); H = Math.min(N, Math.ceil(H));
    let s = this.sheets[this.sheets.length - 1]; if (s && s.x + W > N) { s.x = 0; s.y += s.row + GAP; s.row = 0; }
    if (!s || s.y + H > N) { const [c, g] = canvas(N, N); s = { c, g, x: 0, y: 0, row: 0, pos: [], nor: [], uv: [], glow: [], idx: [] }; this.sheets.push(s); }
    const { g, x, y } = s; g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.translate(x, y); draw(g, W, H); g.restore(); s.x += W + GAP; s.row = Math.max(s.row, H);
    const q = { sheet: this.sheets.length - 1, u0: (x + 0.5) / N, v0: 1 - (y + H - 0.5) / N, u1: (x + W - 0.5) / N, v1: 1 - (y + 0.5) / N }; this.seen.set(key, q); return q;
  }
  /** Hang a picture w x h metres large; ry = 0 looks along +z. glow: 0 for painted metal, 1 for a light box. */
  hang(q: Cell, w: number, h: number, x: number, y: number, z: number, ry: number, glow = 0) {
    const s = this.sheets[q.sheet], c = Math.cos(ry), n = Math.sin(ry), i = s.pos.length / 3;
    for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { s.pos.push(x + u * w * c, y + v * h, z - u * w * n); s.nor.push(n, 0, c); s.glow.push(glow); }
    s.uv.push(q.u0, q.v0, q.u1, q.v0, q.u1, q.v1, q.u0, q.v1); s.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Text on a coloured board. */
  text(w: number, h: number, t: string, o: { bg?: string; fg?: string; ppm?: number; font?: string; weight?: number; edge?: string; size?: number } = {}): Cell {
    const ppm = o.ppm ?? 110; return this.cell(`${t}|${w.toFixed(2)}|${h}|${JSON.stringify(o)}`, w * ppm, h * ppm, (g, W, H) => {
      g.fillStyle = o.bg ?? '#1d5fae'; g.fillRect(0, 0, W, H); if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = H * 0.05; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12); }
      const f = o.font ?? TEXT, k = o.weight ?? 700, s = fit(g, t, W * 0.92, H * (o.size ?? 0.66), f, k); g.font = `${k} ${s}px ${f}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = o.fg ?? '#fff'; g.fillText(t, W / 2, H * 0.53);
    });
  }
  build(group: THREE.Object3D) {
    for (const s of this.sheets) {
      if (!s.idx.length) continue; const t = canvasTexture(s.c), g = new THREE.BufferGeometry(); this.textures.push(t);
      g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(s.glow, 1)); g.setIndex(s.idx);
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, alphaTest: 0.4 }); m.userData.own = true;
      m.onBeforeCompile = (q) => {
        addLampLight(q); Object.assign(q.uniforms, plateUniforms); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
        q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float uBack;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vGlow * uBack;');
      };
      m.customProgramCacheKey = () => 'plates'; const mesh = new THREE.Mesh(g, m); mesh.matrixAutoUpdate = false; mesh.receiveShadow = true; group.add(mesh);
    }
    this.seen.clear();
  }
}

// ---------- pictures
/** Yellow plate of a stop: the letter, the name and the routes. */
export function stopPlate(p: Plates, letter: string, name: string, routes: string[]): Cell {
  return p.cell(`stop|${letter}|${name}`, 300, 200, (g, W, H) => {
    g.fillStyle = '#e8b81f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#2a2415'; g.lineWidth = 5; g.strokeRect(4, 4, W - 8, H - 8); g.fillStyle = '#1b1a17'; g.fillRect(12, 12, 58, 66); g.fillStyle = '#f3cd45'; g.font = `800 58px ${TEXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 41, 48);
    g.fillStyle = '#1b1a17'; const w = name.split(' '), two = name.length > 15 && w.length > 1; let a = name, b = ''; if (two) { let k = Math.ceil(w.length / 2); if (w.length === 2) k = 1; a = w.slice(0, k).join(' '); b = w.slice(k).join(' '); }
    for (const [t, y] of (two ? [[a, 30], [b, 62]] : [[a, 46]]) as [string, number][]) { const s = fit(g, t, W - 100, two ? 32 : 40, TEXT, 700); g.font = `700 ${s}px ${TEXT}`; g.fillText(t, 78 + (W - 88) / 2, y); }
    g.fillRect(12, 86, W - 24, 3); const n = routes.slice(0, 15), cols = n.length > 10 ? 5 : n.length > 6 ? 4 : 3, rows = Math.max(1, Math.ceil(n.length / cols)), h = 98 / Math.max(2, rows); n.forEach((t, i) => { const s = Math.min(38, h * 0.92); g.font = `700 ${s}px ${TEXT}`; g.fillText(t, 12 + ((W - 24) * ((i % cols) + 0.5)) / cols, 94 + h * (Math.floor(i / cols) + 0.5)); });
  });
}
const walker = (g: G, x: number, y: number, s: number) => { g.beginPath(); g.arc(x + s * 0.03, y - s * 0.4, s * 0.09, 0, 7); g.fill(); g.lineWidth = s * 0.12; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, y - s * 0.24); g.lineTo(x - s * 0.02, y + s * 0.08); g.lineTo(x - s * 0.2, y + s * 0.42); g.moveTo(x - s * 0.02, y + s * 0.08); g.lineTo(x + s * 0.12, y + s * 0.22); g.lineTo(x + s * 0.18, y + s * 0.44); g.stroke(); g.lineWidth = s * 0.08; g.beginPath(); g.moveTo(x, y - s * 0.22); g.lineTo(x - s * 0.2, y - s * 0.04); g.moveTo(x, y - s * 0.22); g.lineTo(x + s * 0.2, y - s * 0.06); g.stroke(); };
/** Road signs by their everyday names. */
export const roadSign = {
  /** Pedestrian crossing on a bright yellow board, as they are put up now. */
  cross: (p: Plates, left = false) => p.cell(`cross${left}`, 150, 150, (g, W) => { g.fillStyle = '#d9e021'; g.fillRect(0, 0, W, W); g.fillStyle = '#1756a8'; g.fillRect(16, 16, W - 32, W - 32); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2, 24); g.lineTo(W - 24, W - 26); g.lineTo(24, W - 26); g.fill(); if (left) { g.translate(W, 0); g.scale(-1, 1); } g.fillStyle = g.strokeStyle = '#111'; walker(g, W / 2, W * 0.62, 58); g.fillRect(40, W - 36, 16, 6); g.fillRect(66, W - 36, 16, 6); g.fillRect(92, W - 36, 16, 6); }),
  bus: (p: Plates) => p.cell('busstop', 100, 150, (g, W, H) => { g.fillStyle = '#1756a8'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10); g.fillStyle = '#fff'; g.fillRect(16, 40, W - 32, 70); g.fillStyle = '#111'; g.beginPath(); g.roundRect(22, 58, 56, 32, 5); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) g.fillRect(27 + i * 12, 63, 9, 11); g.fillStyle = '#111'; g.beginPath(); g.arc(34, 92, 6, 0, 7); g.arc(66, 92, 6, 0, 7); g.fill(); }),
  tram: (p: Plates) => p.cell('tramstop', 100, 150, (g, W, H) => { g.fillStyle = '#1756a8'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10); g.fillStyle = '#fff'; g.fillRect(16, 40, W - 32, 70); g.fillStyle = '#111'; g.beginPath(); g.roundRect(30, 56, 40, 40, 5); g.fill(); g.fillRect(48, 46, 4, 12); g.fillRect(36, 46, 28, 3); g.fillStyle = '#fff'; g.fillRect(35, 62, 30, 14); }),
  round: (p: Plates, t: string) => p.cell(`round${t}`, 110, 110, (g, W) => { g.clearRect(0, 0, W, W); g.fillStyle = '#d2232a'; g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 1, 0, 7); g.fill(); g.fillStyle = t === '-' ? '#1756a8' : '#fff'; g.beginPath(); g.arc(W / 2, W / 2, W * 0.37, 0, 7); g.fill(); if (t === '-') { g.strokeStyle = '#d2232a'; g.lineWidth = W * 0.09; g.beginPath(); g.moveTo(W * 0.23, W * 0.23); g.lineTo(W * 0.77, W * 0.77); g.stroke(); return; } g.fillStyle = '#111'; g.font = `800 ${W * 0.44}px ${TEXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, W / 2, W * 0.53); }),
  main: (p: Plates) => p.cell('main', 110, 110, (g, W) => { g.clearRect(0, 0, W, W); const d = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(W / 2, W / 2 - r); g.lineTo(W / 2 + r, W / 2); g.lineTo(W / 2, W / 2 + r); g.lineTo(W / 2 - r, W / 2); g.fill(); }; d(W * 0.49, '#111'); d(W * 0.47, '#fff'); d(W * 0.33, '#f0b81e'); }),
  yield: (p: Plates) => p.cell('yield', 120, 106, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#d2232a'; g.beginPath(); g.moveTo(2, 2); g.lineTo(W - 2, 2); g.lineTo(W / 2, H - 1); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W * 0.17, H * 0.11); g.lineTo(W * 0.83, H * 0.11); g.lineTo(W / 2, H * 0.78); g.fill(); }),
  park: (p: Plates) => p.cell('park', 110, 110, (g, W) => { g.fillStyle = '#1756a8'; g.fillRect(0, 0, W, W); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, W - 10); g.fillStyle = '#fff'; g.font = `800 ${W * 0.74}px ${TEXT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', W / 2, W * 0.54); }),
};
/** Blue plate of a house: the street in small letters, the number in large ones. */
export function housePlate(p: Plates, street: string, number: string): [Cell, number, number] {
  const w = 0.5 + Math.min(1.5, street.length * 0.075) + number.length * 0.11, h = 0.34;
  return [p.cell(`house|${street}|${number}`, w * 170, h * 170, (g, W, H) => { g.fillStyle = '#1a4f9c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(3, 3, W - 6, H - 6); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `800 ${H * 0.66}px ${TEXT}`; g.textAlign = 'right'; const nw = g.measureText(number).width; g.fillText(number, W - 10, H * 0.54); const s = fit(g, street, W - nw - 30, H * 0.36, TEXT, 600); g.font = `600 ${s}px ${TEXT}`; g.textAlign = 'left'; g.fillText(street, 10, H * 0.54); }), w, h];
}
/** Pointer with the name of a street, on a post at a corner. */
export function streetPointer(p: Plates, name: string, right: boolean): [Cell, number, number] {
  const w = Math.min(2.1, 0.55 + name.length * 0.085), h = 0.3; return [p.cell(`way|${name}|${right}`, w * 160, h * 160, (g, W, H) => { g.fillStyle = '#1a4f9c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(3, 3, W - 6, H - 6); g.fillStyle = '#fff'; const s = fit(g, name, W - H * 1.05, H * 0.52, TEXT, 700); g.font = `700 ${s}px ${TEXT}`; g.textAlign = right ? 'left' : 'right'; g.textBaseline = 'middle'; g.fillText(name, right ? H * 0.24 : W - H * 0.24, H * 0.54); const x = right ? W - H * 0.42 : H * 0.42, e = right ? 1 : -1; g.beginPath(); g.moveTo(x + e * H * 0.24, H / 2); g.lineTo(x - e * H * 0.1, H * 0.24); g.lineTo(x - e * H * 0.1, H * 0.76); g.fill(); }), w, h];
}
