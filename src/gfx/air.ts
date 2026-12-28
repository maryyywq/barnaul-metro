/** Haze that takes the colour of the sky behind it, and a second, wide shadow map for the sun. Imported before any material is made. */
import * as THREE from 'three';

/** Shared by reference with every built-in material: direction to the sun in view space and the glow around it. */
export const air = { sun: new Float32Array([0, 1, 0]), glow: new Float32Array(3) };
const world = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), m = new THREE.Matrix3();
export function setAir(sun: [number, number, number], glow: THREE.Color, k: number) { world.set(...sun).normalize(); air.glow.set([glow.r * k, glow.g * k, glow.b * k]); }
/** The sun moves with the view, so this runs once per frame. */
export function aimAir(cam: THREE.Camera) { v.copy(world).applyMatrix3(m.setFromMatrix4(cam.matrixWorldInverse)); air.sun.set([v.x, v.y, v.z]); }

const C = THREE.ShaderChunk;
if (!C.fog_fragment.includes('airSun')) {
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vFogP;');
  C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvFogP = mvPosition.xyz;');
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vFogP;\n\tuniform vec3 airSun;\n\tuniform vec3 airGlow;');
  // The distance is taken per pixel: between the far corners of a big polygon it is not linear.
  C.fog_fragment = C.fog_fragment.replace(/vFogDepth/g, 'length( vFogP )').replace('mix( gl_FragColor.rgb, fogColor, fogFactor )', 'mix( gl_FragColor.rgb, fogColor + airGlow * pow( max( dot( normalize( vFogP ), airSun ), 0.0 ), 5.0 ), fogFactor )');
  for (const k of ['physical', 'standard', 'basic', 'points', 'lambert', 'phong'] as const) Object.assign(THREE.ShaderLib[k].uniforms, { airSun: { value: air.sun }, airGlow: { value: air.glow } });
  // The first sun shadow follows the player; past its edge the second one covers the whole quarter.
  C.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
float sunShade() {
  vec4 c = vDirectionalShadowCoord[ 0 ]; vec2 e = abs( c.xy / c.w - 0.5 ); float far = smoothstep( 0.43, 0.49, max( e.x, e.y ) ), s = 1.0;
  if ( far < 1.0 ) { DirectionalLightShadow a = directionalLightShadows[ 0 ]; s = getShadow( directionalShadowMap[ 0 ], a.shadowMapSize, a.shadowIntensity, a.shadowBias, a.shadowRadius, vDirectionalShadowCoord[ 0 ] ); }
  if ( far > 0.0 ) { DirectionalLightShadow b = directionalLightShadows[ 1 ]; s = mix( s, getShadow( directionalShadowMap[ 1 ], b.shadowMapSize, b.shadowIntensity, b.shadowBias, b.shadowRadius, vDirectionalShadowCoord[ 1 ] ), far ); }
  return s;
}
#endif
`;
  C.lights_fragment_begin = C.lights_fragment_begin.replace(/\? getShadow\( directionalShadowMap\[ i \][^;]*vDirectionalShadowCoord\[ i \] \) : 1\.0;/, `? ( UNROLLED_LOOP_INDEX == 0 ? sunShade() : 1.0 ) : 1.0;`);
}
