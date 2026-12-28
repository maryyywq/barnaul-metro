/** Fixed set of lights: only parameters change, so shaders never recompile. */
import * as THREE from 'three';
import { lerp } from '../core/math';
import { GROUND } from '../world/layout';
import { aimAir, setAir } from './air';

// The number of lights never changes, so most places have some that are switched off. Skip their work in the shader:
// area lights and shadow lookups cost a lot per pixel even at zero brightness.
const lit = (c: string) => `${c}.r + ${c}.g + ${c}.b > 0.0`, KEY = 'lights_fragment_begin';
if (!THREE.ShaderChunk[KEY].includes('LightRig')) THREE.ShaderChunk[KEY] = '// LightRig\n' + THREE.ShaderChunk[KEY]
  .replace(/getDirectionalLightInfo\( directionalLight, directLight \);/g, (s) => `${s}\n\t\tdirectLight.visible = ${lit('directLight.color')};`)
  .replace(/RE_Direct\( directLight,/g, 'if ( directLight.visible ) RE_Direct( directLight,')
  .replace(/RE_Direct_RectArea\( rectAreaLight,/g, `if ( ${lit('rectAreaLight.color')} ) RE_Direct_RectArea( rectAreaLight,`);

export interface RectSpec { x: number; y: number; z: number; w: number; l: number; color: number; k: number }
export interface PointSpec { x: number; y: number; z: number; color: number; k: number; dist: number }
export interface Rig {
  sky: number; ground: number; hemi: number;
  sun: number; sunColor: number; sunDir: [number, number, number];
  rects: [RectSpec, RectSpec];
  points: [PointSpec, PointSpec];
  fog: number; fogD: number;
  env: number; exposure: number; bloom: number; ao: number;
  /** Glow of the haze around the sun: colour and strength. */
  glow?: [number, number];
}

export const noRect = (): RectSpec => ({ x: 0, y: -50, z: 0, w: 1, l: 1, color: 0xffffff, k: 0 });
export const noPoint = (): PointSpec => ({ x: 0, y: -50, z: 0, color: 0xffffff, k: 0, dist: 10 });

const ca = new THREE.Color(), cb = new THREE.Color(), cg = new THREE.Color();
/** Things on this layer are drawn only into the wide shadow map. */
export const FAR_ONLY = 5;
/** Half the width of the near shadow and of the wide one, m, and the middle of the quarter. */
const HALF = 46, WIDE = 215, MID = new THREE.Vector3(0, GROUND, -80);
const mixHex = (out: THREE.Color, a: number, b: number, t: number) => out.copy(ca.setHex(a).lerp(cb.setHex(b), t));

export class LightRig {
  hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
  sun = new THREE.DirectionalLight(0xffffff, 0);
  /** Gives no light: its wide map, redrawn only when something changes, holds the shadows beyond the near one. */
  far = new THREE.DirectionalLight(0xffffff, 0);
  private from = new THREE.Vector3(); private side = new THREE.Vector3(); private up = new THREE.Vector3(); private low = -1;
  rects = [new THREE.RectAreaLight(0xffffff, 0, 1, 1), new THREE.RectAreaLight(0xffffff, 0, 1, 1)];
  points = [new THREE.PointLight(0xffffff, 0, 10, 2), new THREE.PointLight(0xffffff, 0, 10, 2)];
  exposure = 1; bloom = 0.1; ao = 1;

  constructor(private scene: THREE.Scene, shadow: number) {
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadow, shadow);
    this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.05;
    this.far.castShadow = true; this.far.shadow.autoUpdate = false; this.far.shadow.mapSize.setScalar(shadow);
    this.far.shadow.bias = -0.0012; this.far.shadow.normalBias = 0.35; this.far.shadow.camera.layers.set(0); this.far.shadow.camera.layers.enable(FAR_ONLY);
    for (const r of this.rects) r.rotation.x = -Math.PI / 2;
    scene.fog = new THREE.FogExp2(0x000000, 0.001);
    scene.add(this.hemi, this.sun, this.sun.target, this.far, this.far.target, ...this.rects, ...this.points);
  }

  apply(a: Rig, b: Rig, t: number, focus: THREE.Vector3) {
    mixHex(this.hemi.color, a.sky, b.sky, t);
    mixHex(this.hemi.groundColor, a.ground, b.ground, t);
    this.hemi.intensity = lerp(a.hemi, b.hemi, t);
    mixHex(this.sun.color, a.sunColor, b.sunColor, t);
    this.sun.intensity = lerp(a.sun, b.sun, t);
    const d = t < 0.5 ? a.sunDir : b.sunDir;
    this.aim(d, focus);
    const air = (t < 0.5 ? a : b).glow; setAir(d, cg.setHex(air?.[0] ?? 0), (air?.[1] ?? 0) * (t < 0.5 ? 1 - t * 2 : t * 2 - 1));
    const near = t < 0.5 ? a : b, k = t < 0.5 ? 1 - t * 2 : t * 2 - 1;
    this.rects.forEach((r, i) => {
      const s = near.rects[i];
      r.position.set(s.x, s.y, s.z); r.width = s.w; r.height = s.l; r.color.setHex(s.color);
      r.intensity = s.k * k;
    });
    this.points.forEach((p, i) => {
      const s = near.points[i];
      p.position.set(s.x, s.y, s.z); p.color.setHex(s.color); p.distance = s.dist; p.intensity = s.k * k;
    });
    const f = this.scene.fog as THREE.FogExp2;
    mixHex(f.color, a.fog, b.fog, t);
    f.density = lerp(a.fogD, b.fogD, t);
    this.scene.environmentIntensity = lerp(a.env, b.env, t);
    this.exposure = lerp(a.exposure, b.exposure, t);
    this.bloom = lerp(a.bloom, b.bloom, t);
    this.ao = lerp(a.ao, b.ao, t);
  }
  /** Point the sun and fit its shadow maps: a low sun needs little height and much length. */
  private aim(d: [number, number, number], focus: THREE.Vector3) {
    const f = this.from.set(...d).normalize(), low = f.y, side = this.side.set(f.z, 0, -f.x).normalize(), up = this.up.crossVectors(f, side), c = this.sun.shadow.camera, w = this.far.shadow.camera;
    if (Math.abs(low - this.low) > 1e-4) {
      this.low = low; const k = Math.sqrt(1 - low * low);
      c.left = -HALF; c.right = HALF; c.bottom = -HALF * low - 3; c.top = HALF * low + 26 * k; c.near = 1; c.far = 420; c.updateProjectionMatrix();
      w.left = -WIDE; w.right = WIDE; w.bottom = -WIDE * low - 6; w.top = WIDE * low + 46 * k; w.near = 1; w.far = 1100; w.updateProjectionMatrix(); this.refresh();
    }
    // Move in whole texels of the map, or shadows shimmer while walking.
    const n = this.sun.shadow.mapSize.x, tx = (HALF * 2) / n, ty = (c.top - c.bottom) / n, t = this.sun.target.position, u = focus.dot(side), v = focus.dot(up);
    t.copy(focus).addScaledVector(side, Math.round(u / tx) * tx - u).addScaledVector(up, Math.round(v / ty) * ty - v);
    this.sun.position.copy(t).addScaledVector(f, 260); this.sun.target.updateMatrixWorld();
    if (this.far.position.distanceToSquared(this.up.copy(MID).addScaledVector(f, 600)) > 0.01) { this.far.position.copy(this.up); this.far.target.position.copy(MID); this.far.target.updateMatrixWorld(); this.refresh(); }
  }
  /** Draw the wide shadow map again: another station, hour or quality. */
  refresh() { this.far.shadow.needsUpdate = true; }
  get stale() { return this.far.shadow.needsUpdate; }
  resize(n: number) { for (const l of [this.sun, this.far]) { l.shadow.mapSize.setScalar(n); l.shadow.map?.depthTexture?.dispose(); l.shadow.map?.dispose(); l.shadow.map = null; } this.refresh(); }
  /** The haze needs the sun as the camera sees it. */
  look(cam: THREE.Camera) { cam.updateMatrixWorld(); aimAir(cam); }

  /** Two lamps that move along with the camera on a slope. */
  follow(c: THREE.Vector3, k: number) {
    this.points.forEach((p, i) => { const e = i ? 1 : -1; p.position.set(0, c.y - 0.4 - e * 4.6, c.z + e * 8); p.color.setHex(0xfff0dc); p.distance = 22; p.intensity = lerp(p.intensity, 34, k); });
  }
}

/** What metal, glass and wet asphalt reflect outdoors: the sky of the hour over a snowy ground with dark houses at the edge. */
export function skyEnv(gl: THREE.WebGLRenderer, sky: THREE.Object3D, ground: THREE.ColorRepresentation, houses: THREE.ColorRepresentation): THREE.WebGLRenderTarget {
  const s = new THREE.Scene(), p = new THREE.PMREMGenerator(gl), home = sky.parent, at = sky.position.clone(), low = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 8, 0, 6.2832, 1.63, 1.52), new THREE.MeshBasicMaterial({ color: ground, side: THREE.BackSide })), rim = new THREE.Mesh(new THREE.CylinderGeometry(80, 80, 13, 36, 1, true), new THREE.MeshBasicMaterial({ color: houses, side: THREE.BackSide }));
  sky.position.set(0, 0, 0); s.add(sky, low, rim); const t = p.fromScene(s, 0, 0.1, 1000); p.dispose(); s.remove(sky); if (home) home.add(sky); sky.position.copy(at); for (const m of [low, rim]) { m.geometry.dispose(); m.material.dispose(); }
  return t;
}
/** Small room with light strips: the source of highlights on metal and glass. */
export function makeEnv(gl: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const add = (c: THREE.ColorRepresentation, k: number, x: number, y: number, z: number, a: number, b: number, d: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); s.add(m);
  };
  add(0x6d7175, 0.55, 0, 0, 0, 20, 9, 60);
  add(0x3a3835, 0.6, 0, -4.4, 0, 19, 0.1, 58);
  for (const x of [-4.5, 0, 4.5]) add(0xfff1dc, 7, x, 4.2, 0, 0.8, 0.1, 54);
  for (let z = -24; z <= 24; z += 8) { add(0x2b2c2e, 0.6, -9.5, 0, z, 0.5, 8, 2); add(0x2b2c2e, 0.6, 9.5, 0, z, 0.5, 8, 2); }
  const p = new THREE.PMREMGenerator(gl);
  const t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}
