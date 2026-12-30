// Where the loose things lie in the morning: a football, paper balls, bottles, mugs, books and boxes.
import { local } from 'office/nav.js';

export function placeThings(world, phys) {
  const put = (kind, x, z, from = 1.35, yaw = 0) => { const y = phys.ground(x, z, from), K = phys.KIND[kind], half = K.r || (K.cyl ? K.cyl[1] / 2 : K.lift ? 0 : K.box[1] / 2); return phys.add(kind, x, y + half + 0.004, z, yaw); };
  const on = (type, list, skip = 0, count = 1) => world.items.filter(i => i.type === type).slice(skip, skip + count).forEach(i => list.forEach(([kind, x, z, yaw = 0]) => put(kind, ...local(i, x, z), 1.35, i.yaw + yaw)));
  // a free corner of a room, away from doors and seats
  const corner = (id, seats, n = 0) => { const L = [], gap = (x, z) => { let d = 9; for (const c of world.colliders) d = Math.min(d, Math.hypot(Math.max(c.x1 - x, 0, x - c.x2), Math.max(c.z1 - z, 0, z - c.z2))); return d; }; for (const r of world.rooms.filter(k => k.id === id).flatMap(k => k.world)) for (let x = r.x1 + 0.28; x < r.x2 - 0.25; x += 0.1) for (let z = r.z1 + 0.28; z < r.z2 - 0.25; z += 0.1) { if (gap(x, z) < 0.24 || world.doors.some(d => Math.hypot(d.center[0] - x, d.center[1] - z) < 1.3) || seats.some(s => Math.hypot(s.x - x, s.z - z) < 0.75)) continue; const near = [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].filter(([a, b]) => gap(x + a, z + b) < 0.02).length; if (near > 1) L.push([x, z]); } const out = []; for (const p of L) if (out.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.7)) out.push(p); return out[n % (out.length || 1)] || null; };
  return seats => {
    const desk = world.items.find(i => i.o.mine); for (const [x, z] of [[-0.42, 0.16], [-0.36, 0.21], [-0.45, 0.23]]) put('paper', ...local(desk, x, z)); put('book', ...local(desk, 0.4, -0.02), 1.35, desk.yaw + 0.3);
    on('cafeTable', [['bottle', 0.12, 0.1], ['mug', -0.13, 0.05, 1]], 0, 2); on('meetingTable', [['bottle', 0.35, 0.18], ['bottle', -0.5, -0.2], ['book', 0.05, -0.2, 0.4], ['mug', -0.2, 0.22, 2]]); on('marbleTable', [['book', 0.3, 0.05, 0.2]]);
    const pong = world.items.find(i => i.type === 'pingpong'); { const [x, z] = local(pong, 0, 1.05); put('football', x, z, 0.3); } for (const k of [0.35, -0.4]) { const [x, z] = local(pong, k, 0.95); put('tennis', x, z, 0.3); }
    for (const [room, n, high] of [['c-game', 0, 2], ['a-staff', 0, 2], ['b-hall', 0, 1]]) { const c = corner(room, seats, n); if (c) for (let k = 0; k < high; k++) phys.add('box', c[0], 0.134 + k * 0.264, c[1], k * 0.25); }
  };
}
