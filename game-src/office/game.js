// Game rules and state for DESOL INT.: AFTER HOURS (Escape, Chaos and Free Roam).
import * as THREE from 'three';
import { updateGuards, emitNoise, stunGuard } from 'office/ai.js';
import { updateCharacterVisual, updateKeycardVisual, blockedSegment } from 'office/characters.js';

export const DIFFICULTIES = {
  easy: { id: 'easy', name: 'Intern', tag: 'EASY', hearts: 4, guards: 2, time: 480, vision: 7.4, chaseSpeed: 2.72, patrolSpeed: 1.25, investigateSpeed: 1.6, alertRate: 1.25, fovHalf: 0.88, mult: 1, desc: '4 hearts · 2 guards · 8:00 timer · Gentler patrols and shorter sight' },
  normal: { id: 'normal', name: 'Employee', tag: 'NORMAL', hearts: 3, guards: 3, time: 360, vision: 9.2, chaseSpeed: 3.08, patrolSpeed: 1.38, investigateSpeed: 1.82, alertRate: 1.85, fovHalf: 0.95, mult: 1.5, desc: '3 hearts · 3 guards (+1 on 2nd card) · 6:00 timer · Recommended' },
  hard: { id: 'hard', name: 'Nightmare', tag: 'HARD', hearts: 2, guards: 4, time: 270, vision: 11.2, chaseSpeed: 3.32, patrolSpeed: 1.52, investigateSpeed: 2.05, alertRate: 2.45, fovHalf: 1.02, mult: 2.2, desc: "2 hearts · 4 guards from start · 4:30 timer · Sharp eyes, fast boots" },
};

export const KEYCARD_DEFS = [
  { num: 1, title: "Director's Keycard", short: 'Director Card', color: '#f5b82e', x: 5.65, z: -5.95, roomId: 'a-director', hint: 'Director Room · Office 1A (big executive desk)' },
  { num: 2, title: 'Meeting Room Keycard', short: 'Meeting Card', color: '#38bdf8', x: 4.95, z: 7.05, roomId: 'b-meeting', hint: 'Meeting Room · Office 1B (conference table)' },
  { num: 3, title: 'Game Room Keycard', short: 'Game Card', color: '#c084fc', x: 8.2, z: -7.2, roomId: 'c-game', hint: 'Game Room · Office 2 (ping-pong table)' },
];

export const LANDING_START = { x: 6.3, z: -0.8, tx: 4.2, tz: -0.8 };
export const CHAOS_START = { x: 0.2, z: -2.9, tx: -0.2, tz: -5.8 };
const EXIT_POS = { x: 7.2, z: 0.0 };

const LS_PREFIX = 'desol_afterhours_best_v1_';
export function loadBest(key) { try { return +(localStorage.getItem(LS_PREFIX + key) || 0); } catch { return 0; } }
export function saveBest(key, val) { try { localStorage.setItem(LS_PREFIX + key, String(val)); } catch { /* private mode */ } }

export function fmtTime(sec) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// lightweight instanced confetti / sparks pool (single draw call, depth-tested by walls)
function makeParticles(scene) {
  const MAX = 200;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.045, 0.012), new THREE.MeshBasicMaterial({ toneMapped: false }), MAX);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const list = Array.from({ length: MAX }, () => ({ active: false, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 1, spin: 0 }));
  for (let i = 0; i < MAX; i++) { dummy.position.set(0, -50, 0); dummy.scale.setScalar(0); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, col.set('#ffffff')); }
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  let cursor = 0;
  return {
    burst(x, y, z, color, n = 28, power = 3.4) {
      for (let i = 0; i < n; i++) {
        const p = list[cursor]; cursor = (cursor + 1) % MAX;
        const a = Math.random() * Math.PI * 2, r = (0.3 + Math.random() * 0.7) * power;
        p.active = true; p.x = x + (Math.random() - 0.5) * 0.2; p.y = y; p.z = z + (Math.random() - 0.5) * 0.2;
        p.vx = Math.cos(a) * r; p.vy = 1.6 + Math.random() * power; p.vz = Math.sin(a) * r;
        p.max = p.life = 0.7 + Math.random() * 0.7; p.s = 0.7 + Math.random() * 0.8; p.spin = (Math.random() - 0.5) * 12;
        col.set(Array.isArray(color) ? color[i % color.length] : color); mesh.setColorAt((cursor + MAX - 1) % MAX, col);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    update(dt, T) {
      for (let i = 0; i < MAX; i++) {
        const p = list[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) { p.active = false; dummy.position.set(0, -50, 0); dummy.scale.setScalar(0); }
        else {
          p.vy -= 9.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
          if (p.y < 0.03) { p.y = 0.03; p.vy = Math.abs(p.vy) * 0.35; p.vx *= 0.8; p.vz *= 0.8; }
          const k = Math.min(1, p.life / (p.max * 0.35));
          dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(T * p.spin, T * p.spin * 0.7, 0); dummy.scale.setScalar(p.s * k);
        }
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createGame(ctx) {
  const { world, camera, walk, sound, sfx, ui, guards, guardDefs, keycards, exitPad, phys, nav, vis } = ctx;
  const P = camera.position;
  const particles = makeParticles(ctx.scene);

  // measure initial loose objects before any chaos additions
  const baseLooseCount = phys ? phys.loose.length : 0;
  const keycardFloorY = keycards.map(k => phys ? phys.ground(k.x, k.z, 1.35) : 0.78);

  const G = {
    mode: 'escape', diff: DIFFICULTIES.normal, phase: 'menu', result: null,
    timeLeft: 360, elapsed: 0, hearts: 3, maxHearts: 3, score: 0, best: 0,
    combo: 1, comboT: 0, stamina: 100, exhausted: false, crouching: false, crouchToggle: false,
    sprinting: false, playerNoise: 0, invuln: 0, grace: 0, pingT: 0, pingCooldown: 0,
    damageFlash: 0, pickupFlash: 0, shake: 0, alertLevel: 0, chaseCount: 0, maxAlert: 0,
    keycardsCollected: 0, keycardGot: [false, false, false], exitUnlocked: false,
    stats: null, thrownTrack: [], supplyT: 0, nextSupply: 22, tickT: 0, lowAmmoToastT: 0,
    lastTossAt: -99, spotBannerT: 0, spotCooldown: 0, supervisorCalled: false,
    addedLoose: [], menuT: 0, T: 0, binCheckT: 0, hintT: 0,
    particles, LANDING_START, CHAOS_START, EXIT_POS,
  };

  function freshStats() { return { keycards: 0, bonks: 0, pranks: 0, bins: 0, spotted: 0, catches: 0, throws: 0, bestCombo: 1 }; }
  G.stats = freshStats();

  function bestKey(mode = G.mode, diffId = G.diff.id) { return mode === 'chaos' ? 'chaos' : mode === 'escape' ? `escape_${diffId}` : 'free'; }

  function aiCtx() {
    return {
      px: P.x, pz: P.z, crouch: G.crouching, sprinting: G.sprinting,
      speed: walk.real || 0, cfg: G.diff, world, nav, doors: world.doors, T: G.T,
      playerSprinting: G.sprinting,
      hooks: {
        onSpotted: g => onGuardSpotted(g),
        onSuspect: g => { if (Math.hypot(g.x - P.x, g.z - P.z) < 13) sfx.suspect(Math.max(0.25, 1 - Math.hypot(g.x - P.x, g.z - P.z) / 13)); },
        onLost: g => { ui.toast(`Guard lost sight of you! Keep low.`, 'info', 2.4); },
        onDoorOpen: (g, door) => { if (Math.hypot(g.x - P.x, g.z - P.z) < 11 && G.T - (door._lastSnd || -9) > 0.8) { door._lastSnd = G.T; sound.door(); } },
      },
    };
  }

  function onGuardSpotted(g) {
    if (G.phase !== 'playing') return;
    const d = Math.hypot(g.x - P.x, g.z - P.z);
    sfx.spotted(Math.max(0.2, 1 - d / 20));
    G.stats.spotted++;
    if (G.T - G.spotCooldown > 4) {
      G.spotCooldown = G.T;
      ui.banner(`SPOTTED BY SECURITY! RUN!`, 'danger', 2.6);
    }
  }

  function addScore(base, useCombo = true, label = '') {
    const pts = Math.round(base * (useCombo ? G.combo : 1));
    G.score += pts;
    return pts;
  }

  function bumpCombo(n = 1) {
    G.combo = Math.min(8, G.combo + n);
    G.comboT = 8.5;
    G.stats.bestCombo = Math.max(G.stats.bestCombo, G.combo);
  }

  function resetDoors() {
    for (const d of world.doors) {
      d.open = !!d.angle0;
      d.set(d.open ? 1 : 0);
    }
  }

  function removeAddedLoose() {
    if (!phys || !G.addedLoose.length) { G.addedLoose = []; return; }
    for (const o of G.addedLoose) {
      const idx = phys.loose.indexOf(o);
      if (idx >= 0) phys.loose.splice(idx, 1);
      try { phys.W.removeRigidBody(o.body); } catch { /* already gone */ }
      if (o.group) ctx.scene.remove(o.group);
    }
    G.addedLoose = [];
  }

  function resetGuardsForRoster(activeIds) {
    for (const g of guards) {
      g.active = activeIds.includes(g.id);
      g.here = g.active;
      g.state = 'patrol'; g.stateT = 0; g.alert = 0; g.lostT = 0; g.path = null; g.investigate = null; g.lastSeen = null;
      g.stunT = 0; g.stunImmune = 0; g.stunHistory = []; g.pauseT = 0; g.headYaw = 0; g.speedNow = 0; g.stuckCount = 0; g.progT = 0;
      g.lastHeardT = -99; g.lastAlertT = -99; g.lastStunHit = -99;
      const idx = g.startIdx || 0, sp = g.route[idx];
      g.x = sp[0]; g.z = sp[1]; g.routeIdx = (idx + 1) % g.route.length;
      const nxt = g.route[g.routeIdx];
      g.yaw = Math.atan2(nxt[0] - sp[0], nxt[1] - sp[1]);
      g._litOnce = false;
      if (g.char) {
        g.char.root.visible = g.active; g.char.cone.visible = false;
        g.char.root.position.set(g.x, 0, g.z);
      }
    }
    // even unspawned guards park their kinematic bodies away from the landing immediately
    if (phys) { phys.update(0.02); }
  }

  function resetPlayer(spot) {
    G.crouching = false; G.crouchToggle = false; G.sprinting = false;
    walk.eye = 1.6; walk.slow = 1; walk.vel = [0, 0]; walk.stick = [0, 0]; walk.keys.clear();
    walk.place(spot.x, spot.z, spot.tx, spot.tz, 1.6, 1.55);
    if (phys) { phys.walk([0, 0], spot.x, spot.z); }
  }

  G.start = (mode = 'escape', diffId = 'normal') => {
    G.mode = mode; G.diff = DIFFICULTIES[diffId] || DIFFICULTIES.normal;
    G.phase = 'playing'; G.result = null;
    G.T = 0; G.elapsed = 0; G.score = 0; G.combo = 1; G.comboT = 0;
    G.stamina = 100; G.exhausted = false; G.invuln = 0; G.grace = 3.0;
    G.pingT = 0; G.pingCooldown = 0; G.damageFlash = 0; G.pickupFlash = 0; G.shake = 0;
    G.alertLevel = 0; G.chaseCount = 0; G.maxAlert = 0;
    G.keycardsCollected = 0; G.keycardGot = [false, false, false]; G.exitUnlocked = false;
    G.stats = freshStats(); G.thrownTrack = []; G.supervisorCalled = false;
    G.spotCooldown = 0; G.tickT = 0; G.supplyT = 0; G.nextSupply = 22;
    G.best = loadBest(bestKey());

    removeAddedLoose();
    phys?.reset();
    resetDoors();

    for (const o of (phys ? phys.loose : [])) { o._binScored = false; o.thrownAt = -99; }

    // keycards & extraction pad
    for (let i = 0; i < keycards.length; i++) {
      const k = keycards[i], def = KEYCARD_DEFS[i];
      k.collected = false;
      k.group.visible = mode === 'escape';
      if (!k.group.parent) ctx.scene.add(k.group);
      k.group.position.set(k.x, 0, k.z);
    }
    exitPad.setUnlocked(false);
    exitPad.group.visible = mode === 'escape';

    if (mode === 'escape') {
      G.timeLeft = G.diff.time; G.maxHearts = G.diff.hearts; G.hearts = G.diff.hearts;
      const roster = modeRoster('escape');
      for (const g of guards) g.startIdx = startIndexFor(g.id, G.diff.id);
      resetGuardsForRoster(roster);
      resetPlayer(LANDING_START);
      ui.toast('Find the 3 glowing keycards across the offices, then escape via the Shared Landing!', 'info', 6);
    } else if (mode === 'chaos') {
      G.timeLeft = 180; G.maxHearts = 1; G.hearts = 1;
      G.diff = { ...DIFFICULTIES.normal, vision: 9.8, chaseSpeed: 3.18, patrolSpeed: 1.5, investigateSpeed: 2.0, alertRate: 2.2 };
      for (const g of guards) g.startIdx = startIndexFor(g.id, 'hard');
      resetGuardsForRoster(guards.map(g => g.id)); // all 4 guards in Chaos!
      resetPlayer(CHAOS_START);
      ui.toast('CHAOS MODE: Bonk guards, dunk things in bins for bonus time and chain your combo!', 'info', 6);
    } else {
      G.timeLeft = 0; G.maxHearts = 1; G.hearts = 1;
      resetGuardsForRoster([]);
      resetPlayer(LANDING_START);
      ui.toast('Free Roam: relax, explore, throw things. Press M for the floor plan.', 'info', 5);
    }

    ui.onGameStarted(G);
  };

  function modeRoster(mode) {
    if (mode === 'escape') {
      if (G.diff.id === 'easy') return ['officerA', 'rover'];
      if (G.diff.id === 'normal') return ['officerA', 'officerB', 'officerC'];
      return ['officerA', 'officerB', 'officerC', 'rover'];
    }
    return [];
  }
  function startIndexFor(id, diffId) {
    if (id === 'officerA') return 2;
    if (id === 'officerB') return 3;
    if (id === 'officerC') return 3;
    if (id === 'rover') return diffId === 'easy' ? 7 : diffId === 'hard' ? 0 : 9;
    return 0;
  }

  G.activateRover = (reason = 'Security escalation! A floor supervisor is now patrolling!') => {
    const rover = guards.find(g => g.id === 'rover');
    if (!rover || rover.active) return;
    rover.startIdx = 9;
    // spawn rover at a point on his route that is safely away from the player
    let bestIdx = 0, bestD = -1;
    for (let i = 0; i < rover.route.length; i++) {
      const d = Math.hypot(rover.route[i][0] - P.x, rover.route[i][1] - P.z);
      if (d > bestD) { bestD = d; bestIdx = i; }
    }
    rover.startIdx = bestIdx;
    rover.active = true; rover.here = true; rover.state = 'patrol'; rover.alert = 0; rover.path = null;
    rover.x = rover.route[bestIdx][0]; rover.z = rover.route[bestIdx][1];
    rover.routeIdx = (bestIdx + 1) % rover.route.length;
    const nxt = rover.route[rover.routeIdx];
    rover.yaw = Math.atan2(nxt[0] - rover.x, nxt[1] - rover.z);
    rover._litOnce = false;
    G.supervisorCalled = true;
    sfx.unlock();
    ui.banner(reason, 'warn', 4.5);
  };

  G.pause = (reason = 'pause') => {
    if (G.phase !== 'playing') return;
    G.phase = 'paused'; G.pauseReason = reason;
    G.pausedCharge = ctx.dropHeld();
    if (document.pointerLockElement) { G.expectUnlock = true; document.exitPointerLock?.(); }
    ui.onPauseChanged(G);
  };
  G.resume = () => {
    if (G.phase !== 'paused') return;
    G.phase = 'playing';
    ui.onPauseChanged(G);
    if (!ctx.touch) ctx.requestLock();
  };
  G.quitToMenu = () => {
    ctx.dropHeld();
    if (document.pointerLockElement) { G.expectUnlock = true; document.exitPointerLock?.(); }
    G.phase = 'menu'; G.result = null; G.crouching = false;
    removeAddedLoose();
    phys?.reset(); resetDoors();
    resetGuardsForRoster(guards.map(g => g.id));
    resetPlayer(LANDING_START);
    for (const k of keycards) k.group.visible = false;
    exitPad.group.visible = false;
    ui.onMenuShown(G);
  };

  function winGame(reason = 'escaped') {
    if (G.phase !== 'playing') return;
    ctx.dropHeld();
    const timeBonus = Math.round(G.timeLeft) * 10, heartBonus = G.hearts * 1000;
    const rawBonus = (timeBonus + heartBonus) * (G.diff.mult || 1);
    G.score += Math.round(rawBonus);
    G.phase = 'results';
    const bk = bestKey(), prev = loadBest(bk), newBest = G.score > prev;
    if (newBest) saveBest(bk, G.score);
    G.best = Math.max(prev, G.score);
    G.result = {
      won: true, reason, title: 'ESCAPED!', subtitle: 'You slipped out with all 3 keycards. Legendary!',
      score: G.score, prevBest: prev, best: G.best, newBest, timeBonus: Math.round(rawBonus), stats: { ...G.stats }, timeLeft: G.timeLeft, hearts: G.hearts,
      mode: G.mode, diff: G.diff.id,
    };
    sfx.win();
    for (let i = 0; i < 5; i++) particles.burst(P.x + (Math.random() - 0.5) * 3, 1.8 + Math.random(), P.z + (Math.random() - 0.5) * 3, ['#4ade80', '#f5b82e', '#38bdf8', '#f472b6'], 24, 4.2);
    if (document.pointerLockElement) { G.expectUnlock = true; document.exitPointerLock?.(); }
    ui.showResults(G);
  }

  function endGameLost(reason) {
    if (G.phase !== 'playing') return;
    ctx.dropHeld();
    G.phase = 'results';
    const bk = bestKey(), prev = loadBest(bk), newBest = G.mode === 'chaos' && G.score > prev;
    if (newBest) saveBest(bk, G.score);
    G.best = Math.max(prev, G.score);
    const titles = { caught: 'BUSTED!', time: "TIME'S UP!", chaosTime: 'RUN COMPLETE!' };
    const subs = {
      caught: `Security escorted you out. You grabbed ${G.keycardsCollected}/3 keycards.`,
      time: `The building locked down with ${3 - G.keycardsCollected} keycard${3 - G.keycardsCollected === 1 ? '' : 's'} still out there.`,
      chaosTime: `Office mayhem over! Best combo x${G.stats.bestCombo} · ${G.stats.bonks} guard bonks · ${G.stats.bins} bin shots.`,
    };
    G.result = {
      won: reason === 'chaosTime', reason, title: titles[reason] || 'GAME OVER', subtitle: subs[reason] || '',
      score: G.score, prevBest: prev, best: G.best, newBest, stats: { ...G.stats }, timeLeft: G.timeLeft, hearts: G.hearts,
      mode: G.mode, diff: G.diff.id,
    };
    if (reason === 'chaosTime') sfx.win(); else sfx.lose();
    if (document.pointerLockElement) { G.expectUnlock = true; document.exitPointerLock?.(); }
    ui.showResults(G);
  }

  G.usePing = () => {
    if (G.phase !== 'playing') return;
    if (G.pingCooldown > 0) { ui.toast(`Tracker recharging (${Math.ceil(G.pingCooldown)}s)`, 'muted', 1.4); return; }
    G.pingT = 6.5; G.pingCooldown = G.mode === 'freeroam' ? 4 : 14;
    sfx.ping();
    if (G.mode === 'freeroam') {
      const r = world.roomAt(P.x, P.z);
      ui.toast(`You are in ${r ? r.name : 'the office'} — press M for the full floor plan.`, 'info', 3.5);
    } else if (G.exitUnlocked) ui.toast('Tracker locked on: EXTRACTION PAD on the Shared Landing!', 'good', 3);
    else {
      const t = trackerTarget();
      if (t) ui.toast(`Tracker ping: ${t.short} (${t.hint})`, 'info', 4);
    }
  };

  function trackerTarget() {
    if (G.exitUnlocked || G.keycardsCollected >= 3) return { x: exitPad.x, z: exitPad.z, short: 'EXTRACTION PAD', color: '#22c55e', isExit: true };
    let best = null, bd = 1e9;
    for (let i = 0; i < keycards.length; i++) {
      if (G.keycardGot[i]) continue;
      const k = keycards[i], d = Math.hypot(k.x - P.x, k.z - P.z);
      if (d < bd) { bd = d; best = { x: k.x, z: k.z, y: k.y, short: k.spec.short, color: k.spec.color, def: k.spec, isExit: false }; }
    }
    return best;
  }
  G.trackerTarget = trackerTarget;

  G.toggleCrouch = () => {
    if (G.phase !== 'playing') return;
    G.crouchToggle = !G.crouching;
  };

  // physics callbacks (wired in main.js)
  G.onHitPerson = (person, o, sp) => {
    if (!person || !person.active) return;
    if (person.state === 'stun' && G.T - (person.lastStunHit || -99) < 0.45) return;
    const wasThrown = G.T - (o.thrownAt ?? -99) < 5.0;
    if (!wasThrown) {
      // guard bumped into a rolling/dropped loose object on the floor: ignore tiny contacts
      return;
    }
    const from = o.from || [P.x, P.z];
    const res = stunGuard(person, o, sp, aiCtx(), from);
    if (!res) return;

    const dPlayer = Math.hypot(person.x - P.x, person.z - P.z);
    const ox = person.x, oz = person.z;
    if (res.stun) {
      G.stats.bonks++;
      sfx.bonk(res.heavy, G.mode === 'chaos' ? G.combo : 1);
      particles.burst(ox, 1.7, oz, ['#fde047', '#38bdf8', '#ffffff'], 26, 3.2);
      G.shake = Math.max(G.shake, 0.35 * clamp01(1 - Math.hypot(ox - P.x, oz - P.z) / 12));
      bumpCombo(1);
      const pts = addScore(res.score, true);
      if (G.mode === 'chaos') { G.timeLeft = Math.min(300, G.timeLeft + 2); ui.toast(`${res.label} +${pts} (x${G.combo}) · +2s · Stunned ${res.dur.toFixed(1)}s!`, 'good', 2.8); }
      else ui.toast(`${res.label} +${pts} · ${person.name} out for ${res.dur.toFixed(1)}s!`, 'good', 3);
      // other guards hear the bonk at the guard's location, not your position
      const a = aiCtx(); a.T = G.T;
      emitNoise(guards, ox, oz, 5.5, 'impact', a);
      // drop any item they are... guards don't carry items
    } else if (res.paper) {
      G.stats.pranks++;
      sfx.bonk(false, 1);
      particles.burst(ox, 1.65, oz, ['#ffffff', '#e2e8f0'], 10, 2.0);
      if (res.score) {
        const pts = addScore(G.mode === 'chaos' ? 50 : 40, false);
        if (G.mode !== 'freeroam') ui.toast(`Paper prank! +${pts} — ${person.name} is looking the other way.`, 'info', 2.6);
      }
    } else if (res.blocked) {
      sfx.suspect(1);
      ui.toast(res.label, 'warn', 2.4);
    }
  };

  G.onBang = (o, hit, loudV) => {
    if (G.phase !== 'playing' && G.phase !== 'menu') return;
    if (G.mode === 'freeroam' || G.phase === 'menu') return;
    const t = o.body.translation(), dt = G.T - (o.thrownAt ?? -99);
    const recentThrow = dt >= 0 && dt < 5.0;
    const radius = (recentThrow ? Math.min(14, 4.5 + hit * 1.25) : Math.min(7, hit * 0.7)) * (o.kind === 'paper' ? 0.5 : 1);
    if (hit > 1.2 && radius > 2.5) emitNoise(guards, t.x, t.z, radius, 'impact', aiCtx());
  };

  G.onBump = (person, speed) => {
    if (G.phase !== 'playing' || person.state === 'stun' || G.invuln > 0 || G.grace > 0) return;
    if (G.mode === 'freeroam') return;
    // physically running into a guard alerts them immediately
    person.alert = 1;
    if (person.state !== 'chase') {
      person.state = 'chase'; person.stateT = 0; person.lostT = 0; person.lastSeen = { x: P.x, z: P.z }; person.path = null;
      G.stats.spotted++;
      sfx.spotted(1);
      ui.banner(`You bumped straight into SECURITY!`, 'danger', 2.2);
    }
  };

  G.onThrow = (o, from) => {
    if (!o) return;
    o.thrownAt = G.T; o.from = from || [P.x, P.z]; o._binScored = false;
    G.stats.throws++;
    G.thrownTrack.push({ o, from: o.from, at: G.T });
    if (G.thrownTrack.length > 60) G.thrownTrack.shift();
  };

  function gx(g) { return g.x - P.x; }
  function gz(g) { return g.z - P.z; }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  // check loose objects landing inside bins (more forgiving than raw overlap for arcade feel)
  function inBinLoose(o) {
    if (!phys) return null;
    const t = o.body.translation();
    for (const b of phys.movers) {
      if (b.chair) continue;
      const c = b.body.translation();
      if (Math.hypot(c.x - t.x, c.z - t.z) < 0.24 && t.y < c.y + 0.3 && t.y > c.y - 0.12) return { t, c, b };
    }
    return null;
  }

  function spawnSupplyDrop() {
    if (!phys || phys.loose.length >= 48) return;
    const kinds = ['mug', 'football', 'bottle', 'box', 'tennis', 'book'];
    let spawned = 0;
    for (let attempt = 0; attempt < 40 && spawned < 4; attempt++) {
      const a = Math.random() * Math.PI * 2, r = 2.4 + Math.random() * 4.5;
      const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
      if (!nav.free(x, z)) continue;
      if (guards.some(g => g.active && Math.hypot(g.x - x, g.z - z) < 1.8)) continue;
      const kind = kinds[(Math.random() * kinds.length) | 0];
      const o = phys.add(kind, x, 2.35, z, Math.random() * 6.28);
      o.start = [x, 0.5, z, 0];
      o.thrownAt = 0;
      G.addedLoose.push(o); spawned++;
    }
    if (spawned) {
      sfx.supply();
      particles.burst(P.x, 2.2, P.z, ['#38bdf8', '#4ade80'], 16, 3);
      ui.toast(`SUPPLY DROP! ${spawned} fresh throwable items landed nearby.`, 'info', 3.2);
    }
  }

  function caughtBy(g) {
    if (G.invuln > 0 || G.grace > 0 || G.phase !== 'playing') return;
    ctx.dropHeld();
    G.damageFlash = 1; G.shake = 1;
    sfx.caught(); sound.punch?.();
    G.stats.catches++;

    if (G.mode === 'chaos') {
      G.timeLeft -= 8;
      G.combo = 1; G.comboT = 0;
      if (G.timeLeft <= 0) { G.timeLeft = 0; endGameLost('chaosTime'); return; }
      ui.banner(`CAUGHT! -8 seconds and combo reset!`, 'danger', 3);
      respawnAfterCatch();
    } else if (G.mode === 'escape') {
      G.hearts--;
      if (G.hearts <= 0) { G.hearts = 0; endGameLost('caught'); return; }
      ui.banner(`SECURITY CAUGHT YOU! ${G.hearts} ${G.hearts === 1 ? 'heart' : 'hearts'} left!`, 'danger', 3.4);
      respawnAfterCatch();
    }
  }

  function respawnAfterCatch() {
    G.invuln = 3.2; G.combo = 1; G.comboT = 0; G.stamina = 100; G.exhausted = false;
    resetPlayer(G.mode === 'chaos' ? LANDING_START : LANDING_START);
    // send guards back to patrol so nobody camps your respawn
    for (const g of guards) {
      if (!g.active || g.state === 'stun') continue;
      g.state = 'patrol'; g.alert = 0; g.lostT = 0; g.investigate = null; g.lastSeen = null; g.path = null; g.pauseT = 0;
      // move any guard that was near landing away along their route
      if (Math.hypot(g.x - LANDING_START.x, g.z - LANDING_START.z) < 6) {
        const idx = g.route.reduce((bi, p, i) => Math.hypot(p[0] - g.x, p[1] - g.z) < Math.hypot(g.route[bi][0] - g.x, g.route[bi][1] - g.z) ? i : bi, 0);
        g.routeIdx = (idx + 1) % g.route.length;
      }
    }
  }

  // movement modifiers that must be applied before walk.update(dt)
  G.preStep = (dt) => {
    const k = walk.keys;
    const ctrlHeld = k.has('ControlLeft') || k.has('ControlRight');
    G.crouching = G.crouchToggle || ctrlHeld;
    const moveInput = (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].some(c => k.has(c)) || walk.top && (k.has('ArrowLeft') || k.has('ArrowRight'))) || Math.hypot(walk.stick[0], walk.stick[1]) > 0.2;
    const shift = k.has('ShiftLeft') || k.has('ShiftRight');

    if (G.exhausted && G.stamina >= 24) G.exhausted = false;
    G.sprinting = !G.crouching && shift && moveInput && !G.exhausted && G.stamina > 1;
    if (G.sprinting) {
      G.stamina = Math.max(0, G.stamina - dt * 18.5);
      if (G.stamina <= 0) { G.exhausted = true; G.sprinting = false; }
    } else {
      G.stamina = Math.min(100, G.stamina + dt * (moveInput ? 16 : 24));
    }

    const desiredMax = G.crouching ? 1.28 : G.sprinting ? 4.4 : 2.5;
    const rawMax = shift ? 4.4 : 2.5;
    walk.slow = desiredMax / rawMax;
    walk.eye = G.crouching ? 1.04 : 1.6;
  };

  // main gameplay simulation step (called only when phase === 'playing', AFTER physics step)
  G.update = (dt, T) => {
    G.T += dt;
    particles.update(dt, T);

    const k = walk.keys;
    const moveInput = (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].some(c => k.has(c)) || walk.top && (k.has('ArrowLeft') || k.has('ArrowRight'))) || Math.hypot(walk.stick[0], walk.stick[1]) > 0.2;
    if (G.invuln > 0) G.invuln = Math.max(0, G.invuln - dt);
    if (G.grace > 0) G.grace = Math.max(0, G.grace - dt);
    if (G.pingT > 0) G.pingT = Math.max(0, G.pingT - dt);
    if (G.pingCooldown > 0) G.pingCooldown = Math.max(0, G.pingCooldown - dt);
    G.damageFlash = Math.max(0, G.damageFlash - dt * 1.8);
    G.pickupFlash = Math.max(0, G.pickupFlash - dt * 2.4);
    G.shake = Math.max(0, G.shake - dt * 2.6);
    G.playerNoise = Math.max(0, G.playerNoise - dt * 1.6);

    if (G.mode !== 'freeroam') {
      G.elapsed += dt;
      G.timeLeft -= dt;
      if (G.timeLeft <= 30 && G.timeLeft > 0) {
        G.tickT -= dt;
        if (G.tickT <= 0) { G.tickT = 1; sfx.tickUrgent(); }
      }
      if (G.timeLeft <= 0) {
        G.timeLeft = 0;
        endGameLost(G.mode === 'chaos' ? 'chaosTime' : 'time');
        return;
      }

      if (G.comboT > 0) {
        G.comboT -= dt;
        if (G.comboT <= 0) {
          G.combo = Math.max(1, G.combo - 1);
          G.comboT = G.combo > 1 ? 5.0 : 0;
        }
      }

      // Chaos supply drops
      if (G.mode === 'chaos') {
        G.supplyT += dt;
        if (G.supplyT >= G.nextSupply) { G.supplyT = 0; G.nextSupply = 24; spawnSupplyDrop(); }
      }
    }

    // --- AI guards ---
    const ctxAI = aiCtx();
    ctxAI.playerSafe = G.invuln > 0 || G.grace > 0;
    if (G.mode !== 'freeroam') {
      updateGuards(guards, dt, ctxAI);
    } else {
      for (const g of guards) { g.here = false; g.active = false; if (g.char) { g.char.root.visible = false; g.char.cone.visible = false; } }
    }

    // --- guard catches & proximity awareness ---
    let chaseCount = 0, maxAlert = 0, nearestAlertD = 99;
    for (const g of guards) {
      if (!g.active || g.state === 'stun') continue;
      const d = Math.hypot(g.x - P.x, g.z - P.z);
      if (G.mode !== 'freeroam' && g.state === 'chase') chaseCount++;
      if (G.mode !== 'freeroam' && g.state !== 'patrol') maxAlert = Math.max(maxAlert, g.alert);
      else maxAlert = Math.max(maxAlert, g.alert);

      if (G.mode !== 'freeroam' && G.invuln <= 0 && G.grace <= 0) {
        const los = !blockedSegment(g.x, g.z, P.x, P.z, world, world.doors, 0.35);
        if ((g.state === 'chase' && d < 0.92 && (los || d < 0.6)) || (d < 0.5)) {
          caughtBy(g);
          if (G.phase !== 'playing') return;
          break;
        }
      }
      if (g.state !== 'patrol' || g.alert > 0.2) nearestAlertD = Math.min(nearestAlertD, d);
    }
    G.chaseCount = chaseCount;
    G.maxAlert = maxAlert;
    G.alertLevel = chaseCount > 0 ? 2 : (maxAlert > 0.35 ? 1 : 0);

    // heartbeat when chased up close
    G.heartT = (G.heartT || 0) - dt;
    if (chaseCount > 0 && G.heartT <= 0) {
      let closest = 99;
      for (const g of guards) if (g.active && g.state === 'chase') closest = Math.min(closest, Math.hypot(g.x - P.x, g.z - P.z));
      G.heartT = closest < 4 ? 0.55 : closest < 8 ? 0.8 : 1.15;
      sfx.heart();
    }

    // --- footsteps / running noise ---
    if (moveInput && (walk.real || 0) > 0.4 && G.mode !== 'freeroam') {
      if (G.sprinting) { G.playerNoise = Math.min(1, G.playerNoise + dt * 4); emitNoise(guards, P.x, P.z, 7.2, 'run', ctxAI); }
      else if (!G.crouching) { G.playerNoise = Math.max(G.playerNoise, 0.28); }
      else G.playerNoise = Math.max(G.playerNoise, 0.05);
    } else if (G.sprinting) G.playerNoise = Math.min(1, G.playerNoise + dt * 2);

    // --- keycards & extraction (Escape) ---
    if (G.mode === 'escape') {
      for (let i = 0; i < keycards.length; i++) {
        if (G.keycardGot[i]) continue;
        const k = keycards[i];
        updateKeycardVisual(k, T, vis, keycardFloorY[i]);
        const no = world.roomNo(k.x, k.z);
        k.group.visible = vis.seen[no] === 1 || Math.hypot(k.x - P.x, k.z - P.z) < 3;
        const d = Math.hypot(k.x - P.x, k.z - P.z);
        if (d < 1.38 && !blockedSegment(P.x, P.z, k.x, k.z, world, world.doors, 0.35)) {
          collectKeycard(i);
          if (G.phase !== 'playing') return;
        }
      }
      exitPad.update(T, vis, true);
      exitPad.group.visible = true;
      if (G.exitUnlocked && Math.hypot(P.x - exitPad.x, P.z - exitPad.z) < 1.28) {
        winGame('escaped');
        return;
      }
    }

    // --- bin throws & tracked throws ---
    if (G.mode === 'chaos' || G.mode === 'escape') {
      G.binCheckT -= dt;
      G.thrownTrack = G.thrownTrack.filter(e => T - e.at < 9);
      if (G.binCheckT <= 0) {
        G.binCheckT = 0.12;
        for (const e of G.thrownTrack) {
          const o = e.o;
          if (o._binScored || phys.held === o || G.T - o.thrownAt < 0.4) continue;
          const hit = inBinLoose(o);
          if (hit) {
            const v = o.body.linvel();
            if (Math.hypot(v.x, v.y, v.z) < 2.2) {
              o._binScored = true;
              const dist = Math.hypot(hit.c.x - e.from[0], hit.c.z - e.from[1]);
              G.stats.bins++;
              sfx.bin(dist); sound.good();
              particles.burst(hit.c.x, hit.c.y + 0.35, hit.c.z, ['#4ade80', '#f5b82e', '#38bdf8'], 26, 3.4);
              bumpCombo(1);
              const base = Math.round(100 + Math.min(16, dist) * 30);
              const pts = addScore(base, true);
              if (G.mode === 'chaos') {
                G.timeLeft = Math.min(300, G.timeLeft + 4);
                ui.toast(`BIN DUNK from ${dist.toFixed(1)}m! +${pts} · +4s time · Combo x${G.combo}`, 'good', 3);
              } else {
                ui.toast(`Bin shot from ${dist.toFixed(1)}m! +${pts}`, 'good', 2.5);
              }
            }
          }
        }
      }
    }

    // sync character visuals & cone meshes
    for (const g of guards) {
      if (!g.char) continue;
      if (!g.active) { g.char.root.visible = false; g.char.cone.visible = false; continue; }
      const range = G.mode === 'freeroam' ? 8 : (g.state === 'chase' ? G.diff.vision * 1.2 : G.diff.vision) * (G.crouching ? 0.68 : 1);
      updateCharacterVisual(g.char, g, dt, T, world, vis, {
        showCone: G.mode !== 'freeroam',
        coneRange: Math.max(5, range),
        coneHalf: g.state === 'chase' ? 1.15 : (G.diff.fovHalf || 0.95),
        plan: false,
      });
    }
  };

  function collectKeycard(i) {
    const k = keycards[i];
    G.keycardGot[i] = true; k.collected = true; k.group.visible = false;
    G.keycardsCollected++; G.stats.keycards++;
    G.pickupFlash = 0.55;
    sfx.keycard(i + 1);
    particles.burst(k.x, k.y + 0.3, k.z, [k.spec.color, '#ffffff', '#fde047'], 40, 4.0);
    const pts = addScore(500, false);
    ui.toast(`${k.spec.short.toUpperCase()} ACQUIRED! (${G.keycardsCollected}/3) +${pts}`, 'good', 4);

    if (G.keycardsCollected >= 3) {
      G.exitUnlocked = true;
      exitPad.setUnlocked(true);
      sfx.unlock();
      ui.banner('ALL 3 KEYCARDS! EXTRACTION PAD OPEN ON SHARED LANDING — RUN!', 'success', 6);
      G.pingT = 9999; // free tracker until escape
    } else {
      if (G.mode === 'escape' && G.diff.id === 'normal' && G.keycardsCollected === 2 && !G.supervisorCalled) {
        G.activateRover('SECURITY ESCALATION! A roving supervisor just entered the building!');
      } else {
        ui.banner(`${k.spec.short} secured — ${3 - G.keycardsCollected} keycard${3 - G.keycardsCollected === 1 ? '' : 's'} to go`, 'good', 3.2);
      }
    }
  }

  // per-frame visual-only updates (runs in menu / pause / results too) — never advance gameplay clock G.T
  G.updateVisuals = (dt, T, mode) => {
    particles.update(dt, T);
    if (mode === 'plan') {
      for (const g of guards) if (g.char) { g.char.cone.visible = g.active && g.state !== 'stun'; updatePlanCone(g.char, g, G.diff.vision); }
    }
  };

  // calm demo patrol behind the main menu — uses its own clock so gameplay G.T stays untouched
  let demoClock = 0;
  G.updateMenuDemo = (dt, T) => {
    demoClock += dt;
    const ctxAI = aiCtx();
    ctxAI.T = demoClock;
    ctxAI.px = 9999; ctxAI.pz = 9999; ctxAI.playerSafe = true;
    updateGuards(guards.filter(g => g.active), dt, ctxAI);
    for (const g of guards) {
      if (!g.char) continue;
      if (!g.active) { g.char.root.visible = false; g.char.cone.visible = false; continue; }
      updateCharacterVisual(g.char, g, dt, T, world, vis, { showCone: true, coneRange: G.diff.vision, coneHalf: G.diff.fovHalf || 0.95 });
    }
    exitPad.update(T, vis, true);
  };

  // reset loose grab bin flags on grab (called from main.js)
  G.onGrab = o => { if (o) o._binScored = false; };
  G.clearAddedLoose = removeAddedLoose;
  G.baseLooseCount = baseLooseCount;
  G.keycardFloorY = keycardFloorY;
  G.inBinLoose = inBinLoose;
  G.returnGuardToPatrol = g => { g.state = 'patrol'; g.alert = 0; g.path = null; };
  return G;
}

function updatePlanCone(c, g, range) {
  const pos = c.cone.geometry.attributes.position.array, half = 0.95, SEG = c.SEG;
  // in plan mode use simple sector rays to room bounds; full wall clipping in walk mode
  for (let i = 0; i <= SEG; i++) {
    const a = g.yaw + (i / SEG * 2 - 1) * half, b = a - g.yaw;
    pos[(i + 1) * 3] = Math.sin(b) * range; pos[(i + 1) * 3 + 1] = 0; pos[(i + 1) * 3 + 2] = Math.cos(b) * range;
  }
  c.cone.geometry.attributes.position.needsUpdate = true;
  c.cone.visible = g.active && g.state !== 'stun';
}
