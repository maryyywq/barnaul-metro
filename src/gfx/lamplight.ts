/** Light of street lamps and windows: painted once on a map of the quarter, it falls on everything that stands near the ground. */
import * as THREE from 'three';

/** Corner and size of the painted maps of a quarter, m. */
export const QUARTER = { x: -192, z: -300, w: 384, h: 448 };
const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
export const lampUniforms = { uLampTex: { value: black as THREE.Texture }, uLampK: { value: 0 } };
export function setLampMap(t: THREE.Texture | null, k: number) { lampUniforms.uLampTex.value = t ?? black; lampUniforms.uLampK.value = t ? k : 0; }

const GLSL = `uniform sampler2D uLampTex; uniform float uLampK;
vec3 lampLight( vec3 vp, vec3 nv ) {
  if ( uLampK <= 0.0 ) return vec3( 0.0 );
  vec3 w = ( vec4( - vp, 0.0 ) * viewMatrix ).xyz + cameraPosition; float h = w.y - 16.4; if ( h < -0.4 ) return vec3( 0.0 );
  vec4 c = texture2D( uLampTex, ( w.xz - vec2( ${QUARTER.x.toFixed(1)}, ${QUARTER.z.toFixed(1)} ) ) / vec2( ${QUARTER.w.toFixed(1)}, ${QUARTER.h.toFixed(1)} ) ); float up = ( vec4( nv, 0.0 ) * viewMatrix ).y;
  vec3 l = c.rgb * c.rgb * uLampK; l *= 1.12 / ( 1.0 + 0.27 * max( l.r, max( l.g, l.b ) ) ); // snow right under a lamp keeps its relief
  l *= ( 0.6 + 0.4 * up ) * ( 1.0 - smoothstep( 5.5, 10.0, h ) );
  if ( c.a > 0.02 ) l += vec3( 1.0, 0.74, 0.46 ) * c.a * uLampK * 0.55 * ( 1.0 - 0.85 * abs( up ) ) * exp( - max( h, 0.0 ) * mix( 0.2, 0.045, c.a ) ) * mix( 0.7 + 0.3 * cos( ( w.x + w.z ) * 1.7 ), 1.0, smoothstep( 0.0, 6.0, h ) );
  return l;
}`;
/** Add the lamps to a lit material; call it from onBeforeCompile. */
export function addLampLight(s: THREE.WebGLProgramParametersWithUniforms) {
  Object.assign(s.uniforms, lampUniforms);
  s.fragmentShader = s.fragmentShader.replace('void main() {', `${GLSL}\nvoid main() {`).replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += lampLight( vViewPosition, normal );');
}
