/** Pictures of small, close things on the street: windows of wooden houses with curtains, the hatch of the coffee kiosk. */
import * as THREE from 'three';
import { canvas, canvasTexture } from '../gfx/textures';
import { paneUniforms } from '../gfx/materials';
import { addLampLight } from '../gfx/lamplight';
import { TEXT } from '../gfx/signs';
import { rng } from '../core/math';

type G = CanvasRenderingContext2D;
const W = 256, H = 340, N = 4;
/** Curtains drawn aside, a lace strip above, a pot on the sill; one window has a cat. */
function draw(g: G, k: number, night: boolean) {
  const r = rng(40 + k * 7), veil = night ? 'rgba(255,232,190,' : 'rgba(226,228,226,', fold = night ? 'rgba(150,84,30,' : 'rgba(70,74,84,', q = g.createRadialGradient(W / 2, H * 0.22, 10, W / 2, H * 0.4, H * 0.85);
  if (night) { q.addColorStop(0, '#ffe3ae'); q.addColorStop(0.35, '#f3b96c'); q.addColorStop(1, '#a4602a'); } else { q.addColorStop(0, '#2b2723'); q.addColorStop(1, '#0f0e10'); } g.fillStyle = q; g.fillRect(0, 0, W, H);
  if (night) { g.fillStyle = 'rgba(120,64,26,0.5)'; g.fillRect(W * 0.58, H * 0.36, W * 0.3, H * 0.7); g.fillStyle = '#fff2cf'; g.beginPath(); g.arc(W / 2, H * 0.13, 20, 0, 7); g.fill(); } else { g.fillStyle = 'rgba(110,92,74,0.35)'; g.fillRect(W * 0.55, H * 0.34, W * 0.32, H * 0.7); }
  for (const s of [-1, 1]) { // side curtains, tied in the middle
    const X = s < 0 ? 0 : W, wide = W * (k === 2 ? 0.52 : 0.44), tie = H * (0.6 + r() * 0.08); g.beginPath(); g.moveTo(X, 0); g.lineTo(X - s * wide, 0); g.quadraticCurveTo(X - s * wide * 0.92, tie * 0.7, X - s * wide * 0.22, tie); g.quadraticCurveTo(X - s * wide * 0.5, H * 0.85, X - s * wide * 0.42, H); g.lineTo(X, H); g.closePath(); g.fillStyle = veil + (night ? '0.72)' : '0.74)'); g.fill();
    g.save(); g.clip(); g.lineWidth = 5; for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9; g.strokeStyle = fold + (0.1 + r() * 0.2) + ')'; g.beginPath(); g.moveTo(X - s * wide * u, 0); g.quadraticCurveTo(X - s * wide * u * 0.9, tie * 0.7, X - s * wide * 0.22 * u, tie); g.quadraticCurveTo(X - s * wide * 0.46 * u, H * 0.85, X - s * wide * 0.4 * u, H); g.stroke(); } g.restore();
  }
  g.fillStyle = veil + '0.85)'; g.fillRect(0, 0, W, H * 0.13); for (let i = 0; i < 13; i++) { g.beginPath(); g.arc((i + 0.5) * (W / 13), H * 0.13, W / 26, 0, Math.PI); g.fill(); } g.fillStyle = fold + '0.35)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((i + 0.5) * (W / 26), H * (0.05 + 0.05 * (i % 2)), 3, 0, 7); g.fill(); }
  const pot = (x: number, h: number, bloom: string) => { g.fillStyle = night ? '#6a2f18' : '#9a4a2c'; g.beginPath(); g.moveTo(x - 20, H - 38); g.lineTo(x + 20, H - 38); g.lineTo(x + 14, H); g.lineTo(x - 14, H); g.fill(); for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * h * 0.42; g.fillStyle = night ? `rgb(${40 + r() * 30},${46 + r() * 26},18)` : `rgb(${34 + r() * 26},${74 + r() * 44},${36 + r() * 20})`; g.beginPath(); g.ellipse(x + Math.cos(a) * d * 0.8, H - 44 - h * 0.4 + Math.sin(a) * d, 9, 6, a, 0, 7); g.fill(); } g.fillStyle = bloom; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(x + (r() - 0.5) * h * 0.7, H - 50 - h * (0.45 + r() * 0.45), 5, 0, 7); g.fill(); } };
  if (k === 0) { pot(W * 0.34, 74, '#d8322e'); pot(W * 0.66, 58, '#e86a8c'); } else if (k === 1) { // the cat
    g.fillStyle = night ? '#2a160c' : '#c9742e'; g.beginPath(); g.ellipse(W * 0.52, H - 34, 34, 40, 0, 0, 7); g.fill(); g.beginPath(); g.arc(W * 0.52, H - 84, 22, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W * 0.52 + s * 20, H - 90); g.lineTo(W * 0.52 + s * 17, H - 116); g.lineTo(W * 0.52 + s * 4, H - 102); g.fill(); g.fillStyle = night ? '#ffe28a' : '#d9e27a'; g.beginPath(); g.arc(W * 0.52 + s * 8, H - 86, 3.4, 0, 7); g.fill(); g.fillStyle = night ? '#2a160c' : '#c9742e'; } g.lineWidth = 9; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(W * 0.62, H - 14); g.quadraticCurveTo(W * 0.8, H - 10, W * 0.76, H - 34); g.stroke();
  } else if (k === 2) pot(W * 0.5, 88, '#f0ead6'); else for (const [x, h] of [[0.36, 46], [0.5, 64], [0.64, 40]]) pot(W * x, h, '#d8322e');
}
let homely: THREE.MeshStandardMaterial | null = null;
/** Window of a wooden house; cell(k) picks one of four. */
export function cottagePane(): THREE.MeshStandardMaterial {
  if (homely) return homely; const [day, d] = canvas(W * N, H), [dark, n] = canvas(W * N, H); for (let k = 0; k < N; k++) for (const [g, late] of [[d, false], [n, true]] as const) { g.save(); g.beginPath(); g.rect(k * W, 0, W, H); g.clip(); g.translate(k * W, 0); draw(g, k, late); g.restore(); }
  const m = (homely = new THREE.MeshStandardMaterial({ map: canvasTexture(day), emissiveMap: canvasTexture(dark), emissive: 0xffffff, roughness: 0.12, vertexColors: true })); m.userData.tile = 1;
  m.onBeforeCompile = (s) => { addLampLight(s); Object.assign(s.uniforms, paneUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPw;').replace('#include <project_vertex>', '#include <project_vertex>\nvPw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPw; uniform float uPane;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat home = fract(sin(dot(floor(vPw / 3.1), vec3(12.99, 78.23, 37.7))) * 43758.5); totalEmissiveRadiance *= uPane * (home < 0.28 ? 0.03 : 0.55 + 0.75 * home) + 0.02;'); };
  m.customProgramCacheKey = () => 'cottage'; return m;
}
export const cottageCell = (k: number): [number, number, number, number] => [((k % N) + 0.01) / N, 0, ((k % N) + 0.99) / N, 1];

/** What one sees through the hatch of a coffee kiosk. */
export function hatch(g: G, w: number, h: number) {
  const s = w / 100, box = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect(x * s, y * s, a * s, b * s); }, q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#f7dcae'); q.addColorStop(0.5, '#c58d55'); q.addColorStop(1, '#7a4a2a'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  const r = rng(5), H1 = h / s; for (const y of [10, 19]) { box(2, y, 40, 0.9, '#5a3720'); for (let i = 0; i < 12; i++) { const x = 3 + i * 3.2, t = 3 + r() * 3.4; box(x, y - t, 2.1, t, ['#f3efe6', '#7b3f25', '#c9d2cf', '#3e5c4c', '#e0b04a', '#a83a2c'][Math.floor(r() * 6)]); } }
  // Coffee machine with two spouts.
  box(4, H1 - 19, 25, 14, '#b9bfc2'); box(4, H1 - 19, 25, 3, '#e6eaec'); box(6, H1 - 14, 21, 6, '#3a3e41'); for (const x of [11, 20]) { box(x, H1 - 12, 3, 3, '#cfd4d6'); box(x + 0.4, H1 - 8, 2.4, 2.6, '#f4f1ea'); } g.fillStyle = '#ff5a36'; g.beginPath(); g.arc(26 * s, (H1 - 17.4) * s, 0.8 * s, 0, 7); g.fill();
  // The barista.
  const X = 48; g.fillStyle = '#2f4a40'; g.beginPath(); g.moveTo((X - 9) * s, h); g.quadraticCurveTo((X - 9) * s, (H1 - 17) * s, X * s, (H1 - 18) * s); g.quadraticCurveTo((X + 9) * s, (H1 - 17) * s, (X + 9) * s, h); g.fill(); box(X - 4.6, H1 - 13, 9.2, 13, '#d9c6a2'); g.fillStyle = '#dfae8c'; g.beginPath(); g.ellipse(X * s, (H1 - 23) * s, 4.3 * s, 5.4 * s, 0, 0, 7); g.fill(); g.fillStyle = '#3a2418'; g.beginPath(); g.ellipse(X * s, (H1 - 26) * s, 4.8 * s, 3.4 * s, 0, Math.PI, 7); g.fill(); g.fillStyle = '#2f4a40'; g.beginPath(); g.ellipse(X * s, (H1 - 27) * s, 5 * s, 3 * s, 0, Math.PI, 7); g.fill(); box(X - 5.6, H1 - 27.4, 11.2, 1.1, '#24382f'); for (const e of [-1, 1]) { g.fillStyle = '#2a1a12'; g.beginPath(); g.arc((X + e * 1.7) * s, (H1 - 23.4) * s, 0.5 * s, 0, 7); g.fill(); }
  // Pies under glass and the price list.
  box(60, H1 - 11, 14, 9, 'rgba(255,255,255,0.35)'); for (let i = 0; i < 4; i++) { g.fillStyle = ['#c9803a', '#d99a4a', '#b86f2e', '#d08a40'][i]; g.beginPath(); g.ellipse((62.4 + i * 3.1) * s, (H1 - 4) * s, 1.7 * s, 1.2 * s, 0, 0, 7); g.fill(); }
  box(76, 3, 22, H1 - 8, '#20262a'); g.fillStyle = '#ffdc9c'; g.textBaseline = 'middle'; g.font = `700 ${2.7 * s}px ${TEXT}`; g.textAlign = 'left'; g.fillText('МЕНЮ', 78 * s, 6.4 * s); g.font = `600 ${2.2 * s}px ${TEXT}`; [['Капучино', '180'], ['Американо', '130'], ['Чай с облепихой', '150'], ['Какао', '160'], ['Пирожок', '70'], ['Беляш', '90']].forEach(([a, b], i) => { g.textAlign = 'left'; g.fillStyle = '#f4efe4'; g.fillText(a, 77.4 * s, (11.4 + i * 4.3) * s, 14.5 * s); g.textAlign = 'right'; g.fillStyle = '#ffc56a'; g.fillText(b, 97 * s, (11.4 + i * 4.3) * s); });
}
