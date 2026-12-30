// Turns the layout data into Three.js objects, plus the list of things that block walking and the list of lamps.
// Runs in the browser and in Node (tools/bake.mjs), so it only builds shapes; materials are added in materials.js.
import * as THREE from 'three';
import { FLATS, ROOMS, PAINT, WALLS, ITEMS, ART } from 'office/layout.js';
import { Pen, resetPen } from 'office/pen.js';
import { B, SOLID } from 'office/furniture.js';
import { surfId } from 'office/surfaces.js';

const T = 0.15, H = 3.0, DADO_Y = 1.15, BAND_Y = 2.05, OUT = '#b9b6ae', SKIRT = '#38190f', FRAME = '#26100a', WOOD = '#33160d';
export const CUT_Y = 1.45; // floor plan slices the building here
export const LM_W = 2048; // width of the baked light picture
const DIR = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] };

export const toWorld = (flat, x, n) => [FLATS[flat].x(x), FLATS[flat].z(n)];
const dirWorld = (flat, d) => [DIR[d][0] * FLATS[flat].sx, DIR[d][1] * FLATS[flat].sz];
const yawOf = ([x, z]) => Math.atan2(x, z);
const rectWorld = (flat, [x1, n1, x2, n2]) => { const a = toWorld(flat, x1, n1), b = toWorld(flat, x2, n2); return { x1: Math.min(a[0], b[0]), x2: Math.max(a[0], b[0]), z1: Math.min(a[1], b[1]), z2: Math.max(a[1], b[1]) }; };
const inside = (r, x, z) => x > r.x1 && x < r.x2 && z > r.z1 && z < r.z2;

const MOVE = new Set(['officeChair', 'cafeChair', 'redChair', 'bin']); // physics can move these
Pen.prototype.sub = function (type, x, z, yaw, o = {}) { // draw a part made of another furniture type
  const keep = this.base.clone(); this.base.multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)); const draw = () => B[type](this, { ceil: 3, ...o }); MOVE.has(type) && this.moves ? this.movable(type, this.moves, draw) : draw(); this.base.copy(keep);
};

export const rooms = ROOMS.map(r => ({ ...r, world: r.rects.map(k => rectWorld(r.flat, k)) }));
export const roomAt = (x, z) => rooms.find(r => r.world.some(k => inside(k, x, z)));
const roomNo = (x, z) => { let best = 0, m = 1e9; rooms.forEach((r, i) => r.world.forEach(k => { const d = Math.hypot(Math.max(k.x1 - x, 0, x - k.x2), Math.max(k.z1 - z, 0, z - k.z2)); if (d < m - 1e-6) { m = d; best = i; } })); return best; };
const paints = PAINT.map(p => ({ ...p, r: rectWorld(p.flat, p.rect), v: dirWorld(p.flat, p.dir) }));

// colours of the wall face seen from the room at (x, z); (vx, vz) points from the room to the wall
function finish(x, z, vx, vz) {
  const p = paints.find(q => q.v[0] === vx && q.v[1] === vz && inside(q.r, x + vx * 0.13, z + vz * 0.13));
  const r = roomAt(x, z); const no = r ? rooms.indexOf(r) : -1, wet = r?.floor === 'greytile'; if (p) return { wall: p.color, dado: p.dado, no };
  return r ? { wall: r.wall, dado: r.dado, band: r.band, no, wet } : { wall: OUT, no };
}
const at = (f, y) => y < DADO_Y ? f.dado || f.wall : y < BAND_Y ? f.band || f.wall : f.wall;

// flat pieces (walls, floors, ceilings): they get their light from one shared picture
// o = corner, u and v = edges (o + u + v is the opposite corner), uv = texture metres at o
const quads = []; let shared = false; // shared = side of a wall opening, seen from both rooms
function quad(o, u, v, n, color, surf, no, texel) { quads.push({ o, u, v, n, color, surf, no, texel, shared }); }
function wallFace(alongX, c, s, f, a, b, y1, y2, color) { // s: side the face looks to
  const surf = f.wet && (y2 <= BAND_Y + 0.01 || !f.dado) ? 'walltile' : 'paint', tx = f.no < 0 ? 0.5 : 0.055;
  alongX ? quad([a, y1, c], [b - a, 0, 0], [0, y2 - y1, 0], [0, 0, s], color, surf, f.no, tx) : quad([c, y1, a], [0, 0, b - a], [0, y2 - y1, 0], [s, 0, 0], color, surf, f.no, tx);
}

function buildWalls(pens, caps, colliders, doors) {
  for (const w of WALLS) {
    const F = FLATS[w.flat], pen = pens[w.flat], alongX = w.axis === 'x', t = w.t || T;
    const c = alongX ? F.z(w.at) : F.x(w.at), map = alongX ? F.x : F.z;            // fixed coord, local->world along the wall
    const lo = Math.min(map(w.a), map(w.b)) - T / 2 + 0.005, hi = Math.max(map(w.a), map(w.b)) + T / 2 - 0.005;
    const open = w.open.map(o => ({ ...o, lo: map(o.at) - o.w / 2, hi: map(o.at) + o.w / 2 }));
    const cuts = new Set([lo, hi]); open.forEach(o => { cuts.add(o.lo); cuts.add(o.hi); });
    const rects = [...rooms.flatMap(r => r.world), ...paints.map(p => p.r)];
    rects.forEach(r => (alongX ? [r.x1, r.x2] : [r.z1, r.z2]).forEach(v => v > lo + 0.02 && v < hi - 0.02 && cuts.add(v)));
    const cs = [...cuts].sort((a, b) => a - b);
    const box = (a, b, y1, y2, th, color, o) => alongX ? pen.box(b - a, y2 - y1, th, (a + b) / 2, (y1 + y2) / 2, c, color, o) : pen.box(th, y2 - y1, b - a, c, (y1 + y2) / 2, (a + b) / 2, color, o);
    pen.at(0, 0, 0);
    const strips = { 1: [], '-1': [] }, faceAt = (s, m) => { const off = s * (t / 2 + 0.06); return alongX ? finish(m, c + off, 0, -s) : finish(c + off, m, -s, 0); };
    for (let i = 0; i < cs.length - 1; i++) {
      const a = cs[i], b = cs[i + 1], mid = (a + b) / 2; if (b - a < 0.002) continue;
      const o = open.find(k => mid > k.lo && mid < k.hi), spans = !o ? [[0, H]] : o.kind === 'window' ? [[0, o.sill], [o.h, H]] : [[o.h, H]];
      for (const s of [1, -1]) { const f = faceAt(s, mid), key = JSON.stringify([f, spans]), last = strips[s].at(-1); if (last && last.key === key && Math.abs(last.b - a) < 1e-6) last.b = b; else strips[s].push({ key, f, spans, a, b }); }
      if (!o || o.kind === 'window') { const bx = alongX ? { x1: a, x2: b, z1: c - t / 2, z2: c + t / 2 } : { x1: c - t / 2, x2: c + t / 2, z1: a, z2: b }; colliders.push(bx); caps.box(bx.x2 - bx.x1, 0.01, bx.z2 - bx.z1, (bx.x1 + bx.x2) / 2, CUT_Y - 0.01, (bx.z1 + bx.z2) / 2, o ? '#6db3d8' : '#33363d', { mat: 'glow', r: 0, step: 99 }); }
    }
    for (const s of [1, -1]) for (const { f, spans, a, b } of strips[s]) for (const [y1, y2] of spans) {
      const e = c + s * t / 2, ys = [y1, ...(f.dado ? [DADO_Y] : []), ...(f.band ? [BAND_Y] : []), y2].filter(y => y >= y1 && y <= y2);
      for (let k = 0; k < ys.length - 1; k++) if (ys[k + 1] - ys[k] > 0.01) wallFace(alongX, e, s, f, a, b, ys[k], ys[k + 1], at(f, (ys[k] + ys[k + 1]) / 2));
      if (f.no < 0) continue; const strip = (h, d, y, color, o) => alongX ? pen.box(b - a, h, d, (a + b) / 2, y, e + s * d / 2, color, o) : pen.box(d, h, b - a, e + s * d / 2, y, (a + b) / 2, color, o);
      pen.room = f.no; if (y1 === 0) { strip(0.1, 0.012, 0.05, SKIRT, { m: 'gloss' }); if (f.dado && !f.band && y2 > DADO_Y) strip(0.024, 0.01, DADO_Y, '#d8cba6', { m: 'satin' }); }
      if (y2 === H && w.flat === 'B') { strip(0.04, 0.03, F.ceiling - 0.02, '#ece9df', { m: 'satin', r: 0 }); } pen.room = null;
    }
    // wall ends and the inside faces of openings
    const side = (v, s, y1, y2, f) => { const dy = [y1, ...(f.dado ? [DADO_Y] : []), y2].filter(y => y >= y1 && y <= y2); for (let k = 0; k < dy.length - 1; k++) wallFace(!alongX, v, s, f, c - t / 2, c + t / 2, dy[k], dy[k + 1], at(f, (dy[k] + dy[k + 1]) / 2)); };
    const near = v => { const f = faceAt(1, v); return f.no < 0 ? faceAt(-1, v) : f; }, endAt = (v, s) => { let f; for (const k of [0, 1, -1]) { const q = c + k * (t / 2 + 0.06); f = alongX ? finish(v + s * 0.06, q, -s, 0) : finish(q, v + s * 0.06, 0, -s); if (f.no >= 0) break; } return f; };
    shared = true; side(lo, -1, 0, H, endAt(lo, -1)); side(hi, 1, 0, H, endAt(hi, 1));
    for (const o of open) { const y1 = o.kind === 'window' ? o.sill : 0, f = near((o.lo + o.hi) / 2); side(o.lo, 1, y1, o.h, f); side(o.hi, -1, y1, o.h, f); for (const [y, s] of [[o.h, -1], ...(y1 ? [[y1, 1]] : [])]) { const W = o.hi - o.lo; alongX ? quad([o.lo, y, c - t / 2], [W, 0, 0], [0, 0, t], [0, s, 0], f.wall, 'paint', f.no, 0.04) : quad([c - t / 2, y, o.lo], [t, 0, 0], [0, 0, W], [0, s, 0], f.wall, 'paint', f.no, 0.04); } }
    shared = false; pen.shared = true; for (const o of open) {
      const W = o.hi - o.lo, mid = (o.lo + o.hi) / 2;
      if (o.kind === 'window') {
        box(o.lo, o.hi, o.sill, o.h, 0.02, '#0d1217', { m: 'dark' }); const f = '#5d5442';
        [[o.lo, o.lo + 0.05], [mid - 0.025, mid + 0.025], [o.hi - 0.05, o.hi]].forEach(([a, b]) => box(a, b, o.sill, o.h, 0.07, f)); box(o.lo, o.hi, o.sill, o.sill + 0.05, 0.07, f); box(o.lo, o.hi, o.h - 0.05, o.h, 0.07, f);
        if (o.blind) { const y = o.blind === 'full' ? o.sill - 0.08 : o.h - (o.blind === 'part' ? 0.3 : 0.06); box(o.lo - 0.08, o.hi + 0.08, y, o.h + 0.14, t + 0.05, w.flat === 'A' ? '#8a8480' : '#6f7378', { m: 'cloth' }); box(o.lo - 0.1, o.hi + 0.1, o.h + 0.12, o.h + 0.18, t + 0.1, '#6b6b6d'); box(o.lo - 0.08, o.hi + 0.08, y - 0.02, y, t + 0.06, '#dcdcda'); }
        continue;
      }
      if (o.kind !== 'gap') { const fr = { wood: FRAME, slide: FRAME, alu: '#8d7c4a', white: '#d9d8d2', glass: '#c9c8c2' }[o.kind], k = o.kind === 'glass' ? 0.03 : 0.07;
        box(o.lo, o.lo + k, 0, o.h, t + 0.04, fr); box(o.hi - k, o.hi, 0, o.h, t + 0.04, fr); box(o.lo, o.hi, o.h - k, o.h, t + 0.04, fr); }
      box(o.lo, o.hi, 0.001, 0.008, t + 0.06, SKIRT, { m: 'gloss' });
      if (o.kind !== 'gap') doors.push(makeDoor(w, o, c, t, map));
    } pen.shared = false;
  }
}

function makeDoor(w, o, c, t, map) {
  const F = FLATS[w.flat], alongX = w.axis === 'x', sLocal = o.hinge === '-' ? -1 : 1, s = alongX ? F.sx : F.sz;
  const inner = o.w - (o.kind === 'glass' ? 0.07 : 0.15), p0 = map(o.at + sLocal * inner / 2), along = -sLocal * s; // direction from hinge to handle
  const sw = dirWorld(w.flat, o.swing), d = alongX ? [along, 0] : [0, along];
  const dc = alongX ? [map(o.at), c] : [c, map(o.at)], no = roomNo(dc[0] + sw[0] * 0.3, dc[1] + sw[1] * 0.3), p = new Pen(null, no), W = inner, Hh = o.kind === 'alu' ? 2.05 : o.h - (o.kind === 'glass' ? 0.05 : 0.08), m = W / 2, side = Math.sign(d[0] * sw[1] - d[1] * sw[0]) || 1; // side: which local z faces the swing
  if (o.kind === 'glass') { p.box(W, Hh - 0.18, 0.012, m, Hh / 2, 0, '#b7cdbf', { mat: 'glass' }); p.box(W, Hh - 0.18, 0.006, m, Hh / 2, 0, '#c2d3c6', { mat: 'glass' }); p.box(W, 0.09, 0.03, m, 0.055, 0, '#aeb0b0'); p.box(W, 0.09, 0.03, m, Hh - 0.045, 0, '#aeb0b0'); for (const z of [-1, 1]) { p.cyl(0.014, 0.014, 0.6, W - 0.1, 1.05, z * 0.05, '#c6c8ca'); for (const y of [0.82, 1.28]) p.cyl(0.009, 0.009, 0.05, W - 0.1, y, z * 0.025, '#c6c8ca', { rx: Math.PI / 2, seg: 8 }); } p.box(0.2, 0.08, 0.02, m, 1.7, 0, '#19191b'); }
  else if (o.kind === 'alu') { const f = '#a08d52'; p.box(W, Hh, 0.01, m, Hh / 2, 0, '#a9c0c4', { mat: 'glass' }); p.box(0.07, Hh, 0.045, 0.035, Hh / 2, 0, f); p.box(0.07, Hh, 0.045, W - 0.035, Hh / 2, 0, f); [0.05, 0.98, Hh - 0.035].forEach(y => p.box(W, 0.08, 0.045, m, y, 0, f)); p.box(0.26, 0.1, 0.012, m, 1.72, 0.01, '#19191b'); }
  else if (o.kind === 'white') { p.box(W, Hh, 0.04, m, Hh / 2, 0, '#e6e6e2'); p.box(0.12, 0.03, 0.09, W - 0.09, 1.02, 0, '#1b1b1d'); p.box(0.05, 0.12, 0.06, W - 0.05, 1.05, 0, '#1b1b1d'); if (o.dart) for (const z of [0, Math.PI]) p.pic('dart', 0.42, 0.42, m, 1.62, z ? -0.03 : 0.03, { ry: z }); }
  else { p.box(W, Hh, 0.045, m, Hh / 2, 0, WOOD, { step: 0.35 }); if (o.id === 'entry' && w.flat === 'A') for (const [x, a] of [[0.33, 0.01], [0.7, -0.02]]) p.pic('notice', 0.21, 0.29, W * x, 1.62, -side * 0.034, { ry: side > 0 ? Math.PI : 0, m: 'paper' }); const hi = '#3f1d12', lo = '#220d07';
    for (const z of [-1, 1]) { const Z = z * 0.026; if (o.plank) { for (let i = 1; i < 5; i++) p.box(0.008, Hh - 0.3, 0.004, 0.1 + i * (W - 0.2) / 5, Hh / 2, Z, lo); p.box(W - 0.12, 0.09, 0.012, m, 0.92, Z, hi); p.box(W, 0.12, 0.012, m, Hh - 0.06, Z, hi); p.box(W, 0.12, 0.012, m, 0.06, Z, hi); p.box(0.1, Hh, 0.012, 0.05, Hh / 2, Z, hi); p.box(0.1, Hh, 0.012, W - 0.05, Hh / 2, Z, hi); }
      else [[0.27, 0.45, 0.62], [0.73, 0.45, 0.62], [0.27, 1.35, 0.95], [0.73, 1.35, 0.95]].forEach(([x, y, h]) => { p.box(W * 0.34, h, 0.006, W * x, y + 0.05, Z, hi); p.box(W * 0.24, h - 0.12, 0.01, W * x, y + 0.05, Z, WOOD); });
      p.box(0.04, 0.2, 0.008, W - 0.06, 1.02, z * 0.036, '#b9a67a'); p.tube([[W - 0.06, 1.05, z * 0.036], [W - 0.06, 1.05, z * 0.075], [W - 0.085, 1.05, z * 0.082], [W - 0.17, 1.045, z * 0.08]], 0.009, '#c9b889', { m: 'brass' }); }
    if (o.id === 'wc') p.pic('notice', 0.22, 0.3, m, 1.5, side * -0.034, { ry: side > 0 ? Math.PI : 0 }); }
  const g = p.build('door:' + w.flat + ':' + o.id), center = alongX ? [map(o.at), c] : [c, map(o.at)];
  const door = { id: `${w.flat}:${o.id}`, group: g, size: [W, Hh], center, clear: o.kind === 'glass' || o.kind === 'alu', locked: !!o.locked, open: o.angle > 0, angle: THREE.MathUtils.degToRad(o.angle || 85), now: 0, collider: alongX ? { x1: o.w / -2 + center[0], x2: o.w / 2 + center[0], z1: c - 0.05, z2: c + 0.05 } : { x1: c - 0.05, x2: c + 0.05, z1: center[1] - o.w / 2, z2: center[1] + o.w / 2 } };
  door.set = k => { // k: 0 closed .. 1 open
    door.now = k; let x = alongX ? p0 : c, z = alongX ? c : p0, dir = d;
    if (o.kind === 'slide') { const e = dirWorld(w.flat, 'N'), west = dirWorld(w.flat, 'W'); x += e[0] * 0.13 + west[0] * k * 0.72; z += e[1] * 0.13 + west[1] * k * 0.72; }
    else { const a = door.angle * k; dir = [d[0] * Math.cos(a) + sw[0] * Math.sin(a), d[1] * Math.cos(a) + sw[1] * Math.sin(a)]; }
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(-dir[1], dir[0]);
  };
  door.set(door.open ? 1 : 0);
  if (o.grille) { const q = new Pen(null, no), G = '#15100e', gw = o.w - 0.06; q.box(0.05, 2.1, 0.03, 0.025, 1.06, 0, G); q.box(0.05, 2.1, 0.03, gw, 1.06, 0, G); for (let i = 0; i < 15; i++) q.box(gw, i % 7 ? 0.018 : 0.05, 0.025, gw / 2, 0.05 + i * 0.146, 0, G); for (let i = 1; i < 4; i++) q.bar([gw * i / 4, 0.05, 0], [gw * (i + 1) / 4 - 0.05, 2.05, 0], 0.014, G); q.box(0.12, 0.3, 0.04, gw - 0.08, 1.05, 0, '#6b4a2f');
    door.extra = q.build('grille'); const x = c + dirWorld(w.flat, 'E')[0] * 0.1, z = map(o.at + o.w / 2 - 0.02), e = dirWorld(w.flat, 'E'); door.extra.position.set(x, 0, z); door.extra.rotation.y = Math.atan2(-(e[1]), e[0]); }
  return door;
}

function buildFloors() {
  rooms.forEach((r, no) => r.world.forEach(k => {
    const f = r.floor || 'tile', w = k.x2 - k.x1, d = k.z2 - k.z1, C = FLATS[r.flat].ceiling, color = { tile: '#c9bd9c', greytile: '#a9aaa4', carpet: '#7a2a22', turf: '#3f8f38' }[f];
    quad([k.x1, 0, k.z1], [w, 0, 0], [0, 0, d], [0, 1, 0], color, f, no, 0.03);
    quad([k.x1, C, k.z1], [w, 0, 0], [0, 0, d], [0, -1, 0], r.flat === 'A' ? '#dfdfdc' : r.id === 'c-lobby' ? '#eec993' : '#e6e5e1', r.flat === 'A' ? 'ceil' : 'plaster', no, 0.07);
  }));
}
// packs every flat piece into the light picture and makes the meshes (one per room)
function buildQuads() {
  quads.forEach(q => { q.nu = Math.max(2, Math.round(Math.hypot(...q.u) / q.texel) + 1); q.nv = Math.max(2, Math.round(Math.hypot(...q.v) / q.texel) + 1); });
  const order = quads.map((q, i) => i).sort((a, b) => quads[b].nv - quads[a].nv || a - b); let x = 0, y = 0, row = 0;
  for (const i of order) { const q = quads[i]; if (x + q.nu > LM_W) { x = 0; y += row; row = 0; } q.px = x; q.py = y; x += q.nu; row = Math.max(row, q.nv); }
  const lmH = Math.ceil((y + row) / 64) * 64, by = new Map(), root = new THREE.Group(), c = new THREE.Color(); quads.forEach(q => { const k = q.shared ? -1 : Math.max(0, q.no); by.has(k) ? by.get(k).push(q) : by.set(k, [q]); });
  for (const [no, list] of by) {
    const n = list.length * 4, P = new Float32Array(n * 3), N = new Int8Array(n * 4), U = new Float32Array(n * 2), LM = new Float32Array(n * 2), C = new Uint8Array(n * 4), I = new Uint8Array(n * 4), idx = [];
    list.forEach((q, k) => { c.set(q.color); const flip = (q.u[1] * q.v[2] - q.u[2] * q.v[1]) * q.n[0] + (q.u[2] * q.v[0] - q.u[0] * q.v[2]) * q.n[1] + (q.u[0] * q.v[1] - q.u[1] * q.v[0]) * q.n[2] < 0;
      for (let v = 0; v < 4; v++) { const a = v & 1, b = v >> 1, i = k * 4 + v; for (let d = 0; d < 3; d++) { P[i * 3 + d] = q.o[d] + a * q.u[d] + b * q.v[d]; N[i * 4 + d] = q.n[d] * 127; C[i * 4 + d] = Math.round(Math.sqrt([c.r, c.g, c.b][d]) * 255); }
        U[i * 2] = q.n[1] ? P[i * 3] : q.n[0] ? P[i * 3 + 2] : P[i * 3]; U[i * 2 + 1] = q.n[1] ? P[i * 3 + 2] : P[i * 3 + 1]; LM[i * 2] = (q.px + 0.5 + a * (q.nu - 1)) / LM_W; LM[i * 2 + 1] = (q.py + 0.5 + b * (q.nv - 1)) / lmH; I[i * 4] = surfId(q.surf); I[i * 4 + 1] = Math.max(0, q.no); }
      const o = k * 4; flip ? idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3) : idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aLm', new THREE.BufferAttribute(LM, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aInfo', new THREE.BufferAttribute(I, 4, false)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g); mesh.name = 'surf:' + no; mesh.userData = { kind: 'surf', room: no < 0 ? undefined : no, bake: false }; root.add(mesh);
  }
  return { root, lmH };
}

// lamps: [kind, power weight, colour, height below ceiling or fixed]. dir 'down' shines from a flat panel, 'all' from a bulb
const LAMP = { panelLight: { w: 3, c: '#f3f7ff', dir: 'down', sx: 0.56, sz: 0.56, y: -0.02 }, downlight: { w: 1, c: '#fff0d8', dir: 'down', sx: 0.13, sz: 0.13, y: -0.02 }, roundLight: { w: 2.4, c: '#f8f8ff', dir: 'down', sx: 0.32, sz: 0.32, y: -0.07 }, tubeLight: { w: 2.6, c: '#eef4ff', dir: 'down', sx: 1.2, sz: 0.05, y: -0.09 },
  wallLamp: { w: 1.5, c: '#f4f6ff', dir: 'all', sx: 0.06, sz: 0.06, sy: 0.12, out: 0.16 }, pendant: { w: 1.4, c: '#ffc27a', dir: 'all', sx: 0.1, sz: 0.1, sy: 0.1, y: -0.72 }, cageLamp: { w: 2.2, c: '#ffdcaa', dir: 'all', sx: 0.4, sz: 0.06, sy: 0.05, y: -0.62 }, spotRail: { w: 1.6, c: '#fff1dc', dir: 'down', sx: 0.6, sz: 0.05, y: -0.22 } };

const FRAMED = /^(frame|cert|goat|award|calligraphy)/, CLOTH = /^(gameon|banner|idea|birthday)/, CANVAS = /^(mountain|popart|sunset|canvas5|frog)/;
export function buildOffice(scene, pieces = null) { // pieces = []: also list every piece of furniture
  resetPen(); quads.length = 0;
  const pens = { A: new Pen(roomNo), B: new Pen(roomNo), C: new Pen(roomNo), L: new Pen(roomNo) }, caps = new Pen(roomNo), colliders = [], doors = [], items = [], lights = [];
  buildWalls(pens, caps, colliders, doors); const walls = colliders.slice(), solids = [], movable = []; for (const f in pens) { pens[f].log = solids; pens[f].moves = movable; }
  for (const f in ITEMS) ITEMS[f].forEach(([type, x, n, dir, o = {}], i) => {
    const pen = pens[f], [wx, wz] = toWorld(f, x, n), v = dirWorld(f, dir), F = FLATS[f]; let yaw = yawOf(v);
    const ax = [Math.cos(yaw), -Math.sin(yaw)]; pen.flip = Math.abs(ax[0]) > 0.5 ? Math.sign(ax[0] * F.sx) : Math.sign(ax[1] * F.sz);
    if (o.toward) { const [tx, tz] = toWorld(f, ...o.toward); yaw = Math.atan2(tx - wx, tz - wz) + Math.sin(i * 12.9) * 0.22; }
    if (!B[type]) throw new Error('Unknown item: ' + type);
    pen.at(wx, 0, wz, yaw); pen.room = roomNo(wx, wz); { const draw = () => B[type](pen, { seed: i, ceil: F.ceiling, ...o }); MOVE.has(type) ? pen.movable(type, movable, draw) : pen.track(type, pieces, draw); } pen.room = null;
    const s = SOLID[type]?.(o); if (s) { const side = Math.abs(Math.sin(yaw)) > 0.7, w = side ? s[1] : s[0], d = side ? s[0] : s[1]; colliders.push({ type, x1: wx - w / 2, x2: wx + w / 2, z1: wz - d / 2, z2: wz + d / 2 }); }
    if (type === 'kitchen') { const a = rectWorld(f, [o.x1, 0, o.x2, 0.75]), b = rectWorld(f, [o.x1, 0, o.x1 + 0.6, 1.7]); colliders.push(a, b); }
    const L = LAMP[type]; if (L) { const out = L.out || 0, turn = Math.abs(Math.sin(yaw)) > 0.7; lights.push({ type, dir: L.dir, w: L.w, color: L.c, room: roomNo(wx, wz), x: wx + Math.sin(yaw) * out, z: wz + Math.cos(yaw) * out, y: L.y ? F.ceiling + L.y : o.y || 2.1, sx: turn ? L.sz : L.sx, sz: turn ? L.sx : L.sz, sy: L.sy || 0 }); }
    items.push({ id: `${f}:${type}:${i}`, type, flat: f, x: wx, z: wz, yaw, room: roomAt(wx, wz)?.id, o: { seed: i, ...o } }); // hooks for gameplay later
  });
  for (const f in ART) ART[f].forEach(([tex, x, n, dir, y, w, h]) => {
    const pen = pens[f], [wx, wz] = toWorld(f, x, n), v = dirWorld(f, dir), cut = /^(goat|award[457])$/.test(tex); pen.at(wx, 0, wz, yawOf(v)); pen.room = roomNo(wx + v[0] * 0.2, wz + v[1] * 0.2); pen.track('picture_' + tex, pieces, () => {
    if (FRAMED.test(tex)) { const b = Math.min(0.022, w * 0.07), k = '#141415'; pen.box(w, h, 0.01, 0, y, 0.006, k); if (!cut) { pen.box(b, h, 0.02, -w / 2 + b / 2, y, 0.012, k); pen.box(b, h, 0.02, w / 2 - b / 2, y, 0.012, k); pen.box(w, b, 0.02, 0, y - h / 2 + b / 2, 0.012, k); pen.box(w, b, 0.02, 0, y + h / 2 - b / 2, 0.012, k); } pen.pic(tex, w, h, 0, y, cut ? 0.0125 : 0.0118, { m: 'poster' }); }
    else if (CLOTH.test(tex)) pen.pic(tex, w, h, 0, y, 0.012, { cloth: true });
    else if (CANVAS.test(tex)) { if (tex !== 'canvas5') pen.box(w, h, 0.028, 0, y, 0.014, '#5b5a58', { m: 'cloth' }); pen.pic(tex, w, h, 0, y, 0.0295, { m: 'cloth' }); }
    else if (tex === 'logo') for (let k = 0; k < 7; k++) pen.pic(tex, w, h, 0, y, 0.004 + k * 0.0035, { m: 'satin' }); // letters stand off the wall
    else if (tex === 'signBlack') { pen.box(w, h, 0.012, 0, y, 0.006, '#17171a', { m: 'gloss' }); pen.pic(tex, w, h, 0, y, 0.0135, { m: 'gloss' }); }
    else pen.pic(tex, w, h, 0, y, 0.004, { m: 'paint' }); });
    pen.room = null;
  });
  { const [x, z] = toWorld('A', 4.275, 0.8); pens.L.at(x, 0, z, Math.PI / 2).box(0.3, 0.2, 0.012, 0.1, 2.38, 0.008, '#19191b', { m: 'gloss' }).pic('plate', 0.3, 0.2, 0.1, 2.38, 0.018, { m: 'gloss' }); }
  buildFloors();
  const root = new THREE.Group(); root.name = 'office'; for (const f in pens) root.add(pens[f].build(f));
  const { root: flat, lmH } = buildQuads(); root.add(flat); doors.forEach(d => { root.add(d.group); if (d.extra) root.add(d.extra); });
  const capMesh = caps.build('caps'); capMesh.visible = false; capMesh.traverse(m => { m.userData.bake = false; m.userData.kind = 'cap'; }); root.add(capMesh); scene.add(root); root.updateMatrixWorld(true);
  return { root, capMesh, solids, movable, walls, colliders, doors, items, rooms, roomAt, roomNo, lights, quads: quads.slice(), lmH };
}
