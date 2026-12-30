// Finds walking paths through the office and lists every seat. No drawing here.
import { chairOf } from 'office/furniture.js';
import { leafOf, leafGap } from 'office/crowd.js';
const S = 0.12, R = 0.21;

export function makeNav(world) {
  const all = world.rooms.flatMap(r => r.world), x0 = Math.min(...all.map(r => r.x1)) - 0.5, z0 = Math.min(...all.map(r => r.z1)) - 0.5, nx = Math.ceil((Math.max(...all.map(r => r.x2)) + 0.5 - x0) / S), nz = Math.ceil((Math.max(...all.map(r => r.z2)) + 0.5 - z0) / S);
  const hard = new Uint8Array(nx * nz), leaf = new Uint8Array(nx * nz), cost = new Float32Array(nx * nz).fill(1), id = (i, j) => i + j * nx, cell = (x, z) => [Math.max(0, Math.min(nx - 1, Math.round((x - x0) / S))), Math.max(0, Math.min(nz - 1, Math.round((z - z0) / S)))];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * S, z = z0 + j * S; if (!world.roomAt(x, z)) { let inside = false; for (const [a, b] of [[0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]]) if (world.roomAt(x + a, z + b)) inside = true; if (!inside) { hard[id(i, j)] = 1; continue; } } let d = 9; for (const c of world.colliders) { const dx = Math.max(c.x1 - x, 0, x - c.x2), dz = Math.max(c.z1 - z, 0, z - c.z2); d = Math.min(d, Math.hypot(dx, dz)); if (d < R) break; } if (d < R) hard[id(i, j)] = 1; else if (d < 0.42) cost[id(i, j)] += (0.42 - d) * 7; }
  const seats = findSeats(world); for (const s of seats) { const [a, b] = cell(s.x, s.z); for (let j = b - 3; j <= b + 3; j++) for (let i = a - 3; i <= a + 3; i++) if (i >= 0 && j >= 0 && i < nx && j < nz && Math.hypot(i - a, j - b) * S < 0.36) cost[id(i, j)] += 6; }
  for (const d of world.doors) { if (d.locked) continue; const was = d.now; d.set(1); const [ax, az] = leafOf(d), [a, b] = cell(ax, az); for (let j = b - 11; j <= b + 11; j++) for (let i = a - 11; i <= a + 11; i++) if (i >= 0 && j >= 0 && i < nx && j < nz) { const l = leafGap(d, x0 + i * S, z0 + j * S); if (l < 0.2) cost[id(i, j)] += 25; if (l < 0.27) leaf[id(i, j)] = 1; } d.set(was); }
  const onLeaf = (x, z) => { const [i, j] = cell(x, z); return leaf[id(i, j)] === 1; }; // here an open door leaf would stand
  const free = (x, z) => { const [i, j] = cell(x, z); return !hard[id(i, j)]; };
  const nearest = (x, z) => { const [a, b] = cell(x, z); if (!hard[id(a, b)]) return [a, b]; for (let r = 1; r < 14; r++) { let best = null, m = 1e9; for (let j = b - r; j <= b + r; j++) for (let i = a - r; i <= a + r; i++) { if (i < 0 || j < 0 || i >= nx || j >= nz || hard[id(i, j)]) continue; const px = x0 + i * S, pz = z0 + j * S, d = Math.hypot(px - x, pz - z) + (wallBetween(px, pz, x, z) ? 5 : 0); if (d < m) { m = d; best = [i, j]; } } if (best && m < 5) return best; } return [a, b]; };
  const wallBetween = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.04); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; if (world.walls.some(w => x > w.x1 && x < w.x2 && z > w.z1 && z < w.z2)) return true; } return false; };
  const clear = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (S * 0.5)); let c = 0; for (let k = 0; k <= n; k++) { const [i, j] = cell(ax + (bx - ax) * k / n, az + (bz - az) * k / n), q = id(i, j); if (hard[q]) return false; c = Math.max(c, cost[q]); } return c < 3.5; };
  const g = new Float32Array(nx * nz), from = new Int32Array(nx * nz), mark = new Int32Array(nx * nz); let run = 0;
  function path(ax, az, bx, bz, around = []) { // -> list of [x, z]. around: people to walk around
    const extra = []; for (const [x, z] of around) { const [a, b] = cell(x, z); for (let j = b - 4; j <= b + 4; j++) for (let i = a - 4; i <= a + 4; i++) if (i >= 0 && j >= 0 && i < nx && j < nz && Math.hypot(x0 + i * S - x, z0 + j * S - z) < 0.5) { cost[id(i, j)] += 30; extra.push(id(i, j)); } }
    try { return find(ax, az, bx, bz); } finally { for (const q of extra) cost[q] -= 30; }
  }
  function find(ax, az, bx, bz) {
    const [si, sj] = nearest(ax, az), [ei, ej] = nearest(bx, bz), s = id(si, sj), e = id(ei, ej); run++; const heap = [[0, s]]; g[s] = 0; mark[s] = run; from[s] = -1; const h = q => Math.hypot(q % nx - ei, (q / nx | 0) - ej);
    const push = it => { let k = heap.length; heap.push(it); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= it[0]) break; heap[k] = heap[p]; k = p; } heap[k] = it; }, pop = () => { const top = heap[0], it = heap.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= it[0]) break; heap[k] = heap[c]; k = c; } heap[k] = it; } return top; };
    let ok = false; while (heap.length) { const [f, q] = pop(); if (q === e) { ok = true; break; } if (f > g[q] + h(q) + 0.01) continue; const i = q % nx, j = q / nx | 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const n = id(a, b); if (hard[n] || (di && dj && (hard[id(a, j)] || hard[id(i, b)]))) continue; const c = g[q] + (di && dj ? 1.414 : 1) * cost[n]; if (mark[n] !== run || c < g[n] - 1e-4) { mark[n] = run; g[n] = c; from[n] = q; push([c + h(n), n]); } } }
    if (!ok) return null; const pts = []; for (let q = e; q !== -1; q = from[q]) pts.push([x0 + (q % nx) * S, z0 + (q / nx | 0) * S]); pts.reverse(); const out = [pts[0]]; let k = 0; while (k < pts.length - 1) { let n = Math.min(pts.length - 1, k + 28); while (n > k + 1 && !clear(...pts[k], ...pts[n])) n--; out.push(pts[n]); k = n; } return out;
  }
  return { path, free, onLeaf, seats, wallBetween, nearest: (x, z) => { const [i, j] = nearest(x, z); return [x0 + i * S, z0 + j * S]; } };
}

export const local = (it, lx, lz) => [it.x + Math.cos(it.yaw) * lx + Math.sin(it.yaw) * lz, it.z - Math.sin(it.yaw) * lx + Math.cos(it.yaw) * lz];
function findSeats(world) {
  const out = [], add = (it, lx, lz, turn, h, kind, desk = null) => { const [x, z] = local(it, lx, lz); out.push({ x, z, yaw: it.yaw + turn, h, kind, desk, flat: it.flat, room: world.roomAt(x, z)?.id, item: it, by: null }); };
  for (const it of world.items) { const o = it.o;
    if (it.type === 'workstation') { const [cx, cz, t] = chairOf(o.seed); add(it, cx, cz, Math.PI + t, 0.5, 'desk', it); }
    else if (it.type === 'execDesk' && o.chair === 'office') add(it, 0, 0.72, Math.PI, 0.5, 'desk', it);
    else if (it.type === 'officeChair') { const near = world.items.find(d => (d.type === 'plainDesk' || d.type === 'zDesk') && Math.hypot(d.x - it.x, d.z - it.z) < 1); add(it, 0, 0, 0, 0.5, near ? 'desk' : it.room === 'b-meeting' ? 'meeting' : 'chair', near || null); }
    else if (it.type === 'cafeChair') add(it, 0, 0, 0, 0.455, it.room === 'c-hall' ? 'cafe' : 'chair');
    else if (it.type === 'sofa') for (const s of [-1, 1]) add(it, s * (o.w / 4 - 0.05), 0.16, 0, 0.5, 'sofa');
  } return out;
}
