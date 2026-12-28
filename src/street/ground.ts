/** Winter ground: one surface for the avenue, pavements and yards. A painted map says where snow is cleared, trodden or dirty. */
import * as THREE from 'three';
import type { P2 } from '../gfx/Builder';
import { canvas, fbm, noise } from '../gfx/textures';
import { addLampLight, QUARTER as Q } from '../gfx/lamplight';
import { clamp, rng, smooth, type Rng } from '../core/math';
import { GROUND as G } from '../world/layout';
import { drift } from './weather';

/** How much asphalt shows, how trodden the snow is and how dirty, each 0..1. */
export type Paint = [bare: number, packed: number, dirt: number];
/** Bare but never trodden: the ice of a pond. */
export const ICE: Paint = [1, 0, 0];
/** Lanes on each side of the line x = mid: width, number, where the first one starts, how clean the road is, and whether it is marked. */
export interface Lanes { w: number; n: number; from: number; mid: number; clear: number; marks: boolean }
/** Pixels per metre of the ground map. */
const K = 4;

// ---------- shared textures
const pack = (d: Uint8Array<ArrayBuffer>, n: number) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
let shared: { nz: THREE.DataTexture; pr: THREE.DataTexture } | null = null;
/** nz: two soft noises, grain and the depth of footprints; pr: slopes of the footprints and of lumpy snow. */
function detail() {
  if (shared) return shared;
  const n = 512, H = new Float32Array(n * n), L = new Float32Array(n * n), a = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4), r = rng(4242);
  // Boot prints, three metres of a busy path: most people walk along it.
  for (let i = 0; i < 520; i++) {
    const cx = r() * n, cy = r() * n, t = (r() < 0.72 ? (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.7 : r() * 6.283), c = Math.cos(t), s = Math.sin(t), len = (0.125 + r() * 0.025) * (n / 3), w = len * 0.36, deep = 0.2 + r() ** 1.5 * 0.8, tread = r() < 0.5 ? 0.1 : 0.02, R = Math.ceil(len * 1.4);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const u = (x * c + y * s) / w, v = (-x * s + y * c) / len, k = 1 - 0.28 * Math.exp(-((v + 0.25) ** 2) * 18), d = Math.hypot(u / k, v), q = ((Math.floor(cy + y) + n) % n) * n + ((Math.floor(cx + x) + n) % n);
      H[q] = d < 1.22 ? Math.min(H[q], -deep * smooth(1.06, 0.86, d) * (1 - tread + tread * Math.cos(v * 24))) + (d > 1 ? 0.03 : 0) : H[q];
    }
  }
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const u = x / n, v = y / n; L[i] = fbm(u, v, 6, 5, 41); a[i * 4] = clamp((fbm(u, v, 4, 5, 7) - 0.5) * 1.5 + 0.5, 0, 1) * 255; a[i * 4 + 1] = noise(u * 170, v * 170, 170, 3) * 255; a[i * 4 + 2] = clamp((fbm(u, v, 5, 4, 77) - 0.5) * 1.5 + 0.5, 0, 1) * 255; a[i * 4 + 3] = clamp(-H[i], 0, 1) * 255; }
  const slope = (F: Float32Array, x: number, y: number, k: number): [number, number] => [(F[y * n + ((x + 1) % n)] - F[y * n + ((x + n - 1) % n)]) * k, (F[((y + 1) % n) * n + x] - F[((y + n - 1) % n) * n + x]) * k];
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const [p, q] = slope(H, x, y, 1.1), [u, v] = slope(L, x, y, 26); b.set([p, q, u, v].map((k) => (clamp(k, -1, 1) * 0.5 + 0.5) * 255), i * 4); }
  return (shared = { nz: pack(a, n), pr: pack(b, n) });
}

const HEAD = `varying vec3 vGp; uniform sampler2D uSplat, uNz, uPr; uniform vec4 uLane; uniform vec4 uZebra; uniform float uSpark; uniform vec3 uDrift; vec2 gSlope; float gRough, gFresh;
const vec4 BOX = vec4( ${Q.x.toFixed(1)}, ${Q.z.toFixed(1)}, ${Q.w.toFixed(1)}, ${Q.h.toFixed(1)} );
const mat2 TA = mat2( 0.8, -0.6, 0.6, 0.8 ), TB = mat2( 0.7317, 0.6816, -0.6816, 0.7317 );`;
const COLOR = `vec2 p = vGp.xz, qa = p / 3.0, qb = TB * p / 3.7 + 0.31;
vec4 n0 = texture2D( uNz, p / 61.0 ), n1 = texture2D( uNz, TA * p / 13.7 + 0.37 ), na = texture2D( uNz, qa ), nb = texture2D( uNz, qb ), n3 = texture2D( uNz, p / 0.83 );
float pick = smoothstep( 0.42, 0.58, n1.b ); vec4 n2 = mix( na, nb, pick );
vec2 foot = mix( texture2D( uPr, qa ).rg * 2.0 - 1.0, ( texture2D( uPr, qb ).rg * 2.0 - 1.0 ) * TB, pick );
vec2 lump = ( texture2D( uPr, p / 5.3 ).ba * 2.0 - 1.0 ) * 0.34 + ( texture2D( uPr, TA * p / 1.45 ).ba * 2.0 - 1.0 ) * TA * 0.16;
float big = n0.r * 0.5 + n1.r * 0.5;
// The edges of the painted map are bent by noise, so that paths look trodden and not drawn.
vec2 suv = ( p + ( n1.rb - 0.5 ) * 0.8 + ( n2.rb - 0.5 ) * 0.55 - BOX.xy ) / BOX.zw, on = step( abs( suv - 0.5 ), vec2( 0.498 ) );
vec3 s = texture2D( uSplat, suv ).rgb; float in1 = on.x * on.y * vColor.b;
vec2 dg = vec2( texture2D( uSplat, suv + vec2( 0.3 / BOX.z, 0.0 ) ).g, texture2D( uSplat, suv + vec2( 0.0, 0.3 / BOX.w ) ).g ) - s.g; dg *= in1; s *= in1;
float bare = s.r, packed = s.g, dirt = max( s.b, vColor.g ), mark = 0.0, dust = 0.25; vec3 markC = vec3( 0.82 );
float pond = smoothstep( 0.2, 0.5, s.r - s.g * 0.8 ) * ( 1.0 - vColor.r ); bare *= 1.0 - pond;
if ( vColor.r > 0.5 ) {
  float x = abs( p.x - uZebra.w ), L = uLane.x, e = uLane.z + uLane.y * L, u = x - uLane.z, k = clamp( floor( u / L ), 0.0, uLane.y - 1.0 ), aa = fwidth( p.x ) + 0.004;
  float tr = 1.0 - smoothstep( 0.1, 0.46, abs( abs( u - ( k + 0.5 ) * L ) - 0.74 ) - 0.08 + ( n2.r - 0.5 ) * 0.3 ); tr *= step( 0.0, u ) * step( x, e );
  float side = smoothstep( e - 0.5, e + 0.7, x + ( n1.r - 0.5 ) * 2.0 + ( n2.r - 0.5 ) * 0.9 ), rail = 1.0 - smoothstep( uLane.z - 0.5, uLane.z, x );
  float film = smoothstep( 0.4, 0.7, big + ( n2.b - 0.5 ) * 0.6 );
  bare = mix( 0.98 - film * 0.34, 1.0, tr ) * uLane.w + tr * 0.35 * ( 1.0 - uLane.w ); dust = film * ( 1.0 - tr ) * 0.8 + 0.12; bare = max( mix( bare, 0.05 + 0.2 * uLane.w, max( side, rail * 0.8 ) ), s.r * 0.9 ); packed = 1.0; dirt = mix( 0.4 * uLane.w + 0.12, 0.4 + 0.5 * uLane.w, side );
  if ( uZebra.z > 0.5 ) {
    float b = abs( u - L * floor( u / L + 0.5 ) ), in2 = step( L * 0.5, u ) * step( u, uLane.y * L - L * 0.5 );
    mark = ( 1.0 - smoothstep( 0.05, 0.05 + aa, b ) ) * step( fract( p.y / 7.0 ), 0.43 ) * in2;
    if ( uLane.z < 0.1 ) mark = max( mark, 1.0 - smoothstep( 0.05, 0.05 + aa, abs( x - 0.16 ) ) );
    float z = min( abs( p.y - uZebra.x ), abs( p.y - uZebra.y ) ); if ( z < 5.0 ) mark = 0.0;
    if ( z < 2.0 ) { float t = fract( p.x / 1.1 ), w = fwidth( p.x ) / 1.1 + 0.01, on2 = smoothstep( 0.5 - w, 0.5 + w, abs( t - 0.5 ) * 2.0 ); mark = 1.0; markC = mix( vec3( 0.84 ), vec3( 0.78, 0.6, 0.12 ), on2 ); }
    mark *= 0.35 + 0.6 * smoothstep( 0.2, 0.6, n2.r * 0.5 + n3.g * 0.5 );
  }
}
float open = smoothstep( mix( 0.30, 0.36, vColor.r ), mix( 0.92, 0.64, vColor.r ), bare + ( n2.r - 0.5 ) * 0.5 + ( n3.g - 0.5 ) * 0.26 );
float grey = smoothstep( 0.2, 0.95, dirt * ( 0.5 + 0.95 * n1.b ) + ( n3.g - 0.5 ) * 0.4 * dirt );
vec3 fresh = vec3( 0.875, 0.905, 0.95 ) * ( 0.95 + 0.07 * n1.r ), trod = mix( vec3( 0.755, 0.78, 0.815 ), vec3( 0.60, 0.63, 0.675 ), n2.a * 0.75 ) * ( 0.88 + 0.2 * n1.b );
vec3 snowC = mix( mix( fresh, trod, smoothstep( 0.15, 0.7, packed ) ), mix( vec3( 0.50, 0.47, 0.43 ), vec3( 0.33, 0.305, 0.28 ), n2.b ), grey * 0.86 );
// Sand on the trodden snow.
snowC *= 1.0 - vec3( 0.34, 0.42, 0.52 ) * smoothstep( 0.68, 0.8, n3.g + ( n1.r - 0.5 ) * 0.35 ) * packed * smoothstep( 0.08, 0.4, dirt );
float wet = ( 1.0 - smoothstep( 0.35, 0.62, big + ( n2.b - 0.5 ) * 0.4 ) ) * step( 0.5, vColor.r ) * uLane.w * 0.45;
vec3 tar = mix( mix( vec3( 0.150, 0.150, 0.153 ), vec3( 0.088, 0.089, 0.093 ), n2.b ), vec3( 0.032, 0.033, 0.036 ), wet ) * ( 0.86 + 0.28 * n3.g ); tar = mix( tar, vec3( 0.36, 0.36, 0.365 ), dust * ( 1.0 - wet * 0.7 ) * ( 0.25 + 0.6 * n3.g ) ); tar = mix( tar, markC, mark );
if ( uDrift.x > 0.0 ) { // wisps of snow creep before the wind, and the road turns white
  vec2 w = vec2( dot( p, vec2( 0.945, 0.327 ) ), dot( p, vec2( -0.327, 0.945 ) ) ); w.y += sin( w.x * 0.11 ) * 0.7; float a1 = texture2D( uNz, vec2( ( w.x - uDrift.y ) / 58.0, w.y / 7.0 ) ).r, a2 = texture2D( uNz, vec2( ( w.x - uDrift.y * 1.3 ) / 23.0, w.y / 2.6 + 0.4 ) ).r, wisp = smoothstep( 0.5, 0.86, a1 * 0.62 + a2 * 0.5 ) * min( 1.0, uDrift.x );
  open *= 1.0 - min( 1.0, uDrift.x ) * ( 0.22 + 0.5 * smoothstep( 0.35, 0.7, big + ( n2.g - 0.5 ) * 0.3 ) ); tar = mix( tar, vec3( 0.74, 0.77, 0.82 ), wisp * 0.8 ); snowC = mix( snowC, vec3( 0.93, 0.95, 0.99 ), wisp * 0.55 );
}
diffuseColor.rgb = mix( snowC, tar, open );
float ice = smoothstep( 0.6, 0.74, n1.b + ( n2.r - 0.5 ) * 0.2 ) * packed * ( 1.0 - vColor.r );
gFresh = ( 1.0 - packed * 0.75 ) * ( 1.0 - grey ) * ( 1.0 - open );
gRough = mix( mix( 0.94, 0.5, ice ), mix( 0.95, 0.42, wet ), open );
gSlope = ( lump * mix( 1.0, 0.4, packed ) + foot * packed * 0.75 * ( 1.0 - vColor.r * 0.6 ) - dg * 0.9 ) * ( 1.0 - open * 0.92 );
if ( pond > 0.0 ) { // the wind sweeps the ice and leaves the snow in long drifts
  float glass = pond * ( 1.0 - smoothstep( 0.40, 0.55, big + ( n2.b - 0.5 ) * 0.32 + ( n3.g - 0.5 ) * 0.07 ) ), line = min( abs( n1.r - 0.5 ) / fwidth( n1.r ), abs( n0.b - 0.47 ) / fwidth( n0.b ) );
  vec3 deep = mix( vec3( 0.13, 0.20, 0.25 ), vec3( 0.33, 0.43, 0.49 ), n1.b * 0.7 + n2.r * 0.3 ); deep = mix( deep, vec3( 0.72, 0.79, 0.84 ), ( 1.0 - smoothstep( 0.6, 1.8, line ) ) * 0.6 + 0.1 * smoothstep( 0.7, 0.9, n3.g ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, deep, glass ); gRough = mix( gRough, 0.13, glass ); gFresh *= 1.0 - glass; gSlope *= 1.0 - glass * 0.94;
}`;

/** Snow material of one station; also used, without the map, for roofs and heaps. */
function winter(splat: THREE.Texture, lanes: Lanes): THREE.MeshStandardMaterial {
  const { nz, pr } = detail(), m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95 });
  m.userData.uSpark = { value: 1 }; m.userData.own = true; m.userData.bare = true; m.userData.tile = 1;
  m.onBeforeCompile = (s) => {
    addLampLight(s);
    Object.assign(s.uniforms, { uSplat: { value: splat }, uNz: { value: nz }, uPr: { value: pr }, uLane: { value: new THREE.Vector4(lanes.w, lanes.n, lanes.from, lanes.clear) }, uZebra: { value: new THREE.Vector4(-60, -130, lanes.marks ? 1 : 0, lanes.mid) }, uSpark: m.userData.uSpark, uDrift: drift });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGp;').replace('#include <project_vertex>', '#include <project_vertex>\nvGp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <color_fragment>', COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      // Rough snow and dry asphalt do not shine at a low angle; only wet patches do.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 = mix( 0.9, 0.06, smoothstep( 0.45, 0.8, gRough ) );')
      .replace('#include <normal_fragment_maps>', 'normal = normalize( normal - ( viewMatrix * vec4( gSlope.x, 0.0, gSlope.y, 0.0 ) ).xyz );')
      .replace('#include <opaque_fragment>', `{ // Crystals flash in the sun as you walk past them.
  float d = length( vViewPosition ); if ( uSpark > 0.0 && d < 16.0 ) { vec2 q = floor( vGp.xz * 110.0 + vGp.y * 60.0 ); float h = fract( sin( dot( q, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
  vec3 v = normalize( vGp - cameraPosition ); float f = fract( h * 61.0 + dot( v, vec3( 9.7, 5.3, 12.1 ) ) * ( 1.0 + h * 3.0 ) ); outgoingLight += reflectedLight.directDiffuse * smoothstep( 0.984, 0.998, f ) * gFresh * uSpark * 9.0 * ( 1.0 - smoothstep( 5.0, 16.0, d ) ); }
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'winter';
  return m;
}

/** Smooth noise for the shape of banks and heaps, 0..1. */
const noise2 = (x: number, y: number) => noise(x + 256, y + 256, 8192, 5), noise1 = (x: number, q: number) => noise2(x, q * 1.37);
const grid = (from: number, to: number, step: number) => { const n = Math.max(1, Math.round((to - from) / step)); return Array.from({ length: n }, (_, i) => from + ((to - from) * i) / n); };

export class Ground {
  readonly mat: THREE.MeshStandardMaterial;
  private map: HTMLCanvasElement; private g: CanvasRenderingContext2D; private lampG: CanvasRenderingContext2D; private washG: CanvasRenderingContext2D; private tex: THREE.CanvasTexture; private glow: THREE.DataTexture | null = null;
  private px: Uint8ClampedArray | null = null;
  private pos: number[] = []; private col: number[] = []; private idx: number[] = [];

  constructor(readonly lanes: Lanes, private r: Rng) {
    const c = document.createElement('canvas'); c.width = Q.w * K; c.height = Q.h * K; this.map = c;
    const g = (this.g = c.getContext('2d', { willReadFrequently: true })!); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighten'; g.setTransform(K, 0, 0, K, -Q.x * K, -Q.z * K); g.lineJoin = g.lineCap = 'round';
    const tune = (t: THREE.CanvasTexture) => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; return t; };
    this.tex = tune(new THREE.CanvasTexture(c)); this.tex.anisotropy = 4;
    const [l, lg] = canvas(Q.w * 2, Q.h * 2); lg.fillStyle = '#000'; lg.fillRect(0, 0, l.width, l.height); lg.globalCompositeOperation = 'lighter'; lg.setTransform(2, 0, 0, 2, -Q.x * 2, -Q.z * 2); this.lampG = lg;
    const [, wg] = canvas(l.width, l.height); wg.fillStyle = '#000'; wg.fillRect(0, 0, l.width, l.height); wg.globalCompositeOperation = 'lighten'; wg.setTransform(2, 0, 0, 2, -Q.x * 2, -Q.z * 2); wg.lineCap = 'butt'; this.washG = wg;
    this.mat = winter(this.tex, lanes);
  }

  // ---------- painting; where strokes overlap the stronger value stays
  private tone(p: Paint) { return `rgb(${p.map((v) => Math.round(clamp(v, 0, 1) * 255)).join()})`; }
  stroke(p: P2[], w: number, paint: Paint) { const g = this.g; g.strokeStyle = this.tone(paint); g.lineWidth = w; g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); }
  rect(x0: number, z0: number, x1: number, z1: number, paint: Paint) { this.g.fillStyle = this.tone(paint); this.g.fillRect(Math.min(x0, x1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(z1 - z0)); }
  fill(p: P2[], paint: Paint) { const g = this.g; g.fillStyle = this.tone(paint); g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); g.fill(); }
  /** Snow that nobody walks on, whatever was painted there before. */
  fresh(p: P2[]) { this.g.globalCompositeOperation = 'source-over'; this.fill(p, [0, 0, 0]); this.g.globalCompositeOperation = 'lighten'; }
  spot(x: number, z: number, R: number, paint: Paint) { const g = this.g, q = g.createRadialGradient(x, z, 0, x, z, R); q.addColorStop(0, this.tone(paint)); q.addColorStop(0.6, this.tone(paint)); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(x - R, z - R, R * 2, R * 2); }
  /** A road with wheel tracks; clear is 0 for packed snow and 1 for salted asphalt. */
  road(p: P2[], w: number, clear: number) {
    const salted = clear >= 0.6; this.stroke(p, w, [salted ? 0.26 + clear * 0.42 : clear * 0.5, 1, 0.22 + 0.36 * clear]); const n = Math.max(1, Math.round(w / 3.5)), L = w / n;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) this.stroke(offset(p, (i - (n - 1) / 2) * L + s * 0.78), salted ? 1.15 : 0.5, [salted ? 0.4 + clear * 0.5 : 0.06 + clear * 0.75, 1, 0.4 + 0.3 * clear]);
  }
  /** Lamp light: a soft circle; k is its strength in the middle. */
  lamp(x: number, z: number, R: number, k: number, color: [number, number, number] = [1, 0.74, 0.44]) { const g = this.lampG, q = g.createRadialGradient(x, z, 0, x, z, R), c = (m: number) => `rgb(${color.map((v) => Math.round(Math.sqrt(v * k * m) * 255)).join()})`; for (const [t, m] of [[0, 1], [0.18, 0.8], [0.4, 0.36], [0.65, 0.1], [0.85, 0.02], [1, 0]] as const) q.addColorStop(t, c(m)); g.fillStyle = q; g.fillRect(x - R, z - R, R * 2, R * 2); }

  /** Floodlights along the foot of a wall; the stronger they are, the higher they reach. */
  wash(ax: number, az: number, bx: number, bz: number, k: number) { const g = this.washG; for (const [w, m] of [[5, 0.45], [3.6, 1]] as const) { const v = Math.round(clamp(k * m, 0, 1) * 255); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = w; g.beginPath(); g.moveTo(ax, az); g.lineTo(bx, bz); g.stroke(); } }
  /** All lamp light of the quarter: colour of the lamps, floodlights in alpha. */
  light(): THREE.Texture {
    if (!this.glow) { const { width: w, height: h } = this.lampG.canvas, a = this.lampG.getImageData(0, 0, w, h).data, f = this.washG.getImageData(0, 0, w, h).data; for (let i = 3; i < a.length; i += 4) a[i] = f[i - 1]; const t = (this.glow = new THREE.DataTexture(new Uint8Array(a.buffer), w, h)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; }
    return this.glow;
  }

  // ---------- shape
  private read(x: number, z: number, ch: number) { const c = this.map, u = Math.round((x - Q.x) * K), v = Math.round((z - Q.z) * K); return u < 0 || v < 0 || u >= c.width || v >= c.height ? 0 : this.px![(v * c.width + u) * 4 + ch] / 255; }
  private freeze() { this.px ??= this.g.getImageData(0, 0, this.map.width, this.map.height).data; }
  /** Height of the snow nobody has walked on. */
  depth(x: number, z: number): number { this.freeze(); let m = 0; for (const [u, v] of [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]]) m = Math.max(m, this.read(x + u, z + v, 1), this.read(x + u, z + v, 0)); return (0.17 + 0.17 * noise((x + 500) * 0.23, (z + 700) * 0.23, 256, 5) + 0.05 * noise((x + 500) * 0.9, (z + 700) * 0.9, 256, 8)) * (1 - smooth(0.12, 0.5, m)); }
  trodden(x: number, z: number): number { this.freeze(); return this.read(x, z, 1); }

  private vert(x: number, y: number, z: number, avenue: number, dirt: number, map: number) { this.pos.push(x, y, z); this.col.push(avenue, dirt, map); return this.pos.length / 3 - 1; }
  /** Bank of shovelled snow along a line; it is dirtier on the side given by the sign of dirt. */
  bank(p: P2[], w: number, h: number, dirt: number) {
    const f: P2[] = [p[0]]; for (let i = 1; i < p.length; i++) { const n = Math.max(1, Math.round(Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / 0.62)); for (let k = 1; k <= n; k++) f.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / n, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / n]); }
    if (f.length < 3) return; const { r } = this, M = 7, first = this.pos.length / 3, seed = r() * 900, wave = (s: number, q: number) => noise1(s, seed + q); let run = 0;
    f.forEach((q, i) => {
      const a = f[Math.max(0, i - 1)], c = f[Math.min(f.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l, nz = (c[0] - a[0]) / l, end = smooth(0, 2.6, Math.min(i, f.length - 1 - i)), k = end * (0.5 + 0.75 * wave(run * 0.36, 0) + 0.22 * wave(run * 1.15, 40)), sway = (wave(run * 0.3, 80) - 0.5) * 0.7; if (i < f.length - 1) run += Math.hypot(f[i + 1][0] - q[0], f[i + 1][1] - q[1]);
      for (let j = 0; j <= M; j++) { const t = j / M, o = (t - 0.5) * w * (0.85 + 0.3 * k) + sway * Math.sin(t * Math.PI); this.vert(q[0] + nx * o, G - 0.05 + Math.sin(t * Math.PI) ** 1.25 * h * k * (0.82 + 0.4 * wave(run * 0.9 + j * 5.3, 120)), q[1] + nz * o, 0, Math.abs(dirt) * clamp((dirt > 0 ? t : 1 - t) * 1.5 - 0.1, 0.12, 1), 0); }
    });
    for (let i = 0; i < f.length - 1; i++) for (let j = 0; j < M; j++) { const q = first + i * (M + 1) + j; this.idx.push(q, q + 1, q + M + 2, q, q + M + 2, q + M + 1); }
  }
  /** Heap of cleared snow. */
  heap(x: number, z: number, R: number, h: number, dirt: number) {
    const { r } = this, S = 22, N = 7, first = this.pos.length / 3, seed = r() * 900, lump = (a: number, q: number) => noise2(Math.cos(a) * q * 1.7 + seed, Math.sin(a) * q * 1.7 + seed), k = Array.from({ length: S }, (_, j) => 0.6 + 0.8 * lump((j / S) * 6.283, 1.1)); this.vert(x, G + h * (0.85 + r() * 0.15), z, 0, dirt * 0.5, 0);
    for (let i = 1; i <= N; i++) for (let j = 0; j < S; j++) { const t = i / N, a = (j / S) * 6.283, d = R * t * (0.6 + 0.4 * k[j]); this.vert(x + Math.cos(a) * d, G - 0.06 + h * Math.max(0, Math.cos(t * 1.571)) ** 1.15 * (0.72 + 0.56 * lump(a, t * 1.6)), z + Math.sin(a) * d, 0, dirt * (0.4 + r() * 0.6), 0); }
    for (let j = 0; j < S; j++) this.idx.push(first, first + 1 + ((j + 1) % S), first + 1 + j);
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < S; j++) { const a = first + 1 + i * S + j, b = first + 1 + i * S + ((j + 1) % S); this.idx.push(a, b, b + S, a, b + S, a + S); }
  }

  private emit(group: THREE.Object3D, cast: boolean) {
    if (!this.idx.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.mat); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); this.pos = []; this.col = []; this.idx = [];
  }

  /** Banks and heaps first, then the ground itself. Holes are the ways down to the underpass; dip lowers the pavement where a street crosses it. */
  build(group: THREE.Object3D, o: { road: number; roadEnd?: number; holes: [number, number, number, number][]; dip: (x: number, z: number) => number }) {
    this.freeze(); this.emit(group, true);
    const { road } = o, end = o.roadEnd ?? 290, flat = (x0: number, z0: number, x1: number, z1: number, y: number, avenue: number, map: number) => { const a = this.vert(x0, y, z1, avenue, 0, map); this.vert(x1, y, z1, avenue, 0, map); this.vert(x1, y, z0, avenue, 0, map); this.vert(x0, y, z0, avenue, 0, map); this.idx.push(a, a + 1, a + 2, a, a + 2, a + 3); };
    flat(-road, -430, road, end, G - 0.1, 1, 1); if (o.roadEnd) flat(-road, end, road, 290, G - 0.02, 0, 0);
    const Za = -236, Zb = 76, FAR = 420, OUT = 156;
    for (const s of [1, -1]) {
      const x = (v: number, w: number): [number, number] => [Math.min(s * v, s * w), Math.max(s * v, s * w)], [a, b] = x(road, FAR), [c, d] = x(OUT, FAR); flat(a, -430, b, Za, G, 0, 1); flat(a, Zb, b, 290, G, 0, 1); flat(c, Za, d, Zb, G, 0, 1);
      const holes = o.holes.filter((h) => Math.sign(h[0] + h[2]) === s).map(([x0, z0, x1, z1]) => [Math.min(Math.abs(x0), Math.abs(x1)), z0, Math.max(Math.abs(x0), Math.abs(x1)), z1]), with1 = (l: number[], keep: number[]) => [...l.filter((v) => keep.every((k) => Math.abs(v - k) > 0.35)), ...keep].sort((p, q) => p - q);
      const xs = with1([...grid(road, 15, 0.55), ...grid(15, 31, 1), ...grid(31, 74, 1.45), ...grid(74, OUT, 3.2)], [road, OUT, ...holes.flatMap((h) => [h[0], h[2]])]), zs = with1(grid(Za, Zb, 1.45), [Za, Zb, ...holes.flatMap((h) => [h[1], h[3]])]), first = this.pos.length / 3, n = xs.length;
      zs.forEach((z, j) => xs.forEach((v, i) => { const edge = i === n - 1 || !j || j === zs.length - 1, near = holes.some((h) => v > h[0] - 0.5 && v < h[2] + 0.5 && z > h[1] - 0.5 && z < h[3] + 0.5); this.vert(s * v, G + (edge || near ? 0 : this.depth(s * v, z)) - o.dip(s * v, z), z, 0, 0, 1); }));
      for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) {
        const mx = (xs[i] + xs[i + 1]) / 2, mz = (zs[j] + zs[j + 1]) / 2; if (holes.some((h) => mx > h[0] && mx < h[2] && mz > h[1] && mz < h[3])) continue;
        const q = first + j * n + i; if (s > 0) this.idx.push(q, q + n, q + n + 1, q, q + n + 1, q + 1); else this.idx.push(q, q + n + 1, q + n, q, q + 1, q + n + 1);
      }
    }
    this.emit(group, false); this.px = null;
  }
  dispose() { this.tex.dispose(); this.glow?.dispose(); this.mat.dispose(); }
}

/** The same line moved sideways. */
export const offset = (p: P2[], d: number): P2[] => p.map((q, i) => { const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [q[0] - ((c[1] - a[1]) / l) * d, q[1] + ((c[0] - a[0]) / l) * d]; });
