// Draws only the rooms that can be seen from where the player stands, through doors and openings.
// Seen from above: start with the view angle, and narrow it at every opening on the way to the next room.
const TAU = Math.PI * 2, STEP = 0.05;
export function makeVisibility(world) {
  const { rooms, roomNo, walls, doors, root } = world, links = rooms.map(() => []), parts = rooms.map(() => []), always = [];
  // ---- openings: places where two rooms touch and no wall is between them ----
  const solid = (x, z) => walls.some(w => x > w.x1 - 0.002 && x < w.x2 + 0.002 && z > w.z1 - 0.002 && z < w.z2 + 0.002), list = rooms.flatMap((r, no) => r.world.map(k => ({ ...k, no })));
  list.forEach((a, i) => list.slice(i + 1).forEach(b => {
    if (a.no === b.no) return;
    for (const [p, q, s, t] of [['x1', 'x2', 'z1', 'z2'], ['z1', 'z2', 'x1', 'x2']]) { // side by side along one axis, overlapping on the other
      const [u, v] = a[q] <= b[p] + 0.02 ? [a, b] : b[q] <= a[p] + 0.02 ? [b, a] : []; if (!u || v[p] - u[q] > 0.35) continue;
      const lo = Math.max(a[s], b[s]), hi = Math.min(a[t], b[t]), c = (u[q] + v[p]) / 2; let from = null; const add = to => { if (from !== null && to - from > 0.03) { const L = p === 'x1' ? { x1: c, z1: from, x2: c, z2: to } : { x1: from, z1: c, x2: to, z2: c }; L.half = (v[p] - u[q]) / 2; const mx = (L.x1 + L.x2) / 2, mz = (L.z1 + L.z2) / 2; L.door = doors.find(d => Math.hypot(d.center[0] - mx, d.center[1] - mz) < 0.35) || null; links[a.no].push({ ...L, to: b.no }); links[b.no].push({ ...L, to: a.no }); } from = null; };
      for (let m = lo + 0.005; m <= hi; m += STEP) { const free = p === 'x1' ? !solid(c, m) : !solid(m, c); if (free && from === null) from = Math.max(lo, m - STEP); if (!free) add(m); } add(hi);
    }
  }));
  // ---- which shapes belong to which room (a door belongs to both sides) ----
  const owner = new Map(); doors.forEach(d => { const n = new Set(); links.forEach((l, no) => l.forEach(k => { if (k.door === d) { n.add(no); n.add(k.to); } })); for (const g of [d.group, d.extra]) if (g) owner.set(g, [...n]); });
  const walkTree = (o, own) => { own = owner.get(o) || own; if (o.isMesh && o.userData.kind !== 'cap') { const r = own?.length ? own : [o.userData.room]; if (r[0] === undefined || r[0] === null || r[0] < 0) always.push(o); else r.forEach(no => parts[no].push(o)); } o.children.forEach(c => walkTree(c, own)); }; walkTree(root, null);
  const meshes = new Set(parts.flat()), seen = new Uint8Array(rooms.length);
  const wrap = a => a - TAU * Math.round(a / TAU);
  function visit(no, x, z, mid, half, path) { // the open view angle is mid +- half
    seen[no] = 1; if (path.length > 9) return; path.push(no);
    for (const L of links[no]) {
      if (path.includes(L.to)) continue; if (L.door && !L.door.clear && !L.door.open && L.door.now === 0) continue;
      const dx = L.x2 - L.x1, dz = L.z2 - L.z1, len = dx * dx + dz * dz, k = Math.max(0, Math.min(1, ((x - L.x1) * dx + (z - L.z1) * dz) / len)), dist = Math.hypot(L.x1 + k * dx - x, L.z1 + k * dz - z);
      if (dist < 0.45 + L.half) { visit(L.to, x, z, mid, half, path); continue; } // standing in the opening
      const a = Math.atan2(L.z1 - z, L.x1 - x), b = a + wrap(Math.atan2(L.z2 - z, L.x2 - x) - a), c = wrap((a + b) / 2 - mid), h = Math.abs(b - a) / 2 + 0.02, lo = Math.max(-half, c - h), hi = Math.min(half, c + h); if (hi > lo) visit(L.to, x, z, mid + (lo + hi) / 2, (hi - lo) / 2, path);
    } path.pop();
  }
  const extra = []; // sprites and other things tagged with a room
  return {
    links, seen, tag(o, no) { const e = extra.find(q => q[0] === o); if (e) e[1] = no; else extra.push([o, no]); },
    showAll() { meshes.forEach(m => { m.visible = true; }); extra.forEach(([o]) => { o.visible = true; }); seen.fill(1); },
    drawAll() { meshes.forEach(m => { m.visible = true; }); extra.forEach(([o]) => { o.visible = true; }); }, // draws everything, but keeps what the player can really see
    update(camera, yaw, pitch) {
      const p = camera.position, t = Math.tan(camera.fov * Math.PI / 360), diag = Math.atan(t * camera.aspect / Math.max(0.15, Math.cos(pitch) - Math.abs(Math.sin(pitch)) * t)), half = Math.abs(pitch) > 0.95 ? Math.PI : Math.min(Math.PI, diag + 0.06), mid = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
      seen.fill(0); const here = new Set(); for (const [dx, dz] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) { const no = roomNo(p.x + dx, p.z + dz); if (no >= 0 && (dx || dz ? !here.size || roomNo(p.x, p.z) < 0 : true)) here.add(no); }
      if (!here.size) return this.showAll(); here.forEach(no => visit(no, p.x, p.z, mid, half, []));
      meshes.forEach(m => { m.visible = false; }); parts.forEach((l, no) => { if (seen[no]) for (const m of l) m.visible = true; }); for (const [o, no] of extra) o.visible = !!seen[no];
    },
  };
}
