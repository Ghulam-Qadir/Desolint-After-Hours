// Keeps people solid: nobody stands inside another person, the player, a wall or a door leaf. Also finds free places to stand.
const R = 0.3, SEAT = 0.17, clamp = (v, a, b) => Math.min(b, Math.max(a, v)); // R: body radius while standing. Two standing people keep 0.6 m, so swinging arms do not touch

// ---- doors: the leaf is a thin wall that turns ----
export function leafOf(d) { const g = d.group, r = g.rotation.y, L = d.size[0], x = g.position.x, z = g.position.z; return [x, z, x + Math.cos(r) * L, z - Math.sin(r) * L]; }
export function leafGap(d, x, z, out) { const [ax, az, bx, bz] = leafOf(d), dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), nx = x - ax - dx * k, nz = z - az - dz * k, l = Math.hypot(nx, nz); if (out) { if (l > 1e-4) { out.x = nx / l; out.z = nz / l; } else { const n = Math.hypot(dx, dz); out.x = -dz / n; out.z = dx / n; } } return l - 0.025; }
// turns the doors a little. A door stops when it would squeeze somebody
const nudge = { x: 0, z: 0 };
export function turnDoors(doors, dt, bodies) {
  let moved = false; for (const d of doors) { const t = d.open ? 1 : 0; if (d.now === t) continue; const was = d.now, near = bodies.filter(b => Math.hypot(b.x - d.center[0], b.z - d.center[1]) < 1.8), before = near.map(b => leafGap(d, b.x, b.z)), k = was + Math.sign(t - was) * dt * 1.5; d.set(clamp(Math.abs(t - k) < dt * 1.6 ? t : k, 0, 1));
    if (near.some((b, i) => { const n = leafGap(d, b.x, b.z); return n < 0.15 && n < before[i] - 1e-5; })) { d.set(was); for (const b of near) if (b.push && leafGap(d, b.x, b.z, nudge) < 0.24) b.push(nudge.x * dt * 0.8, nudge.z * dt * 0.8); continue; } moved = true; } return moved;
}

export function makeCrowd(world, nav, people) {
  const all = () => people.filter(p => p.here && p.y < 0.35), sits = p => p.mode === 'sit' || !!p.move?.up, keep = (a, b) => (sits(a) ? SEAT : R) + (sits(b) ? SEAT : R), n = { x: 0, z: 0 };
  const inWall = (x, z, r = 0.11) => world.colliders.some(c => { const dx = Math.max(c.x1 - x, 0, x - c.x2), dz = Math.max(c.z1 - z, 0, z - c.z2); return dx * dx + dz * dz < r * r; });
  const ok = (x, z, ox, oz) => (nav.free(x, z) || !nav.free(ox, oz)) && (!inWall(x, z) || inWall(ox, oz));
  // moves p, sliding along walls. Returns false when nothing was possible
  const move = (p, x, z) => { if (ok(p.x + x, p.z + z, p.x, p.z)) { p.x += x; p.z += z; } else if (Math.abs(x) > 1e-5 && ok(p.x + x, p.z, p.x, p.z)) p.x += x; else if (Math.abs(z) > 1e-5 && ok(p.x, p.z + z, p.x, p.z)) p.z += z; else return false; return true; };
  const others = (p, me) => [...all().filter(q => q !== p), ...(me.gone ? [] : [me])];
  // is this place free for p? People who walk count at the place they go to
  const clear = (p, x, z, me, d = 0.64) => others(p, me).every(q => { const a = q.goal && q.mode === 'walk' ? q.goal : [q.x, q.z]; return Math.hypot(a[0] - x, a[1] - z) >= (q.mode === 'sit' ? 0.44 : d); });
  function spot(p, x, z, me, away = []) { // the nearest free place to stand
    if (!away.length && !nav.onLeaf(x, z) && clear(p, x, z, me)) return [x, z]; const room = world.roomNo(x, z);
    for (let r = away.length ? 0.7 : 0.6; r < 2.6; r += 0.14) for (let i = 0; i < 18; i++) { const a = i * 2.4 + p.i, q = [x + Math.sin(a) * r, z + Math.cos(a) * r]; if (!nav.free(...q) || nav.onLeaf(...q) || (!away.length && world.roomNo(...q) !== room) || !clear(p, ...q, me) || away.some(w => Math.hypot(w[0] - q[0], w[1] - q[1]) < 0.62) || world.doors.some(d => Math.hypot(d.center[0] - q[0], d.center[1] - q[1]) < 0.75 || leafGap(d, ...q) < 0.3) || nav.wallBetween(x, z, ...q)) continue; return q; }
    return null;
  }
  // pushes bodies apart. seen(p): does the player see this person? Then move softly
  function solve(dt, me, seen = () => false) {
    const L = all(), at = L.map(p => [p.x, p.z]), weight = p => p.mini || sits(p) || p.move ? 0 : p.talking ? 0.05 : p.mode === 'walk' ? 1 : 0.35, W = L.map(weight), shift = move;
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i < L.length; i++) { const p = L[i]; for (let j = i + 1; j < L.length; j++) { const q = L[j], w = W[i] + W[j]; if (!w) continue; let dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); const m = keep(p, q); if (d >= m) continue; if (d < 1e-3) { dx = Math.sin(i * 2.4 + 1); dz = Math.cos(i * 2.4 + 1); d = 1; dx *= 1e-3; dz *= 1e-3; d = 1e-3; } const k = (m - d) / d / w; shift(p, dx * k * W[i], dz * k * W[i]); shift(q, -dx * k * W[j], -dz * k * W[j]); }
        if (!W[i]) continue; if (!me.gone) { const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz) || 1e-3, m = 0.47; if (d < m) shift(p, dx / d * (m - d), dz / d * (m - d)); }
        for (const o of world.doors) { if (Math.abs(o.center[0] - p.x) > 1.6 || Math.abs(o.center[1] - p.z) > 1.6) continue; const l = leafGap(o, p.x, p.z, n); if (l < 0.22) shift(p, n.x * (0.22 - l), n.z * (0.22 - l)); } }
    }
    L.forEach((p, i) => { const dx = p.x - at[i][0], dz = p.z - at[i][1], d = Math.hypot(dx, dz), max = 2.4 * dt; if (d > max && seen(p)) { p.x = at[i][0] + dx / d * max; p.z = at[i][1] + dz / d * max; } });
  }
  return { move, solve, spot, clear, others, inWall, ok, all, keep };
}
