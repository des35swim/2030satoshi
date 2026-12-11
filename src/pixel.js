// The "old PC game" renderer: draw the 3D world small, squeeze its colours into a sampled
// palette with a checker dither, and scale it up with hard pixels. The camera only ever
// moves in whole game pixels; the leftover fraction is applied by sliding the canvas.
import * as THREE from 'three';
import { LOOK, REF_PALETTE, ACCENT_PALETTE } from './config.js';

const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
function oklab([r, g, b]) {
  r = toLin(r); g = toLin(g); b = toLin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

// 3D lookup table: every screen colour -> the nearest palette colour (measured in Oklab).
function buildLut(palette, N = 32) {
  const pal = palette.map(hex);
  const K = pal.length;
  const labL = new Float32Array(K), labA = new Float32Array(K), labB = new Float32Array(K);
  const palR = new Uint8Array(K), palG = new Uint8Array(K), palB = new Uint8Array(K);
  for (let k = 0; k < K; k++) {
    const c = oklab(pal[k]);
    labL[k] = c[0]; labA[k] = c[1]; labB[k] = c[2];
    palR[k] = Math.round(pal[k][0] * 255); palG[k] = Math.round(pal[k][1] * 255); palB[k] = Math.round(pal[k][2] * 255);
  }
  const lin = new Float32Array(N);
  for (let i = 0; i < N; i++) lin[i] = toLin((i + 0.5) / N);
  const data = new Uint8Array(N * N * N * 4);
  let i = 0;
  for (let b = 0; b < N; b++) {
    const lb = lin[b];
    const bL = 0.0514459929 * lb, bM = 0.1073969566 * lb, bS = 0.6299787005 * lb;
    for (let g = 0; g < N; g++) {
      const lg = lin[g];
      const gL = 0.5363325363 * lg + bL, gM = 0.6806995451 * lg + bM, gS = 0.2817188376 * lg + bS;
      for (let r = 0; r < N; r++) {
        const lr = lin[r];
        const l = Math.cbrt(0.4122214708 * lr + gL);
        const m = Math.cbrt(0.2119034982 * lr + gM);
        const s = Math.cbrt(0.0883024619 * lr + gS);
        const cL = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
        const cA = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
        const cB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
        let best = 0, bd = 1e9;
        for (let k = 0; k < K; k++) {
          const dl = cL - labL[k], da = cA - labA[k], db = cB - labB[k];
          const d = dl * dl + (da * da + db * db) * 1.6;
          if (d < bd) { bd = d; best = k; }
        }
        data[i++] = palR[best]; data[i++] = palG[best]; data[i++] = palB[best]; data[i++] = 255;
      }
    }
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

const POST_FRAG = /* glsl */`
precision highp float; precision highp sampler3D;
uniform sampler2D tScene; uniform sampler3D tLut;
uniform float uExposure, uDither, uMix, uTime, uFade;
uniform vec2 uRes;
in vec2 vUv; out vec4 outColor;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
float bayer4(vec2 p){
  ivec2 i = ivec2(mod(p,4.0));
  int m[16] = int[16](0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5);
  return float(m[i.y*4+i.x])/16.0;
}
void main(){
  vec3 c = texture(tScene, vUv).rgb * uExposure;
  // gentle grade before the squeeze: cool, green shade; warm light
  float l = dot(c, vec3(0.2126,0.7152,0.0722));
  c = mix(c * vec3(0.86,1.0,0.95), c * vec3(1.06,1.0,0.88), smoothstep(0.05, 0.6, l));
  c = aces(c);
  c = pow(c, vec3(1.0/2.2));
  // soft dark corners, like an old tube
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q,q) * 0.55;
  c *= uFade;
  float d = bayer4(gl_FragCoord.xy) - 0.47;
  vec3 cd = clamp(c + d * uDither, 0.0, 1.0);
  vec3 p = texture(tLut, cd).rgb;
  outColor = vec4(mix(cd, p, uMix), 1.0);
}`;
const POST_VERT = /* glsl */`
in vec3 position; in vec2 uv; out vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class PixelRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the post shader writes display colours itself
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    this.ppm = LOOK.ppm;
    this.zoom = 1;
    this.fade = 1;
    this.target = new THREE.Vector3();
    const el = THREE.MathUtils.degToRad(LOOK.elevation), yaw = THREE.MathUtils.degToRad(LOOK.yaw);
    // direction from the target towards the camera
    this.back = new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el)).normalize();
    this.right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
    this.up = new THREE.Vector3().crossVectors(this.back, this.right).normalize();
    this.rt = null;
    this.ox = 0; this.oy = 0;
    this._proj = new THREE.Vector3();
    this.post = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: POST_VERT, fragmentShader: POST_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tScene: { value: null }, tLut: { value: buildLut([...REF_PALETTE, ...ACCENT_PALETTE]) },
        uExposure: { value: LOOK.exposure }, uDither: { value: LOOK.dither }, uMix: { value: LOOK.paletteMix },
        uTime: { value: 0 }, uFade: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
      },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const W = innerWidth, H = innerHeight;
    const short = Math.min(W, H);
    // game-pixel size on screen: about 250 game pixels across the short side
    this.k = Math.max(2, Math.round(short / (short < 520 ? 215 : 265)));
    this.w = Math.ceil(W / this.k) + 2; this.h = Math.ceil(H / this.k) + 2;
    this.renderer.setSize(this.w, this.h, false);
    const s = this.canvas.style;
    s.width = this.w * this.k + 'px'; s.height = this.h * this.k + 'px';
    if (this.rt) this.rt.dispose();
    this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    this.post.uniforms.uRes.value.set(this.w, this.h);
    this.applyFrustum();
  }

  applyFrustum() {
    const ppm = this.ppm * this.zoom;
    const hw = this.w / ppm / 2, hh = this.h / ppm / 2;
    const c = this.camera;
    c.left = -hw; c.right = hw; c.top = hh; c.bottom = -hh; c.updateProjectionMatrix();
  }

  // world width/height (metres) the screen shows
  viewSize() { const ppm = this.ppm * this.zoom; return [this.w / ppm, this.h / ppm]; }

  render(scene, time) {
    const ppm = this.ppm * this.zoom;
    // snap the look-at point to whole game pixels along the camera's own axes
    const x = this.target.dot(this.right), y = this.target.dot(this.up), z = this.target.dot(this.back);
    const xs = Math.round(x * ppm) / ppm, ys = Math.round(y * ppm) / ppm;
    const fx = (x - xs) * ppm, fy = (y - ys) * ppm;
    const p = this.camera.position;
    p.set(0, 0, 0).addScaledVector(this.right, xs).addScaledVector(this.up, ys).addScaledVector(this.back, z + 120);
    this.camera.up.copy(this.up);
    this.camera.lookAt(p.x - this.back.x, p.y - this.back.y, p.z - this.back.z);
    this.camera.updateMatrixWorld();
    // slide the canvas by the leftover fraction so motion stays smooth
    this.ox = -(1 + fx) * this.k; this.oy = -(1 - fy) * this.k;
    this.canvas.style.transform = `translate3d(${this.ox.toFixed(2)}px, ${this.oy.toFixed(2)}px, 0)`;
    const r = this.renderer;
    r.setRenderTarget(this.rt); r.render(scene, this.camera);
    this.stats = { calls: r.info.render.calls, tris: r.info.render.triangles };
    r.setRenderTarget(null);
    this.post.uniforms.tScene.value = this.rt.texture;
    this.post.uniforms.uTime.value = time; this.post.uniforms.uFade.value = this.fade;
    r.render(this.quadScene, this.quadCam);
  }

  // screen position (CSS pixels) of a world point, for labels and prompts
  project(v, out = { x: 0, y: 0 }) {
    const t = this._proj.copy(v).project(this.camera);
    out.x = (t.x * 0.5 + 0.5) * this.w * this.k + this.ox; out.y = (-t.y * 0.5 + 0.5) * this.h * this.k + this.oy;
    return out;
  }
}
