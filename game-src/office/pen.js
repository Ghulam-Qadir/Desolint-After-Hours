// Pen: draws shapes with a colour and a surface type, and merges them into few draw calls (one set per room).
// Shapes have small rounded edges so they catch light like real objects.
import * as THREE from 'three';
import { SURF, surfId, guess } from 'office/surfaces.js';

const col = new THREE.Color(), m = new THREE.Matrix4(), nm = new THREE.Matrix3(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---- shape makers: { p: positions, n: normals, uv: metres, i: indices, c?: colours per vertex } ----
const G = () => ({ p: [], n: [], uv: [], i: [] });
const face = (g, a, b, c, out) => { const P = k => g.p.slice(k * 3, k * 3 + 3), n = cross(sub(P(b), P(a)), sub(P(c), P(a))); dot(n, out) >= 0 ? g.i.push(a, b, c) : g.i.push(a, c, b); };

export function boxGeo(w, h, d, r = 0, step = 0.5) { // box with rounded-looking edges
  const g = G(), H = [w / 2, h / 2, d / 2], long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, id = {};
  for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
    let b = (a + 1) % 3, c = (a + 2) % 3; if (b === long || (c !== long && H[b] > H[c])) [b, c] = [c, b]; // c carries the wood grain
    const nb = Math.min(12, Math.max(1, Math.ceil(2 * H[b] / step))), nc = Math.min(12, Math.max(1, Math.ceil(2 * H[c] / step))), base = g.p.length / 3, K = (i, j) => base + i * (nc + 1) + j;
    for (let i = 0; i <= nb; i++) for (let j = 0; j <= nc; j++) { const P = [0, 0, 0], N = [0, 0, 0]; P[a] = s * H[a]; N[a] = s; P[b] = -(H[b] - r) + 2 * (H[b] - r) * i / nb; P[c] = -(H[c] - r) + 2 * (H[c] - r) * j / nc; g.p.push(...P); g.n.push(...N); g.uv.push(P[b] + s * 0.13 + a * 0.21, P[c]); }
    const out = [0, 0, 0]; out[a] = s; for (let i = 0; i < nb; i++) for (let j = 0; j < nc; j++) { face(g, K(i, j), K(i + 1, j), K(i, j + 1), out); face(g, K(i + 1, j), K(i + 1, j + 1), K(i, j + 1), out); }
    for (const sb of [1, -1]) for (const sc of [1, -1]) { const k = [0, 0, 0]; k[a] = s; k[b] = sb; k[c] = sc; id[a + ':' + k] = K(sb > 0 ? nb : 0, sc > 0 ? nc : 0); }
  }
  if (r > 0) {
    for (let c = 0; c < 3; c++) { const a = (c + 1) % 3, b = (c + 2) % 3; for (const sa of [1, -1]) for (const sb of [1, -1]) { const k = t => { const z = [0, 0, 0]; z[a] = sa; z[b] = sb; z[c] = t; return z; }, o = [0, 0, 0]; o[a] = sa; o[b] = sb; const A1 = id[a + ':' + k(1)], A0 = id[a + ':' + k(-1)], B1 = id[b + ':' + k(1)], B0 = id[b + ':' + k(-1)]; face(g, A0, A1, B0, o); face(g, A1, B1, B0, o); } }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) { const k = [x, y, z]; face(g, id['0:' + k], id['1:' + k], id['2:' + k], k); }
  }
  return g;
}
function padGeo(w, h, d, r, s = 3, puff = 0) { // soft cushion: big round edges, top can bulge
  const g = G(), H = [w / 2, h / 2, d / 2], R = Math.min(r, ...H);
  for (let a = 0; a < 3; a++) for (const t of [1, -1]) {
    const b = (a + 1) % 3, c = (a + 2) % 3, line = L => { const o = []; for (let i = 0; i <= s; i++) o.push(-L + R * i / s); const mid = Math.max(1, Math.ceil((2 * L - 2 * R) / 0.22)); for (let i = 1; i < mid; i++) o.push(-L + R + (2 * L - 2 * R) * i / mid); for (let i = 0; i <= s; i++) o.push(L - R + R * i / s); return o; };
    const lb = line(H[b]), lc = line(H[c]), base = g.p.length / 3, K = (i, j) => base + i * lc.length + j, out = [0, 0, 0]; out[a] = t;
    for (const x of lb) for (const y of lc) { const P = [0, 0, 0]; P[a] = t * H[a]; P[b] = x; P[c] = y; const I = P.map((k, i) => Math.max(-H[i] + R, Math.min(H[i] - R, k))), N = unit(sub(P, I)), Q = I.map((k, i) => k + N[i] * R); if (puff && a === 1) Q[1] += t * puff * (1 - (x / H[b]) ** 2) * (1 - (y / H[c]) ** 2); if (puff && a === 2) Q[2] += t * puff * (1 - (x / H[b]) ** 2) * (1 - (y / H[c]) ** 2); g.p.push(...Q); g.n.push(...N); g.uv.push(x, y); }
    for (let i = 0; i < lb.length - 1; i++) for (let j = 0; j < lc.length - 1; j++) { if (lb[i + 1] - lb[i] < 1e-6 || lc[j + 1] - lc[j] < 1e-6) continue; face(g, K(i, j), K(i + 1, j), K(i, j + 1), out); face(g, K(i + 1, j), K(i + 1, j + 1), K(i, j + 1), out); }
  }
  return g;
}
function latheGeo(prof, seg) { // prof: [radius, y] from bottom to top; repeat a point for a sharp edge
  const g = G(), n = prof.length, N = prof.map((k, i) => { const a = i && (prof[i - 1][0] !== k[0] || prof[i - 1][1] !== k[1]) ? prof[i - 1] : k, b = i < n - 1 && (prof[i + 1][0] !== k[0] || prof[i + 1][1] !== k[1]) ? prof[i + 1] : k, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  let L = 0; for (let i = 0; i < n; i++) { if (i) L += Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]); for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = prof[i][0]; g.p.push(c * r, prof[i][1], s * r); g.n.push(c * N[i][0], N[i][1], s * N[i][0]); g.uv.push(Math.abs(N[i][1]) > 0.9 ? c * r : a * Math.max(0.03, r), Math.abs(N[i][1]) > 0.9 ? s * r : L); } }
  for (let i = 0; i < n - 1; i++) { if (prof[i][0] === prof[i + 1][0] && prof[i][1] === prof[i + 1][1]) continue; for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; if (prof[i][0] > 0) g.i.push(a, b, a + 1); if (prof[i + 1][0] > 0) g.i.push(a + 1, b, b + 1); } }
  return g;
}
function surfGeo(fn, nu, nv, t, colour) { // curved sheet with thickness; fn(u, v) -> [x, y, z] for u, v in 0..1
  const g = G(), k = 1e-3; if (colour) g.c = []; const P = [], N = [], U = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, w = j / nv, a = fn(u, w), du = sub(fn(Math.min(1, u + k), w), fn(Math.max(0, u - k), w)), dv = sub(fn(u, Math.min(1, w + k)), fn(u, Math.max(0, w - k))); P.push(a); N.push(unit(cross(du, dv))); U.push([u, w]); }
  const su = Math.hypot(...sub(fn(1, 0.5), fn(0, 0.5))), sv = Math.hypot(...sub(fn(0.5, 1), fn(0.5, 0.5))) + Math.hypot(...sub(fn(0.5, 0.5), fn(0.5, 0))), K = (i, j) => i * (nv + 1) + j, cnt = P.length;
  for (const s of [1, -1]) P.forEach((a, i) => { g.p.push(a[0] + (s < 0 ? -t * N[i][0] : 0), a[1] + (s < 0 ? -t * N[i][1] : 0), a[2] + (s < 0 ? -t * N[i][2] : 0)); g.n.push(...N[i].map(x => x * s)); g.uv.push(U[i][0] * su, U[i][1] * sv); if (colour) g.c.push(colour(U[i][0], U[i][1], s)); });
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = K(i, j), b = K(i + 1, j), c = K(i, j + 1), d = K(i + 1, j + 1); g.i.push(a, b, c, b, d, c); const o = cnt; g.i.push(a + o, c + o, b + o, b + o, c + o, d + o); }
  const rim = (a, b, flip) => { const o = cnt; flip ? g.i.push(a, b, a + o, b, b + o, a + o) : g.i.push(a, a + o, b, b, a + o, b + o); };
  for (let i = 0; i < nu; i++) { rim(K(i, 0), K(i + 1, 0), false); rim(K(i, nv), K(i + 1, nv), true); } for (let j = 0; j < nv; j++) { rim(K(0, j), K(0, j + 1), true); rim(K(nu, j), K(nu, j + 1), false); }
  return g;
}
function tubeGeo(pts, r, seg, div) { const c = new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(...a)), false, 'centripetal'), n = Math.max(1, pts.length === 2 ? 1 : (pts.length - 1) * div), t = new THREE.TubeGeometry(c, n, r, seg), L = c.getLength(), u = t.attributes.uv.array, g = { p: [...t.attributes.position.array], n: [...t.attributes.normal.array], uv: [], i: [...t.index.array] }; for (let i = 0; i < u.length; i += 2) g.uv.push(u[i + 1] * r * 6.28, u[i] * L); return g; }

class Bucket { constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.s = []; this.i = []; } }
let count = 0; // gives every shape its own patch of texture
export const resetPen = () => { count = 0; };

export class Pen {
  // roomOf(x, z) -> room number, used to group shapes and pick the right reflections
  constructor(roomOf, room = null) { this.b = new Map(); this.decals = []; this.base = new THREE.Matrix4(); this.roomOf = roomOf; this.room = room; }
  at(x, y, z, yaw = 0) { this.base.makeRotationY(yaw).setPosition(x, y, z); return this; }
  put(g, c, x, y, z, o = {}) {
    m.compose(p.set(x, y, z), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), one).premultiply(this.base); nm.getNormalMatrix(m);
    let room = this.room; if (room === null) { v.set(0, 0, 0).applyMatrix4(m); room = this.roomOf(v.x, v.z); }
    const kind = o.mat || 'solid', key = kind + '|' + Math.max(0, room) + (this.shared ? '|shared' : ''); let b = this.b.get(key); if (!b) this.b.set(key, b = new Bucket());
    const k0 = b.p.length / 3, n = g.p.length / 3, s = surfId(o.m || guess(c)), rnd = ++count, ox = (rnd * 0.377) % 1, oy = (rnd * 0.619) % 1; col.set(c || '#fff');
    for (let i = 0; i < n; i++) {
      v.fromArray(g.p, i * 3).applyMatrix4(m); b.p.push(v.x, v.y, v.z); v.fromArray(g.n, i * 3).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z);
      b.uv.push(g.uv[i * 2] + ox, g.uv[i * 2 + 1] + oy); if (g.c) col.set(g.c[i]); b.c.push(col.r, col.g, col.b); b.s.push(s);
    }
    for (const i of g.i) b.i.push(i + k0); return this;
  }
  // for the physics: remember simple solid shapes, and which part of the mesh belongs to a chair or bin
  mark(k, w, h, d, x, y, z, o) { if (!this.log || this.inMove || Math.max(w, h, d) < 0.06 || w * h * d < 2e-5) return; m.compose(p.set(x, y, z), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), one).premultiply(this.base); this.log.push({ k, w, h, d, m: m.toArray() }); }
  movable(type, list, draw) { const size = new Map([...this.b.values()].map(b => [b, [b.p.length / 3, b.i.length]])), a = this.base.elements, o = { type, x: a[12], z: a[14], yaw: Math.atan2(a[8], a[10]) }; this.inMove = true; draw(); this.inMove = false; o.parts = [...this.b.values()].map(b => ({ b, v0: size.get(b)?.[0] || 0, v1: b.p.length / 3, i0: size.get(b)?.[1] || 0, i1: b.i.length })).filter(r => r.v1 > r.v0); list.push(o); }
  // for the 3D file: which triangles and pictures belong to this piece of furniture
  track(type, list, draw) { if (!list) return draw(); const size = new Map([...this.b.values()].map(b => [b, b.i.length])), a = this.base.elements, d0 = this.decals.length, o = { type, x: a[12], z: a[14], yaw: Math.atan2(a[8], a[10]) }; draw(); o.parts = [...this.b.values()].map(b => ({ b, i0: size.get(b) || 0, i1: b.i.length })).filter(r => r.i1 > r.i0); o.decals = this.decals.slice(d0); list.push(o); }
  box(w, h, d, x, y, z, c, o = {}) { this.mark('b', w, h, d, x, y, z, o); const t = Math.min(w, h, d); return this.put(boxGeo(w, h, d, o.r ?? (t < 0.009 ? 0 : Math.min(0.006, t * 0.22)), o.step), c, x, y, z, o); }
  pad(w, h, d, x, y, z, c, o = {}) { this.mark('b', w, h, d, x, y, z, o); return this.put(padGeo(w, h, d, o.r ?? 0.04, o.s ?? 2, o.puff), c, x, y, z, o); }
  cyl(r1, r2, h, x, y, z, c, o = {}) { if (Math.max(r1, r2) > 0.05) this.mark('c', Math.max(r1, r2), h, 1, x, y, z, o); const b = Math.min(0.004, h * 0.2, r1 * 0.3 || 1, r2 * 0.3 || 1), H = h / 2, P = [[0, -H], [r2 - b, -H], [r2, -H + b], [r1, H - b], [r1 - b, H], [0, H]]; // caps flat, side round
    const g = latheGeo(P, o.seg || 14), s = (o.seg || 14) + 1; for (let j = 0; j < s; j++) for (const [r, t] of [[1, -1], [4, 1]]) { const k = (r * s + j) * 3; g.n[k] = 0; g.n[k + 1] = t; g.n[k + 2] = 0; } for (let j = 0; j < s; j++) for (const r of [2, 3]) { const k = (r * s + j) * 3, a = j / (s - 1) * 6.28318; g.n[k] = Math.cos(a); g.n[k + 1] = 0; g.n[k + 2] = Math.sin(a); }
    return this.put(g, c, x, y, z, o); }
  lathe(prof, x, y, z, c, o = {}) { if (!o.rx && !o.rz) { const R = Math.max(...prof.map(k => k[0])), a = prof[0][1], b = prof.at(-1)[1]; if (R > 0.05) this.mark('c', R, Math.abs(b - a), 1, x, y + (a + b) / 2, z, o); } return this.put(latheGeo(prof, o.seg || 16), c, x, y, z, o); }
  surf(fn, nu, nv, t, x, y, z, c, o = {}) { return this.put(surfGeo(fn, nu, nv, t, o.colour), c, x, y, z, o); }
  tube(pts, r, c, o = {}) { return this.put(tubeGeo(pts, r, o.seg || 7, o.div || 4), c, o.x || 0, o.y || 0, o.z || 0, o); }
  ball(r, x, y, z, c, o = {}) { const s = o.s || [1, 1, 1], t = new THREE.SphereGeometry(r, o.seg || 14, Math.max(5, (o.seg || 14) * 0.7 | 0)), P = [...t.attributes.position.array], N = [...t.attributes.normal.array], uv = []; for (let i = 0; i < P.length; i += 3) { uv.push(P[i] * s[0], P[i + 1] * s[1] + P[i + 2]); const n = unit([N[i] / s[0], N[i + 1] / s[1], N[i + 2] / s[2]]); for (let k = 0; k < 3; k++) { P[i + k] *= s[k]; N[i + k] = n[k]; } } return this.put({ p: P, n: N, uv, i: [...t.index.array] }, c, x, y, z, o); }
  ring(r, t, x, y, z, c, o = {}) { const g = new THREE.TorusGeometry(r, t, r > 0.15 ? 7 : 5, r > 0.1 ? 22 : 14); const u = [...g.attributes.uv.array].map((k, i) => i % 2 ? k * t * 6 : k * r * 6); return this.put({ p: [...g.attributes.position.array], n: [...g.attributes.normal.array], uv: u, i: [...g.index.array] }, c, x, y, z, o); }
  // straight bar between two points
  bar(a, b, t, c, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), g = o.round ? latheGeo([[o.t2 || t / 2, -L / 2], [t / 2, L / 2]], o.seg || 8) : boxGeo(t, L, o.t2 || t, Math.min(0.005, t * 0.2)), Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    for (const k of ['p', 'n']) for (let i = 0; i < g[k].length; i += 3) v.fromArray(g[k], i).applyQuaternion(Q).toArray(g[k], i);
    const M = A.add(B).multiplyScalar(0.5); return this.put(g, c, M.x, M.y, M.z, o);
  }
  // one bent leaf growing from (x, y, z): yaw = direction, rise = up/down angle
  leaf(x, y, z, yaw, rise, len, wid, c, o = {}) {
    const g = G(), D = [Math.cos(yaw), Math.sin(yaw)], S = [-D[1], D[0]], bend = o.bend ?? 0.5, pts = [[0, 0.12], [0.35, 1], [0.7, 0.75], [1, 0.04]]; let X = 0, Y = 0, L = 0;
    pts.forEach(([t, w], i) => { const a = rise - bend * t, dl = (t - L) * len; X += Math.cos(a) * dl; Y += Math.sin(a) * dl; L = t; const n = o.n || [-Math.sin(a) * D[0], Math.cos(a), -Math.sin(a) * D[1]]; for (const s of [-1, 1]) { g.p.push(D[0] * X + S[0] * s * w * wid / 2, Y + w * wid * 0.12, D[1] * X + S[1] * s * w * wid / 2); g.n.push(...unit([n[0] + S[0] * s * -0.25, n[1], n[2] + S[1] * s * -0.25])); g.uv.push(s * 0.03 * w, t * 0.1); } if (i) { const k = i * 2; g.i.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
    return this.put(g, c, x, y, z, { m: 'leaf', mat: 'leaf', ...o });
  }
  soft() { return this; } // real shadows are baked now
  // textured picture facing +z (or lying flat when o.flat). o.m = surface, o.cloth = hanging fabric with folds
  pic(tex, w, h, x, y, z, o = {}) {
    const st = o.cloth ? 0.07 : 0.3, nx = Math.max(1, Math.ceil(w / st)), ny = Math.max(1, Math.ceil(h / st)), g = { p: [], n: [], uv: [], um: [], i: [] };
    const f = (a, b) => o.cloth ? 0.012 + 0.009 * Math.sin(a * 13 + b * 2.2) * (0.4 + b * 0.6) + 0.007 * Math.sin(a * 29 - b * 5) + 0.006 * Math.sin(b * 9 + a * 3) : 0;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx, b = 1 - j / ny, X = (a - 0.5) * w, Y = (b - 0.5) * h, k = 0.002, dx = (f(a + k, 1 - b) - f(a - k, 1 - b)) / (2 * k * w), dy = -(f(a, 1 - b + k) - f(a, 1 - b - k)) / (2 * k * h), n = unit([-dx, -dy, 1]); o.flat ? (g.p.push(X, 0, -Y), g.n.push(0, 1, 0)) : (g.p.push(X, Y, f(a, 1 - b)), g.n.push(...n)); g.uv.push(a, b); g.um.push(X, Y); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; g.i.push(a, c, b, b, c, d); }
    m.compose(p.set(x, y, z), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, 0)), one).premultiply(this.base); nm.getNormalMatrix(m); let room = this.room; if (room === null) { v.set(0, 0, 0.1).applyMatrix4(m); room = this.roomOf(v.x, v.z); }
    for (let i = 0; i < g.p.length; i += 3) { v.fromArray(g.p, i).applyMatrix4(m).toArray(g.p, i); v.fromArray(g.n, i).applyMatrix3(nm).normalize().toArray(g.n, i); }
    this.decals.push({ g, tex, w, h, glow: !!o.glow, room, s: surfId(o.m || (o.cloth ? 'cloth' : 'paint')) }); return this;
  }
  build(name) { // -> group of meshes. userData.bake marks the ones that need baked light per vertex
    const root = new THREE.Group(); root.name = name;
    const geo = (P, N, uv, idx, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const a = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 4 + k] = Math.round(N[i * 3 + k] * 127); g.setAttribute('normal', new THREE.BufferAttribute(a, 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.setAttribute('aLight', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(128), 4, true)); return g; };
    const info = (s, r, n, S) => { const a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = S ? S[i] : s; a[i * 4 + 1] = r; } return new THREE.BufferAttribute(a, 4, false); };
    for (const [key, b] of this.b) { const [kind, room, shared] = key.split('|'), n = b.p.length / 3, g = geo(b.p, b.n, b.uv, b.i, n), c = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[i * 4 + k] = Math.round(Math.sqrt(b.c[i * 3 + k]) * 255); g.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('aInfo', info(0, +room, n, b.s)); const mesh = new THREE.Mesh(g); mesh.name = `${name}:${kind}:${room}`; mesh.userData = { kind, room: shared ? undefined : +room, bake: kind !== 'glow' }; b.mesh = mesh; root.add(mesh); }
    const by = new Map(); this.decals.forEach(d => { const k = [d.tex, d.w, d.h, d.glow, d.s].join('|'); by.has(k) ? by.get(k).push(d) : by.set(k, [d]); });
    by.forEach(l => { const P = [], N = [], uv = [], um = [], idx = [], R = []; l.forEach(d => { const k = P.length / 3; P.push(...d.g.p); N.push(...d.g.n); uv.push(...d.g.uv); um.push(...d.g.um); d.i0 = idx.length; idx.push(...d.g.i.map(i => i + k)); d.i1 = idx.length; for (let i = 0; i < d.g.p.length / 3; i++) R.push(d.room); }); const n = P.length / 3, g = geo(P, N, uv, idx, n); g.setAttribute('aUm', new THREE.Float32BufferAttribute(um, 2)); const a = info(l[0].s, 0, n); R.forEach((r, i) => { a.array[i * 4 + 1] = r; }); g.setAttribute('aInfo', a);
      const mesh = new THREE.Mesh(g); mesh.name = `${name}:pic:${l[0].tex}`; mesh.userData = { kind: l[0].glow ? 'screen' : 'pic', tex: l[0].tex, w: l[0].w, h: l[0].h, bake: !l[0].glow }; l.forEach(d => { d.mesh = mesh; }); root.add(mesh); });
    return root;
  }
}
