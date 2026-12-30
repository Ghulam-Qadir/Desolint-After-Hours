// Puts real-looking materials on the scene: surface detail, baked light and room reflections, all in one small shader
// (made for weak laptops: three texture reads per pixel, no live lamps).
import * as THREE from 'three';
import { SURF, SURF_NAMES } from 'office/surfaces.js';
import { surfaceArray } from 'office/surfacetex.js';
import { getTexture } from 'office/textures.js';

const PAD = 16, OCT = 256; // reflection pictures: size and safety border
const VERT = /* glsl */`
#include <clipping_planes_pars_vertex>
attribute vec4 aInfo; uniform vec4 P1[NS]; uniform vec4 P2[NS]; uniform vec3 bMin[NR]; uniform vec3 bMax[NR]; uniform vec3 bPos[NR];
varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec3 vC; varying vec3 vL;
flat varying vec4 fA; flat varying vec4 fB; flat varying vec3 fMin; flat varying vec3 fMax; flat varying vec4 fPos;
#ifdef FLAT
attribute vec2 aLm; varying vec2 vLm; attribute vec4 aCol;
#else
attribute vec4 aLight;
#endif
#ifdef PIC
attribute vec2 aUm; varying vec2 vM;
#elif !defined(FLAT)
attribute vec4 aCol;
#endif
void main() {
  int s = int(aInfo.x + 0.5), r = int(aInfo.y + 0.5); fA = P1[s]; fB = P2[s]; fMin = bMin[r]; fMax = bMax[r]; fPos = vec4(bPos[r], float(r));
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal;
#ifdef PIC
  vM = uv; vU = aUm / P1[s].y; vC = vec3(1.0);
#else
  vU = uv / P1[s].y; vC = aCol.rgb * aCol.rgb;
#endif
#ifdef FLAT
  vLm = aLm; vL = vec3(1.0);
#else
  vL = aLight.rgb * aLight.rgb * 4.0;
#endif
  vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}`;
export const SHOW = /* glsl */`
uniform float expo; uniform float raw; const vec3 WARM = vec3(1.0, 0.93, 0.82); // overall colour layer: lower = less white (brightness is "expo" below)
vec3 show(vec3 c) { // camera-like response
  if (raw > 0.5) return min(c, vec3(24.0)); c *= expo * WARM; c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));
}`;
const FRAG = /* glsl */`
#include <clipping_planes_pars_fragment>
uniform sampler2DArray tSurf; uniform sampler2DArray tRef; uniform float refOn;
varying vec3 vW; varying vec3 vN; varying vec2 vU; varying vec3 vC; varying vec3 vL;
flat varying vec4 fA; flat varying vec4 fB; flat varying vec3 fMin; flat varying vec3 fMax; flat varying vec4 fPos;
#ifdef FLAT
uniform sampler2D tLight; varying vec2 vLm;
#endif
#ifdef PIC
uniform sampler2D map; varying vec2 vM;
#endif
${SHOW}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 oct(vec3 d) { d /= abs(d.x) + abs(d.y) + abs(d.z); vec2 p = d.y >= 0.0 ? d.xz : (1.0 - abs(d.zx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0); return (p * 0.5 + 0.5) * (1.0 - 2.0 * PADF) + PADF; }
void main() {
  #include <clipping_planes_fragment>
  // fA: layer, size, roughness, bump   fB: tint, metal(+) or per-tile variation(-)
  vec4 t = texture(tSurf, vec3(vU, fA.x)); float detail = t.r * 2.0, rough = clamp(fA.z + (t.g - 0.5) * 0.7, 0.04, 1.0), metal = max(0.0, fB.w), vary = max(0.0, -fB.w);
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 G = N;
  vec3 dx = dFdx(vW), dy = dFdy(vW); vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 T = dx * uy.y - dy * ux.y, B = dy * ux.x - dx * uy.x; float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)) * sign(ux.x * uy.y - ux.y * uy.x);
  vec2 b = (t.ba - 0.5) * 2.0 * fA.w; if (vary > 0.0) { vec2 id = floor(vU); float h = hash(id); detail *= 1.0 + (h - 0.5) * 0.07 * vary; b += (vec2(h, hash(id + 7.3)) - 0.5) * 0.012 * vary; }
  N = normalize(N + (T * b.x + B * b.y) * k);
  vec3 E = vL;
#ifdef FLAT
  E = texture(tLight, vLm).rgb;
#endif
  vec3 base = vC;
  float alpha = 1.0;
#ifdef PIC
  vec4 m = texture(map, vM); if (m.a < 0.35) discard; base = m.rgb;
#endif
  base *= pow(vec3(max(detail, 0.02)), fB.rgb);
#ifdef FLAT
  if (abs(G.y) < 0.5) { float g = texture(tSurf, vec3(vW.xz * 0.21 + vW.y * vec2(0.37, 0.11), fA.x)).r; base *= 1.0 - (1.0 - smoothstep(0.05, 0.75, vW.y + (g - 0.5) * 5.0)) * 0.16; } // wear near the floor
#endif
  vec3 V = normalize(cameraPosition - vW); float nv = clamp(dot(N, V), 0.02, 1.0);
  vec3 diff = base * (1.0 - metal * min(refOn, 1.0)) * E * (1.0 + (N.y - G.y) * 0.7);
  vec3 col = diff;
  if (refOn > 0.0) {
    vec3 F0 = mix(vec3(0.045), base, metal), R = reflect(-V, N); if (dot(R, G) < 0.0) R = reflect(R, G); R += vec3(1e-5);
    vec3 q = max((fMin - vW) / R, (fMax - vW) / R); float d = max(0.0, min(min(q.x, q.y), q.z)); vec3 L = vW + R * d - fPos.xyz;
    vec3 ref = textureLod(tRef, vec3(oct(L), fPos.w), rough * 5.0).rgb;
    vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; vec2 AB = vec2(-1.04, 1.04) * a + r.zw;
    float occ = clamp(dot(E, vec3(0.33)) * 3.2 + 0.08, 0.0, 1.0);
    vec3 spec = ref * (F0 * AB.x + AB.y) * occ * refOn;
#ifdef GLASS
    float f = AB.x * 0.045 + AB.y; alpha = clamp(GLASS + f * 1.5, 0.0, 0.95); col = (diff * GLASS + spec * 1.6) / alpha;
#else
    col = diff + spec;
#endif
  }
#ifdef GLASS
  else alpha = GLASS;
#endif
  gl_FragColor = vec4(show(col), alpha);
}`;
const clipV = '#include <clipping_planes_vertex>\n}', clipF = '#include <clipping_planes_fragment>\n';
const GLOW_V = `attribute vec4 aCol; varying vec3 vC;\n#include <clipping_planes_pars_vertex>\nvoid main() { vC = aCol.rgb * aCol.rgb; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n${clipV}`;
const GLOW_F = `varying vec3 vC; uniform float power;\n#include <clipping_planes_pars_fragment>\n${SHOW}\nvoid main() {\n${clipF} gl_FragColor = vec4(show(vC * power), 1.0); }`;
const SCREEN_V = `varying vec2 vM;\n#include <clipping_planes_pars_vertex>\nvoid main() { vM = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n${clipV}`;
const SCREEN_F = `uniform sampler2D map; varying vec2 vM; uniform float power;\n#include <clipping_planes_pars_fragment>\n${SHOW}\nvoid main() {\n${clipF} gl_FragColor = vec4(show(texture(map, vM).rgb * power), 1.0); }`;

export function makeMaterials(world, flats) {
  const { tex, layerOf } = surfaceArray(), R = world.rooms, white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const box = R.map(r => { const w = r.world, b = { x1: Math.min(...w.map(k => k.x1)), x2: Math.max(...w.map(k => k.x2)), z1: Math.min(...w.map(k => k.z1)), z2: Math.max(...w.map(k => k.z2)) }, a = w.slice().sort((p, q) => (q.x2 - q.x1) * (q.z2 - q.z1) - (p.x2 - p.x1) * (p.z2 - p.z1))[0]; return { ...b, h: flats[r.flat].ceiling, cx: (a.x1 + a.x2) / 2, cz: (a.z1 + a.z2) / 2 }; });
  const blank = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); blank.needsUpdate = true;
  const U = { tSurf: { value: tex }, tRef: { value: blank }, tLight: { value: white }, refOn: { value: 0 }, expo: { value: 0.95 }, raw: { value: 0 }, power: { value: 5 },
    P1: { value: SURF_NAMES.map(n => { const s = SURF[n]; return new THREE.Vector4(layerOf(s.layer), s.size, s.rough, s.bump); }) }, P2: { value: SURF_NAMES.map(n => { const s = SURF[n]; return new THREE.Vector4(...s.tint, s.metal || -s.vary); }) },
    bMin: { value: box.map(b => new THREE.Vector3(b.x1, 0, b.z1)) }, bMax: { value: box.map(b => new THREE.Vector3(b.x2, b.h, b.z2)) }, bPos: { value: box.map(b => new THREE.Vector3(b.cx, 1.55, b.cz)) } };
  const defs = { NS: SURF_NAMES.length, NR: R.length, PADF: (PAD / OCT).toFixed(5) };
  const make = (d, o = {}, u = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader: VERT, fragmentShader: FRAG, defines: { ...defs, ...d }, clipping: true, ...o });
  const solid = make({}), flat = make({ FLAT: 1 }), leaf = make({}, { side: THREE.DoubleSide }), glass = make({ GLASS: '0.3' }, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), glow = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: GLOW_V, fragmentShader: GLOW_F, clipping: true }), pics = new Map();
  const pic = (u, screen) => { const k = [u.tex, u.w, u.h, screen].join('|'); if (!pics.has(k)) { const map = { value: getTexture(u.tex, u.w, u.h) }, o = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }; pics.set(k, screen ? new THREE.ShaderMaterial({ uniforms: { ...U, map, power: { value: 0.75 } }, vertexShader: SCREEN_V, fragmentShader: SCREEN_F, clipping: true, ...o }) : make({ PIC: 1 }, u.tex === 'net' ? { side: THREE.DoubleSide, ...o } : o, { map })); } return pics.get(k); };
  world.root.traverse(m => { if (!m.isMesh) return; const u = m.userData; m.material = u.kind === 'surf' ? flat : u.kind === 'solid' ? solid : u.kind === 'leaf' ? leaf : u.kind === 'glass' ? glass : u.kind === 'pic' || u.kind === 'screen' ? pic(u, u.kind === 'screen') : glow; if (u.kind === 'glass') m.renderOrder = 2; });
  return { U, box, layerOf, setPlan(p) { for (const m of [solid, flat, glow]) { m.side = p ? THREE.DoubleSide : THREE.FrontSide; m.needsUpdate = true; } } };
}

// loads the light worked out by tools/bake.mjs
export async function loadLight(world, mats) {
  try {
    const res = OFFICE_FILE('light.bin'); if (!res.ok) throw new Error('assets/light.bin is missing'); const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const [nv, w, h, chk] = new Int32Array(buf, 0, 4), list = []; let n = 0, c = 0, i = 0; world.root.traverse(m => { if (m.isMesh && m.userData.bake) { list.push([m, n]); n += m.geometry.attributes.position.count; } }); if (n !== nv || h !== world.lmH) throw new Error('light.bin belongs to an older layout');
    const v = new THREE.Vector3(); world.root.updateMatrixWorld(true); for (const [m, b] of list) { const P = m.geometry.attributes.position; for (; i < (b + P.count) * 3; i += 97) { v.fromBufferAttribute(P, (i / 3 | 0) - b).applyMatrix4(m.matrixWorld); c = (c + Math.round(Math.fround([v.x, v.y, v.z][i % 3]) * 100)) | 0; } } if (Math.abs(c - chk) > 40) throw new Error('light.bin belongs to an older layout');
    const t = new THREE.DataTexture(new Uint32Array(buf, 16, w * h), w, h, THREE.RGBFormat, THREE.UnsignedInt5999Type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; mats.U.tLight.value = t;
    const V = new Uint8Array(buf, 16 + w * h * 4); for (const [m, b] of list) { const a = m.geometry.attributes.aLight; for (let k = 0; k < a.count; k++) for (let d = 0; d < 3; d++) a.array[k * 4 + d] = V[(b + k) * 3 + d]; a.needsUpdate = true; } return true;
  } catch (e) { console.warn('No baked light: ' + e.message + '. Run "npm run bake".'); return false; }
}

// takes a small all-round picture in every room once, used for reflections on floors, screens, metal and glass
export function captureReflections(renderer, scene, world, mats, hide = []) {
  const { U, box } = mats, cube = new THREE.WebGLCubeRenderTarget(OCT, { type: THREE.HalfFloatType }), cam = new THREE.CubeCamera(0.05, 40, cube), arr = new THREE.WebGLArrayRenderTarget(OCT, OCT, box.length, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const pad = (PAD / OCT).toFixed(5), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { c: { value: cube.texture } }, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', depthTest: false, depthWrite: false,
    fragmentShader: `uniform samplerCube c; varying vec2 v; void main() { vec2 p = (v - ${pad}) / (1.0 - 2.0 * ${pad}) * 2.0 - 1.0; if (abs(p.x) > 1.0) { p.x = sign(p.x) * 2.0 - p.x; p.y = -p.y; } if (abs(p.y) > 1.0) { p.y = sign(p.y) * 2.0 - p.y; p.x = -p.x; }
      vec3 d = vec3(p.x, 1.0 - abs(p.x) - abs(p.y), p.y); if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0); d = normalize(d); gl_FragColor = vec4(textureCube(c, vec3(-d.x, d.yz)).rgb, 1.0); }` }));
  const s2 = new THREE.Scene(), ortho = new THREE.Camera(), was = hide.map(o => o.visible), pw = U.power.value, bg = scene.background; s2.add(q); q.frustumCulled = false; hide.forEach(o => { o.visible = false; }); U.raw.value = 1; U.refOn.value = 0; U.power.value = 9; scene.background = new THREE.Color('#000');
  box.forEach((b, i) => { cam.position.set(b.cx, 1.55, b.cz); cam.update(renderer, scene); renderer.setRenderTarget(arr, i); arr.texture.generateMipmaps = i === box.length - 1; renderer.render(s2, ortho); }); renderer.setRenderTarget(null);
  U.raw.value = 0; U.power.value = pw; U.refOn.value = 1; U.tRef.value = arr.texture; scene.background = bg; hide.forEach((o, i) => { o.visible = was[i]; }); cube.dispose(); q.material.dispose(); q.geometry.dispose();
}

// soft glare around lamps, like in the photos
export function makeGlare(world) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 0.9], [0.08, 0.42], [0.25, 0.13], [0.55, 0.035], [1, 0]].forEach(([k, a]) => r.addColorStop(k, `rgba(255,255,255,${a})`)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const map = new THREE.CanvasTexture(c), root = new THREE.Group();
  for (const l of world.lights) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: l.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: l.dir === 'all' ? 0.7 : 0.38 })), k = { panelLight: 1.5, tubeLight: 1.5, downlight: 0.55, roundLight: 1.0, wallLamp: 1.15, pendant: 0.9, cageLamp: 1.2, spotRail: 0.8 }[l.type]; s.position.set(l.x, l.y - (l.dir === 'down' ? 0.03 : 0), l.z); s.scale.setScalar(k); s.renderOrder = 3; s.userData.room = l.room; root.add(s); }
  return root;
}
