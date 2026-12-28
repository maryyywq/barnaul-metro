/** Building facades: 4 x 4 window cells per texture, 3.2 m each. Behind every pane is a room of its own, lit or dark. */
import * as THREE from 'three';
import type { Builder } from '../gfx/Builder';
import { canvas, canvasTexture } from '../gfx/textures';
import { addLampLight } from '../gfx/lamplight';
import { hashStr, rng } from '../core/math';

export const CELL = 3.2;
const N = 192;
export type FacadeStyle = 'stalin' | 'brick' | 'panel' | 'office' | 'glass' | 'classic' | 'tower' | 'silicate' | 'mall' | 'plant' | 'izba' | 'garage';

/** Four facade walls of a w x H x l block with its corner at the origin. */
export function facadeBox(b: Builder, mat: THREE.Material, w: number, H: number, l: number) {
  b.quad(mat, [0, 0, 0], [0, 0, l], [0, H, l], [0, H, 0]);
  b.quad(mat, [w, 0, l], [w, 0, 0], [w, H, 0], [w, H, l]);
  b.quad(mat, [0, 0, l], [w, 0, l], [w, H, l], [0, H, l]);
  b.quad(mat, [w, 0, 0], [0, 0, 0], [0, H, 0], [w, H, 0]);
}

/** Shared by all windows: brightness of lit rooms, their share, daylight in dark rooms, and time. */
export const roomUniforms = { uGlow: { value: 1 }, uLit: { value: 0.4 }, uDayIn: { value: 0 }, uRoomT: { value: 0 } };
export function setWindowGlow(glow: number, lit: number, day: number) { roomUniforms.uGlow.value = glow; roomUniforms.uLit.value = lit; roomUniforms.uDayIn.value = day; }

// The ray of sight goes through the pane into a box of one storey and one cell, so the room shifts as you walk past.
const ROOM = `varying vec3 vFp, vFn; uniform sampler2D uPane; uniform float uGlow, uLit, uDayIn, uRoomT, uCourse; float gGlass; vec3 gEm; vec2 gTilt;
float fh1( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }`;
const ROOM_COLOR = `#include <color_fragment>
{ vec4 pn = texture2D( uPane, vMapUv ); float dist = length( vViewPosition ), away = smoothstep( 70.0, 150.0, dist ); gGlass = mix( smoothstep( 0.3, 0.7, pn.r ), pn.r, away ); gEm = vec3( 0.0 ); gTilt = vec2( 0.0 );
// Bricks in their real size on the bare wall; far away only their mean colour is left.
if ( uCourse > 0.0 ) { float bare = pn.b * ( 1.0 - smoothstep( 0.0, 0.15, pn.r ) ); vec3 N = normalize( vFn ); vec2 q = vec2( dot( vFp.xz, vec2( N.z, - N.x ) ) / 0.26, vFp.y / uCourse ), wd = fwidth( q ) + 1e-4; q.x += 0.5 * mod( floor( q.y ), 2.0 );
  vec2 id = floor( q ), f = abs( q - id - 0.5 ); float seen = 1.0 - smoothstep( 0.25, 0.8, wd.y ), j = max( smoothstep( 0.478 - wd.x, 0.478 + wd.x, f.x ), smoothstep( 0.425 - wd.y, 0.425 + wd.y, f.y ) ); vec3 mortar = vec3( 0.38, 0.365, 0.34 );
  vec3 brick = diffuseColor.rgb * ( 0.84 + 0.32 * fh1( id ) ) * vec3( 1.0, 0.96 + 0.08 * fh1( id + 7.7 ), 0.94 + 0.12 * fh1( id + 3.1 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, mix( mix( diffuseColor.rgb, mortar, 0.18 ), mix( brick, mortar, j * 0.85 ), seen ), bare ); }
if ( pn.r > 0.02 ) {
  vec2 cs = vMapUv * 4.0, id = floor( cs ), f = cs - id; float h1 = fh1( id + 17.3 ), h2 = fh1( id + 41.9 ), h3 = fh1( id + 71.7 ), h4 = fh1( id + 99.1 );
  // One room in five changes its mind every few minutes.
  float h0 = fract( fh1( id ) + floor( uRoomT / 170.0 + h1 ) * 0.137 * step( 0.8, h2 ) ), on = step( h0, uLit * pn.g * 1.7 / max( pn.r, 0.05 ) );
  vec3 tone = h2 < 0.72 ? mix( vec3( 1.0, 0.60, 0.28 ), vec3( 1.0, 0.82, 0.56 ), h3 ) : h2 < 0.93 ? vec3( 0.95, 0.96, 0.92 ) : vec3( 0.42, 0.58, 1.0 ) * ( 0.55 + 0.45 * sin( uRoomT * 5.0 + sin( uRoomT * 13.0 + h1 * 9.0 ) * 2.0 ) );
  float w = pn.b / max( pn.r, 0.05 ), fold = 0.5 + 0.5 * sin( f.x * 170.0 + sin( f.x * 47.0 + h1 * 9.0 ) * 2.4 ), side = smoothstep( 0.27, 0.3, abs( w - 0.5 ) );
  vec3 cloth = h4 < 0.7 ? vec3( 0.93, 0.92, 0.89 ) : h3 < 0.3 ? vec3( 0.62, 0.22, 0.18 ) : h3 < 0.6 ? vec3( 0.74, 0.62, 0.42 ) : h3 < 0.8 ? vec3( 0.32, 0.44, 0.36 ) : vec3( 0.36, 0.42, 0.56 );
  float cov = h4 < 0.26 ? 0.0 : h4 < 0.7 ? 0.5 + 0.22 * fold : h4 < 0.9 ? side * 0.95 : 0.95; cloth *= 0.75 + 0.25 * fold;
  vec3 room = vec3( 0.42, 0.36, 0.28 ); float shade = 0.55, bulb = 0.0;
  if ( away < 1.0 ) {
    vec3 N = normalize( vFn ), T = vec3( N.z, 0.0, - N.x ), V = normalize( vFp - cameraPosition ), size = vec3( 3.2, 3.0, 4.4 ), d = vec3( dot( V, T ), V.y, max( - dot( V, N ), 0.05 ) );
    vec3 o = vec3( f, 0.0 ) * size, e = ( step( 0.0, d ) * size - o ) / ( d + ( step( 0.0, d ) * 2.0 - 1.0 ) * 1e-4 ); float t = min( e.x, min( e.y, e.z ) ); vec3 q = o + d * t, u = q / size;
    vec3 wall = h1 < 0.4 ? vec3( 0.80, 0.68, 0.50 ) : h1 < 0.7 ? vec3( 0.60, 0.66, 0.58 ) : vec3( 0.74, 0.72, 0.70 );
    room = t == e.y ? ( d.y > 0.0 ? vec3( 0.88, 0.86, 0.82 ) : vec3( 0.34, 0.22, 0.14 ) ) : wall * ( t == e.x ? 0.74 : 0.95 );
    if ( t == e.z ) { float a = h3 * 0.6; if ( u.x > a && u.x < a + 0.32 && u.y < 0.66 ) room *= vec3( 0.42, 0.32, 0.25 ) * ( 0.85 + 0.15 * step( 0.02, abs( fract( ( u.x - a ) * 6.25 ) - 0.5 ) ) ); else if ( h2 > 0.45 && abs( u.x - fract( a + 0.55 ) ) < 0.15 && abs( u.y - 0.62 ) < 0.1 ) room = mix( vec3( 0.5, 0.14, 0.1 ), vec3( 0.2, 0.32, 0.42 ), h1 ); }
    else if ( t == e.x && u.z > 0.3 && u.z < 0.7 && u.y < 0.3 ) room *= vec3( 0.45, 0.3, 0.28 );
    vec3 L = vec3( 0.5, 0.8, 0.42 ) * size, m = q - L; shade = 1.25 / ( 0.6 + dot( m, m ) * 0.42 ); float k = dot( L - o, d ); vec3 r = L - o - d * k; bulb = exp( - dot( r, r ) * 90.0 ) * step( k, t ) * ( 1.0 - cov );
    if ( away > 0.0 ) { room = mix( room, vec3( 0.42, 0.36, 0.28 ), away ); shade = mix( shade, 0.55, away ); }
    gTilt = ( vec2( h2, h3 ) - 0.5 ) * 0.045 + 0.006 * vec2( sin( f.y * 21.0 + h1 * 9.0 ), sin( f.x * 17.0 + h3 * 9.0 ) );
  }
  gEm = ( mix( room * shade, cloth * 0.5, cov ) + bulb * 2.6 ) * tone * on * ( 0.65 + 0.6 * h3 ) * uGlow + room * ( 1.0 - cov ) * 0.075 * uDayIn;
  // Garlands in the windows before the New Year.
  if ( h1 > 0.95 && dist < 110.0 && uLit > 0.2 ) {
    float sx = w * 6.0, n1 = floor( sx ), sy = f.y * 22.0 + fh1( vec2( n1, h3 * 50.0 ) ), n2 = floor( sy ), len = 0.35 + 0.65 * fh1( vec2( n1 + 3.0, h2 * 40.0 ) ); vec2 q = vec2( sx - n1 - 0.5 - 0.16 * sin( f.y * 11.0 + n1 * 2.0 ), sy - n2 - 0.5 ) * vec2( 0.23, 0.136 );
    float r = 0.013 + dist * 0.0007, h = fh1( vec2( n1, n2 ) + id ), dot1 = ( 1.0 - smoothstep( r * 0.5, r * 1.4, length( q ) ) ) * min( 1.0, 0.0002 / ( r * r ) ) + 0.05 * exp( - length( q ) * 40.0 ); vec3 tint = h2 < 0.55 ? vec3( 1.0, 0.72, 0.36 ) : h2 < 0.8 ? 0.5 + 0.5 * cos( vec3( 0.0, 2.1, 4.2 ) + floor( h * 4.0 ) * 1.57 ) : vec3( 0.35, 0.6, 1.0 );
    gEm += dot1 * tint * ( 0.3 + 0.7 * ( h2 < 0.55 ? 1.0 : step( 0.45, fract( uRoomT * 0.45 + h ) ) ) ) * step( 1.0 - len, f.y ) * 5.0; }
  diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.012, 0.014, 0.018 ), cloth * 0.5, cov ), gGlass );
} }`;
/** Turn painted panes into windows of a wall material; pane holds the glass, the chance of light and the place across the pane. */
function windows(m: THREE.MeshStandardMaterial, pane: THREE.Texture, course = 0) {
  m.onBeforeCompile = (s) => {
    addLampLight(s); Object.assign(s.uniforms, roomUniforms, { uPane: { value: pane }, uCourse: { value: course } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFp, vFn;').replace('#include <project_vertex>', '#include <project_vertex>\nvFp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vFn = mat3( modelMatrix ) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${ROOM}`).replace('#include <color_fragment>', ROOM_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.07, gGlass );')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif ( gGlass > 0.4 ) { vec3 N = normalize( vFn ); normal = normalize( nonPerturbedNormal + ( viewMatrix * vec4( vec3( N.z, 0.0, - N.x ) * gTilt.x + vec3( 0.0, gTilt.y, 0.0 ), 0.0 ) ).xyz ); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gEm * gGlass;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColorBlended = mix( material.specularColorBlended, vec3( 0.1 ), gGlass );');
  };
  m.customProgramCacheKey = () => 'windows';
}

/** Height of a course of bricks with its joint, m. */
const COURSE: Partial<Record<FacadeStyle, number>> = { brick: 0.077, silicate: 0.1, plant: 0.077 };

function draw(style: FacadeStyle, color: string, seed: number) {
  const S = N * 4, r = rng(seed), [ca, a] = canvas(S, S), [ce, e] = canvas(S, S), [ch, h] = canvas(S, S);
  a.fillStyle = color; a.fillRect(0, 0, S, S); e.fillStyle = COURSE[style] ? '#00f' : '#000'; e.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  const both = (x: number, y: number, w: number, d: number, ca2: string, hh: number) => { a.fillStyle = ca2; a.fillRect(x, y, w, d); h.fillStyle = `rgb(${hh},${hh},${hh})`; h.fillRect(x, y, w, d); e.fillStyle = '#000'; e.fillRect(x, y, w, d); };
  /** Snow that stays on a ledge. */
  const ledge = (x: number, y: number, w: number) => { e.fillStyle = '#000'; e.fillRect(x, y - 4, w, 5); a.fillStyle = '#e6ecf3'; let k = 3; for (let q = x; q < x + w; q += 3) { k = Math.max(1.5, Math.min(7, k + (r() - 0.5) * 2.4)); a.fillRect(q, y - k, 3.2, k + 1); } };
  const glazing = (x: number, y: number, w: number, d: number, lit: number) => { const q = e.createLinearGradient(x, y, x + w, y), L = Math.round(lit * 255); q.addColorStop(0, `rgb(255,${L},0)`); q.addColorStop(1, `rgb(255,${L},255)`); e.fillStyle = q; e.fillRect(x, y, w, d); };
  const pane = (x: number, y: number, w: number, d: number, lit: number, frame = '#f2f2ee', mull = 2) => {
    both(x - 5, y - 5, w + 10, d + 10, frame, 150); both(x, y, w, d, '#1b242d', 40); glazing(x, y, w, d, lit); a.fillStyle = 'rgba(0,0,0,.28)'; a.fillRect(x - 5, y - 6, w + 10, 2);
    const bar = (px: number, py: number, pw: number, pd: number) => { both(px, py, pw, pd, frame, 130); e.fillStyle = '#000'; e.fillRect(px, py, pw, pd); };
    for (let i = 1; i < mull; i++) bar(x + (w * i) / mull - 2.5, y, 5, d); if (mull > 1 && mull < 4 && d > 80 && r() < 0.55) bar(x + (r() < 0.5 ? 0 : w - w / mull), y + d * 0.28, w / mull, 4); ledge(x - 6, y + d + 5, w + 12);
  };
  // Weathering streaks.
  const dirt = (k: number) => { for (let i = 0; i < 60; i++) { a.fillStyle = `rgba(40,34,28,${r() * k})`; a.fillRect(r() * S, r() * S, 2 + r() * 14, 20 + r() * 150); } };
  if (style === 'panel') dirt(0.05);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const X = x * N, Y = y * N;
    if (style === 'stalin') {
      for (let k = 0; k < 4; k++) { h.fillStyle = '#6a6a6a'; h.fillRect(X, Y + k * 48, N, 3); }
      both(X + 48, Y + 28, 96, 136, '#f4efe2', 185); both(X + 40, Y + 16, 112, 14, '#fbf7ec', 215); both(X + 44, Y + 162, 104, 10, '#fbf7ec', 215);
      pane(X + 60, Y + 40, 72, 116, 0.5, '#efe9dc');
      a.fillStyle = 'rgba(0,0,0,.13)'; a.fillRect(X + 40, Y + 172, 112, 7); a.fillRect(X, Y + N - 5, N, 3);
    } else if (style === 'classic') {
      both(X + 50, Y + 20, 92, 146, '#fffdf4', 180); both(X + 38, Y + 12, 116, 12, '#fffdf4', 220); pane(X + 64, Y + 36, 64, 118, 0.55, '#f7f4ea');
      both(X, Y + 24, 20, N - 40, '#fffdf4', 200); both(X - 4, Y + 14, 28, 12, '#fffdf4', 215);
    } else if (style === 'brick') {
      pane(X + 40, Y + 46, 112, 96, 0.55, '#eceff0', 3); both(X + 34, Y + 146, 124, 7, '#c8c9c6', 200);
    } else if (style === 'panel') {
      a.fillStyle = `rgba(255,255,255,${r() * 0.07})`; a.fillRect(X, Y, N, N);
      if ((x + (seed % 2)) % 4 === 1) { // loggia
        both(X + 14, Y + 20, 164, 152, '#59616a', 60); pane(X + 22, Y + 28, 148, 76, 0.6, '#e9ecee', 4); both(X + 14, Y + 108, 164, 64, r() < 0.5 ? '#d8dcdd' : '#b9c6cf', 190);
      } else pane(X + 44, Y + 44, 104, 98, 0.55, '#f0f2f2', 2);
      both(X, Y, N, 4, '#5e5f5e', 90); both(X, Y, 4, N, '#5e5f5e', 90);
    } else if (style === 'office') {
      pane(X + 16, Y + 26, 74, 128, 0.42, '#c9cdd0', 1); pane(X + 102, Y + 26, 74, 128, 0.42, '#c9cdd0', 1); both(X, Y, 11, N, '#e8e6df', 235); both(X + 91, Y, 11, N, '#e8e6df', 235); both(X + 11, Y + 158, N - 11, 30, '#8c8f90', 120);
    } else if (style === 'glass') {
      both(X, Y, N, N, '#2c4a5e', 110); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const px = X + i * 96 + 4, py = Y + j * 96 + 4; const g2 = a.createLinearGradient(px, py, px + 88, py + 88); g2.addColorStop(0, '#5f8ba6'); g2.addColorStop(1, '#223a4a'); a.fillStyle = g2; a.fillRect(px, py, 88, 88); glazing(px, py, 88, 88, 0.5); }
    } else if (style === 'silicate') { // five-storey blocks of light brick
      pane(X + 42, Y + 44, 108, 94, 0.55, r() < 0.5 ? '#f3f4f2' : '#c9b79c', 2 + Math.floor(r() * 2)); both(X + 36, Y + 142, 120, 6, '#a9aba8', 190);
    } else if (style === 'mall') { // metal cassettes with a glazed band
      for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) { a.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.1})`; a.fillRect(X + i * 96, Y + k * 96, 96, 96); both(X + i * 96, Y + k * 96, 96, 3, '#6d7275', 90); both(X + i * 96, Y + k * 96, 3, 96, '#6d7275', 90); }
      if (y === 3 && x !== 2) pane(X + 10, Y + 20, 172, 150, 0.95, '#4a5056', 3); else if (y === 1 && x % 2 === 0) pane(X + 12, Y + 50, 168, 80, 0.7, '#4a5056', 3);
    } else if (style === 'plant') { // workshop: wide glazing with thin bars
      for (let k = 0; k < 24; k++) { h.fillStyle = '#6e6e6e'; h.fillRect(X, Y + k * 8, N, 1.5); a.fillStyle = `rgba(0,0,0,${r() * 0.07})`; a.fillRect(X, Y + k * 8, N, 7); }
      pane(X + 18, Y + 26, 156, 132, 0.45, '#5d6468', 6); for (let k = 1; k < 4; k++) both(X + 18, Y + 26 + k * 33, 156, 3, '#5d6468', 130); both(X, Y, 10, N, '#b9b2a4', 210);
    } else if (style === 'izba') { // log wall with carved window frames
      for (let k = 0; k < 10; k++) { const q = a.createLinearGradient(0, Y + k * 19.2, 0, Y + k * 19.2 + 19.2); q.addColorStop(0, 'rgba(0,0,0,.42)'); q.addColorStop(0.3, 'rgba(255,240,215,.14)'); q.addColorStop(1, 'rgba(0,0,0,.3)'); a.fillStyle = q; a.fillRect(X, Y + k * 19.2, N, 19.2); h.fillStyle = '#555'; h.fillRect(X, Y + k * 19.2, N, 3); }
      const trim = ['#f1f0e8', '#3f7fb0', '#f1f0e8', '#2f8a78'][seed % 4]; both(X + 34, Y + 44, 124, 100, trim, 215); both(X + 26, Y + 30, 140, 16, trim, 235); a.beginPath(); a.fillStyle = trim; a.moveTo(X + 40, Y + 31); a.lineTo(X + 96, Y + 10); a.lineTo(X + 152, Y + 31); a.fill(); both(X + 40, Y + 144, 112, 10, trim, 225);
      a.fillStyle = 'rgba(0,0,0,.18)'; for (const q of [44, 134]) for (let k = 0; k < 3; k++) { a.beginPath(); a.arc(X + q + 7, Y + 64 + k * 30, 5, 0, 7); a.fill(); } pane(X + 62, Y + 56, 68, 82, 0.6, '#f7f6f0', 2);
    } else if (style === 'garage') {
      both(X, Y, N, N, color, 128); for (let k = 0; k < 12; k++) { h.fillStyle = '#5c5c5c'; h.fillRect(X + k * 16, Y, 3, N); a.fillStyle = 'rgba(0,0,0,.12)'; a.fillRect(X + k * 16, Y, 3, N); } if (x % 2 === 0) { both(X + 24, Y + 40, 144, N - 40, r() < 0.5 ? '#5b6a72' : '#7a4a3a', 100); both(X + 94, Y + 40, 4, N - 40, '#2a2d30', 60); }
    } else { // tower: modern housing
      both(X, Y, N, N, (x + seed) % 3 === 0 ? '#e9e6df' : color, 128); if (x % 2) { both(X + 20, Y + 10, 152, 170, '#3b444c', 80); pane(X + 26, Y + 16, 140, 158, 0.6, '#4b545c', 4); } else pane(X + 36, Y + 24, 120, 130, 0.6, '#4b545c', 2); both(X, Y + N - 6, N, 6, '#8d9296', 150);
    }
  }
  if (style !== 'panel' && style !== 'glass') dirt(0.035);
  return { ca, ce, ch, S };
}

const cache = new Map<string, THREE.MeshStandardMaterial>();
export function facade(style: FacadeStyle, color: string): THREE.MeshStandardMaterial {
  const key = style + color, hit = cache.get(key);
  if (hit) return hit;
  const { ca, ce, ch, S } = draw(style, color, hashStr(key) % 100000);
  // Normals from the height canvas.
  const src = ch.getContext('2d')!.getImageData(0, 0, S, S).data, [cn, gn] = canvas(S, S), out = gn.createImageData(S, S), H = (x: number, y: number) => src[(((y + S) % S) * S + ((x + S) % S)) * 4];
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) { const dx = (H(x - 1, y) - H(x + 1, y)) / 90, dy = (H(x, y + 1) - H(x, y - 1)) / 90, l = 1 / Math.hypot(dx, dy, 1); out.data[i] = (dx * l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy * l * 0.5 + 0.5) * 255; out.data[i + 2] = (l * 0.5 + 0.5) * 255; out.data[i + 3] = 255; }
  gn.putImageData(out, 0, 0);
  const plain = (c: HTMLCanvasElement) => { const t = canvasTexture(c, true); t.colorSpace = THREE.NoColorSpace; return t; };
  const m = new THREE.MeshStandardMaterial({ map: canvasTexture(ca, true), normalMap: plain(cn), roughness: 0.84, vertexColors: true });
  m.userData.tile = CELL * 4; windows(m, plain(ce), COURSE[style]); cache.set(key, m);
  return m;
}

/** Shop front strip, 12.8 m per repeat: a glazed frame and, a step behind it, the goods. */
let shop: THREE.MeshStandardMaterial | null = null;
const shopUniforms = { uShop: { value: 1 } };
export function setShopGlow(k: number) { shopUniforms.uShop.value = k; }
export function shopFront(): THREE.MeshStandardMaterial {
  if (shop) return shop;
  const W = 1024, H = 320, r = rng(808), [ca, a] = canvas(W, H), [cm, m] = canvas(W, H), [cg, g] = canvas(W, H);
  a.fillStyle = '#3a3e42'; a.fillRect(0, 0, W, H); m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
  const hole = (x: number, y: number, w: number, h: number) => { a.fillStyle = '#0c1014'; a.fillRect(x, y, w, h); m.fillStyle = '#fff'; m.fillRect(x, y, w, h); };
  for (let i = 0; i < 4; i++) { const x = i * 256; if (i === 1) { hole(x + 14, 30, 58, 262); hole(x + 184, 30, 58, 262); a.fillStyle = '#6b7075'; a.fillRect(x + 80, 24, 96, 296); hole(x + 88, 34, 36, 264); hole(x + 132, 34, 36, 264); a.fillStyle = '#c9cdd0'; a.fillRect(x + 120, 150, 3, 60); a.fillRect(x + 133, 150, 3, 60); } else { hole(x + 14, 30, 110, 262); hole(x + 132, 30, 110, 262); } }
  // Goods: groceries, a chemist's, clothes, a cafe.
  const bg = (i: number, c0: string, c1: string) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(i * 256, 0, 256, H); };
  bg(0, '#fff4dc', '#b98a52'); for (let y = 92; y < 320; y += 38) { g.fillStyle = '#7b6248'; g.fillRect(0, y, 256, 5); for (let x = 4; x < 250; ) { const w = 7 + r() * 13, h = 16 + r() * 15; g.fillStyle = `hsl(${r() < 0.6 ? r() * 60 : r() * 360},${18 + r() * 38}%,${38 + r() * 34}%)`; g.fillRect(x, y - h, w, h); x += w + 1.5; } }
  bg(1, '#fff0d2', '#c79458'); g.fillStyle = '#8b6d4e'; g.fillRect(270, 200, 90, 120); g.fillStyle = '#4b3a30'; g.beginPath(); g.arc(315, 150, 13, 0, 7); g.fill(); g.fillRect(300, 163, 30, 44);
  bg(2, '#ffffff', '#b9cbd6'); for (const [x, c] of [[540, '#8d3540'], [596, '#2f4a6b'], [660, '#c9a24e'], [720, '#3c3f45']] as const) { g.fillStyle = '#e9dcc9'; g.beginPath(); g.arc(x, 112, 10, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x - 9, 126); g.lineTo(x + 9, 126); g.lineTo(x + 21, 150); g.lineTo(x + 17, 240); g.lineTo(x - 17, 240); g.lineTo(x - 21, 150); g.fill(); g.fillRect(x - 10, 240, 7, 56); g.fillRect(x + 3, 240, 7, 56); } g.strokeStyle = '#9aa6ae'; g.lineWidth = 4; g.strokeRect(520, 60, 236, 1);
  bg(3, '#ffd9a0', '#8a5230'); for (let i = 0; i < 4; i++) { const x = 800 + i * 62; g.fillStyle = '#ffedc4'; g.beginPath(); g.arc(x, 74, 11, 0, 7); g.fill(); g.fillStyle = '#2e2119'; g.fillRect(x - 1, 0, 2, 64); g.beginPath(); g.arc(x + 10, 176, 11, 0, 7); g.fill(); g.fillRect(x - 4, 188, 28, 60); g.fillStyle = '#5b3a24'; g.fillRect(x - 22, 246, 52, 8); g.fillRect(x + 2, 254, 5, 66); }
  const goods = canvasTexture(cg, true), mask = canvasTexture(cm, true); mask.colorSpace = THREE.NoColorSpace;
  shop = new THREE.MeshStandardMaterial({ map: canvasTexture(ca, true), roughness: 0.45, metalness: 0.1, vertexColors: true }); shop.userData.tile = 1; const mat = shop;
  mat.onBeforeCompile = (s) => {
    addLampLight(s); Object.assign(s.uniforms, shopUniforms, { uPane: { value: mask }, uGoods: { value: goods } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFp, vFn;').replace('#include <project_vertex>', '#include <project_vertex>\nvFp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vFn = mat3( modelMatrix ) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFp, vFn; uniform sampler2D uPane, uGoods; uniform float uShop; float gGlass;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ngGlass = texture2D( uPane, vMapUv ).r;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.06, gGlass );')
      .replace('#include <emissivemap_fragment>', `{ vec3 N = normalize( vFn ), T = vec3( N.z, 0.0, - N.x ), V = normalize( vFp - cameraPosition ); vec2 o = vec2( dot( V, T ) / 12.8, V.y / 3.0 ) / max( - dot( V, N ), 0.22 );
vec3 back = texture2D( uGoods, vec2( vMapUv.x + o.x * 1.5, clamp( vMapUv.y + o.y * 1.5, 0.02, 0.98 ) ) ).rgb, fore = texture2D( uGoods, vec2( vMapUv.x + 0.13 + o.x * 0.5, clamp( vMapUv.y * 1.6 + 0.02 + o.y * 0.5, 0.02, 0.98 ) ) ).rgb; float low = 1.0 - smoothstep( 0.26, 0.3, vMapUv.y + o.y * 0.5 );
totalEmissiveRadiance += mix( back, fore * 0.7, low * 0.85 ) * gGlass * uShop; }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColorBlended = mix( material.specularColorBlended, vec3( 0.08 ), gGlass );');
  };
  mat.customProgramCacheKey = () => 'shop'; return mat;
}
