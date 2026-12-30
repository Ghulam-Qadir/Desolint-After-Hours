// Guard AI: patrol routes, sight cones, hearing, investigation, chase, door opening and object-stun physics hooks.
import { blockedSegment } from 'office/characters.js';

const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turnToward = (a, target, maxStep) => { const d = angDiff(a, target); return Math.abs(d) <= maxStep ? target : a + Math.sign(d) * maxStep; };

const STUN_SPECS = {
  mug: { dur: 3.4, score: 150, label: 'MUG BONK!' },
  bottle: { dur: 3.4, score: 150, label: 'BOTTLE BONK!' },
  tennis: { dur: 2.3, score: 130, label: 'ACE SHOT!' },
  book: { dur: 3.1, score: 170, label: 'KNOWLEDGE BOMB!' },
  football: { dur: 4.4, score: 220, label: 'HEADER GOAL!' },
  box: { dur: 5.5, score: 300, label: 'SPECIAL DELIVERY!' },
};

export function canStandAt(x, z, nav, world) {
  if (!nav.free(x, z)) return false;
  for (const d of world.doors) {
    if (d.now < 0.38 && pointInRect(x, z, d.collider, 0.2)) return false;
  }
  return true;
}
function pointInRect(x, z, r, pad = 0) { return x > r.x1 - pad && x < r.x2 + pad && z > r.z1 - pad && z < r.z2 + pad; }

export function makeGuardAI(def, phys, scene, character) {
  const route = def.route.map(([x, z]) => [x, z]);
  const idx = Math.min(def.startIdx || 0, route.length - 1);
  const nxt = route[(idx + 1) % route.length];
  const initYaw = def.yaw ?? Math.atan2(nxt[0] - route[idx][0], nxt[1] - route[idx][1]);
  const g = {
    id: def.id, name: def.name, kind: def.kind || 'guard', title: def.title || def.name,
    x: route[idx][0], z: route[idx][1], yaw: initYaw, headYaw: 0, speedNow: 0,
    route, routeIdx: (idx + 1) % route.length, pauseT: 0, phase: Math.random() * 10,
    state: 'patrol', stateT: 0, alert: 0, lostT: 0,
    investigate: null, lastSeen: null, path: null, pathIdx: 0, repathT: 0, goalPos: null,
    stunT: 0, stunTotal: 0, stunHistory: [], stunImmune: 0, scanT: 0, scanBaseYaw: 0,
    seesPlayer: false, lastHeardT: -99, active: def.active !== false, stuckT: 0, lastProgX: 0, lastProgZ: 0, progT: 0,
    y: 0, here: true, mini: false, mode: 'walk', _litOnce: false,
    char: character || null,
  };
  if (!g.active) g.here = false;
  g.physBody = phys ? phys.person(g) : null;
  if (g.char) { scene.add(g.char.root); scene.add(g.char.cone); }
  return g;
}

function setPathTo(g, tx, tz, nav) {
  const [sx, sz] = nav.free(g.x, g.z) ? [g.x, g.z] : nav.nearest(g.x, g.z);
  const p = nav.path(sx, sz, tx, tz);
  g.path = p || null;
  g.pathIdx = g.path && g.path.length > 1 ? 1 : 0;
  g.goalPos = [tx, tz];
}

function doorBlocksPoint(x, z, d, pad = 0.24) { return d.now < 0.42 && pointInRect(x, z, d.collider, pad); }

function steerStep(g, dt, tx, tz, speed, turnRate, nav, world, hooks) {
  const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz);
  if (d < 1e-4) { g.speedNow = 0; return; }
  const wantYaw = Math.atan2(dx, dz);
  g.yaw = turnToward(g.yaw, wantYaw, dt * turnRate);
  const align = Math.max(0, Math.cos(angDiff(g.yaw, wantYaw)));
  const stepSpd = speed * (0.25 + 0.75 * align) * (d < 0.6 ? Math.max(0.35, d / 0.6) : 1);
  let mx = Math.sin(g.yaw) * stepSpd * dt, mz = Math.cos(g.yaw) * stepSpd * dt;

  // check movement directly along direction as well so we don't orbit waypoints
  if (Math.abs(mx) < 1e-6 && Math.abs(mz) < 1e-6) { mx = dx / d * stepSpd * dt; mz = dz / d * stepSpd * dt; }

  // doors: open unlocked doors in the way, wait a moment for the leaf to swing
  for (const door of world.doors) {
    if (door.locked) continue;
    const dc = Math.hypot(door.center[0] - g.x, door.center[1] - g.z);
    if (dc < 1.25 && !door.open && (speed > 0.5)) {
      door.open = true;
      hooks?.onDoorOpen?.(g, door);
    }
  }
  const blockedByDoor = world.doors.some(dr => doorBlocksPoint(g.x + mx, g.z + mz, dr, 0.22));

  let nx = g.x + mx, nz = g.z + mz;
  let moved = false;
  if (!blockedByDoor && canStandAt(nx, nz, nav, world)) { g.x = nx; g.z = nz; moved = true; }
  else {
    // try sliding on x or z using the original desired direction
    const ux = dx / d * stepSpd * dt, uz = dz / d * stepSpd * dt;
    if (!world.doors.some(dr => doorBlocksPoint(g.x + ux, g.z, dr, 0.22)) && canStandAt(g.x + ux, g.z, nav, world)) { g.x += ux; moved = true; }
    else if (canStandAt(g.x, g.z + uz, nav, world) && !world.doors.some(dr => doorBlocksPoint(g.x, g.z + uz, dr, 0.22))) { g.z += uz; moved = true; }
    else if (canStandAt(g.x + ux, g.z + uz, nav, world) && !world.doors.some(dr => doorBlocksPoint(g.x + ux, g.z + uz, dr, 0.22))) { g.x += ux; g.z += uz; moved = true; }
  }
  g.speedNow = moved ? stepSpd : 0;
}
function drTest(world) { return world.doors[0]?.collider || { x1: 999, x2: 999, z1: 999, z2: 999 }; }

function followPath(g, dt, speed, nav, world, hooks) {
  if (!g.path || g.pathIdx >= g.path.length) { g.speedNow = 0; return 'done'; }
  let wp = g.path[g.pathIdx];
  let dx = wp[0] - g.x, dz = wp[1] - g.z, d = Math.hypot(dx, dz);
  while (d < 0.34 && g.pathIdx < g.path.length - 1) { g.pathIdx++; wp = g.path[g.pathIdx]; dx = wp[0] - g.x; dz = wp[1] - g.z; d = Math.hypot(dx, dz); }
  if (d < 0.3 && g.pathIdx === g.path.length - 1) { g.speedNow = 0; return 'done'; }

  steerStep(g, dt, wp[0], wp[1], speed, g.state === 'chase' ? 11 : 6.5, nav, world, hooks);

  // anti-stuck: if trying to move but getting nowhere for 2.4s, repath
  g.progT += dt;
  if (g.progT > 2.4) {
    const movedDist = Math.hypot(g.x - g.lastProgX, g.z - g.lastProgZ);
    if (movedDist < 0.35) {
      if (g.goalPos) setPathTo(g, g.goalPos[0], g.goalPos[1], nav);
      g.stuckCount = (g.stuckCount || 0) + 1;
      if (g.stuckCount > 2) return 'stuck';
    } else g.stuckCount = 0;
    g.lastProgX = g.x; g.lastProgZ = g.z; g.progT = 0;
  }
  return 'moving';
}

function clearWalkLine(ax, az, bx, bz, nav, world) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(d / 0.22));
  for (let i = 1; i <= n; i++) {
    const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
    if (!canStandAt(x, z, nav, world)) return false;
  }
  return true;
}

function enterChase(g, ctx) {
  if (g.state === 'chase') return;
  g.state = 'chase'; g.stateT = 0; g.alert = 1; g.lostT = 0; g.path = null; g.repathT = 0;
  g.lastSeen = { x: ctx.px, z: ctx.pz };
  hooksSound(ctx, g);
  g.lastAlertT = ctx.T;
}

function hooksSound(ctx, g) {
  if (ctx.hooks?.onSpotted) ctx.hooks.onSpotted(g);
}

function enterSuspect(g, x, z, ctx, alertLevel = 0.45, investigate = true) {
  if (g.state === 'chase' || g.state === 'stun') return false;
  const wasPatrol = g.state !== 'suspect';
  g.state = 'suspect'; g.stateT = 0;
  g.alert = Math.max(g.alert, alertLevel);
  g.path = null; g.investigate = investigate ? { x, z } : null;
  g.scanDur = investigate ? 3.6 : 3.2; g.scanT = 0; g.scanBaseYaw = g.yaw;
  if (investigate) setPathTo(g, x, z, ctx.nav);
  if (wasPatrol && ctx.hooks?.onSuspect) ctx.hooks.onSuspect(g);
  return true;
}

function returnToPatrol(g, ctx) {
  g.state = 'patrol'; g.stateT = 0; g.alert = 0; g.path = null; g.investigate = null; g.headYaw = 0;
  let best = 0, bd = 1e9;
  for (let i = 0; i < g.route.length; i++) { const d = Math.hypot(g.route[i][0] - g.x, g.route[i][1] - g.z); if (d < bd) { bd = d; best = i; } }
  g.routeIdx = bd < 0.6 ? (best + 1) % g.route.length : best;
  setPathTo(g, g.route[g.routeIdx][0], g.route[g.routeIdx][1], ctx.nav);
}

export function emitNoise(guards, x, z, radius, kind, ctx) {
  if (radius <= 0 || ctx.playerSafe) return 0;
  let heardCount = 0;
  for (const g of guards) {
    if (!g.active || g.state === 'stun') continue;
    const dx = g.x - x, dz = g.z - z, d = Math.hypot(dx, dz);
    let eff = radius;
    if (d > eff) continue;
    // walls and closed solid doors muffle sound
    if (ctx.world.doors.some(dr => !dr.clear && dr.now < 0.45) || true) {
      if (hearingBlocked(x, z, g.x, g.z, ctx.world)) eff *= 0.38;
    }
    if (d > eff) continue;
    heardCount++;
    if (g.state === 'chase') continue; // already chasing; sight logic governs
    if (kind === 'run' && ctx.playerSprinting && g.state === 'suspect' && ctx.T - (g.lastHeardT || -10) < 1.2) continue;
    // investigate the noise source (slightly offset per guard so a group spreads out)
    const offA = (g.phase + heardCount * 2.1), offR = Math.min(0.45, d * 0.1);
    const jx = x + Math.cos(offA) * offR, jz = z + Math.sin(offA) * offR;
    if (ctx.nav.free(jx, jz)) { enterSuspect(g, jx, jz, ctx, kind === 'impact' ? 0.52 : 0.42, true); }
    else enterSuspect(g, x, z, ctx, kind === 'impact' ? 0.52 : 0.42, true);
    g.lastHeardT = ctx.T;
  }
  return heardCount;
}

function hearingBlocked(ax, az, bx, bz, world) {
  // use LOS walls plus closed non-clear doors (unlike vision, glass doors block sound)
  const dx = bx - ax, dz = bz - az;
  for (const w of world.walls) {
    let tmin = 0, tmax = 1, ok = true;
    for (const [o, v, lo, hi] of [[ax, dx, w.x1, w.x2], [az, dz, w.z1, w.z2]]) {
      if (Math.abs(v) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } }
      else { let t1 = (lo - o) / v, t2 = (hi - o) / v; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) { ok = false; break; } }
    }
    if (ok && tmax >= tmin) return true;
  }
  for (const dr of world.doors) {
    if (dr.clear || dr.now > 0.45 || !dr.collider) continue;
    const c = dr.collider;
    let tmin = 0, tmax = 1, ok = true;
    for (const [o, v, lo, hi] of [[ax, dx, c.x1, c.x2], [az, dz, c.z1, c.z2]]) {
      if (Math.abs(v) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } }
      else { let t1 = (lo - o) / v, t2 = (hi - o) / v; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) { ok = false; break; } }
    }
    if (ok && tmax >= tmin) return true;
  }
  return false;
}

export function stunGuard(g, o, sp, ctx, throwFrom = null) {
  const kind = o.kind || 'mug', spec = STUN_SPECS[kind] || { dur: 3.0, score: 150, label: 'BONK!' };
  const T = ctx.T;
  if (T - (g.lastStunHit || -99) < 0.45) return null; // one collision burst = one bonk
  g.lastStunHit = T;

  // paper balls cause a flinch + distraction toward where the throw came from, not a knockout
  if (kind === 'paper') {
    if (g.state === 'stun') return { paper: true, stun: false, score: 0, label: 'Distracted!' };
    const tx = throwFrom ? throwFrom[0] : g.x - Math.sin(g.yaw) * 3, tz = throwFrom ? throwFrom[1] : g.z - Math.cos(g.yaw) * 3;
    g.yaw = Math.atan2(tx - g.x, tz - g.z);
    if (g.state !== 'chase') { enterSuspect(g, tx, tz, ctx, 0.48, true); }
    return { paper: true, stun: false, score: spec.score || 50, label: 'Paper prank! Distracted' };
  }

  const minSp = 1.9;
  if (sp < minSp || g.stunImmune > 0) {
    // too weak or recovering: still startled into chase / suspicion toward thrower
    if (throwFrom) {
      const [sx, sz] = [g.x, g.z];
      const clear = !blockedSegment(sx, sz, throwFrom[0], throwFrom[1], ctx.world, ctx.world.doors, 0.35);
      if (clear && throwFrom && ctx.T - (o.thrownAt ?? -99) < 1.5) enterChase(g, ctx);
      else if (g.state !== 'chase') enterSuspect(g, throwFrom[0], throwFrom[1], ctx, 0.65, true);
    }
    return { paper: false, stun: false, blocked: true, score: 0, label: 'Not hard enough!' };
  }

  const recentCount = g.stunHistory.filter(t => T - t < 25).length;
  g.stunHistory.push(T);
  let dur = spec.dur * Math.pow(0.82, Math.min(4, recentCount));
  dur = Math.max(1.6, Math.min(6.5, dur));

  g.state = 'stun'; g.stunT = dur; g.stunTotal = dur; g.stateT = 0; g.speedNow = 0;
  g.path = null; g.investigate = null; g.headYaw = 0; g.seesPlayer = false; g.alert = 0; g.lastHeardT = T;

  const dFrom = throwFrom ? Math.hypot(throwFrom[0] - g.x, throwFrom[1] - g.z) : 0;
  const distBonus = Math.round(Math.min(12, dFrom) * 10);
  return { paper: false, stun: true, dur, score: spec.score + distBonus, label: spec.label, heavy: o.K?.kg >= 0.35 };
}

function checkVision(g, dt, ctx) {
  if (ctx.playerSafe) { g.seesPlayer = false; g.alert = Math.max(0, g.alert - dt * 0.8); return; }
  const { px, pz, crouch, sprinting, speed, cfg, world, T } = ctx;
  const dx = px - g.x, dz = pz - g.z, d = Math.hypot(dx, dz);
  const range = cfg.vision * (crouch ? 0.68 : 1) * (g.state === 'chase' ? 1.2 : 1);
  let sees = false;
  if (d < range) {
    const toA = Math.atan2(dx, dz), half = g.state === 'chase' ? 1.25 : (g.state === 'suspect' ? 1.05 : (cfg.fovHalf || 0.95));
    const diff = Math.abs(angDiff(g.yaw + g.headYaw * 0.6, toA));
    if (diff <= half || d < (crouch ? 0.95 : 1.35)) {
      if (!blockedSegment(g.x, g.z, px, pz, world, world.doors, 0.42)) sees = true;
    }
  }
  g.seesPlayer = sees;
  g.eyeDist = d;

  if (sees) {
    g.visTarget = { x: px, z: pz };
    if (g.stunImmune <= 0 || d < 1.2) {
      // grace window right after recovering from stun unless player is right next to them
      const immuneGrace = g.stunImmune > 0 && d > 1.8 ? 0.45 : 1;
      const closeness = clamp(1.38 - (d / range) * 1.0, 0.2, 1.35);
      const moveMul = (crouch ? 0.62 : 1) * ((sprinting || speed > 3.0) ? 1.5 : 1);
      g.alert = clamp(g.alert + dt * closeness * moveMul * cfg.alertRate * immuneGrace, 0, 1);
    }
    if (g.alert >= 1 || (d < 1.15 && g.state !== 'chase')) enterChase(g, ctx);
    else if (g.state === 'patrol' && g.alert > 0.34) {
      enterSuspect(g, px, pz, ctx, Math.max(0.42, g.alert), true);
      g.alert = Math.max(g.alert, 0.42);
    }
  } else {
    const decay = g.state === 'suspect' ? 0.12 : 0.32;
    if (g.state !== 'chase') g.alert = Math.max(g.state === 'suspect' ? 0.22 : 0, g.alert - dt * decay);
  }
}

export function updateGuards(guards, dt, ctx) {
  const { nav, world, cfg, px, pz } = ctx;
  const active = guards.filter(g => g.active);

  // gentle separation between active guards so two never overlap
  for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) {
    const a = active[i], b = active[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    if (d < 0.56 && d > 1e-4) {
      const push = (0.56 - d) * 0.5, ux = dx / d, uz = dz / d;
      if (a.state !== 'stun' && canStandAt(a.x - ux * push, a.z - uz * push, nav, world)) { a.x -= ux * push; a.z -= uz * push; }
      if (b.state !== 'stun' && canStandAt(b.x + ux * push, b.z + uz * push, nav, world)) { b.x += ux * push; b.z += uz * push; }
    }
  }

  for (const g of guards) {
    if (!g.active) { g.here = false; continue; }
    g.here = true; g.mode = 'walk'; g.stateT += dt;
    if (g.stunImmune > 0) g.stunImmune = Math.max(0, g.stunImmune - dt);
    const beforeX = g.x, beforeZ = g.z;

    if (g.state === 'stun') {
      g.stunT -= dt; g.speedNow = 0; g.headYaw = 0;
      if (g.stunT <= 0) {
        g.stunImmune = 2.2;
        enterSuspectAfterStun(g);
      }
    } else {
      checkVision(g, dt, ctx);
      if (g.state === 'patrol') {
        g.headYaw += ((Math.sin(ctx.T * 0.8 + g.phase) * 0.24) - g.headYaw) * Math.min(1, dt * 3);
        if (g.pauseT > 0) {
          g.pauseT -= dt; g.speedNow = 0;
          g.headYaw = Math.sin(ctx.T * 2.0 + g.phase) * 0.95;
          if (g.pauseT <= 0) {
            g.routeIdx = (g.routeIdx + 1) % g.route.length;
            setPathTo(g, g.route[g.routeIdx][0], g.route[g.routeIdx][1], nav);
          }
        } else {
          if (!g.path) setPathTo(g, g.route[g.routeIdx][0], g.route[g.routeIdx][1], nav);
          const res = followPath(g, dt, cfg.patrolSpeed, nav, world, ctx.hooks);
          if (res === 'done') {
            g.path = null; g.pauseT = 1.2 + (Math.sin(g.phase * 13.7 + ctx.T) * 0.5 + 0.5) * 1.3;
            g.lastProgX = g.x; g.lastProgZ = g.z; g.progT = 0; g.stuckCount = 0;
          } else if (res === 'stuck') {
            g.path = null; g.routeIdx = (g.routeIdx + 1) % g.route.length; g.stuckCount = 0;
            g.pauseT = 0.8;
          }
        }
      } else if (g.state === 'suspect') {
        if (g.investigate) {
          if (!g.path) setPathTo(g, g.investigate.x, g.investigate.z, nav);
          const distGoal = Math.hypot(g.investigate.x - g.x, g.investigate.z - g.z);
          const res = followPath(g, dt, cfg.investigateSpeed, nav, world, ctx.hooks);
          if (res === 'done' || distGoal < 0.55 || res === 'stuck' || g.stateT > 15) {
            g.investigate = null; g.path = null; g.scanT = g.scanDur || 3.4; g.scanBaseYaw = g.yaw;
            g.stuckCount = 0; g.lastProgX = g.x; g.lastProgZ = g.z; g.progT = 0;
          }
          g.headYaw += (0 - g.headYaw) * Math.min(1, dt * 6);
        } else {
          // scanning around last known spot
          g.speedNow = 0;
          g.scanT -= dt;

          const sweep = g.scanBaseYaw + Math.sin(ctx.T * 1.6 + g.phase) * 1.05;
          g.yaw = turnToward(g.yaw, sweep, dt * 3.2);
          g.headYaw = Math.sin(ctx.T * 2.7) * 0.35;
          if (g.scanT <= 0) returnToPatrol(g, ctx);
        }
      } else if (g.state === 'chase') {
        if (g.seesPlayer) {
          g.lastSeen = { x: px, z: pz }; g.lostT = 0;
          const clearLine = !blockedSegment(g.x, g.z, px, pz, world, world.doors, 0.42) && clearWalkLine(g.x, g.z, px, pz, nav, world);
          if (clearLine) {
            steerStep(g, dt, px, pz, cfg.chaseSpeed, 12, nav, world, ctx.hooks);
            g.path = null;
          } else {
            g.repathT -= dt;
            if (!g.path || g.repathT <= 0) { setPathTo(g, px, pz, nav); g.repathT = 0.38; }
            followPath(g, dt, cfg.chaseSpeed, nav, world, ctx.hooks);
          }
        } else {
          g.lostT += dt;
          const ls = g.lastSeen || { x: px, z: pz };
          const toLast = Math.hypot(ls.x - g.x, ls.z - g.z);
          // head toward last seen location
          if (toLast > 1.2 && g.lostT < 5.5) {
            if (!g.path || g.repathT <= 0) { setPathTo(g, ls.x, ls.z, nav); g.repathT = 0.6; }
            g.repathT -= dt;
            const r = followPath(g, dt, cfg.chaseSpeed * 0.92, nav, world, ctx.hooks);
            if (r === 'done' || r === 'stuck') { g.path = null; g.lostT = Math.max(g.lostT, 4.0); }
          } else g.speedNow = 0;

          if (g.lostT > 4.8 || toLast < 1.0 && g.lostT > 2.4) {
            g.state = 'suspect'; g.stateT = 0; g.alert = 0.6; g.path = null; g.investigate = null;
            g.scanT = 4.6; g.scanBaseYaw = g.yaw; g.lastSeen = null;
            ctx.hooks?.onLost?.(g);
          }
        }
      }
    }

    // smooth speedNow measurement from real displacement so animations never drift
    const realSpeed = Math.hypot(g.x - beforeX, g.z - beforeZ) / Math.max(dt, 1e-4);
    g.speedNow = g.speedNow > 0 ? Math.min(g.speedNow, realSpeed * 1.6 + 0.3) : 0;
    if (g.state === 'stun') g.speedNow = 0;
  }
}

function enterSuspectAfterStun(g) {
  g.state = 'suspect'; g.stateT = 0; g.alert = 0.4; g.path = null; g.investigate = null;
  g.scanT = 2.4; g.scanBaseYaw = g.yaw;
}
