/** Ice town: a slide with towers, arches and lights frozen into the blocks. */
import * as THREE from 'three';
import { archPts, type P2 } from '../gfx/Builder';
import { M } from '../gfx/materials';
import { addLampLight } from '../gfx/lamplight';
import { BLUE, COLD, WARM, WHITE } from '../gfx/festoon';
import { GROUND as G } from '../world/layout';
import type { StreetCtx } from './Street';
import { PI2 } from './pieces';
import { festive } from './festive';

type V3 = [number, number, number];
/** The slide of a place: where people sit down and the way to the end of the run. */
export interface Slide { top: P2; path: V3[]; /** On the steep part nobody can stand. */ steep(x: number, z: number): boolean }

let block: THREE.MeshStandardMaterial | null = null;
/** Blocks sawn out of the Ob: cloudy, with white joints; at night the lamps frozen inside slowly change their colour. */
export function ice(): THREE.MeshStandardMaterial {
  if (block) return block; const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, envMapIntensity: 1.35, vertexColors: true }); m.userData.tile = 1;
  m.onBeforeCompile = (s) => {
    addLampLight(s); Object.assign(s.uniforms, { uOn: festive.on, uIceT: festive.t });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIp, vIn;').replace('#include <project_vertex>', '#include <project_vertex>\nvIp = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz; vIn = normalize( mat3( modelMatrix ) * objectNormal );');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vIp, vIn; uniform float uOn, uIceT;
float iceH( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
float iceN( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( iceH( i ), iceH( i + vec3( 1, 0, 0 ) ), f.x ), mix( iceH( i + vec3( 0, 1, 0 ) ), iceH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( iceH( i + vec3( 0, 0, 1 ) ), iceH( i + vec3( 1, 0, 1 ) ), f.x ), mix( iceH( i + vec3( 0, 1, 1 ) ), iceH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
float iceK, iceY;`).replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 an = abs( vIn ), p = vIp - vec3( 0.0, 16.4, 0.0 ); vec2 q = an.y > 0.7 ? p.xz : an.x > an.z ? p.zy : p.xy, sz = vec2( 0.86, 0.43 ); float row = floor( q.y / sz.y ), col = floor( q.x / sz.x + 0.5 * mod( row, 2.0 ) );
  vec2 e = vec2( fract( q.x / sz.x + 0.5 * mod( row, 2.0 ) ), fract( q.y / sz.y ) ) * sz, d = min( e, sz - e ); float seam = 1.0 - smoothstep( 0.006, 0.026, min( d.x, d.y ) + ( iceN( p * 9.0 ) - 0.5 ) * 0.014 );
  float fog = iceN( p * vec3( 1.9, 2.6, 1.9 ) ) * 0.6 + iceN( p * 6.1 + 7.0 ) * 0.4, crack = ( 1.0 - smoothstep( 0.0, 0.035, abs( iceN( p * 2.7 + 19.0 ) - 0.5 ) ) ) * smoothstep( 0.45, 0.7, iceN( p * 0.9 + 3.0 ) ); iceY = 1.0 - 0.3 * iceH( vec3( row, col, 5.0 ) );
  iceK = clamp( smoothstep( 0.3, 0.85, fog ) * 0.55 + seam * 0.75 + crack * 0.35 + 0.3 * step( 0.7, vIn.y ), 0.0, 1.0 ); diffuseColor.rgb *= mix( vec3( 0.27, 0.47, 0.57 ) * iceY, vec3( 0.80, 0.89, 0.94 ), iceK ); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( 0.08, 0.7, iceK );')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float w = 0.5 + 0.5 * sin( vIp.x * 0.55 + vIp.z * 0.4 + uIceT * 0.5 ), deep = 0.45 + 0.55 * iceN( vIp * 0.8 + 31.0 ); vec3 led = mix( vec3( 0.03, 0.2, 0.95 ), mix( vec3( 0.0, 0.62, 0.78 ), vec3( 0.42, 0.12, 0.9 ), smoothstep( 0.35, 0.75, sin( uIceT * 0.13 ) * 0.5 + 0.5 ) ), w );
  totalEmissiveRadiance += led * deep * ( 0.35 + 0.65 * iceK ) * iceY * uOn * 0.62 + vec3( 0.02, 0.045, 0.06 ) * ( 1.0 - uOn ); }`);
  };
  m.customProgramCacheKey = () => 'ice'; return (block = m);
}

/** Light of the ice on the snow around it. */
const glow = (c: StreetCtx, x: number, z: number, R: number, k = 0.34) => c.ground.lamp(x, z, R, k, [0.3, 0.55, 1]);

/** Gate of ice in the plane across z, with a string of lights along the edge. */
export function iceArch(c: StreetCtx, x: number, z: number, w = 3, h = 3.8) {
  const { b, bulbs } = c, o = w / 2 + 0.7, y1 = h - w / 2, out = archPts(-o, o, y1, h + 0.8, 14), inn = archPts(-w / 2, w / 2, y1, h, 14), edge: P2[] = [[-w / 2, 0], ...inn, [w / 2, 0]];
  b.shape(ice(), [[-o, 0], ...out, [o, 0], [w / 2, 0], ...[...inn].reverse(), [-w / 2, 0]], 0.7, x, G, z); for (const d of [-0.03, 0.73]) for (let i = 1; i < edge.length; i++) bulbs.line([x + edge[i - 1][0] * 1.03, G + edge[i - 1][1] + 0.03, z + d], [x + edge[i][0] * 1.03, G + edge[i][1] + 0.03, z + d], 0.13, i % 3 ? COLD : WHITE, i % 3 ? -1 : 0.4);
  for (const s of [-1, 1]) c.solid(x + s * (w / 2 + 0.35) - 0.36, z - 0.05, x + s * (w / 2 + 0.35) + 0.36, z + 0.75, 3); c.halo(x, G + h * 0.55, z + 0.35, 0x3f78ff, h * 2.2); glow(c, x, z + 0.35, h * 1.5);
}

const H = 2.4, STAIRS = 3.4, DECK = 2.6, FOOT = 9.6, END = 19;
/** Slide that runs from (x, z) along x in the direction s: wooden stairs, a deck between two towers and a long run of ice. */
export function iceSlide(c: StreetCtx, x: number, z: number, s: 1 | -1): Slide {
  const { b, bulbs } = c, m = ice(), wood = M('wood', 0x9c7a52, { rough: 0.85, snow: 0.55 }), beam = M('wood', 0x7f6040, { rough: 0.85, snow: 0.8 }), snow = M('snow', 0xf1f5f9, { rough: 0.95 }), run = M(null, 0x93c3da, { rough: 0.07, env: 1.5 }), X = (u: number) => x + s * u;
  const box = (u0: number, v0: number, u1: number, v1: number, h: number) => c.solid(Math.min(X(u0), X(u1)), z + v0, Math.max(X(u0), X(u1)), z + v1, h), wallTop = (u: number) => (u < FOOT ? H + 0.55 - ((u - DECK) / (FOOT - DECK)) * (H + 0.55 - 0.78) : 0.78 - ((u - FOOT) / (END - FOOT)) * 0.5), bed = (u: number) => (u < FOOT ? H - ((u - DECK) / (FOOT - DECK)) * (H - 0.3) : 0.3 - ((u - FOOT) / (END - FOOT)) * 0.27);
  b.at(x, G, z, s > 0 ? 0 : Math.PI, () => {
    // Deck and its walls with battlements.
    b.box(m, DECK / 2, H / 2 - 0.05, 0, DECK, H - 0.1, 3.3, { bevel: 0.03 }); b.box(snow, DECK / 2, H - 0.045, 0, DECK, 0.09, 2.6); for (const v of [-1, 1]) { b.box(m, DECK / 2, H + 0.35, v * 1.47, DECK, 0.72, 0.36, { bevel: 0.03 }); for (const u of [0.72, 1.36, 2.0]) b.box(m, u, H + 0.86, v * 1.47, 0.36, 0.34, 0.36, { bevel: 0.03 }); }
    // Round towers at the back, a gate over the start of the run.
    for (const v of [-1.75, 1.75]) { b.lathe(m, 0.05, 0, v, [[0.66, 0], [0.62, 0.3], [0.56, 3.5], [0.7, 3.62], [0.7, 4.0], [0, 4.0]], 18); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; b.box(m, 0.05 + Math.cos(a) * 0.58, 4.14, v + Math.sin(a) * 0.58, 0.22, 0.3, 0.22, { ry: -a, bevel: 0.02 }); } b.tube(M('metal', 0xb9c0c6, { rough: 0.4, metal: 0.8 }), [0.05, 3.9, v], [0.05, 5.5, v], 0.02, 6); b.quad(M('fabric', v < 0 ? 0xd8362c : 0x2c62b0, { rough: 0.8, double: true }), [0.05, 4.95, v], [0.62, 4.98, v + 0.14], [0.6, 5.42, v + 0.1], [0.05, 5.46, v], 'unit'); }
    const o = 1.42, out = archPts(-o, o, 1.35, 2.75, 14), inn = archPts(-0.92, 0.92, 1.35, 2.25, 14); b.shape(m, [[-o, -0.3], ...out, [o, -0.3], [0.92, -0.3], ...[...inn].reverse(), [-0.92, -0.3]], 0.42, DECK - 0.42, H, 0, { ry: PI2 });
    // The run: body, bed and side walls in one line down to the snow.
    const side: P2[] = [[DECK, 0], [END, 0], [END, wallTop(END)], [FOOT, wallTop(FOOT)], [DECK, wallTop(DECK)]]; for (const v of [-1.22, 0.86]) b.shape(m, side, 0.36, 0, 0, v, { bevel: 0.02 }); b.shape(m, [[DECK, 0], [END, 0], [END, bed(END)], [FOOT, bed(FOOT)], [DECK, bed(DECK)]], 1.72, 0, 0, -0.86);
    for (const [u0, u1] of [[DECK, FOOT], [FOOT, END]]) b.quad(run, [u0, bed(u0) + 0.012, 0.86], [u1, bed(u1) + 0.012, 0.86], [u1, bed(u1) + 0.012, -0.86], [u0, bed(u0) + 0.012, -0.86]);
    b.lathe(snow, END + 1.6, -0.04, 0, [[2.1, 0], [1.6, 0.1], [0.9, 0.16], [0, 0.18]], 18);
    // Wooden stairs with rails.
    const n = 12, t = STAIRS / n; for (let i = 0; i < n; i++) b.box(wood, -STAIRS + (i + 0.5) * t, ((i + 1) * H) / n - 0.025, 0, t + 0.04, 0.05, 1.5); for (const v of [-0.82, 0.82]) { b.tube(beam, [-STAIRS - 0.1, 0.02, v], [0, H - 0.12, v], 0.07, 6); for (const u of [-STAIRS + 0.1, -STAIRS / 2, -0.1]) b.box(beam, u, ((u + STAIRS) / STAIRS) * H + 0.48, v, 0.08, 1.0, 0.08); b.tube(wood, [-STAIRS - 0.05, 0.98, v], [0, H + 0.98, v], 0.04, 6); b.tube(wood, [-STAIRS - 0.05, 0.55, v], [0, H + 0.55, v], 0.03, 6); }
    for (const [u, k] of [[-1.6, 1.3], [-0.8, 2]]) for (const v of [-0.7, 0.7]) b.box(beam, u, k / 2, v, 0.1, k, 0.1);
  });
  // Lights along the walls, round the gate and the tops of the towers.
  const P = (u: number, y: number, v: number): V3 => [X(u), G + y, z + s * v]; for (const v of [-1.04, 1.04]) { bulbs.line(P(DECK, wallTop(DECK) + 0.05, v), P(FOOT, wallTop(FOOT) + 0.05, v), 0.16, COLD, -1, 1.1); bulbs.line(P(FOOT, wallTop(FOOT) + 0.05, v), P(END, wallTop(END) + 0.05, v), 0.16, BLUE, -1, 1.1); }
  const g = archPts(-0.95, 0.95, 1.35, 2.3, 12); for (let i = 1; i < g.length; i++) bulbs.line(P(DECK + 0.03, H + g[i - 1][1], g[i - 1][0]), P(DECK + 0.03, H + g[i][1], g[i][0]), 0.1, WARM, i % 3 ? -1 : 0.3); for (const v of [-1.75, 1.75]) for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; bulbs.add(X(0.05 + Math.cos(a) * 0.73), G + 3.66, z + s * v + Math.sin(a) * 0.73, i % 2 ? WARM : WHITE, i % 2 ? -1 : 0.6); }
  c.halo(X(1.3), G + 2, z, 0x3f6dff, 9); c.halo(X(7), G + 1, z, 0x3f8dff, 8); for (const u of [0, 5, 10, 15]) glow(c, X(u), z, 6.5, 0.26);
  // To walk on: stairs, deck, the run; walls keep people inside.
  const w = c.world, floor = (u0: number, u1: number, v: number, y0: number, y1: number, tread?: number) => { const a = X(u0), e = X(u1); w.floor(Math.min(a, e), z - v, Math.max(a, e), z + v, G + (s > 0 ? y0 : y1), { y1: G + (s > 0 ? y1 : y0), axis: 'x', surface: tread ? 'stone' : 'snow', ...(tread ? { tread } : {}) }); };
  floor(-STAIRS, 0, 0.8, 0, H, STAIRS / 12); floor(0, DECK, 1.3, H, H); floor(DECK, FOOT, 0.86, H, 0.3); floor(FOOT, END, 0.86, 0.3, 0);
  for (const v of [-1, 1]) { box(-STAIRS, v * 0.82 - 0.05, 0, v * 0.82 + 0.05, H + 1); box(0, v * 1.47 - 0.18, DECK, v * 1.47 + 0.18, H + 1); for (let u = DECK; u < END - 0.1; u += 1.1) box(u, v * 1.04 - 0.18, Math.min(END, u + 1.1), v * 1.04 + 0.18, wallTop(u)); box(-0.6, v * 1.75 - 0.6, 0.7, v * 1.75 + 0.6, 4); } box(0, -1.65, DECK, 1.65, H - 0.4); box(DECK, -0.86, DECK + 3.2, 0.86, 1);
  c.ground.rect(Math.min(X(-7), X(END + 4)), z - 4, Math.max(X(-7), X(END + 4)), z + 4, [0, 0.9, 0.04]); c.claim(Math.min(X(-5), X(END + 3)), z - 4, Math.max(X(-5), X(END + 3)), z + 4);
  return { top: [X(1.4), z], steep: (px, pz) => { const u = s * (px - x); return u > DECK + 0.12 && u < FOOT - 0.5 && Math.abs(pz - z) < 0.86; }, path: [[X(1.6), G + H, z], [X(DECK), G + H, z], [X(DECK + 0.6), G + bed(DECK + 0.6) + 0.05, z], [X(FOOT - 0.7), G + bed(FOOT - 0.7) + 0.05, z], [X(FOOT + 0.8), G + bed(FOOT + 0.8), z], [X(END), G + bed(END), z], [X(END + 2.6), G, z]] };
}
