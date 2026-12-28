/** Frame: HDR scene, ambient occlusion, bloom, tone curve. Also the floor mirror and adaptive resolution. */
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { mirrorUniforms } from './materials';
import { setAnisotropy } from './textures';

export type Quality = 'low' | 'medium' | 'high';
const Q: Record<Quality, { cap: number; msaa: number; ao: boolean; mirror: number; shadow: number; fxaa: boolean }> = {
  low: { cap: 0.75, msaa: 0, ao: false, mirror: 0, shadow: 1024, fxaa: true },
  medium: { cap: 1, msaa: 2, ao: true, mirror: 0.35, shadow: 1536, fxaa: true },
  high: { cap: 1.5, msaa: 4, ao: true, mirror: 0.5, shadow: 2048, fxaa: true },
};

const VERT = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (frag: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: `precision highp float; in vec2 vUv; out vec4 o;\n${frag}`, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

const AO = `
uniform sampler2D tDepth; uniform mat4 pInv, pMat; uniform vec2 px; uniform float radius, rev;
vec3 vp(vec2 uv){ float d = texture(tDepth, uv).r; vec4 p = pInv * vec4(uv * 2.0 - 1.0, rev > 0.5 ? d : d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){
  float d0 = texture(tDepth, vUv).r;
  if (rev > 0.5 ? d0 <= 0.0 : d0 >= 1.0) { o = vec4(1.0, 1000.0, 0.0, 1.0); return; }
  vec3 p = vp(vUv);
  vec3 px1 = vp(vUv + vec2(px.x, 0.0)) - p, px0 = p - vp(vUv - vec2(px.x, 0.0));
  vec3 py1 = vp(vUv + vec2(0.0, px.y)) - p, py0 = p - vp(vUv - vec2(0.0, px.y));
  vec3 n = normalize(cross(abs(px1.z) < abs(px0.z) ? px1 : px0, abs(py1.z) < abs(py0.z) ? py1 : py0));
  float R = clamp(radius * pMat[1][1] / -p.z * 0.5, px.y * 3.0, 0.22);
  ivec2 ip = ivec2(gl_FragCoord.xy) & 3;
  float ph = float((ip.x * 4 + ip.y * 7 + ip.x * ip.y * 3) & 15) / 16.0;
  float occ = 0.0;
  for (int i = 0; i < 11; i++) {
    float t = (float(i) + ph) / 11.0, a = t * 6.2832 * 3.0 + ph * 6.2832;
    vec2 uv = vUv + vec2(cos(a) * px.x / px.y, sin(a)) * R * sqrt(t + 0.02);
    vec3 v = vp(uv) - p; float vv = dot(v, v), vn = dot(v, n);
    float f = max(0.0, 1.0 - vv / (radius * radius));
    occ += f * f * max(0.0, vn - 0.012 * (1.0 - p.z * 0.05)) / (sqrt(vv) + 0.02);
  }
  o = vec4(clamp(1.0 - occ * 2.6 / 11.0, 0.0, 1.0), -p.z, 0.0, 1.0);
}`;
const AOBLUR = `
uniform sampler2D tAo; uniform vec2 px;
void main(){
  vec2 c = texture(tAo, vUv).rg; float s = 0.0, w = 0.0;
  for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
    vec2 q = texture(tAo, vUv + (vec2(x, y) + 0.5) * px).rg;
    float k = 1.0 / (0.02 + abs(q.g - c.g) / max(0.3, c.g * 0.06)); s += q.r * k; w += k;
  }
  o = vec4(s / w, c.g, 0.0, 1.0);
}`;
const DOWN = `
uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(vec2 d){ vec3 c = min(texture(t, vUv + d * px).rgb, vec3(24.0)); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.85, 2.2, l); } return c; }
void main(){
  vec3 c = s(vec2(0.0)) * 0.25 + (s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1))) * 0.125
    + (s(vec2(-2, 0)) + s(vec2(2, 0)) + s(vec2(0, 2)) + s(vec2(0, -2))) * 0.0625;
  o = vec4(max(c, 0.0), 1.0);
}`;
const UP = `
uniform sampler2D t, tb; uniform vec2 px;
void main(){
  vec3 c = texture(t, vUv).rgb * 0.25 + (texture(t, vUv + px * vec2(1, 0)).rgb + texture(t, vUv - px * vec2(1, 0)).rgb + texture(t, vUv + px * vec2(0, 1)).rgb + texture(t, vUv - px * vec2(0, 1)).rgb) * 0.125
    + (texture(t, vUv + px).rgb + texture(t, vUv - px).rgb + texture(t, vUv + px * vec2(1, -1)).rgb + texture(t, vUv + px * vec2(-1, 1)).rgb) * 0.0625;
  o = vec4(c * 0.85 + texture(tb, vUv).rgb, 1.0);
}`;
const FINAL = `
uniform sampler2D tScene, tBloom, tAo; uniform float exposure, bloom, ao, fade, time, sat;
vec3 aces(vec3 c){
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
}
void main(){
  vec3 c = texture(tScene, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  if (ao > 0.0) c *= mix(1.0, texture(tAo, vUv).r, ao * (1.0 - smoothstep(0.9, 2.5, l)));
  c += texture(tBloom, vUv).rgb * bloom;
  vec2 q = vUv - 0.5;
  c *= exposure * (1.0 - dot(q, q) * 0.55);
  float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = aces(max(mix(vec3(g), c, sat), 0.0));
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float n = fract(sin(dot(gl_FragCoord.xy + fract(time) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
  o = vec4((c + (n - 0.5) * 0.012) * fade, 1.0);
}`;

/** Edge smoothing on the finished picture: catches thin bright lines that multisampling leaves crawling. */
const FXAA = `
uniform sampler2D t; uniform vec2 px;
float L(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){
  vec3 m = texture(t, vUv).rgb;
  float nw = L(texture(t, vUv + px * vec2(-1, -1)).rgb), ne = L(texture(t, vUv + px * vec2(1, -1)).rgb), sw = L(texture(t, vUv + px * vec2(-1, 1)).rgb), se = L(texture(t, vUv + px).rgb), c = L(m);
  float lo = min(c, min(min(nw, ne), min(sw, se))), hi = max(c, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(0.045, hi * 0.11)) { o = vec4(m, 1.0); return; }
  vec2 d = vec2(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
  float k = 1.0 / (min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * 0.03125, 0.0078));
  d = clamp(d * k, -8.0, 8.0) * px;
  vec3 a = 0.5 * (texture(t, vUv + d * (1.0 / 3.0 - 0.5)).rgb + texture(t, vUv + d * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture(t, vUv - d * 0.5).rgb + texture(t, vUv + d * 0.5).rgb);
  float lb = L(b);
  o = vec4(lb < lo || lb > hi ? a : b, 1.0);
}`;

export class Renderer {
  readonly gl: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.08, 1400);
  quality: Quality = 'medium';
  exposure = 1;
  bloom = 0.1;
  aoAmount = 0.9;
  fade = 1;
  /** Height of the mirrored floor plane; null turns the mirror off. */
  mirrorY: number | null = null;
  adaptive = true;
  scale = 1;
  private w = 1; private h = 1;
  private scene!: THREE.WebGLRenderTarget;
  private ao!: THREE.WebGLRenderTarget; private aoB!: THREE.WebGLRenderTarget;
  private downs: THREE.WebGLRenderTarget[] = []; private ups: THREE.WebGLRenderTarget[] = [];
  private mirror: THREE.WebGLRenderTarget | null = null;
  private mirrorCam = new THREE.PerspectiveCamera();
  private dummy = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  private tri = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private triCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mAo = pass(AO, { tDepth: { value: null }, pInv: { value: new THREE.Matrix4() }, pMat: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, radius: { value: 0.75 }, rev: { value: 0 } });
  private mBlur = pass(AOBLUR, { tAo: { value: null }, px: { value: new THREE.Vector2() } });
  private mDown = pass(DOWN, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  private mUp = pass(UP, { t: { value: null }, tb: { value: null }, px: { value: new THREE.Vector2() } });
  private mFinal = pass(FINAL, { tScene: { value: null }, tBloom: { value: null }, tAo: { value: null }, exposure: { value: 1 }, bloom: { value: 0.1 }, ao: { value: 1 }, fade: { value: 1 }, time: { value: 0 }, sat: { value: 1.06 } });
  private mFxaa = pass(FXAA, { t: { value: null }, px: { value: new THREE.Vector2() } });
  private ldr!: THREE.WebGLRenderTarget;
  /** Floating-point depth with the far plane at zero: keeps thin overlays apart even at the end of a hall. */
  private rev: boolean;
  private frames = 0; private slow = 0; private calm = 0; private hold = 3; private raised = false;

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, reversedDepthBuffer: true });
    this.rev = this.gl.capabilities.reversedDepthBuffer;
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.info.autoReset = false;
    setAnisotropy(this.gl.capabilities.getMaxAnisotropy());
    RectAreaLightUniformsLib.init();
    this.dummy.needsUpdate = true;
    this.tri.frustumCulled = false;
    mirrorUniforms.uMirrorTex.value = this.dummy;
    window.addEventListener('resize', () => this.resize());
  }

  setQuality(q: Quality) { this.quality = q; this.scale = 1; this.resize(); }
  get shadowSize() { return Q[this.quality].shadow; }

  resize() {
    const q = Q[this.quality];
    const cw = Math.max(1, window.innerWidth), ch = Math.max(1, window.innerHeight);
    const r = Math.min(window.devicePixelRatio || 1, q.cap) * this.scale;
    const w = Math.max(2, Math.round(cw * r)), h = Math.max(2, Math.round(ch * r));
    this.w = w; this.h = h;
    this.gl.setPixelRatio(1);
    this.gl.setSize(w, h, false);
    this.camera.aspect = cw / ch;
    this.camera.updateProjectionMatrix();
    for (const t of [this.ldr, this.scene, this.ao, this.aoB, this.mirror, ...this.downs, ...this.ups]) { t?.depthTexture?.dispose(); t?.dispose(); }
    const rt = (a: number, b: number, o: THREE.RenderTargetOptions = {}) =>
      new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    const depth = new THREE.DepthTexture(w, h, this.rev ? THREE.FloatType : THREE.UnsignedIntType);
    this.scene = rt(w, h, { samples: q.msaa, depthBuffer: true, depthTexture: depth });
    this.ldr = rt(w, h, { type: THREE.UnsignedByteType });
    this.ao = rt(w / 2, h / 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.aoB = rt(w / 2, h / 2);
    this.downs = []; this.ups = [];
    for (let i = 1; i <= 6; i++) { this.downs.push(rt(w >> i, h >> i)); if (i < 6) this.ups.push(rt(w >> i, h >> i)); }
    this.mirror = q.mirror ? rt(w * q.mirror, h * q.mirror, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
  }

  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.tri.material = m;
    this.gl.setRenderTarget(to);
    this.gl.render(this.tri, this.triCam);
  }

  private renderMirror(scene: THREE.Scene, y: number) {
    const c = this.camera, r = this.mirrorCam, rt = this.mirror!;
    const e = c.matrixWorld.elements;
    r.position.set(e[12], 2 * y - e[13], e[14]);
    r.up.set(e[4], -e[5], e[6]);
    r.lookAt(r.position.x - e[8], r.position.y + e[9], r.position.z - e[10]);
    r.near = c.near; r.far = 220; r.updateMatrixWorld();
    if (r.reversedDepth !== this.rev) (r as unknown as { _reversedDepth: boolean })._reversedDepth = this.rev;
    r.projectionMatrix.copy(c.projectionMatrix);
    mirrorUniforms.uMirrorMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(r.projectionMatrix).multiply(r.matrixWorldInverse);
    // Oblique near plane: clips everything below the floor.
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y - 0.005).applyMatrix4(r.matrixWorldInverse);
    const cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), p = r.projectionMatrix.elements;
    if (this.rev) {
      // Depth runs from 1 at the near plane to 0: row z = row w - k * plane, with k keeping the far corner at zero.
      const q = new THREE.Vector4(Math.sign(cp.x), Math.sign(cp.y), 0, 1).applyMatrix4(r.projectionMatrixInverse.copy(r.projectionMatrix).invert());
      cp.multiplyScalar(-q.z / cp.dot(q));
      p[2] = -cp.x; p[6] = -cp.y; p[10] = -1 - cp.z; p[14] = -cp.w;
    } else {
      const q = new THREE.Vector4((Math.sign(cp.x) + p[8]) / p[0], (Math.sign(cp.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
      cp.multiplyScalar(2 / cp.dot(q));
      p[2] = cp.x; p[6] = cp.y; p[10] = cp.z + 1; p[14] = cp.w;
    }
    r.projectionMatrixInverse.copy(r.projectionMatrix).invert();
    r.layers.set(0);
    mirrorUniforms.uMirrorTex.value = this.dummy;
    mirrorUniforms.uMirrorOn.value = 0;
    const auto = this.gl.shadowMap.autoUpdate;
    this.gl.shadowMap.autoUpdate = false;
    this.gl.setRenderTarget(rt);
    this.gl.clear();
    this.gl.render(scene, r);
    this.gl.shadowMap.autoUpdate = auto;
    mirrorUniforms.uMirrorTex.value = rt.texture;
    mirrorUniforms.uMirrorY.value = y;
    mirrorUniforms.uMirrorOn.value = 1;
  }

  render(scene: THREE.Scene, time: number) {
    const q = Q[this.quality], cam = this.camera;
    this.gl.info.reset();
    cam.layers.enableAll(); cam.layers.disable(5); // things that only cast wide shadows
    cam.updateMatrixWorld();
    if (this.mirror && this.mirrorY !== null && cam.matrixWorld.elements[13] > this.mirrorY + 0.05) this.renderMirror(scene, this.mirrorY);
    else mirrorUniforms.uMirrorOn.value = 0;

    this.gl.setRenderTarget(this.scene);
    this.gl.clear();
    this.gl.render(scene, cam);

    if (q.ao) {
      const u = this.mAo.uniforms;
      u.rev.value = this.rev ? 1 : 0; u.tDepth.value = this.scene.depthTexture; u.pInv.value.copy(cam.projectionMatrixInverse); u.pMat.value.copy(cam.projectionMatrix);
      u.px.value.set(1 / this.ao.width, 1 / this.ao.height);
      this.run(this.mAo, this.ao);
      this.mBlur.uniforms.tAo.value = this.ao.texture;
      this.mBlur.uniforms.px.value.set(1 / this.ao.width, 1 / this.ao.height);
      this.run(this.mBlur, this.aoB);
    }
    let src = this.scene.texture, sw = this.w, sh = this.h;
    this.downs.forEach((d, i) => {
      const u = this.mDown.uniforms;
      u.t.value = src; u.px.value.set(1 / sw, 1 / sh); u.first.value = i === 0 ? 1 : 0;
      this.run(this.mDown, d);
      src = d.texture; sw = d.width; sh = d.height;
    });
    for (let i = this.ups.length - 1; i >= 0; i--) {
      const u = this.mUp.uniforms;
      u.t.value = src; u.tb.value = this.downs[i].texture; u.px.value.set(1 / sw, 1 / sh);
      this.run(this.mUp, this.ups[i]);
      src = this.ups[i].texture; sw = this.ups[i].width; sh = this.ups[i].height;
    }
    const f = this.mFinal.uniforms;
    f.tScene.value = this.scene.texture; f.tBloom.value = src; f.tAo.value = this.aoB.texture;
    f.exposure.value = this.exposure; f.bloom.value = this.bloom; f.ao.value = q.ao ? this.aoAmount : 0;
    f.fade.value = this.fade; f.time.value = time;
    if (!q.fxaa) { this.run(this.mFinal, null); return; }
    this.run(this.mFinal, this.ldr);
    this.mFxaa.uniforms.t.value = this.ldr.texture; this.mFxaa.uniforms.px.value.set(1 / this.w, 1 / this.h);
    this.run(this.mFxaa, null);
  }

  /** Keeps the frame rate: lowers resolution when many frames run long and carefully raises it back. */
  adapt(dt: number) {
    if (!this.adaptive || dt > 0.12) return;
    this.frames++; if (dt > 0.0225) this.slow++;
    if (this.frames < 75) return;
    const share = this.slow / this.frames; this.frames = this.slow = 0; this.calm++;
    if (share > 0.4 && this.scale > 0.5) {
      // A raise that failed at once doubles the pause before the next try.
      this.hold = this.calm <= 2 && this.raised ? Math.min(48, this.hold * 2) : this.hold; this.raised = false; this.calm = 0;
      this.scale = Math.max(0.5, this.scale - 0.12); this.resize();
    } else if (share < 0.08 && this.scale < 1 && this.calm >= this.hold) { this.raised = true; this.calm = 0; this.scale = Math.min(1, this.scale + 0.08); this.resize(); }
  }
}
