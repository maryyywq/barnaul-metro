/** Winter trees. Boughs are real geometry; twigs, needles and hoarfrost are painted on small cards. */
import * as THREE from 'three';
import { canvas, canvasTexture } from '../gfx/textures';
import { addLampLight } from '../gfx/lamplight';
import { rng, type Rng } from '../core/math';

/** pruned: a street tree with cut boughs and a whitewashed trunk, the usual sight on the avenues of Barnaul. */
export type TreeKind = 'bare' | 'birch' | 'poplar' | 'pruned' | 'spruce' | 'pine' | 'bush';
const TALL: Record<TreeKind, number> = { bare: 8.5, birch: 11, poplar: 14, pruned: 8, spruce: 9, pine: 18, bush: 1.7 };

/** Shared by every tree: time for the wind and the thickness of hoarfrost. */
export const treeUniforms = { uTime: { value: 0 }, uFrost: { value: 0.5 }, uSway: { value: 1 } };

// ---------- painted twigs
const S = 512, COLS = 3, ROWS = 2;
const CELL: Record<string, [number, number]> = { bare: [0, 0], birch: [1, 0], poplar: [2, 0], spruce: [0, 1], pine: [1, 1], far: [2, 1] };
type G2 = CanvasRenderingContext2D;
/** One twig with side twigs; droop pulls the tips down, spread sets the angle between them. */
function twig(g: G2, r: Rng, x: number, y: number, a: number, len: number, w: number, lvl: number, o: { spread: number; droop: number; levels: number; every: number }) {
  const n = Math.max(3, Math.round(len / 13)); let side = r() < 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    a += (r() - 0.5) * 0.2 + o.droop * Math.sin(a || 0.01) * (lvl ? 1 : 0.2); const k = 1 - i / n, nx = x + (Math.sin(a) * len) / n, ny = y - (Math.cos(a) * len) / n, lw = Math.max(1.15, w * (0.3 + 0.7 * k));
    g.strokeStyle = '#000'; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    // Snow lies on the upper side of twigs that are not upright.
    if (Math.abs(Math.sin(a)) > 0.25) { g.strokeStyle = '#fff'; g.lineWidth = Math.max(0.7, lw * 0.5); g.beginPath(); g.moveTo(x, y - lw * 0.3); g.lineTo(nx, ny - lw * 0.3); g.stroke(); }
    if (lvl < o.levels && i > 0 && r() < o.every) { twig(g, r, nx, ny, a + side * (o.spread + r() * 0.35), len * (0.36 + r() * 0.26) * (0.45 + 0.55 * k), w * 0.55, lvl + 1, o); side = -side; }
    x = nx; y = ny;
  }
}
/** Fir branch from above: a spine, side shoots, rows of needles and snow that lies along the shoots. */
function firBranch(g: G2, r: Rng) {
  const shoots: [number, number, number, number, number][] = [[256, 508, 0, 494, 19]]; for (let i = 0; i < 19; i++) { const t = 0.04 + (i / 19) * 0.88; for (const s of [-1, 1]) shoots.push([256, 508 - 492 * t, s * (0.8 + r() * 0.2), (1 - t) ** 0.8 * 225 + 30, 17]); }
  for (const [x, y, a, len, w] of shoots) { const n = Math.round(len / 2.6); for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.sin(a) * len * t, py = y - Math.cos(a) * len * t; for (const s of [-1, 1]) { const q = a + s * (0.85 + r() * 0.4), l = w * (0.75 + r() * 0.45) * (1 - t * 0.4); g.strokeStyle = `rgb(${(70 + r() * 150) | 0},0,0)`; g.lineWidth = 1.9; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.sin(q) * l, py - Math.cos(q) * l); g.stroke(); } } }
  for (const [x, y, a, len, w] of shoots) snowOn(g, r, x, y, a, len, w * 1.2, 0.66);
  // Single needles stick out of the snow.
  for (const [x, y, a, len, w] of shoots) for (let i = 0, n = Math.round(len / 7); i < n; i++) { const t = r(), px = x + Math.sin(a) * len * t, py = y - Math.cos(a) * len * t, q = a + (r() < 0.5 ? -1 : 1) * (0.8 + r() * 0.5), l = w * (0.8 + r() * 0.5) * (1 - t * 0.4); g.strokeStyle = `rgb(${(60 + r() * 120) | 0},0,0)`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.sin(q) * l, py - Math.cos(q) * l); g.stroke(); }
}
/** Snow along a line, in pads with gaps. */
function snowOn(g: G2, r: Rng, x: number, y: number, a: number, len: number, w: number, share: number) {
  for (let t = 0.03 + r() * 0.08; t < 0.93; ) { const l = 0.07 + r() * 0.16; if (r() < share) { const e = Math.min(0.96, t + l), n = Math.ceil(((e - t) * len) / 0.95), S = Math.sin(a), C = Math.cos(a), k = 0.7 + r() * 0.6; for (let i = 0; i < n; i++) { const q = (i + r()) / n, u = t + (e - t) * q, full = Math.sqrt(Math.sin(Math.PI * q)), o = (r() + r() - 1) * w * 0.78 * k * full * (1 - u * 0.4); g.fillStyle = `rgb(${(120 + r() * 135) | 0},255,0)`; g.beginPath(); g.ellipse(x + S * len * u + C * o, y - C * len * u + S * o, 1.1 + r() * 2.4 * full, 1 + r() * 1.5 * full, a, 0, 7); g.fill(); } } t += l * (0.8 + r() * 0.5); }
}
/** Pine branch end: many short shoots, each a brush of long needles, some with a cap of snow. */
function pineTuft(g: G2, r: Rng) {
  const ends: [number, number, number][] = [], grow = (x: number, y: number, a: number, len: number, w: number, lvl: number) => { const nx = x + Math.sin(a) * len, ny = y - Math.cos(a) * len; g.strokeStyle = 'rgb(60,0,0)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); ends.push([nx, ny, a]); if (lvl < 3) for (let i = 0, n = lvl ? 3 : 5; i < n; i++) grow(nx, ny, a + (i / (n - 1) - 0.5) * (lvl ? 1.7 : 2.6) + (r() - 0.5) * 0.4, len * (0.62 + r() * 0.2), w * 0.6, lvl + 1); };
  grow(256, 505, 0, 118, 8, 0);
  for (const [x, y, a] of ends) for (let i = 0; i < 46; i++) { const q = a + (r() - 0.5) * 3.7, l = 26 + r() * 24; g.strokeStyle = `rgb(${(70 + r() * 150) | 0},0,0)`; g.lineWidth = 1.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(q) * l, y - Math.cos(q) * l); g.stroke(); }
  for (const [x, y] of ends) if (r() < 0.6) { const w = 11 + r() * 13, h = 5 + r() * 6; for (let i = 0; i < 26; i++) { const a = r() * 6.3, d = Math.sqrt(r()); g.fillStyle = `rgb(${(130 + r() * 125) | 0},255,0)`; g.beginPath(); g.ellipse(x + Math.cos(a) * d * w, y - 9 + Math.sin(a) * d * h, 2 + r() * 3, 1.4 + r() * 2, 0, 0, 7); g.fill(); } }
}
let atlas: THREE.DataTexture | null = null;
/** Red: brightness, green: snow, alpha: shape. Smaller mip levels keep the share of covered pixels, or crowns would melt away with distance. */
function twigs(): THREE.DataTexture {
  if (atlas) return atlas; const W = S * COLS, H = S * ROWS, [, g] = canvas(W, H), r = rng(2024); g.lineCap = 'round';
  const cell = (k: string, f: () => void) => { const [i, j] = CELL[k]; g.save(); g.beginPath(); g.rect(i * S + 2, j * S + 2, S - 4, S - 4); g.clip(); g.translate(i * S, j * S); f(); g.restore(); };
  cell('bare', () => { for (const [x, a] of [[250, -0.42], [256, 0], [262, 0.42]]) twig(g, r, x, 508, a, 440 - Math.abs(a) * 170, 6, 0, { spread: 0.5, droop: 0.0, levels: 3, every: 0.62 }); });
  cell('birch', () => { for (const [x, a] of [[250, -0.5], [256, 0.06], [262, 0.52]]) twig(g, r, x, 508, a, 470 - Math.abs(a) * 120, 4, 0, { spread: 0.42, droop: 0.06, levels: 3, every: 0.7 }); });
  cell('poplar', () => { for (let i = 0; i < 6; i++) twig(g, r, 226 + i * 12, 508, (i - 2.5) * 0.12, 440 + r() * 50, 4.5, 0, { spread: 0.24, droop: -0.03, levels: 2, every: 0.5 }); });
  cell('spruce', () => firBranch(g, r)); cell('pine', () => pineTuft(g, r));
  // A whole crown for distant trees.
  cell('far', () => { for (let i = 0; i < 9; i++) twig(g, r, 256 + (i - 4) * 5, 508, (i - 4) * 0.2, 470 - Math.abs(i - 4) * 34, 7, 0, { spread: 0.44, droop: 0, levels: 3, every: 0.6 }); });
  const base = g.getImageData(0, 0, W, H).data, mips: { data: Uint8Array<ArrayBuffer>; width: number; height: number }[] = []; let w = W, h = H, a = new Uint8Array(W * H * 4); for (let i = 0; i < a.length; i += 4) { a[i] = base[i]; a[i + 1] = base[i + 1]; a[i + 3] = base[i + 3]; }
  const share = (d: Uint8Array, k: number) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] * k > 102) n++; return (n * 4) / d.length; }, want = share(a, 1);
  mips.push({ data: a, width: w, height: h });
  while (w > 6 && h > 4) {
    const nw = w >> 1, nh = h >> 1, q = new Uint8Array(nw * nh * 4); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { let s = 0, m = 0, w1 = 0; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = ((y * 2 + v) * w + x * 2 + u) * 4; s += a[i + 3]; m += a[i] * a[i + 3]; w1 += a[i + 1] * a[i + 3]; } const i = (y * nw + x) * 4; q[i] = s ? m / s : 0; q[i + 1] = s ? w1 / s : 0; q[i + 3] = s / 4; }
    let lo = 1, hi = 6; for (let i = 0; i < 9; i++) { const k = (lo + hi) / 2; if (share(q, k) < want * 1.06) lo = k; else hi = k; } const out = q.slice(); for (let i = 3; i < out.length; i += 4) out[i] = Math.min(255, out[i] * hi);
    mips.push({ data: out, width: nw, height: nh }); a = q; w = nw; h = nh;
  }
  const t = new THREE.DataTexture(mips[0].data, W, H, THREE.RGBAFormat); t.mipmaps = mips; t.generateMipmaps = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return (atlas = t);
}

// ---------- materials
const WIND = `#include <begin_vertex>
{ vec3 o = vec3( 0.0 );
#ifdef USE_INSTANCING
o = instanceMatrix[ 3 ].xyz;
#endif
float w = uTime * 1.3 + o.x * 0.7 + o.z * 0.4 + position.y * 0.6; transformed.xz += vec2( sin( w ), cos( w * 0.83 ) ) * SWAY * uSway; }`;
let card: THREE.MeshStandardMaterial | null = null, leaf: THREE.MeshStandardMaterial | null = null;
/** Twigs get their colour from the vertices; needles also carry snow on what looks up. */
function cardMat(needle: boolean): THREE.MeshStandardMaterial {
  const old = needle ? leaf : card; if (old) return old;
  const m = new THREE.MeshStandardMaterial({ map: twigs(), alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: 0.92, envMapIntensity: 0.4 });
  m.onBeforeCompile = (s) => {
    addLampLight(s); Object.assign(s.uniforms, treeUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime, uSway; varying float vUp;`).replace('#include <begin_vertex>', WIND.replace('SWAY', needle ? '0.02' : '0.03 * uv.y')).replace('#include <project_vertex>', '#include <project_vertex>\nvUp = normalize( objectNormal ).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFrost; varying float vUp;').replace('#include <map_fragment>', 'vec4 tw = texture2D( map, vMapUv ); diffuseColor.a *= tw.a;')
      .replace('#include <color_fragment>', needle
        ? 'float sn = tw.g * smoothstep( -0.55, 0.15, vUp ); diffuseColor.rgb = mix( vColor.rgb * ( 0.3 + 1.3 * tw.r ), vec3( 0.84, 0.88, 0.94 ) * ( 0.55 + 0.45 * tw.r ), clamp( sn * 0.96 + uFrost * 0.1, 0.0, 1.0 ) );'
        : 'diffuseColor.rgb = mix( vColor.rgb, vec3( 0.82, 0.87, 0.94 ), clamp( tw.r * 0.75 + uFrost, 0.0, 0.94 ) );')
      // Cards are lit as a crown and not as flat sheets.
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => (needle ? 'needles' : 'twigs'); if (needle) leaf = m; else card = m; return m;
}
let core: THREE.MeshStandardMaterial | null = null; const coreMat = () => (core ??= new THREE.MeshStandardMaterial({ color: 0x2c4635, roughness: 1, envMapIntensity: 0.55 }));
const barks = new Map<string, THREE.MeshStandardMaterial>();
function bark(kind: 'dark' | 'birch' | 'pine'): THREE.MeshStandardMaterial {
  const old = barks.get(kind); if (old) return old; const [c, g] = canvas(256, 512), r = rng(kind.length * 7);
  g.fillStyle = kind === 'birch' ? '#e6e3dc' : kind === 'pine' ? '#9a6a48' : '#6a625a'; g.fillRect(0, 0, 256, 512);
  if (kind === 'birch') { for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(${40 + r() * 40},${36 + r() * 30},${34 + r() * 28},${0.35 + r() * 0.6})`; const y = r() * 512, l = 6 + r() ** 2 * 70; g.fillRect(r() * 256, y, l, 1.5 + r() * 3.4); } for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(28,24,22,.85)'; g.beginPath(); g.ellipse(r() * 256, r() * 512, 16 + r() * 16, 6 + r() * 7, (r() - 0.5) * 0.5, 0, 7); g.fill(); } }
  else for (let i = 0; i < 420; i++) { g.strokeStyle = `rgba(${r() < 0.6 ? '20,16,13' : kind === 'pine' ? '214,150,104' : '150,142,132'},${0.12 + r() * 0.4})`; g.lineWidth = 1 + r() * 4; const x = r() * 256, y = r() * 512, l = 20 + r() * 80; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + (r() - 0.5) * 14, y + l * 0.3, x + (r() - 0.5) * 14, y + l * 0.6, x + (r() - 0.5) * 12, y + l); g.stroke(); }
  const m = new THREE.MeshStandardMaterial({ map: canvasTexture(c, true), bumpMap: null, vertexColors: true, roughness: 0.95, envMapIntensity: 0.4 });
  m.onBeforeCompile = (s) => {
    addLampLight(s); Object.assign(s.uniforms, treeUniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWn;').replace('#include <project_vertex>', '#include <project_vertex>\nvWn = objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFrost; varying vec3 vWn;').replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 n = normalize( vWn ); float l = dot( diffuseColor.rgb, vec3( 0.33 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.84, 0.88, 0.94 ), max( smoothstep( 0.3, 0.65, n.y + l * 0.4 ), uFrost * 0.22 ) ); }');
  };
  m.customProgramCacheKey = () => 'bark'; barks.set(kind, m); return m;
}

// ---------- geometry
const UP = new THREE.Vector3(0, 1, 0), v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
class Tree {
  readonly r: Rng;
  constructor(seed: number) { this.r = rng(seed); }
  /** Round limb along points with a radius at each of them; tint colours the bark and may differ along the limb. */
  limb(m: THREE.Material, pts: THREE.Vector3[], rad: number[], seg: number, tint: number | ((i: number) => number) = 1) {
    const n = pts.length, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], col: number[] = []; let side = v3(1, 0, 0), len = 0; const per = Math.max(1, Math.round((rad[0] * 6.283) / 0.55));
    pts.forEach((p, i) => {
      const d = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); side = side.clone().addScaledVector(d, -side.dot(d)); if (side.lengthSq() < 1e-4) side.set(0, 0, 1); side.normalize(); const up = d.clone().cross(side); if (i) len += p.distanceTo(pts[i - 1]); const t = typeof tint === 'number' ? tint : tint(i);
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * 6.283, q = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); pos.push(p.x + q.x * rad[i], p.y + q.y * rad[i], p.z + q.z * rad[i]); nor.push(q.x, q.y, q.z); uv.push((k / seg) * per, len / 1.1); col.push(t, t, t); }
    });
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, c = a + seg + 1; idx.push(a, a + 1, c + 1, a, c + 1, c); }
    this.raw(m, pos, nor, uv, col, idx);
  }
  private raw(m: THREE.Material, pos: number[], nor: number[], uv: number[], col: number[], idx: number[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); this.parts.push([m, g]); }
  readonly parts: [THREE.Material, THREE.BufferGeometry][] = [];
  /** Painted card that grows from p along d; bend lowers its far end. Light comes as on a round crown with its middle at c. */
  card(m: THREE.Material, cell: string, p: THREE.Vector3, d: THREE.Vector3, len: number, wide: number, roll: number, color: number, c: THREE.Vector3, bend = 0, lift = 0.35) {
    const [i, j] = CELL[cell], u0 = i / COLS, v0 = j / ROWS, dir = d.clone().normalize(), a = Math.abs(dir.y) > 0.95 ? v3(1, 0, 0) : UP, s = dir.clone().cross(a).normalize(), side = s.clone().multiplyScalar(Math.cos(roll)).addScaledVector(dir.clone().cross(s), Math.sin(roll)), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], k = new THREE.Color(color), n = bend ? 2 : 1;
    for (let q = 0; q <= n; q++) { const t = q / n; for (const e of [-1, 1]) { const o = p.clone().addScaledVector(dir, len * t).addScaledVector(side, (e * wide) / 2); o.y -= bend * t * t * len; const nn = o.clone().sub(c).normalize(); nn.y += lift; nn.normalize(); pos.push(o.x, o.y, o.z); nor.push(nn.x, nn.y, nn.z); uv.push(u0 + (e < 0 ? 0.004 : 0.996) / COLS, v0 + (1 - t * 0.992 - 0.004) / ROWS); col.push(k.r, k.g, k.b); } }
    for (let q = 0; q < n; q++) { const o = q * 2; idx.push(o, o + 1, o + 3, o, o + 3, o + 2); } this.raw(m, pos, nor, uv, col, idx);
  }
  build(): THREE.Mesh[] {
    const by = new Map<THREE.Material, THREE.BufferGeometry[]>(); for (const [m, g] of this.parts) by.set(m, [...(by.get(m) ?? []), g]);
    return [...by].map(([m, list]) => {
      const n = (k: string) => { const t = list.map((g) => g.attributes[k].array as Float32Array), o = new Float32Array(t.reduce((s, q) => s + q.length, 0)); let at = 0; for (const q of t) { o.set(q, at); at += q.length; } return o; }, g = new THREE.BufferGeometry(), idx: number[] = []; let base = 0;
      for (const q of list) { for (const i of q.index!.array) idx.push(i + base); base += q.attributes.position.count; }
      g.setAttribute('position', new THREE.BufferAttribute(n('position'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(n('normal'), 3)); g.setAttribute('uv', new THREE.BufferAttribute(n('uv'), 2)); g.setAttribute('color', new THREE.BufferAttribute(n('color'), 3)); g.setIndex(idx); return new THREE.Mesh(g, m);
    });
  }
  /** A bent line of n + 1 points from p along d. */
  curve(p: THREE.Vector3, d: THREE.Vector3, len: number, n: number, up: number, wild = 0.16): THREE.Vector3[] { const out = [p.clone()], q = d.clone().normalize(); for (let i = 0; i < n; i++) { q.x += (this.r() - 0.5) * wild; q.z += (this.r() - 0.5) * wild; q.y += up / n; q.normalize(); out.push(out[i].clone().addScaledVector(q, len / n)); } return out; }
}
const around = (a: number, tilt: number) => v3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
const taper = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

function leafless(kind: 'bare' | 'birch' | 'poplar' | 'pruned', seed: number, h: number, lod: number): THREE.Mesh[] {
  const t = new Tree(seed), { r } = t, bk = bark(kind === 'birch' ? 'birch' : 'dark'), cm = cardMat(false), cell = kind === 'pruned' ? 'poplar' : kind, color = kind === 'birch' ? 0x4a3a34 : kind === 'bare' ? 0x4a4038 : 0x57503f, seg = [9, 6, 4][lod], c = v3(0, h * 0.62, 0), R0 = h * (kind === 'birch' ? 0.013 : 0.019);
  const lime = (y: number) => (kind === 'pruned' && y < 1.35 ? 1.75 : kind === 'birch' && y < 0.7 ? 0.55 : 1);
  if (kind === 'pruned') {
    // Trunk, thick cut boughs with swollen heads, and sprays of young shoots on them.
    const top = h * 0.44, trunk = [v3(0, -0.15, 0), v3(0.01, 0.7, 0), v3(0.02, 1.34, 0.01), v3(0.02, 1.36, 0.01), v3(0.05, top * 0.6, 0.03), v3((r() - 0.5) * 0.24, top, (r() - 0.5) * 0.24)]; t.limb(bk, trunk, [R0 * 1.5, R0 * 1.18, R0 * 1.1, R0 * 1.1, R0, R0 * 1.1], seg, (i) => lime(trunk[i].y));
    const n = 4 + (seed % 2); for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + r(), p = t.curve(trunk[5].clone().multiplyScalar(i ? 0.86 + r() * 0.14 : 1), around(a, i ? 0.55 + r() * 0.4 : 0.08), h * (0.16 + r() * 0.12), 3, 0.5); t.limb(bk, p, [R0 * 0.72, R0 * 0.6, R0 * 0.62, R0 * 0.95], Math.max(4, seg - 2));
      const e = p[3]; if (lod < 2) t.limb(bk, [e.clone().add(v3(0, -0.05, 0)), e.clone().add(v3(0, 0.1, 0)), e.clone().add(v3(0, 0.2, 0))], [R0 * 0.9, R0 * 1.25, R0 * 0.3], 6);
      const k = [6, 4, 2][lod]; for (let j = 0; j < k; j++) t.card(cm, cell, e, around(a + (r() - 0.5) * 2.6, 0.1 + r() * 0.5), h * (0.3 + r() * 0.16), h * 0.24, (j / k) * 3.14 + r() * 0.5, color, c);
    }
    return t.build();
  }
  const lead = kind === 'birch' ? 0.93 : kind === 'poplar' ? 0.8 : 0.36, trunk = t.curve(v3(0, -0.15, 0), v3((r() - 0.5) * 0.05, 1, (r() - 0.5) * 0.05), h * lead, 7, 0.1, kind === 'bare' ? 0.12 : 0.06); t.limb(bk, trunk, taper(8, R0 * 1.25, R0 * (kind === 'bare' ? 0.72 : 0.12)), seg, (i) => lime(trunk[i].y));
  const on = (k: number) => { const f = k * 7, i = Math.min(6, Math.floor(f)); return trunk[i].clone().lerp(trunk[i + 1], f - i); }, N = kind === 'bare' ? 5 : [15, 11, 7][lod], cards = [4, 3, 2][lod], size = [1, 1.25, 1.6][lod];
  for (let i = 0; i < N; i++) {
    const k = kind === 'bare' ? 0.72 + (i / N) * 0.28 : (kind === 'poplar' ? 0.24 : 0.28) + (i / N) * 0.7, a = i * 2.4 + r() * 0.7, high = (k - 0.28) / 0.72, tilt = kind === 'bare' ? 0.35 + r() * 0.5 : kind === 'poplar' ? 0.42 + r() * 0.3 : 0.7 + r() * 0.35, len = h * (kind === 'bare' ? 0.3 + r() * 0.12 : (kind === 'poplar' ? 0.27 : 0.2) * (1.15 - high * 0.75));
    const p = t.curve(on(k), around(a, tilt), len, 4, kind === 'birch' ? -0.1 : 0.45), r1 = R0 * (kind === 'bare' ? 0.52 : 0.34 * (1.2 - high * 0.7)); t.limb(bk, p, taper(5, r1, r1 * 0.3), Math.max(3, seg - 4));
    const subs = kind === 'bare' ? [5, 4, 2][lod] : cards; for (let j = 0; j < subs; j++) {
      const f = kind === 'bare' ? 0.3 + (j / subs) * 0.7 : 0.35 + (j / Math.max(1, subs - 1)) * 0.65, m = Math.min(3, Math.floor(f * 4)), q = p[m].clone().lerp(p[m + 1], f * 4 - m), d = p[m + 1].clone().sub(p[m]).normalize(), sp = around(r() * 6.283, 1.2).multiplyScalar(0.55 + r() * 0.35); sp.y *= 0.4;
      if (kind === 'birch') { t.card(cm, cell, q, d.clone().add(sp).add(v3(0, 0.1, 0)), h * (0.15 + r() * 0.07) * size, h * 0.16 * size, r() * 3.1, color, c, 0.5); if (lod < 2) t.card(cm, cell, q, d.clone().add(sp).multiplyScalar(0.5).add(v3(0, -0.5, 0)), h * (0.13 + r() * 0.08) * size, h * 0.12 * size, r() * 3.1, color, c); continue; }
      if (kind === 'poplar') { t.card(cm, cell, q, d.clone().add(sp.multiplyScalar(0.5)).add(v3(0, 0.55, 0)), h * (0.17 + r() * 0.08) * size, h * 0.13 * size, r() * 3.1, color, c); continue; }
      // Broad crown: every bough carries smaller ones, each with a fan of twigs.
      const e = d.clone().add(sp).normalize(), l = h * (0.12 + r() * 0.07), s = lod < 2 ? t.curve(q, e, l, 2, 0.3) : [q, q.clone().addScaledVector(e, l * 0.5), q.clone().addScaledVector(e, l)]; if (lod < 2) t.limb(bk, s, [r1 * 0.42, r1 * 0.3, r1 * 0.16], 3);
      for (let g = 0; g < [3, 2, 1][lod]; g++) t.card(cm, cell, g ? s[g % 3] : s[2], e.clone().add(around(r() * 6.283, 1.3).multiplyScalar(g ? 0.75 : 0.25)).add(v3(0, 0.25, 0)), h * (0.19 + r() * 0.08) * size, h * 0.19 * size, r() * 3.1, color, c);
    }
    if (kind !== 'bare') { const e = p[4], d = e.clone().sub(p[3]).normalize(); if (kind === 'poplar') d.y += 0.5; t.card(cm, cell, e.clone().addScaledVector(d, -0.1), d, h * 0.2 * size, h * 0.16 * size, r() * 3.1, color, c, kind === 'birch' ? 0.4 : 0); }
  }
  if (kind !== 'bare') for (let j = 0; j < 3; j++) t.card(cm, cell, on(0.86 + j * 0.06), around(j * 2.1, kind === 'poplar' ? 0.12 : 0.3), h * 0.2, h * 0.14, j * 1.05, color, c);
  return t.build();
}
/** Fir: tiers of branches that hang under the snow, wide below and short above, around a dark core. */
function spruce(seed: number, h: number, lod: number): THREE.Mesh[] {
  const t = new Tree(seed), { r } = t, nm = cardMat(true), W = [20, 14, 10][lod], fat = 0.2 + r() * 0.05; t.limb(bark('dark'), [v3(0, -0.1, 0), v3(0, h * 0.5, 0), v3(0, h * 0.97, 0)], [h * 0.017, h * 0.01, 0.01], [7, 5, 3][lod], 0.8);
  // The core hides the trunk and the far side, as dense twigs do.
  t.limb(coreMat(), [0.1, 0.3, 0.5, 0.68].map((k) => v3(0, h * k, 0)), [0.1, 0.3, 0.5, 0.68].map((k) => h * fat * 0.3 * (0.72 - k)), [8, 6, 5][lod], 1);
  for (let i = 0; i < W; i++) {
    const u = i / (W - 1), k = 1 - (1 - u) ** 1.45, y = h * (0.09 + k * 0.84), len = h * (fat * (1 - k) ** 0.8 + 0.045), n = Math.max(5, Math.round([11, 8, 6][lod] * (1 - k * 0.45))), a0 = r() * 6;
    for (let j = 0; j < n; j++) { const a = a0 + (j / n) * 6.283 + (r() - 0.5) * 0.34, l = len * (0.8 + r() * 0.36), low = 2.36 - k ** 3 * 0.8 + (r() - 0.5) * 0.26; t.card(nm, 'spruce', v3(0, y + len * 0.3, 0), around(a, low), l * 1.14, l * [0.8, 0.98, 1.2][lod], (r() - 0.5) * 0.5, k > 0.82 ? 0x35573b : r() < 0.5 ? 0x24432e : 0x2c4c33, v3(0, y - len * 0.75, 0), -0.12, 0.35); }
  }
  // Short upright shoots close the gaps between the tiers, so that the trunk is not seen.
  for (let i = Math.floor(W * 0.3), a = 0; i < W - 1; i++) { const u = i / (W - 1), y = h * (0.09 + (1 - (1 - u) ** 1.45) * 0.84), l = h * 0.075; for (let j = 0; j < [4, 3, 2][lod]; j++) { a += 2.1; t.card(nm, 'spruce', v3(Math.cos(a) * h * 0.012, y - l * 0.1, Math.sin(a) * h * 0.012), around(a, 0.35), l, l * 0.8, r() * 0.6, 0x24432e, v3(0, y - l, 0)); } }
  for (let j = 0; j < 3; j++) t.card(nm, 'spruce', v3(0, h * 0.885, 0), v3(0, 1, 0), h * 0.13, h * 0.055, j * 1.05, 0x35573b, v3(0, h * 0.8, 0));
  return t.build();
}
/** Pine of the ribbon forest: a tall orange trunk, bare for half its height, and a light uneven crown. */
function pine(seed: number, h: number, lod: number): THREE.Mesh[] {
  const t = new Tree(seed), { r } = t, nm = cardMat(true), bk = bark('pine'), trunk = t.curve(v3(0, -0.15, 0), v3(0, 1, 0), h * 0.95, 8, 0.05, 0.03); t.limb(bk, trunk, taper(9, h * 0.0155, h * 0.003), [8, 6, 4][lod], (i) => (i < 2 ? 0.62 : i < 4 ? 0.95 : 1.25));
  const N = [21, 15, 10][lod]; for (let i = 0; i < N; i++) {
    const k = 0.5 + (i / N) * 0.47, f = k * 8, m = Math.min(7, Math.floor(f)), p = trunk[m].clone().lerp(trunk[m + 1], f - m), a = i * 2.4 + r(), len = h * (0.17 * Math.sqrt(1.04 - k) * 1.35 * (0.6 + r() * 0.6)), q = t.curve(p, around(a, 1.25 - (k - 0.5) * 1.1), len, 3, 0.3); if (lod < 2) t.limb(bk, q, taper(4, h * 0.0032, h * 0.001), 3, 0.9);
    const c = v3(0, k * h - h * 0.12, 0), s = h * [0.088, 0.11, 0.155][lod]; for (let j = 0; j < [6, 4, 3][lod]; j++) { const e = q[j < 4 ? 3 : 2]; t.card(nm, 'pine', e.clone().add(v3((r() - 0.5) * s, -s * 0.3, (r() - 0.5) * s)), around(a + (r() - 0.5) * 2.4, 0.35 + r() * 0.95), s * (0.9 + r() * 0.45), s * 1.05, j * 1.3 + r(), r() < 0.5 ? 0x35563a : 0x416446, c, 0, 0.5); }
  }
  return t.build();
}
/** Bush: a fan of stems from the ground. */
function bush(seed: number, h: number, lod: number): THREE.Mesh[] {
  const t = new Tree(seed), { r } = t, n = [9, 6, 4][lod]; for (let i = 0; i < n; i++) t.card(cardMat(false), i % 2 ? 'bare' : 'poplar', v3((r() - 0.5) * 0.5, -0.1, (r() - 0.5) * 0.5), around(i * 2.4, 0.15 + r() * 0.5), h * (0.8 + r() * 0.35), h * 0.8, r() * 3, 0x5a4638, v3(0, h * 0.2, 0)); return t.build();
}

const library = new Map<string, THREE.Mesh[]>();
function model(k: TreeKind, v: number, lod: number): THREE.Mesh[] {
  const key = `${k}${v}${lod}`; let m = library.get(key); if (m) return m; const h = TALL[k], s = v * 71 + 5;
  m = k === 'spruce' ? spruce(s, h, lod) : k === 'pine' ? pine(s, h, lod) : k === 'bush' ? bush(s, h, lod) : leafless(k, s, h, lod); library.set(key, m); return m;
}

/** Full trees up to the first distance, simple ones up to the second, m. */
const NEAR = 46, MID = 105;
interface Stand { x: number; y: number; z: number; r: number; lod: number; m: THREE.Matrix4 }
interface Grove { trees: Stand[]; lots: { meshes: THREE.InstancedMesh[]; at: THREE.InstancedBufferAttribute; n: number }[] }
export interface Spot { x: number; z: number; kind: TreeKind; s: number; y: number }
/** All trees of a street. Only those in view are drawn, plus the close ones, whose shadows may fall into view. */
export class Forest {
  private groves: Grove[] = [];
  private seen = new THREE.Vector3(1e9, 0, 0); private dir = new THREE.Vector3(); private d = new THREE.Vector3();
  private frustum = new THREE.Frustum(); private pm = new THREE.Matrix4(); private ball = new THREE.Sphere();

  constructor(group: THREE.Object3D, spots: Spot[], r: Rng) {
    const by = new Map<string, Spot[]>(), up = new THREE.Vector3();
    for (const t of spots) { const k = `${t.kind}|${Math.floor(r() * 3)}`; by.set(k, [...(by.get(k) ?? []), t]); }
    for (const [k, list] of by) {
      const tall = TALL[list[0].kind], lots: Grove['lots'] = [];
      for (let lod = 0; lod < 3; lod++) {
        const at = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 16), 16); at.setUsage(THREE.DynamicDrawUsage);
        const meshes = model(list[0].kind, +k.split('|')[1], lod).map((m) => {
          const im = new THREE.InstancedMesh(m.geometry, m.material as THREE.Material, 0);
          im.instanceMatrix = at; im.castShadow = lod === 0; im.receiveShadow = true; im.frustumCulled = false; im.userData.shared = true; im.matrixAutoUpdate = false; group.add(im); return im;
        });
        lots.push({ meshes, at, n: 0 });
      }
      this.groves.push({ lots, trees: list.map((t) => ({ x: t.x, y: t.y + (tall * t.s) / 2, z: t.z, r: tall * t.s * 0.62, lod: -1, m: new THREE.Matrix4().makeRotationY(t.x * 3.7 + t.z).scale(up.set(t.s, t.s * (0.92 + ((t.x * 7) % 1) * 0.08), t.s)).setPosition(t.x, t.y, t.z) })) });
    }
  }
  /** Every tree at once, for the wide shadow map. */
  all() {
    for (const g of this.groves) for (const l of g.lots) { const on = l === g.lots[1]; l.n = 0; if (on) for (const t of g.trees) t.m.toArray(l.at.array, l.n++ * 16); for (const m of l.meshes) { m.count = l.n; m.visible = on; m.castShadow = on; } if (on) { l.at.clearUpdateRanges(); l.at.needsUpdate = true; } }
  }
  update(cam: THREE.PerspectiveCamera, force = false) {
    if (force) for (const g of this.groves) g.lots.forEach((l, i) => { for (const m of l.meshes) m.castShadow = i === 0; });
    // Sorting again after every small turn is enough: the margin below covers what comes into view in between.
    cam.updateMatrixWorld(); cam.getWorldDirection(this.d); const p = cam.position;
    if (!force && this.seen.distanceToSquared(p) < 0.25 && this.dir.dot(this.d) > 0.9997) return;
    this.seen.copy(p); this.dir.copy(this.d);
    this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
    for (const g of this.groves) {
      for (const l of g.lots) l.n = 0;
      for (const t of g.trees) {
        const d = Math.hypot(t.x - p.x, t.z - p.z), soft = (k: number, e: number) => k + (t.lod >= 0 && t.lod <= e ? 3 : -3);
        t.lod = d < soft(NEAR, 0) ? 0 : d < soft(MID, 1) ? 1 : 2;
        this.ball.center.set(t.x, t.y, t.z); this.ball.radius = t.r + 0.6 + d * 0.03; if (t.lod && !this.frustum.intersectsSphere(this.ball)) continue;
        const l = g.lots[t.lod]; t.m.toArray(l.at.array, l.n++ * 16);
      }
      for (const l of g.lots) { for (const m of l.meshes) { m.count = l.n; m.visible = l.n > 0; } if (l.n) { l.at.clearUpdateRanges(); l.at.addUpdateRange(0, l.n * 16); l.at.needsUpdate = true; } }
    }
  }
}
