// Light and material for small things that move (balls, mugs, boxes): they are lit by the lamps of the room they are in.
import * as THREE from 'three';
import { SHOW } from 'office/materials.js';

const V = (...a) => new THREE.Vector3(...a); let U = null;
export const useScene = mats => { U = mats.U; };
export const shared = () => U;
export const LIGHT = /* glsl */`
uniform vec3 uAmb; uniform vec3 uKey; uniform vec3 uDir; uniform vec3 uFloor;
vec3 lit(vec3 N, float wrap) { float d = dot(N, uDir); return mix(uFloor, uAmb, N.y * .5 + .5) + uKey * max(0.0, (d + wrap) / (1.0 + wrap)); }`;
const PROP_V = `attribute vec4 aCol; varying vec3 vC; varying vec3 vN; varying vec3 vW; void main() { vC = aCol.rgb * aCol.rgb; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PROP_F = `varying vec3 vC; varying vec3 vN; varying vec3 vW; ${SHOW}${LIGHT} void main() { vec3 N = normalize(vN), E = normalize(cameraPosition - vW); if (!gl_FrontFacing) N = -N; vec3 H = normalize(uDir + E); gl_FragColor = vec4(show(vC * lit(N, 0.3) + uKey * pow(max(dot(N, H), 0.0), 50.0) * 0.25 + uAmb * pow(1.0 - max(dot(N, E), 0.0), 4.0) * 0.12), 1.0); }`;
export const lightU = () => ({ uAmb: { value: new THREE.Color(0.5, 0.5, 0.5) }, uKey: { value: new THREE.Color(0.7, 0.7, 0.7) }, uDir: { value: V(0.3, 0.9, 0.3) }, uFloor: { value: new THREE.Color(0.3, 0.28, 0.24) } });
export const propMaterial = () => new THREE.ShaderMaterial({ uniforms: { expo: U.expo, raw: U.raw, ...lightU() }, vertexShader: PROP_V, fragmentShader: PROP_F, side: THREE.DoubleSide });

// light arriving at one spot, from the lamps of that room
const tmpC = new THREE.Color();
export function lightAt(world, uni, x, y, z, k = 1) {
  const no = world.roomNo(x, z), A = [0, 0, 0], K = [0, 0, 0], D = [0, 0, 0]; let tot = 0;
  for (const l of world.lights) { if (l.room !== no) continue; const dx = l.x - x, dy = l.y - y, dz = l.z - z, r2 = dx * dx + dy * dy + dz * dz + 0.35, r = Math.sqrt(r2), e = l.w * (l.dir === 'down' ? Math.max(0.12, dy / r) : 0.55) / r2; tmpC.set(l.color); A[0] += tmpC.r * l.w; A[1] += tmpC.g * l.w; A[2] += tmpC.b * l.w; K[0] += tmpC.r * e; K[1] += tmpC.g * e; K[2] += tmpC.b * e; D[0] += dx / r * e; D[1] += dy / r * e; D[2] += dz / r * e; tot += e; }
  const area = world.rooms[no]?.world.reduce((s, q) => s + (q.x2 - q.x1) * (q.z2 - q.z1), 0) || 10, m = Math.max(0.35, Math.min(1.5, (A[0] + A[1] + A[2]) / 3 / area * 3.2)), s = (A[0] + A[1] + A[2]) / 3 || 1, a = (tot ? A.map(v => v / s) : [1, 0.97, 0.9]);
  const L = Math.hypot(...D) || 1, set = (u, v) => { u.value.r += (v[0] - u.value.r) * k; u.value.g += (v[1] - u.value.g) * k; u.value.b += (v[2] - u.value.b) * k; };
  set(uni.uAmb, a.map(v => v * (0.3 + 0.2 * m))); set(uni.uFloor, [a[0] * 0.3 * m, a[1] * 0.27 * m, a[2] * 0.21 * m]); set(uni.uKey, K.map(v => Math.min(1.1, v * 0.62))); uni.uDir.value.lerp(V(D[0] / L, Math.max(0.35, D[1] / L), D[2] / L).normalize(), k).normalize();
}

// soft round shadow under a thing
let blobTex = null; const blob = () => { if (blobTex) return blobTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(0.45, 'rgba(0,0,0,.3)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (blobTex = new THREE.CanvasTexture(c)); };
export const blobShadow = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.006; m.scale.set(0.75, 0.62, 1); return m; };
