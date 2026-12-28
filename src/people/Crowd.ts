/** Draws the passengers. Bone matrices and colours sit in two textures, so a whole crowd is a few dozen draw calls. */
import type { Shaft } from '../world/layout';
import * as THREE from 'three';
import { glowTexture } from '../gfx/textures';
import { addLampLight } from '../gfx/lamplight';
import { pick, type Rng } from '../core/math';
import { BONES, Opt, loadCast, type Cast, type Model } from './Model';
import { Act, Rig, type Posed } from './Pose';
import { setCast } from './Figure';

const CAP = 224;
/** Palette columns: colours of the parts, then per-person numbers. */
const enum Col { Skin, Coat, Pants, Shoes, Hat, Accent, Hair, Trim, Hand, Dark, Shirt, Iris, Bag, State, Width = 16 }

export interface Person extends Posed {
  id: number; rig: Rig; alive: boolean; shadow: boolean;
  /** Bits of Opt that are worn right now; the phone follows the activity. */
  worn: number;
  lag: number;
}

const VERT = `
attribute vec4 aBone, aWeight, aTag; attribute vec3 aBlink, aTalk; attribute float iId;
uniform highp sampler2D uPose, uPal;
varying vec3 vCol; varying vec2 vCloth; flat varying vec2 vMat;
void person(out vec3 p, out vec3 n) {
  int id = int(iId + 0.5); vec4 st = texelFetch(uPal, ivec2(${Col.State}, id), 0);
  vec4 a = vec4(0.0), b = vec4(0.0), c = vec4(0.0); float sum = 0.0;
  for (int k = 0; k < 4; k++) {
    float w = aWeight[k]; if (w < 0.004) continue; sum += w; int x = int(aBone[k] + 0.5) * 3;
    a += texelFetch(uPose, ivec2(x, id), 0) * w; b += texelFetch(uPose, ivec2(x + 1, id), 0) * w; c += texelFetch(uPose, ivec2(x + 2, id), 0) * w;
  }
  // Rounded weights do not add up to one exactly, which would show far from the origin.
  a /= sum; b /= sum; c /= sum;
  vec4 q = vec4(position + aBlink * (127.0 / 8000.0) * st.y + aTalk * (127.0 / 5000.0) * st.z, 1.0);
  p = vec3(dot(a, q), dot(b, q), dot(c, q)); n = vec3(dot(a.xyz, normal), dot(b.xyz, normal), dot(c.xyz, normal));
  int opt = int(aTag.z + 0.5);
  // Pieces that are not worn collapse into a point.
  if (opt > 0 && ((int(st.x + 0.5) >> opt) & 1) == 0) p = vec3(0.0, -900.0, 0.0);
  vec4 col = texelFetch(uPal, ivec2(int(aTag.x + 0.5), id), 0);
  vCol = col.rgb; vCloth = uv; vMat = vec2(aTag.y, aTag.x == ${Col.Hand}.0 ? col.a : aTag.x == ${Col.Coat}.0 ? st.w : 0.0);
}`;

/** Fabric relief and colour by material id; keep the ids in step with tools/people/garments.py. */
const FRAG = `
uniform sampler2D uSkins; varying vec3 vCol; varying vec2 vCloth; flat varying vec2 vMat;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.0), f.x), f.y); }
int pMat; float pRough, pSkin; vec3 pGlow;
float seen(float size) { vec2 f = fwidth(vCloth); return 1.0 - smoothstep(size * 0.25, size * 0.7, max(f.x, f.y)); }
float soft(float x) { return sqrt(x * x + 0.012); }
/** Height of the cloth, metres. */
float relief(vec2 q) {
  if (pMat == 2) { float v = q.y / 0.078, s = abs(sin(3.14159 * v)); return 0.011 * pow(s, 0.45) + 0.0022 * vn(vec2(q.x * 46.0, floor(v) * 7.0 + q.y * 9.0)) * (1.0 - s * 0.6); }
  if (pMat == 3) return 0.0007 * vn(q * 420.0) * seen(0.0024) + 0.007 * soft(vn(q * vec2(6.0, 9.0) + q.yx * 3.0) - 0.5);
  if (pMat == 4) return 0.008 * soft(vn(q * vec2(8.0, 14.0) + q.yx * 5.0) - 0.5) + 0.0003 * sin((q.x + q.y) * 2600.0) * seen(0.0024);
  if (pMat == 5) return 0.0008 * vn(q * 34.0);
  if (pMat == 6) return 0.0016 * abs(sin(q.x * 3.14159 / 0.0085)) * seen(0.0085) + 0.0008 * sin(q.y * 6.28318 / 0.006) * seen(0.006);
  if (pMat == 7) return 0.006 * vn(q * vec2(260.0, 150.0)) * seen(0.0045) + 0.006 * vn(q * 60.0);
  if (pMat == 8) return 0.009 * soft(vn(q * vec2(7.0, 10.0) + q.yx * 3.0) - 0.5) + 0.0035 * vn(q * vec2(16.0, 25.0));
  return 0.0;
}
vec3 paint(vec3 c) {
  pMat = int(vMat.x + 0.5); pRough = 0.85; pSkin = 0.0; pGlow = vec3(0.0); vec2 q = vCloth;
  if (pMat == 0) { if (vMat.y > 0.5) { pRough = 0.7; return c; } pRough = 0.52; pSkin = 1.0; return texture2D(uSkins, q).rgb * c; }
  if (pMat == 1) {
    float r = length(q), i = smoothstep(0.42, 0.38, r); vec3 w = mix(vec3(0.62, 0.56, 0.53), vec3(0.5, 0.32, 0.28), smoothstep(0.5, 1.0, r));
    vec3 e = c * (0.55 + 0.9 * vn(vec2(atan(q.x, q.y) * 9.0, r * 9.0))) * mix(1.0, 0.25, smoothstep(0.3, 0.4, r)); e = mix(vec3(0.004), e, smoothstep(0.13, 0.17, r));
    pRough = 0.08; return mix(w, e, i) * mix(1.0, 0.42, smoothstep(0.1, 0.5, q.y));
  }
  bool front = abs(q.x) < 0.6 && vMat.y > 0.0; float ax = abs(q.x);
  if (pMat == 2) { float s = abs(sin(3.14159 * q.y / 0.078)); pRough = 0.42; c *= mix(0.62, 1.0, smoothstep(0.0, 0.35, s)); }
  else if (pMat == 3) { pRough = 0.95; c *= 0.86 + 0.28 * vn(q * 300.0) * seen(0.003) + 0.1 * vn(q * 60.0); }
  else if (pMat == 4) { pRough = 0.88; c *= 0.88 + 0.24 * vn(q * vec2(9.0, 5.0)); }
  else if (pMat == 5) { pRough = 0.45; c *= 0.93 + 0.14 * vn(q * 30.0); }
  else if (pMat == 6) { pRough = 0.95; c *= mix(1.0, 0.66 + 0.5 * abs(sin(q.x * 3.14159 / 0.0085)), seen(0.0085)); }
  else if (pMat == 7) { pRough = 1.0; c *= 0.6 + 0.8 * vn(q * vec2(300.0, 90.0)); }
  else if (pMat == 8) { pRough = 0.6; c *= 0.93 + 0.14 * vn(q * 24.0); }
  else if (pMat == 9) pRough = 0.3;
  else if (pMat == 10) { pRough = 0.2; vec2 g = floor(q * vec2(1.0, 7.0)); float row = h21(g + floor(vMat.y)); pGlow = mix(vec3(0.55, 0.62, 0.72), vec3(0.12, 0.3, 0.6) * (0.5 + row), step(0.12, fract(q.y * 7.0)) * step(0.1, q.x) * step(q.x, 0.35 + 0.55 * row)) * 1.3; return vec3(0.0); }
  else if (pMat == 11) return vec3(0.03, 0.008, 0.008);
  if (front) {
    // Opening of the coat: a zip or a row of buttons, pockets, and the shirt under a uniform.
    float k = vMat.y, d = smoothstep(0.0045, 0.002, ax);
    if (k < 1.5) c = mix(c, c * 0.25 + 0.02, d);
    else if (k < 2.5) { float b = length(vec2(q.x - 0.028, mod(q.y, 0.115) - 0.06)); c = mix(c, c * 0.3, smoothstep(0.0022, 0.0008, abs(q.x + 0.004)) * step(0.2, q.y)); c = mix(c, vec3(0.02), smoothstep(0.0125, 0.0105, b) * step(0.25, q.y)); float v = (0.25 - q.y) * 0.4, in_ = (0.2 - q.y) * 0.17; if (q.y < 0.25) { c *= 1.0 - 0.6 * smoothstep(0.006, 0.0, abs(ax - v)); c *= 1.0 - 0.45 * smoothstep(0.004, 0.0, abs(q.y - 0.09 - ax * 0.35)) * step(v * 0.55, ax) * step(ax, v); if (ax < in_) c *= 0.3; } }
    else { float v = (0.25 - q.y) * 0.34; if (ax < v) { c = vec3(0.72, 0.74, 0.77) * (0.9 + 0.1 * vn(q * 90.0)); if (ax < 0.016 + q.y * 0.05) c = vec3(0.34, 0.02, 0.03); } else { c *= 1.0 - 0.5 * smoothstep(0.004, 0.001, ax - v); float b = length(vec2(q.x - 0.012, mod(q.y, 0.1) - 0.05)); c = mix(c, vec3(0.5, 0.38, 0.12), smoothstep(0.009, 0.007, b) * step(0.25, q.y)); } }
    vec2 p = vec2(ax - 0.17 - (q.y - 0.47) * 0.25, q.y - 0.47); if (k < 2.9) c *= 1.0 - 0.55 * smoothstep(0.004, 0.0015, abs(p.x)) * step(abs(p.y), 0.075);
  }
  return c;
}`;

const BUMP = `
if (pMat > 1 && pMat < 9) {
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float h = relief(vCloth), hx = dFdx(h), hy = dFdy(h);
  float lim = 1.4 * max(length(dx), length(dy)); hx = clamp(hx, -lim, lim); hy = clamp(hy, -lim, lim);
  vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
}`;

// Everyday winter colours: mostly dark, a few bright ones.
const COATS = [0x15181d, 0x1c2430, 0x23282b, 0x2b2f33, 0x1a2436, 0x31362c, 0x3a2a22, 0x4a1d22, 0x223b34, 0x5b5248, 0x6e6a62, 0x2c3c52];
const BRIGHT = [0x7a3030, 0x4a6478, 0x9a804e, 0x7d8a82, 0xa9a49a, 0x86646e, 0x4f6a5e, 0xb8b4aa, 0x625670];
const PANTS = [0x14161a, 0x1a2230, 0x23303f, 0x2a2724, 0x101114, 0x2c3a4e];
const HATS = [0x17191d, 0x5c1e1e, 0xb8b2a6, 0x27394f, 0x3a3f44, 0x9a7a3c, 0x40513f, 0x6d5a4a];
const ACCENTS = [0x6e2c2c, 0xb3aa98, 0x3a4c60, 0x8a7246, 0x46604a, 0x5e3a56, 0x2a2d33, 0x9aa3a8];
const FURS = [0x2a1d14, 0x4a3524, 0x6d5136, 0x17120f, 0x8f7a60, 0x77716a], HAIRS = [0x1a120d, 0x2c1c12, 0x432a18, 0x5e3d22, 0x7d5a34, 0xa88756, 0x120e0c], GREY = [0x6f6c68, 0x86837e, 0x55524e, 0x98948e];
const BAGS = [0x17181b, 0x33241b, 0x4a2320, 0x22303f, 0x5a4a38, 0x2e3a2e, 0x6b2430], IRIS = [0x3d2614, 0x2a180d, 0x4a5a63, 0x5d7380, 0x4f5a3a, 0x31424f];
const BLUE = 0x1c2f52;

export class Crowd {
  readonly group = new THREE.Group();
  readonly people = new Set<Person>();
  /** Distance up to which people are drawn in full detail. */
  detail = 9;
  /** Beyond this distance the simplest figures do. */
  distant = 24;
  private cast!: Cast;
  private free = Array.from({ length: CAP }, (_, i) => CAP - 1 - i);
  private pose = new Float32Array(CAP * BONES * 12); private pal = new Float32Array(CAP * Col.Width * 4);
  private poseT = new THREE.DataTexture(this.pose, BONES * 3, CAP, THREE.RGBAFormat, THREE.FloatType);
  private palT = new THREE.DataTexture(this.pal, Col.Width, CAP, THREE.RGBAFormat, THREE.FloatType);
  private sets = new Map<Model, { near: Lot; hair: Lot | null; far: Lot; tiny: Lot }>();
  private shadows!: THREE.InstancedMesh;
  private usual: Model[] = [];

  /** Reads the baked people; call once before anybody is spawned. */
  async load(): Promise<void> {
    this.cast = await loadCast(); setCast(this.cast);
    const uniforms = { uPose: { value: this.poseT }, uPal: { value: this.palT }, uSkins: { value: this.cast.skins } };
    const body = new THREE.MeshStandardMaterial({ roughness: 1 }), hair = new THREE.MeshStandardMaterial({ roughness: 0.5, side: THREE.DoubleSide, alphaMap: null });
    for (const [m, isHair] of [[body, false], [hair, true]] as const) {
      m.onBeforeCompile = (s) => {
        addLampLight(s); Object.assign(s.uniforms, uniforms, { uHair: { value: this.cast.hair } });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
          .replace('#include <beginnormal_vertex>', 'vec3 pPos, objectNormal; person(pPos, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = pPos;');
        s.fragmentShader = isHair
          ? s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHair; varying vec3 vCol; varying vec2 vCloth; flat varying vec2 vMat;')
            .replace('#include <color_fragment>', 'vec4 hr = texture2D(uHair, vCloth); if (hr.a < 0.42) discard; diffuseColor.rgb = vCol * (0.25 + 2.3 * hr.r * hr.r);')
          : s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG)
            .replace('#include <color_fragment>', 'diffuseColor.rgb = paint(vCol);')
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pRough;')
            .replace('#include <normal_fragment_maps>', BUMP)
            // Skin lets a little red light through where it turns away from the lamp.
            .replace('#include <opaque_fragment>', 'if (pSkin > 0.5) { float rim = 1.0 - saturate(dot(normal, normalize(vViewPosition))); outgoingLight += diffuseColor.rgb * vec3(0.09, 0.03, 0.02) * (0.4 + rim); }\noutgoingLight += pGlow;\n#include <opaque_fragment>');
      };
      m.customProgramCacheKey = () => (isHair ? 'person-hair' : 'person');
    }
    for (const m of this.cast.models) {
      const lot = (ix: THREE.BufferAttribute, mat: THREE.Material) => { const l = new Lot(m, ix, mat); this.group.add(l.mesh); return l; };
      this.sets.set(m, { near: lot(m.near, body), hair: m.hair && lot(m.hair, hair), far: lot(m.far, body), tiny: lot(m.tiny, body) });
      if (!m.staff) this.usual.push(m);
    }
    const q = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(q, new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }), CAP);
    this.shadows.frustumCulled = false; this.shadows.matrixAutoUpdate = false; this.shadows.renderOrder = 2; this.shadows.layers.set(1);
    this.group.add(this.shadows);
  }

  spawn(r: Rng, staff?: 's-cashier' | 's-guard'): Person | null {
    const id = this.free.pop(); if (id === undefined) return null;
    const m = staff ? this.cast.models.find((q) => q.name === staff)! : pick(r, this.usual), c = new THREE.Color();
    const set = (k: Col, hex: number, vary = 0.04, a = 0) => { c.setHex(hex); if (vary) c.offsetHSL((r() - 0.5) * vary * 0.5, 0, (r() - 0.5) * vary * c.g * 6); this.pal.set([c.r, c.g, c.b, a], (id * Col.Width + k) * 4); };
    const bright = !m.male || m.age < 0.52 ? 0.42 : 0.12, coat = r() < bright ? pick(r, BRIGHT) : pick(r, COATS), glove = r() < 0.45, tan = 0.9 + r() * 0.14;
    set(Col.Coat, staff ? BLUE : coat); set(Col.Pants, staff ? 0x151a24 : pick(r, PANTS)); set(Col.Shoes, r() < 0.75 ? 0x141210 : 0x3a271a); set(Col.Hat, staff ? BLUE : pick(r, HATS)); set(Col.Accent, staff ? 0x8e1f22 : pick(r, ACCENTS));
    set(Col.Hair, m.age > 0.8 || (m.age > 0.67 && r() < 0.4) ? pick(r, GREY) : pick(r, HAIRS), 0.03); set(Col.Trim, pick(r, FURS)); set(Col.Dark, 0x0a0a0b, 0); set(Col.Shirt, 0xdfe3e8, 0); set(Col.Iris, pick(r, IRIS)); set(Col.Bag, pick(r, BAGS));
    for (const k of [Col.Skin, Col.Hand]) this.pal.set([tan * 1.02, tan, tan * 0.985, 0], (id * Col.Width + k) * 4);
    if (glove && !staff) set(Col.Hand, pick(r, [0x101114, 0x2a1c14, 0x3a1c20, 0x22262c]), 0.02, 1);
    let worn = 0; const on = (o: Opt, p: number) => { if (m.has.has(o) && r() < p) worn |= 1 << o; };
    on(Opt.Hat, staff ? 1 : 0.74); on(Opt.Scarf, 0.75); on(Opt.Bag, 0.6); on(Opt.Pack, 0.6); worn |= 1 << Opt.HoodDown; if (!(worn & (1 << Opt.Hat))) worn |= 1 << Opt.Bare;
    const p: Person = {
      id, model: m, rig: new Rig(m, r()), scale: 0.975 + r() * 0.05, x: 0, y: 0, z: 0, ry: 0, dy: 0, dz: 0, pace: 0, sit: 0, seat: 0.45, act: Act.Free, look: null, reach: null, talking: false, bag: !!(worn & (1 << Opt.Bag)), step: null, shadow: true, alive: true, worn, lag: 1,
    };
    // Kind of front: zip, buttons or an open uniform with a shirt.
    this.pal[(id * Col.Width + Col.State) * 4 + 3] = staff === 's-cashier' ? 3 : ['m-office', 'm-old', 'w-wool', 'w-old', 'w-shawl', 's-guard'].includes(m.name) ? 2 : 1;
    this.palT.needsUpdate = true; this.people.add(p);
    return p;
  }
  remove(p: Person) {
    if (!p.alive) return;
    p.alive = false; this.people.delete(p); this.free.push(p.id);
  }

  private m = new THREE.Matrix4(); private frustum = new THREE.Frustum(); private ball = new THREE.Sphere(new THREE.Vector3(), 1.15);
  /** Poses whoever is in view and sorts people into detailed and distant ones. mirrorY: height of a reflecting floor. */
  /** upper: the camera is in the upper half of the station, which then stays in place while the platforms move away. */
  update(camera: THREE.PerspectiveCamera, dt: number, mirrorY: number | null, shaft: Shaft, upper: number) {
    const e = this.m.elements, cam = camera.position; let ns = 0;
    camera.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth); this.m.identity();
    for (const s of this.sets.values()) { s.near.n = s.far.n = s.tiny.n = 0; if (s.hair) s.hair.n = 0; }
    for (const p of this.people) {
      p.lag = Math.min(0.25, p.lag + dt);
      const share = shaft.share(p.x, p.y, p.z) - upper, y = p.y + (p.dy = share * shaft.dy), z = p.z + (p.dz = share * shaft.dz);
      const d = Math.hypot(p.x - cam.x, y + 1 - cam.y, z - cam.z); if (Math.abs(y - cam.y) > 34 || d > 110) continue;
      this.ball.center.set(p.x, y + 0.95, z); let seen = this.frustum.intersectsSphere(this.ball);
      if (!seen && mirrorY !== null) { this.ball.center.y = 2 * mirrorY - y - 0.95; seen = this.frustum.intersectsSphere(this.ball); }
      if (!seen) continue;
      p.rig.update(p, p.lag, this.pose, p.id * BONES * 12); p.lag = 0;
      // The phone comes out with the pose; a bag goes under the seat.
      this.pal.set([(p.act === Act.Phone ? p.worn | (1 << Opt.Phone) : p.worn) & (p.sit > 0.5 ? ~((1 << Opt.Bag) | (1 << Opt.Pack)) : -1), p.rig.blink, p.rig.mouth], (p.id * Col.Width + Col.State) * 4);
      const s = this.sets.get(p.model)!; if (d < this.detail) { s.near.add(p.id); s.hair?.add(p.id); } else (d < this.distant ? s.far : s.tiny).add(p.id);
      if (p.shadow && p.sit < 0.5) { e[0] = e[10] = 0.95; e[12] = p.x; e[13] = y + 0.012; e[14] = z; this.shadows.setMatrixAt(ns++, this.m); }
    }
    this.poseT.needsUpdate = this.palT.needsUpdate = true;
    for (const s of this.sets.values()) { s.near.flush(); s.far.flush(); s.tiny.flush(); s.hair?.flush(); }
    this.shadows.count = ns; this.shadows.instanceMatrix.needsUpdate = true;
  }
}

/** People of one model at one level of detail. */
class Lot {
  readonly mesh: THREE.Mesh; n = 0;
  private g = new THREE.InstancedBufferGeometry(); private ids = new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1);
  constructor(m: Model, ix: THREE.BufferAttribute, mat: THREE.Material) {
    for (const [k, a] of Object.entries(m.attributes)) this.g.setAttribute(k, a);
    this.ids.setUsage(THREE.DynamicDrawUsage); this.g.setAttribute('iId', this.ids); this.g.setIndex(ix); this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.g, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
  }
  add(id: number) { this.ids.array[this.n++] = id; }
  flush() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) this.ids.needsUpdate = true; }
}
