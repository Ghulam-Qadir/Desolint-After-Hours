// DESOL INT.: AFTER HOURS — entry point. Boots the original office, lighting, physics and adds guards, keycards, modes, UI and game loop.
import * as THREE from 'three';
import { VIEWS, START, FLATS } from 'office/layout.js';
import { buildOffice, toWorld, CUT_Y } from 'office/scene.js';
import { makeMaterials, loadLight, captureReflections, makeGlare } from 'office/materials.js';
import { makeVisibility } from 'office/visible.js';
import { artReady } from 'office/textures.js';
import { turnDoors } from 'office/crowd.js';
import { makePhysics } from 'office/physics.js';
import { placeThings } from 'office/loose.js';
import { makeNav } from 'office/nav.js';
import { makeSound } from 'office/sound.js';
import { useScene } from 'office/proplight.js';
import { WalkControls, PlanControls, touchControls } from 'office/controls.js';
import { makeSfx } from 'office/sfx.js';
import { makeCharacter, makeKeycardMesh, makeExitPad, blockedSegment } from 'office/characters.js';
import { makeGuardAI } from 'office/ai.js';
import { createGame, KEYCARD_DEFS } from 'office/game.js';
import { createUI } from 'office/ui.js';
import { makePlayer } from 'office/player.js';
import { makeView, VIEW_NAMES } from 'office/view.js';

const clamp = THREE.MathUtils.clamp;

async function boot() {
  const $ = id => document.getElementById(id), canvas = $('view'), touch = matchMedia('(pointer: coarse)').matches;
  if (touch) document.body.classList.add('touch');

  // Detect CPU software rasterizers (SwiftShader / llvmpipe): MSAA is crippling there, start at lower internal resolution
  const softwareGL = (() => {
    try {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return false;
      const ext = gl.getExtension('WEBGL_debug_renderer_info'), name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    } catch { return false; }
  })();
  const maxQuality = softwareGL ? 0.5 : 1;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !softwareGL, powerPreference: 'high-performance' });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(67, 1, 0.05, 60), P = camera.position;
  const world = buildOffice(scene), mats = makeMaterials(world, FLATS), glare = makeGlare(world), vis = makeVisibility(world), sound = makeSound(), sfx = makeSfx();
  scene.add(glare); glare.children.forEach(s => vis.tag(s, s.userData.room)); useScene(mats);
  world.doors.forEach(d => { d.angle0 = d.open; d.initOpen = d.open; });
  const exitRoomNo = world.roomNo(7.2, 0);

  const all = world.rooms.flatMap(r => r.world);
  const bounds = { x1: Math.min(...all.map(r => r.x1)), x2: Math.max(...all.map(r => r.x2)), z1: Math.min(...all.map(r => r.z1)), z2: Math.max(...all.map(r => r.z2)) };

  const walk = new WalkControls(camera, canvas, world), plan = new PlanControls(canvas, bounds), cut = [new THREE.Plane(new THREE.Vector3(0, -1, 0), CUT_Y)], EXPO = mats.U.expo.value;
  const view = makeView(camera, world, walk, canvas), eye = view.eye; // camera = the player's head, eye = what is drawn
  const worldMats = new Set(); world.root.traverse(m => { if (m.isMesh) worldMats.add(m.material); }); renderer.localClippingEnabled = true;
  const player = makePlayer(); scene.add(player.root);
  walk.gameGrab = true;
  walk.stepSound = () => { sound.foot(); };

  const nav = makeNav(world);
  const phys = walk.phys = await makePhysics(world, scene, vis);

  // hand state & helpers (shared before G exists)
  let viewMode = 'walk', ready = false, started = false, charge = null, near = null, T = 0, quality = maxQuality, fov = 67, G = null, ui = null;
  let noteT = 0;

  function say(t) { $('note').textContent = t; $('note').hidden = false; noteT = T + 3.2; }
  function dropHeld() { const c = charge; charge = null; if (phys?.held) phys.release(); return c; }
  function toss(k) {
    const o = phys?.held; if (!o) return;
    const h = o.body.translation(); let d;
    if (view.mode === 'top') { // a little help: turn the throw to a guard who is almost in line
      let a = walk.yaw, best = 0.3; for (const g of guards) { if (!g.active) continue; const dx = g.x - P.x, dz = g.z - P.z, l = Math.hypot(dx, dz), t = Math.atan2(-dx, -dz), q = Math.abs(Math.atan2(Math.sin(t - walk.yaw), Math.cos(t - walk.yaw))); if (l < 9 && q < best && !blockedSegment(P.x, P.z, g.x, g.z, world)) { best = q; a = t; } }
      d = [-Math.sin(a), 0.2, -Math.cos(a)];
    } else { d = view.aimFrom(phys, h.x, h.y, h.z); d[1] += 0.2; }
    player.throwNow();
    phys.release(d, o.K.speed * (0.45 + 0.75 * k));
    sound.whoosh(); charge = null;
    G?.onThrow?.(o, [P.x, P.z]);
  }
  function fling() {
    if (charge !== null && phys?.held && G?.phase === 'playing') toss(clamp((T - charge) / 0.8, 0.15, 1));
    charge = null;
  }
  function carry() {
    const o = phys?.held; if (!o) return;
    if (o.lost) { dropHeld(); return; }
    const big = o.K.r > 0.05 || o.K.box?.[1] > 0.1, back = charge === null ? 0 : Math.min(1, (T - charge) / 0.8) * 0.14, r = (big ? 0.62 : 0.5) * Math.cos(Math.max(-0.9, walk.pitch)) - back, side = big ? 0 : 0.17, n = Math.sin(walk.yaw), c = Math.cos(walk.yaw);
    phys.aim(P.x - n * r + c * side, Math.max(0.2, P.y - (big ? 0.27 : 0.2) + Math.sin(walk.pitch) * 0.6 + back * 0.6), P.z - c * r - n * side, walk.yaw);
  }

  // physics sound & gameplay callbacks
  if (phys) {
    placeThings(world, phys)(nav.seats);
    let roll = 0;
    const loud = (x, z) => clamp(1 - Math.hypot(x - P.x, z - P.z) / 9, 0, 1);
    phys.on = {
      bang(o, hit) {
        const t = o.body.translation(), v = loud(t.x, t.z) * clamp(hit / 5, 0.05, 1);
        if (v >= 0.02 && T - (o.heard ?? -1) >= 0.07) {
          o.heard = T;
          o.kind === 'paper' ? sound.rustle(v) : o.K.r ? sound.bounce(v) : sound.knock(v, o.kind === 'box');
        }
        G?.onBang?.(o, hit);
      },
      kick(o, f) { sound.bounce(clamp(f / 4, 0.2, 0.8)); },
      chair(o, v) { if (v > 0.9 && T - roll > 0.45) { roll = T; o.wheels ? sound.roll(clamp(v / 3, 0.3, 1)) : sound.knock(0.3, true); } },
      hitPerson(p, o, sp) { G?.onHitPerson?.(p, o, sp); },
      bump(p, v) { G?.onBump?.(p, v); },
    };
  }

  await Promise.all([loadLight(world, mats), artReady()]);
  captureReflections(renderer, scene, world, mats, [world.capMesh, glare]);
  ready = true;

  // ---- guards ----
  const GUARD_DEFS = [
    { id: 'officerA', name: 'Officer Reyes', kind: 'guard', route: [[5.0, -6.6], [3.4, -7.2], [1.2, -5.5], [3.0, -2.5], [5.8, -2.9], [5.8, -0.6]] },
    { id: 'officerB', name: 'Officer Briggs', kind: 'guard', route: [[4.5, 6.2], [1.2, 5.5], [-2.5, 7.0], [-2.5, 2.9], [-1.0, 1.2], [3.0, 2.5], [6.0, 3.0], [5.8, 0.6]] },
    { id: 'officerC', name: 'Officer Okafor', kind: 'guard', route: [[8.2, -6.5], [12.0, -2.5], [13.6, -2.0], [13.2, -5.5], [15.5, -5.8], [17.5, -7.0], [16.5, -2.9], [11.5, -3.0], [8.8, -3.2]] },
    { id: 'rover', name: 'Supervisor Vance', kind: 'guard', route: [[8.8, -3.2], [8.2, -6.5], [8.8, -3.2], [11.8, -2.4], [10.6, -0.6], [7.2, -0.4], [5.8, 0.6], [3.0, 2.5], [4.5, 6.2], [3.0, 2.5], [5.8, 0.6], [7.2, -0.4]] },
  ];
  const guards = GUARD_DEFS.map((def, i) => {
    const ch = makeCharacter(def.kind, i + 1);
    const g = makeGuardAI(def, phys, scene, ch);
    g.startIdx = 0; g.defTitle = def.title;
    ch.root.visible = false; ch.cone.visible = false;
    return g;
  });

  // ---- keycards & exit pad ----
  const keycards = KEYCARD_DEFS.map(d => {
    const y = phys ? phys.ground(d.x, d.z, 1.35) : 0.78;
    const k = makeKeycardMesh({ ...d, label: d.short, y, room: world.roomNo(d.x, d.z) });
    k.group.position.set(k.x, 0, k.z);
    k.group.visible = false;
    scene.add(k.group);
    return k;
  });
  const exitPad = makeExitPad(7.2, 0);
  exitPad.group.visible = false;
  scene.add(exitPad.group);

  // ---- UI ----
  const startRun = (mode, diffId) => {
    sfx.start(); sound.start();
    if (viewMode !== 'walk') setMode('walk');
    G.start(mode, diffId);
    started = true;
    walk.enabled = true;
    setMode('walk');
    last = performance.now();
    if (touch) document.documentElement.requestFullscreen?.().catch(() => {});
    else requestLock();
  };

  const uiCtx = {
    world, camera, view, plan, walk, sound, sfx, vis, keycards, exitRoomNo, touch,
    flatsName: r => r && FLATS[r.flat] ? FLATS[r.flat].name : '',
    callbacks: {
      onStart: (mode, diff) => startRun(mode, diff),
      onRestart: () => startRun(G.mode, G.diff.id),
      onUse: () => useInteract(),
      onThrowStart: () => { if (G?.phase === 'playing') { if (phys?.held) charge = T; else near?.kind === 'loose' && near.act(); } },
      onThrowEnd: () => fling(),
      onTogglePlan: () => togglePlan(),
      onToggleView: () => toggleView(),
    },
  };
  ui = createUI(uiCtx);
  G = createGame({
    world, scene, camera, walk, sound, sfx, ui, guards, guardDefs: GUARD_DEFS, keycards, exitPad, phys, nav, vis,
    touch, dropHeld, requestLock: () => requestLock(),
  });
  ui.bindGame(G);
  G.guardsList = guards;
  G.exitRoomNo = exitRoomNo;

  function requestLock() {
    if (touch || !started || G?.phase !== 'playing' || viewMode !== 'walk') return;
    walk.lock();
  }

  // ---- floor plan / view mode ----
  const labels = world.rooms.map(r => {
    const b = r.world[0], el = document.createElement('div');
    const x1 = Math.min(...r.world.map(k => k.x1)), x2 = Math.max(...r.world.map(k => k.x2)), z1 = Math.min(...r.world.map(k => k.z1)), z2 = Math.max(...r.world.map(k => k.z2));
    const [x, z] = r.label ? toWorld(r.flat, ...r.label) : [(b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2];
    el.className = 'label'; el.innerHTML = `<b>${r.name}</b><i>${(x2 - x1).toFixed(1)} × ${(z2 - z1).toFixed(1)} m</i>`;
    $('labels').append(el);
    return { el, x, z, w: b.x2 - b.x1 };
  }), v3 = new THREE.Vector3();

  function placeLabels() {
    const W = canvas.clientWidth, H = canvas.clientHeight, k = H / plan.span;
    for (const l of labels) {
      v3.set(l.x, 0, l.z).project(plan.camera);
      l.el.style.transform = `translate(${(v3.x + 1) / 2 * W}px,${(1 - v3.y) / 2 * H}px) translate(-50%,-50%)`;
      l.el.classList.toggle('small', l.w * k < 95);
    }
  }

  // the building is cut open for the floor plan and for the view from above
  let look0 = '';
  function syncLook() {
    const l = viewMode === 'plan' ? 'plan' : view.mode === 'top' && G && G.phase !== 'menu' ? 'top' : 'walk'; if (l === look0) return;
    const was = look0; look0 = l; const p = l === 'plan', open = l !== 'walk';
    renderer.clippingPlanes = p ? cut : []; for (const m of worldMats) m.clippingPlanes = l === 'top' ? cut : null; // people and signs are not cut
    world.capMesh.visible = open; glare.visible = !open; if (open !== (was === 'plan' || was === 'top')) mats.setPlan(open);
    mats.U.refOn.value = p || !ready ? 0 : l === 'top' ? 0.5 : 1; mats.U.expo.value = p ? 1.7 : l === 'top' ? 1.25 : EXPO;
    scene.background = new THREE.Color(p ? '#f4f5f7' : l === 'top' ? '#0e131b' : '#20242b');
    document.body.dataset.view = l;
  }
  function viewNames() { const n = VIEW_NAMES[view.mode]; $('b-view').textContent = 'View: ' + n + ' (V)'; uiCtx.onViewChanged?.(n); }
  function toggleView() {
    if (viewMode === 'plan') return;
    view.set(view.mode === 'top' ? 'third' : 'top'); syncLook(); viewNames();
    if (G?.phase === 'playing') { sfx.ui(); ui.toast(VIEW_NAMES[view.mode] + (view.mode === 'top' ? ': WASD moves, the mouse turns you' : ': the mouse turns the camera'), 'info', 2.2); }
  }

  function setMode(m) {
    viewMode = m; const p = m === 'plan';
    walk.enabled = !p && ready && started && G?.phase === 'playing';
    plan.enabled = p;
    walk.keys.clear();
    if (p) { dropHeld(); G && (G.expectUnlock = true); document.exitPointerLock?.(); }
    syncLook();
    document.body.dataset.mode = m;
    $('b-plan').textContent = p ? 'Back to walking (M)' : 'Floor plan (M)';
    if (p) { plan.fit(); placeLabels(); }
  }

  function togglePlan() {
    if (!G || G.phase === 'menu' || G.phase === 'results') return;
    if (viewMode === 'plan') {
      setMode('walk');
      walk.enabled = G.phase === 'playing';
      requestLock();
    } else {
      if (G.phase === 'paused') G.resume();
      setMode('plan');
      sfx.ui();
    }
  }

  function goTo(v) {
    if (!G || G.phase !== 'playing') return;
    if (viewMode !== 'walk') { setMode('walk'); }
    dropHeld();
    const [x, z] = toWorld(v.flat, v.at[0], v.at[1]), [tx, tz] = toWorld(v.flat, v.to[0], v.to[1]);
    fov = 67; resize();
    walk.place(x, z, tx, tz, 1.6, v.to[2]);
    if (phys) phys.walk([0, 0], x, z);
  }

  VIEWS.forEach((v, i) => $('goto').add(new Option(v.name, i)));
  $('goto').onchange = e => { if (e.target.value !== '' && G?.mode === 'freeroam') goTo(VIEWS[+e.target.value]); e.target.value = ''; e.target.blur(); };
  $('b-view').onclick = e => { toggleView(); e.target.blur(); requestLock(); };
  $('b-plan').onclick = e => { togglePlan(); e.target.blur(); };
  $('b-reset').onclick = e => { if (G?.mode === 'freeroam') { dropHeld(); phys?.reset(); } e.target.blur(); };
  canvas.addEventListener('dblclick', e => {
    if (viewMode !== 'plan') return;
    const r = canvas.getBoundingClientRect(), a = r.width / r.height;
    const x = plan.cx + ((e.clientX - r.left) / r.width - 0.5) * plan.span * a, z = plan.cz + ((e.clientY - r.top) / r.height - 0.5) * plan.span;
    if (!world.roomAt(x, z)) return;
    if (G?.mode === 'freeroam' && G?.phase === 'playing') { const [a1, b1] = nav.nearest(x, z); setMode('walk'); walk.place(a1, b1, a1, b1 - 1); if (phys) phys.walk([0, 0], a1, b1); requestLock(); }
  });

  // ---- context interaction (doors & pickups) ----
  function look() {
    near = null;
    if (!G || G.phase !== 'playing' || viewMode !== 'walk') return;
    const fx = -Math.sin(walk.yaw), fz = -Math.cos(walk.yaw), top = view.mode === 'top'; let best = null, m = 1e9;
    const test = (x, y, z, r, act, text, pri = 0, kind = 'loose') => {
      const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); if (d > r) return;
      const a = Math.acos(clamp((dx * fx + dz * fz) / Math.max(d, 1e-3), -1, 1)), b = Math.abs(Math.atan2(y - P.y, Math.max(d, 0.2)) - walk.pitch);
      if (d > 0.5 && a > (top ? 1.5 : 1.05)) return;
      const s = a * (top ? 0.6 : 1) + (top ? 0 : b * 0.4) + d * (top ? 0.5 : 0.25) - pri;
      if (s < m) { m = s; best = { act, text, kind, at: [x, y, z] }; }
    };
    if (phys && !phys.held) for (const o of phys.loose) {
      const t = o.body.translation();
      test(t.x, t.y, t.z, 1.8, () => { phys.grab(o); sound.cloth(); G?.onGrab?.(o); }, 'Pick up the ' + o.name, 0.12, 'loose');
    }
    for (const d of world.doors) test(d.center[0], 1.2, d.center[1], 1.75,
      d.locked ? () => {} : () => { d.open = !d.open; sound.door(); },
      d.locked ? 'This door stays locked' : d.open ? 'Close the door' : 'Open the door', 0.04, 'door');
    near = best;
  }
  function useInteract() { if (G?.phase === 'playing' && viewMode === 'walk' && near) near.act(); }
  walk.useDoor = useInteract;

  // input
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !G || G.phase !== 'playing' || viewMode !== 'walk') return;
    if (document.pointerLockElement === canvas) {
      if (phys?.held) charge = T;
      else if (near) near.act();
    }
  }, true);
  addEventListener('pointerup', e => { if (e.button === 0) fling(); });

  addEventListener('keydown', e => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'KeyN' && !e.repeat) {
      const m = sound.mute(); sfx.setMute(m);
      if (uiCtx.onMuteExternal) uiCtx.onMuteExternal(m);
      ui?.toast(m ? 'Sound muted' : 'Sound on', 'muted', 1.4);
      return;
    }
    if (e.code === 'Escape') {
      if (ui?.isHowToOpen()) { ui.closeHowTo(); return; }
      if (viewMode === 'plan') { togglePlan(); return; }
      if (G?.phase === 'paused' && performance.now() - pausedAt > 450) { G.resume(); return; }
      if (G?.phase === 'playing' && viewMode === 'walk') { G.pause('esc'); return; }
      return;
    }
    if (!G || G.phase !== 'playing' || e.repeat) return;
    if (e.code === 'KeyM') { e.preventDefault(); togglePlan(); }
    else if (viewMode === 'walk') {
      if (e.code === 'KeyF' && phys?.held) charge = T;
      else if (e.code === 'KeyG') dropHeld();
      else if (e.code === 'KeyC') G.toggleCrouch();
      else if (e.code === 'KeyV') toggleView();
      else if (e.code === 'KeyQ') G.usePing();
    }
  });
  addEventListener('keyup', e => { if (e.code === 'KeyF') fling(); });

  let pausedAt = 0;
  const origOnPause = ui.onPauseChanged.bind(ui);
  ui.onPauseChanged = g => { if (g.phase === 'paused') pausedAt = performance.now(); origOnPause(g); };

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (locked) { G.expectUnlock = false; return; }
    if (G.expectUnlock) { G.expectUnlock = false; return; }
    if (viewMode === 'plan') return;
    if (G?.phase === 'playing') G.pause('unlock');
  });
  addEventListener('blur', () => { if (G?.phase === 'playing' && viewMode === 'walk') G.pause('blur'); });

  // touch joystick
  touchControls(walk, canvas, $('pad'), $('knob'));

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.max(0.28, Math.min(devicePixelRatio, 1.5, Math.sqrt(1.6e6 / (w * h))) * quality));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = fov; camera.updateProjectionMatrix(); view.lens(eye.fov);
    plan.apply(); placeLabels();
  }
  new ResizeObserver(resize).observe(canvas);

  // ---- initial menu state ----
  resize();
  walk.place(8.2, -0.55, 3.4, -3.2, 1.6, 1.35);
  setMode('walk');
  walk.enabled = false;
  // menu demo roster: all guards patrolling calmly
  for (const g of guards) { g.startIdx = g.id === 'officerA' || g.id === 'officerB' ? 0 : 1; }
  G.quitToMenu();
  walk.place(8.2, -0.55, 3.4, -3.2, 1.6, 1.35);
  ui.onMenuShown(G); viewNames();
  $('load').hidden = true;
  $('play').hidden = false; // keeps OFFICE_FAIL from hijacking screen after load
  $('keys').hidden = true;
  // unlock WebAudio on the very first user gesture so menu click SFX is audible immediately
  const unlockAudio = () => { try { sfx.start(); sound.start(); } catch { /* audio optional */ } };
  addEventListener('pointerdown', unlockAudio, { capture: true });
  addEventListener('keydown', unlockAudio, { capture: true });

  function simulate(dt) {
    T += dt;
    if (G.phase === 'playing') {
      walk.enabled = true; walk.aimLock = charge !== null;
      G.preStep(dt);
      walk.update(dt);
      carry();
      phys?.update(dt);
      walk.settle(dt);

      const bodies = [{ x: P.x, z: P.z, push: (x, z) => phys?.nudge(x, z) }];
      for (const g of guards) if (g.active) bodies.push({ x: g.x, z: g.z });
      turnDoors(world.doors, dt, bodies);

      G.update(dt, T);
      look();
    } else if (G.phase === 'menu') {
      walk.enabled = false; phys?.walk(null);
      phys?.update(dt);
      turnDoors(world.doors, dt, []);
      G.updateMenuDemo(dt, T);
      // gentle cinematic sway from the landing
      walk.yaw += Math.sin(T * 0.35) * dt * 0.045;
      camera.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
      exitPad.group.visible = false;
      for (const k of keycards) k.group.visible = false;
    } else {
      // paused or results: keep world frozen, just update light-culled visuals
      phys?.walk(null);
      walk.enabled = false;
      G.updateVisuals(dt, T, 'walk');
    }

    // extraction pad only visible when landing is visible or nearby (avoid wall-through label everywhere)
    if (G.mode === 'escape' && G.phase === 'playing') {
      const ed = Math.hypot(P.x - exitPad.x, P.z - exitPad.z);
      exitPad.group.visible = vis.seen[exitRoomNo] === 1 || ed < 8.5;
    }

    if (charge !== null && (!phys?.held || G.phase !== 'playing')) charge = null;
    if (noteT && T > noteT) { $('note').hidden = true; noteT = 0; }
    walk.apply();
    pose(dt);
  }

  // a small ring on the thing that E will use
  const spot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.arc(32, 32, 24, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 7, 0, 7); g.fill(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false })); s.renderOrder = 9; s.visible = false; scene.add(s); return s; })();
  let lastX = P.x, lastZ = P.z;
  // moves the body and the camera to where the player is
  function pose(dt) {
    syncLook();
    if (G.phase === 'menu') { player.root.visible = spot.visible = false; view.copyHead(); return; }
    if (Math.hypot(P.x - lastX, P.z - lastZ) > 1) { view.snap(); player.face(walk.yaw + Math.PI); } lastX = P.x; lastZ = P.z; // new place: no slow camera flight
    const live = G.phase === 'playing', V = walk.vel, top = view.mode === 'top', held = phys?.held, v = live ? Math.min(Math.hypot(V[0], V[1]), walk.real ?? 9) : 0;
    view.update(dt, phys, G.sprinting && v > 3);
    player.update(live ? dt : 0, T, world, { x: P.x, z: P.z, speed: v, moveYaw: Math.atan2(V[0], V[1]), faceYaw: top || held ? walk.yaw + Math.PI : null, look: walk.yaw + Math.PI, crouching: G.crouching, holding: !!held, big: !!held && (held.K.r > 0.05 || held.K.box?.[1] > 0.1), charge: charge !== null ? clamp((T - charge) / 0.8, 0, 1) : 0, pitch: walk.pitch, top,
      hidden: (!top && view.dist < 0.6) || (live && G.invuln > 0 && G.invuln < 3.3 && Math.sin(T * 22) > 0.6) });
    spot.visible = live && !!near && viewMode === 'walk'; if (near) { spot.position.set(...near.at); spot.scale.setScalar((top ? 0.3 : 0.1) * (1 + Math.sin(T * 6) * 0.1)); }
  }
  function draw() {
    if (G.phase !== 'menu' && view.mode === 'top') { vis.update(camera, walk.yaw, 1.2); vis.drawAll(); } else vis.update(eye, walk.yaw, eye.rotation.x);
    renderer.render(scene, eye);
  }

  let last = performance.now(), busy = 0, slow = 0;
  function step(now) {
    const gap = now - last; last = now;
    const dt = clamp(gap / 1000, 0, 0.05);
    if (document.hidden || gap > 1500) { busy = slow = 0; }
    else if (G.phase === 'playing') {
      busy++; if (gap > 30) slow++;
      if (busy >= 24) { if (slow >= 16 && quality > 0.28) { quality = Math.max(0.28, +(quality - 0.14).toFixed(2)); resize(); } busy = slow = 0; }
    }

    if (viewMode === 'plan') {
      T += dt;
      // simulation paused while reading the blueprint
      phys?.walk(null); spot.visible = false; player.root.visible = true;
      G.updateVisuals(dt, T, 'plan');
      for (const g of guards) {
        if (!g.char) continue;
        g.char.root.visible = g.active && G.mode !== 'freeroam';
        g.char.root.position.set(g.x, 0, g.z);
        g.char.root.rotation.y = g.yaw;
        g.char.cone.position.set(g.x, 0.035, g.z);
        g.char.cone.rotation.set(0, g.yaw, 0);
        g.char.cone.visible = g.active && G.mode !== 'freeroam' && g.state !== 'stun';
      }
      for (let i = 0; i < keycards.length; i++) keycards[i].group.visible = G.mode === 'escape' && !G.keycardGot[i];
      exitPad.group.visible = G.mode === 'escape';
      vis.showAll();
      placeLabels();
      renderer.render(scene, plan.camera);
      ui.update(dt, T, { mode: 'plan', showGuardsOnPlan: true });
      return;
    }

    simulate(dt);
    // camera shake (rotation only — never touch camera position, physics owns it)
    if (G.shake > 0.001 && G.phase === 'playing') {
      eye.rotation.z += (Math.random() - 0.5) * G.shake * 0.16;
      eye.rotation.x += (Math.random() - 0.5) * G.shake * 0.1;
    }

    // top bar visibility (Free Roam teleport + plan button; Escape/Chaos show only floor-plan button)
    const showBar = G.phase === 'playing' && viewMode === 'walk' && !document.pointerLockElement; // no free mouse, no buttons
    $('bar').style.display = showBar ? 'flex' : 'none';
    $('goto').style.display = showBar && G.mode === 'freeroam' ? '' : 'none';
    $('b-reset').style.display = showBar && G.mode === 'freeroam' ? '' : 'none';

    draw();
    ui.update(dt, T, {
      mode: viewMode,
      nearText: near ? near.text : '',
      heldName: phys?.held ? phys.held.name : '',
      chargeFrac: charge !== null && phys?.held ? clamp((T - charge) / 0.8, 0, 1) : null,
      showGuardsOnPlan: true,
    });
  }

  const frame = now => { requestAnimationFrame(frame); try { step(now); } catch (err) { console.error('frame error', err); } };
  requestAnimationFrame(frame);

  window.__game = window.office = {
    get G() { return G; }, get phys() { return phys; }, guards, GUARD_DEFS, keycards, exitPad, world, nav, vis, walk, plan, camera, view, player, toggleView, scene, renderer,
    start: startRun, setMode, togglePlan, goTo, toss, dropHeld, fling,
    get near() { return near; },
    setYawPitch(y, p) { walk.yaw = y; walk.pitch = p; walk.apply(); },
    teleport(x, z, tx, tz) { walk.place(x, z, tx ?? x, tz ?? z + 1, 1.6, 1.5); if (phys) phys.walk([0, 0], x, z); },
    simStep(dt = 1 / 60, withUI = false) {
      if (viewMode === 'plan') return;
      simulate(dt);
      vis.update(eye, walk.yaw, eye.rotation.x);
      if (withUI) ui.update(dt, T, { mode: 'walk', nearText: near ? near.text : '', heldName: phys?.held ? phys.held.name : '', chargeFrac: charge !== null && phys?.held ? clamp((T - charge) / 0.8, 0, 1) : null, showGuardsOnPlan: true });
    },
    renderOnce() { if (viewMode === 'plan') { vis.showAll(); placeLabels(); renderer.render(scene, plan.camera); } else draw(); },
    step,
  };
}

boot().catch(e => {
  console.error('BOOT FAILED', e);
  try { if (typeof OFFICE_FAIL === 'function') OFFICE_FAIL(e && e.message || String(e)); } catch { /* ignore */ }
  const t = document.getElementById('title'), f = document.getElementById('fail');
  if (t && f && t.textContent !== 'The office could not start') { t.textContent = 'The office could not start'; f.hidden = false; f.textContent = (e && e.stack || String(e)).slice(0, 600); }
});
