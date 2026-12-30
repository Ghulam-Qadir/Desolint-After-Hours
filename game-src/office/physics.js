// Real physics (Rapier engine): walls, furniture, doors and people are solid; chairs roll, bins tip over, balls bounce, boxes stack.
// Only maths and moving things here. What happens in the game when something is hit is decided in game.js.
import * as THREE from 'three';
import * as props from 'office/props.js';
import { lightAt, blobShadow } from 'office/proplight.js';

const WALL = 1, BLOCK = 2, REAL = 4, PLAYER = 8, PERSON = 16, CHAIR = 32, OBJ = 64, DOOR = 128, GATE = 256, STEP = 1 / 60, g = (is, hits) => (is << 16) | hits, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const G = { wall: g(WALL, PLAYER | CHAIR | OBJ), block: g(BLOCK, PLAYER), real: g(REAL, OBJ | CHAIR), player: g(PLAYER, WALL | BLOCK | PERSON | CHAIR | OBJ | GATE | DOOR), person: g(PERSON, PLAYER | CHAIR | OBJ), chair: g(CHAIR, WALL | REAL | PLAYER | PERSON | CHAIR | OBJ | GATE | DOOR), obj: g(OBJ, 511), held: g(OBJ, WALL | REAL | OBJ | DOOR), fly: g(OBJ, 511 & ~PLAYER), door: g(DOOR, OBJ | PLAYER | CHAIR), gate: g(GATE, PLAYER | CHAIR) };
// loose things: shape, weight, bounce
const KIND = { football: { name: 'football', make: props.football, r: 0.11, kg: 0.42, bounce: 0.68, roll: 0.5, speed: 8 }, tennis: { name: 'tennis ball', make: props.tennisBall, r: 0.033, kg: 0.06, bounce: 0.72, roll: 0.5, speed: 9 }, paper: { name: 'paper ball', make: props.paperBall, r: 0.036, kg: 0.02, bounce: 0.25, roll: 1.6, speed: 5.6 }, box: { name: 'box', make: props.carton, box: [0.34, 0.26, 0.28], kg: 1.6, bounce: 0.08, speed: 4 }, bottle: { name: 'bottle', make: props.bottle, cyl: [0.034, 0.21], kg: 0.3, bounce: 0.2, speed: 6 }, mug: { name: 'mug', make: props.mug, cyl: [0.041, 0.098], kg: 0.3, bounce: 0.12, speed: 5 }, book: { name: 'book', make: props.notebook, box: [0.15, 0.018, 0.21], lift: 0.009, kg: 0.35, bounce: 0.05, speed: 5 } };

export async function makePhysics(world, scene, vis) {
  let R; try { R = (await import('@dimforge/rapier3d-compat')).default; await R.init(); } catch (e) { console.warn('No physics engine: ' + e.message); return null; }
  const W = new R.World({ x: 0, y: -9.81, z: 0 }); W.timestep = STEP; const events = new R.EventQueue(true), of = new Map(), loose = [], movers = [], people = []; let on = {};
  const fixed = W.createRigidBody(R.RigidBodyDesc.fixed()), still = (d, k, f = 0.7) => W.createCollider(d.setCollisionGroups(k).setFriction(f), fixed), rect = (c, h, k) => still(R.ColliderDesc.cuboid((c.x2 - c.x1) / 2, h / 2, (c.z2 - c.z1) / 2).setTranslation((c.x1 + c.x2) / 2, h / 2, (c.z1 + c.z2) / 2), k, 0);
  // ---- things that never move ----
  const rooms = world.rooms.flatMap(r => r.world), x1 = Math.min(...rooms.map(r => r.x1)), x2 = Math.max(...rooms.map(r => r.x2)), z1 = Math.min(...rooms.map(r => r.z1)), z2 = Math.max(...rooms.map(r => r.z2));
  for (const y of [-0.5, 3.4]) still(R.ColliderDesc.cuboid((x2 - x1) / 2 + 2, 0.5, (z2 - z1) / 2 + 2).setTranslation((x1 + x2) / 2, y, (z1 + z2) / 2), G.wall); for (const c of world.walls) rect(c, 3, G.wall); for (const c of world.colliders) if (!world.walls.includes(c) && c.type !== 'bin') rect(c, 2.2, G.block);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (const o of world.solids) { m.fromArray(o.m).decompose(p, q, s); still((o.k === 'c' ? R.ColliderDesc.cylinder(o.h / 2, o.w) : R.ColliderDesc.cuboid(o.w / 2, o.h / 2, o.d / 2)).setTranslation(p.x, p.y, p.z).setRotation(q), G.real); } world.solids.length = 0;
  // ---- doors: the leaf pushes loose things, a closed door stops people ----
  const doors = world.doors.map(d => { const b = W.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()); W.createCollider(R.ColliderDesc.cuboid(d.size[0] / 2, d.size[1] / 2, 0.025).setTranslation(d.size[0] / 2, d.size[1] / 2, 0).setCollisionGroups(G.door), b); const gate = rect(d.collider, 2.2, G.gate); return { d, b, gate, now: -1 }; });
  const moveDoors = () => { for (const o of doors) if (o.now !== o.d.now) { o.now = o.d.now; o.b.setNextKinematicTranslation(o.d.group.position); o.b.setNextKinematicRotation(o.d.group.quaternion); o.gate.setEnabled(o.now < 0.03); } };
  // ---- the player: a body with weight that walks where you steer ----
  const me = W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, 0.85, 0).lockRotations().enabledTranslations(true, false, true).setGravityScale(0).setCanSleep(false)), meC = W.createCollider(R.ColliderDesc.capsule(0.6, 0.2).setMass(70).setFriction(0).setCollisionGroups(G.player).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), me); of.set(meC.handle, { me: true }); me.setEnabled(false); const pos = { x: 0, z: 0, px: 0, pz: 0 }; let vel = null, slow = 1;

  // ---- chairs and bins that are part of the office model: they get their own shape when they move for the first time ----
  function lift(o) { // cut it out of the big room mesh
    o.group = new THREE.Group(); const c = Math.cos(o.yaw), n = Math.sin(o.yaw); for (const { b, v0, v1, i0, i1 } of o.parts) { const src = b.mesh.geometry, A = src.attributes, geo = new THREE.BufferGeometry(), idx = src.index.array.slice(i0, i1).map(i => i - v0); for (const k in A) geo.setAttribute(k, new THREE.BufferAttribute(A[k].array.slice(v0 * A[k].itemSize, v1 * A[k].itemSize), A[k].itemSize, A[k].normalized)); geo.setIndex([...idx]);
      const P = geo.attributes.position.array, N = geo.attributes.normal.array; for (let i = 0; i < v1 - v0; i++) { const x = P[i * 3] - o.x, z = P[i * 3 + 2] - o.z; P[i * 3] = c * x - n * z; P[i * 3 + 2] = n * x + c * z; const a = N[i * 4], e = N[i * 4 + 2]; N[i * 4] = Math.round(c * a - n * e); N[i * 4 + 2] = Math.round(n * a + c * e); }
      const mesh = new THREE.Mesh(geo, b.mesh.material); mesh.renderOrder = b.mesh.renderOrder; mesh.frustumCulled = false; o.group.add(mesh); src.index.array.fill(v0, i0, i1); src.index.needsUpdate = true; } if (o.type !== 'bin') { const b = blobShadow(); b.scale.set(0.8, 0.8, 1); o.group.add(b); } scene.add(o.group); o.room = -1; }
  for (const o of world.movable) {
    const bin = o.type === 'bin', wheels = o.type === 'officeChair', d = R.RigidBodyDesc.dynamic().setTranslation(o.x, bin ? 0.002 : 0, o.z).setRotation(q.setFromAxisAngle(Y, o.yaw)).setLinearDamping(bin ? 0.4 : wheels ? 2.6 : 6).setAngularDamping(bin ? 0.6 : wheels ? 2.2 : 7); if (!bin) d.enabledRotations(false, true, false).enabledTranslations(true, false, true); const b = W.createRigidBody(d), add = (c, kg) => { const C = W.createCollider(c.setMass(kg).setFriction(bin ? 0.5 : 0.15).setCollisionGroups(bin ? G.obj : G.chair).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), b); of.set(C.handle, o); };
    if (bin) { add(R.ColliderDesc.cylinder(0.006, 0.1).setTranslation(0, 0.006, 0), 0.4); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; add(R.ColliderDesc.cuboid(0.04, 0.135, 0.005).setTranslation(Math.sin(a) * 0.115, 0.14, Math.cos(a) * 0.115).setRotation(q.setFromAxisAngle(Y, a)), 0.05); } }
    else { if (wheels) add(R.ColliderDesc.cylinder(0.23, 0.25).setTranslation(0, 0.26, 0), 9); else add(R.ColliderDesc.cylinder(0.22, 0.21).setTranslation(0, 0.24, 0), 5); if (o.type !== 'redChair') add(R.ColliderDesc.cuboid(0.2, 0.22, 0.035).setTranslation(0, wheels ? 0.8 : 0.65, wheels ? -0.22 : -0.19), 1); }
    Object.assign(o, { body: b, chair: !bin, wheels, home: true, at: new THREE.Vector3(o.x, 0, o.z), rot: new THREE.Quaternion().setFromAxisAngle(Y, o.yaw) }); b.sleep(); movers.push(o);
  }
  function place(o, dt) { // draw it where the body is
    const t = o.body.translation(), r = o.body.rotation(); o.group.position.set(t.x, t.y, t.z); o.group.quaternion.set(r.x, r.y, r.z, r.w); const no = world.roomNo(t.x, t.z);
    if (no !== o.room) { o.room = no; vis.tag(o.group, no); if (o.parts) for (const k of o.group.children) if (k.geometry.attributes.aInfo) { const a = k.geometry.attributes.aInfo; for (let i = 1; i < a.array.length; i += 4) a.array[i] = no; a.needsUpdate = true; } }
    if (o.uni) lightAt(world, o.uni, t.x, t.y + 0.1, t.z, dt ? 0.15 : 1); return vis.seen[no] === 1; }
  // ---- loose things ----
  function add(kind, x, y, z, yaw = 0) {
    const K = KIND[kind], b = W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(q.setFromAxisAngle(Y, yaw)).setLinearDamping(0.05).setAngularDamping(K.roll || (K.cyl ? 1.6 : 0.5)).setCcdEnabled(true)), d = K.r ? R.ColliderDesc.ball(K.r) : K.cyl ? R.ColliderDesc.cylinder(K.cyl[1] / 2, K.cyl[0]) : R.ColliderDesc.cuboid(...K.box.map(k => k / 2)); if (K.lift) d.setTranslation(0, K.lift, 0);
    const c = W.createCollider(d.setMass(K.kg).setRestitution(K.bounce).setFriction(0.6).setCollisionGroups(G.obj).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), b), group = K.make(), o = { kind, name: K.name, K, body: b, col: c, group, uni: group.userData.uni, room: -1, start: [x, y, z, yaw], old: { x: 0, y: 0, z: 0 } }; scene.add(group); of.set(c.handle, o); loose.push(o); return o; }

  // ---- people ----
  function person(p) { const b = W.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.85, 0)), c = W.createCollider(R.ColliderDesc.capsule(0.6, 0.25).setCollisionGroups(G.person).setFriction(0.3), b); b.setEnabled(false); const o = { p, b, c, on: false }; of.set(c.handle, { person: p }); people.push(o); return o; }
  function movePeople() { for (const o of people) { const p = o.p, want = !!p.here && !p.mini && p.y < 0.4; if (want !== o.on) { o.on = want; o.b.setEnabled(want); if (want) o.b.setTranslation({ x: p.x, y: 0.85, z: p.z }, true); } if (want && o.sit !== (p.mode === 'sit')) { o.sit = p.mode === 'sit'; o.c.setRadius(o.sit ? 0.2 : 0.25); } if (want && (o.x !== p.x || o.z !== p.z)) { const far = Math.hypot(p.x - o.x, p.z - o.z) > 0.5; o.x = p.x; o.z = p.z; const t = { x: p.x, y: p.mode === 'sit' ? 0.62 : 0.85, z: p.z }; far ? o.b.setTranslation(t, false) : o.b.setNextKinematicTranslation(t); } } }

  const calm = o => { o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true); };
  // a chair rolls back to its place because somebody wants to sit on it
  const chairAt = (x, z) => movers.find(o => o.chair && Math.hypot(o.x - x, o.z - z) < 0.06);
  function sitOn(seat, now) { const o = chairAt(seat.x, seat.z); if (!o || o.sat) return; o.sat = true; if (o.home || now) return settleChair(o); o.back = { t: now ? 1 : 0, p: { ...o.body.translation() }, r: new THREE.Quaternion().copy(o.body.rotation()) }; o.body.setBodyType(R.RigidBodyType.KinematicPositionBased, false); }
  function settleChair(o) { o.back = null; o.body.setBodyType(o.sat ? R.RigidBodyType.Fixed : R.RigidBodyType.Dynamic, false); o.body.setTranslation(o.at, false); o.body.setRotation(o.rot, false); o.body.setLinvel({ x: 0, y: 0, z: 0 }, false); o.body.setAngvel({ x: 0, y: 0, z: 0 }, false); if (!o.sat) o.body.sleep(); o.home = true; if (o.group) place(o, 0); }
  function leave(seat, push) { const o = chairAt(seat.x, seat.z); if (!o || !o.sat) return; o.sat = false; o.back = null; o.body.setBodyType(R.RigidBodyType.Dynamic, true); calm(o); if (push && o.wheels) o.body.applyImpulse({ x: -Math.sin(o.yaw) * 5, y: 0, z: -Math.cos(o.yaw) * 5 }, true); }

  let held = null, acc = 0, clock = 0; const target = new THREE.Vector3(), turn = new THREE.Quaternion();
  function fixedStep() {
    clock += STEP; moveDoors(); movePeople(); if (vel) me.setLinvel({ x: vel[0] * slow, y: 0, z: vel[1] * slow }, true);
    for (const o of movers) if (o.back) { const k = Math.min(1, (o.back.t += STEP / 0.55)), e = k * k * (3 - 2 * k); p.copy(o.back.p).lerp(o.at, e); q.copy(o.back.r).slerp(o.rot, e); o.body.setNextKinematicTranslation(p); o.body.setNextKinematicRotation(q); if (k >= 1) settleChair(o); }
    if (held) { const t = held.body.translation(); v.set(target.x - t.x, target.y - t.y, target.z - t.z); held.far = v.length() > 1.2 ? held.far + STEP : 0; if (held.far > 0.35 && clock - held.taken > 0.8) held.lost = true; v.multiplyScalar(16).clampLength(0, 9); held.body.setLinvel(v, true); const r = q.copy(held.body.rotation()).invert().premultiply(turn); if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w); held.body.setAngvel({ x: r.x * 16, y: r.y * 16, z: r.z * 16 }, true); }
    for (const o of loose) if (!o.body.isSleeping()) { const l = o.body.linvel(); o.old = { x: l.x, y: l.y, z: l.z }; if (o.free && clock > o.free) { o.free = 0; o.col.setCollisionGroups(G.obj); } }
    pos.px = pos.x; pos.pz = pos.z; W.step(events);
    for (const o of movers) if (!o.sat && !o.back && !o.body.isSleeping()) { const l = o.body.linvel(), v = Math.hypot(l.x, l.y, l.z), t = o.body.translation(); if (!(v < 60) || !(Math.abs(t.x) + Math.abs(t.z) < 90)) { api.trouble.push([o.type, v]); home(o); } else if (v > 4.5) o.body.setLinvel({ x: l.x * 4.5 / v, y: l.y * 4.5 / v, z: l.z * 4.5 / v }, true); } const t = me.translation(); pos.x = t.x; pos.z = t.z;
    events.drainCollisionEvents((a, b, begin) => { if (!begin) return; let A = of.get(a), B = of.get(b); if (B?.kind || (B?.me && !A?.kind)) [A, B] = [B, A];
      if (A?.kind) { const l = A.body.linvel(), hit = Math.hypot(l.x - A.old.x, l.y - A.old.y, l.z - A.old.z), sp = Math.hypot(A.old.x, A.old.y, A.old.z); if (B?.person) on.hitPerson?.(B.person, A, sp); else if (B?.me) { if (A.K.r > 0.05 && vel) { const f = Math.hypot(...vel); if (f > 0.4) A.body.applyImpulse({ x: vel[0] * A.K.kg * 1.15, y: f * A.K.kg * 0.45, z: vel[1] * A.K.kg * 1.15 }, true); on.kick?.(A, f); } } else if (hit > 0.5) on.bang?.(A, hit); }
      else if (A?.me && B?.person) on.bump?.(B.person, vel ? Math.hypot(...vel) : 0); else if (A?.me && B?.chair) on.chair?.(B, vel ? Math.hypot(...vel) : 0); });
  }
  const home = o => { o.body.setTranslation({ x: o.x, y: o.chair ? 0 : 0.002, z: o.z }, false); o.body.setRotation(o.rot, false); calm(o); o.body.sleep(); o.home = true; if (o.group) place(o, 0); };
  let was = false;
  const api = {
    R, W, loose, movers, KIND, trouble: [], add, person, sitOn, leave, set on(f) { on = f; }, get held() { return held; }, pos,
    // steer = null: the player does not walk now (sitting, talking, menus)
    walk(steer, x, z) { if (!steer) { if (was) { was = false; me.setEnabled(false); vel = null; } return; } if (!was || Math.hypot(pos.sx - x, pos.sz - z) > 0.02) { was = true; me.setEnabled(true); me.setTranslation({ x, y: 0.85, z }, true); pos.x = pos.px = x; pos.z = pos.pz = z; } vel = steer; },
    update(dt, eye) { acc = Math.min(acc + dt, STEP * 4); let n = 0; while (acc >= STEP) { fixedStep(); acc -= STEP; n++; } const k = acc / STEP; pos.sx = pos.px + (pos.x - pos.px) * k; pos.sz = pos.pz + (pos.z - pos.pz) * k; let seen = false;
      if (n) { let push = 1; if (vel) W.contactPairsWith(meC, c => { const o = of.get(c.handle); if (o?.chair && !o.sat) push = o.wheels ? 0.72 : 0.5; }); slow += (push - slow) * 0.25; }
      for (const o of movers) { if (o.body.isSleeping() || (o.sat && !o.back)) continue; const t = o.body.translation(); if (o.home && !o.back) { const r = o.body.rotation(); if (Math.hypot(t.x - o.x, t.z - o.z) < 0.004 && Math.abs(r.y * o.rot.w - r.w * o.rot.y) < 0.004) continue; o.home = false; } if (!o.group) lift(o); if (place(o, dt)) seen = true; }
      for (const o of loose) if (!o.body.isSleeping()) { if (o.body.translation().y < -1) api.put(o, ...o.start); if (place(o, dt)) seen = true; } return seen; },
    ground(x, z, from = 1.35) { W.updateSceneQueries?.(); if (!api.ready) { W.step(events); events.drainCollisionEvents(() => {}); api.ready = true; } const h = W.castRay(new R.Ray({ x, y: from, z }, { x: 0, y: -1, z: 0 }), 3, true, undefined, g(65535, WALL | REAL)); return h ? from - (h.timeOfImpact ?? h.toi) : 0; },
    // how far a small ball can go before it touches a wall, furniture or a door (for the camera)
    sweep(x, y, z, dx, dy, dz, r, max) { const h = W.castShape({ x, y, z }, { x: 0, y: 0, z: 0, w: 1 }, { x: dx, y: dy, z: dz }, new R.Ball(r), 0, max, true, undefined, g(65535, WALL | REAL | DOOR)); return h ? Math.max(0, h.time_of_impact ?? h.toi) : max; },
    // distance to the first thing in this direction, people included (for aiming)
    look(x, y, z, dx, dy, dz, max) { const h = W.castRay(new R.Ray({ x, y, z }, { x: dx, y: dy, z: dz }), max, true, undefined, g(65535, WALL | REAL | DOOR | PERSON | CHAIR)); return h ? h.timeOfImpact ?? h.toi : max; },
    nudge(x, z) { if (!was) return; const t = me.translation(); me.setTranslation({ x: t.x + x, y: t.y, z: t.z + z }, true); pos.x += x; pos.z += z; pos.px += x; pos.pz += z; },
    chairPos(seat) { const o = chairAt(seat.x, seat.z); return o && !o.home ? o.body.translation() : seat; },
    inBin(o) { const t = o.body.translation(); return movers.some(b => { if (b.chair) return false; const c = b.body.translation(); return Math.hypot(c.x - t.x, c.z - t.z) < 0.1 && t.y < c.y + 0.27; }); },
    put(o, x, y, z, yaw = 0) { o.body.setTranslation({ x, y, z }, true); o.body.setRotation(q.setFromAxisAngle(Y, yaw), true); o.body.setLinvel({ x: 0, y: 0, z: 0 }, true); o.body.setAngvel({ x: 0, y: 0, z: 0 }, true); place(o, 0); },
    grab(o) { held = o; o.lost = false; o.taken = clock; o.far = 0; o.body.wakeUp(); o.col.setCollisionGroups(G.held); o.body.setGravityScale(0, true); }, aim(x, y, z, yaw) { target.set(x, y, z); turn.setFromAxisAngle(Y, yaw); },
    release(dir, speed = 0) { const o = held; if (!o) return null; held = null; o.body.setGravityScale(1, true); o.col.setCollisionGroups(G.fly); o.free = clock + 0.35; o.body.setLinvel(dir ? { x: dir[0] * speed + (vel?.[0] || 0) * 0.6, y: dir[1] * speed, z: dir[2] * speed + (vel?.[1] || 0) * 0.6 } : { x: 0, y: 0, z: 0 }, true); if (dir) o.body.setAngvel({ x: dir[2] * 7, y: 1, z: -dir[0] * 7 }, true); return o; },
    // everything back to its place for a new day
    reset() { if (held) api.release(); for (const o of movers) { o.sat = false; o.back = null; if (o.chair) settleChair(o); else home(o); } for (const o of loose) api.put(o, ...o.start); for (let i = 0; i < 90; i++) W.step(events); events.drainCollisionEvents(() => {}); for (const o of loose) place(o, 0); },
  };
  return api;
}
