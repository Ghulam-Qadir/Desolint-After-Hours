// The office alone, for sharing: walk around, open doors, push chairs, pick up and throw things. No people, no game.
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

const $ = id => document.getElementById(id), canvas = $('view'), clamp = THREE.MathUtils.clamp, touch = matchMedia('(pointer: coarse)').matches; if (touch) document.body.classList.add('touch');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(67, 1, 0.05, 60), P = camera.position;
const world = buildOffice(scene), mats = makeMaterials(world, FLATS), glare = makeGlare(world), vis = makeVisibility(world), sound = makeSound(); scene.add(glare); glare.children.forEach(s => vis.tag(s, s.userData.room)); useScene(mats);
const all = world.rooms.flatMap(r => r.world), bounds = { x1: Math.min(...all.map(r => r.x1)), x2: Math.max(...all.map(r => r.x2)), z1: Math.min(...all.map(r => r.z1)), z2: Math.max(...all.map(r => r.z2)) };
const walk = new WalkControls(camera, canvas, world), plan = new PlanControls(canvas, bounds), cut = [new THREE.Plane(new THREE.Vector3(0, -1, 0), CUT_Y)], EXPO = mats.U.expo.value;
let mode = 'walk', dirty = 3, fov = 67, ready = false, started = false, phys = null, charge = null, near = null, T = 0, quality = 1, thrown = [], note = 0;

// ---- floor plan ----
const labels = world.rooms.map(r => { const b = r.world[0], el = document.createElement('div'), x1 = Math.min(...r.world.map(k => k.x1)), x2 = Math.max(...r.world.map(k => k.x2)), z1 = Math.min(...r.world.map(k => k.z1)), z2 = Math.max(...r.world.map(k => k.z2)), [x, z] = r.label ? toWorld(r.flat, ...r.label) : [(b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2]; el.className = 'label'; el.innerHTML = `<b>${r.name}</b><i>${(x2 - x1).toFixed(1)} × ${(z2 - z1).toFixed(1)} m</i>`; $('labels').append(el); return { el, x, z, w: b.x2 - b.x1 }; }), v3 = new THREE.Vector3();
function placeLabels() { const W = canvas.clientWidth, H = canvas.clientHeight, k = H / plan.span; for (const l of labels) { v3.set(l.x, 0, l.z).project(plan.camera); l.el.style.transform = `translate(${(v3.x + 1) / 2 * W}px,${(1 - v3.y) / 2 * H}px) translate(-50%,-50%)`; l.el.classList.toggle('small', l.w * k < 95); } }
function setMode(m) { mode = m; const p = m === 'plan'; walk.enabled = !p && started; plan.enabled = p; walk.keys.clear(); if (p) { drop(); document.exitPointerLock?.(); } renderer.clippingPlanes = p ? cut : []; world.capMesh.visible = p; glare.visible = !p; mats.setPlan(p); mats.U.refOn.value = p || !ready ? 0 : 1; mats.U.expo.value = p ? 1.7 : EXPO; scene.background = new THREE.Color(p ? '#f4f5f7' : '#20242b'); document.body.dataset.mode = m; $('b-plan').textContent = p ? 'Back to walking (M)' : 'Floor plan (M)'; if (p) { plan.fit(); placeLabels(); } dirty = 3; }
function goTo(v) { if (mode !== 'walk') setMode('walk'); drop(); const [x, z] = toWorld(v.flat, v.at[0], v.at[1]), [tx, tz] = toWorld(v.flat, v.to[0], v.to[1]); fov = 67; resize(); walk.place(x, z, tx, tz, 1.6, v.to[2]); dirty = 3; }
VIEWS.forEach((v, i) => $('goto').add(new Option(v.name, i))); $('goto').onchange = e => { if (e.target.value !== '') goTo(VIEWS[+e.target.value]); e.target.value = ''; e.target.blur(); }; $('b-plan').onclick = e => { setMode(mode === 'plan' ? 'walk' : 'plan'); e.target.blur(); };
$('b-reset').onclick = e => { drop(); phys?.reset(); thrown = []; world.doors.forEach(d => { if (!d.locked) d.open = d.angle0; }); dirty = 3; e.target.blur(); };
canvas.addEventListener('dblclick', e => { if (mode !== 'plan') return; const r = canvas.getBoundingClientRect(), a = r.width / r.height, x = plan.cx + ((e.clientX - r.left) / r.width - 0.5) * plan.span * a, z = plan.cz + ((e.clientY - r.top) / r.height - 0.5) * plan.span; if (!world.roomAt(x, z)) return; const [a1, b1] = nav.nearest(x, z); setMode('walk'); walk.place(a1, b1, a1, b1 - 1); });

// ---- hands: pick up, carry, throw ----
function say(t) { $('note').textContent = t; note = T + 3; }
function drop() { charge = null; if (phys?.held) phys.release(); }
function toss(k) { const o = phys.held; if (!o) return; const c = Math.cos(walk.pitch), d = [-Math.sin(walk.yaw) * c, Math.sin(walk.pitch) + 0.16, -Math.cos(walk.yaw) * c]; phys.release(d, o.K.speed * (0.35 + 0.65 * k)); sound.whoosh(); charge = null; o.at = T; o.from = [P.x, P.z]; if (!thrown.includes(o)) thrown.push(o); }
const fling = () => { if (charge !== null && phys?.held) toss(clamp((T - charge) / 0.8, 0.12, 1)); charge = null; };
function carry() { const o = phys.held; if (!o) return; if (o.lost) return drop(); const big = o.K.r > 0.05 || o.K.box?.[1] > 0.1, back = charge === null ? 0 : Math.min(1, (T - charge) / 0.8) * 0.14, r = (big ? 0.62 : 0.5) * Math.cos(Math.max(-0.9, walk.pitch)) - back, side = big ? 0 : 0.17, n = Math.sin(walk.yaw), c = Math.cos(walk.yaw); phys.aim(P.x - n * r + c * side, Math.max(0.2, P.y - (big ? 0.27 : 0.2) + Math.sin(walk.pitch) * 0.6 + back * 0.6), P.z - c * r - n * side, walk.yaw); }
function look() { // what is in front of you?
  const fx = -Math.sin(walk.yaw), fz = -Math.cos(walk.yaw); let best = null, m = 1e9; const test = (x, y, z, r, act, text, pri = 0) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); if (d > r) return; const a = Math.acos(clamp((dx * fx + dz * fz) / Math.max(d, 1e-3), -1, 1)), b = Math.abs(Math.atan2(y - P.y, Math.max(d, 0.2)) - walk.pitch); if (d > 0.5 && a > 0.75) return; const s = a + b * 0.6 + d * 0.15 - pri; if (s < m) { m = s; best = { act, text }; } };
  if (phys && !phys.held) for (const o of phys.loose) { const t = o.body.translation(); test(t.x, t.y, t.z, 1.75, () => { phys.grab(o); sound.cloth(); }, 'Pick up the ' + o.name, 0.12); }
  for (const d of world.doors) test(d.center[0], 1.2, d.center[1], 1.7, d.locked ? () => {} : () => { d.open = !d.open; sound.door(); }, d.locked ? 'This door stays closed' : d.open ? 'Close the door' : 'Open the door'); near = best;
  const L = []; if (near) L.push(`<b>E</b> ${near.text}`); if (phys?.held) L.push('<b>F</b> Throw (hold for more power)', '<b>G</b> Put down'); const h = L.join(' &nbsp; '); if ($('door').innerHTML !== h) { $('door').innerHTML = h; $('door').hidden = !h; }
}
walk.useDoor = () => { if (mode === 'walk' && started) near?.act(); };
canvas.addEventListener('pointerdown', e => { if (e.button === 0 && document.pointerLockElement && phys?.held) charge = T; }, true); addEventListener('pointerup', fling);
addEventListener('keydown', e => { if (!started || e.repeat || /SELECT|INPUT/.test(e.target.tagName)) return; if (e.code === 'KeyM') setMode(mode === 'plan' ? 'walk' : 'plan'); else if (e.code === 'KeyF' && phys?.held) charge = T; else if (e.code === 'KeyG') drop(); else if (e.code === 'KeyN') say(sound.mute() ? 'Sound off' : 'Sound on'); }); addEventListener('keyup', e => { if (e.code === 'KeyF') fling(); });

function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.max(0.5, Math.min(devicePixelRatio, 1.5, Math.sqrt(1.6e6 / (w * h))) * quality)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = fov; camera.updateProjectionMatrix(); plan.apply(); placeLabels(); dirty = 3; } new ResizeObserver(resize).observe(canvas);
let last = performance.now(), sig = '', busy = 0, slow = 0;
function step(now) {
  const gap = now - last, dt = clamp(gap / 1000, 0, 0.05); last = now; T += dt; if (dirty <= 0 || gap > 250 || document.hidden) busy = slow = 0; else { busy++; if (gap > 24) slow++; if (busy >= 45) { if (slow > 22 && quality > 0.56) { quality = Math.max(0.55, quality - 0.12); resize(); } busy = slow = 0; } } // less sharp on slow computers
  if (mode === 'walk') { walk.update(dt); if (phys) { carry(); if (phys.update(dt)) dirty = Math.max(dirty, 1); if (phys.held) dirty = Math.max(dirty, 1); walk.settle(dt); thrown = thrown.filter(o => { if (phys.held === o) return false; const v = o.body.linvel(), t = o.body.translation(); if (T - o.at > 0.4 && phys.inBin(o) && Math.hypot(v.x, v.y, v.z) < 1) { sound.good(); say(`In the bin from ${Math.hypot(t.x - o.from[0], t.z - o.from[1]).toFixed(1)} metres!`); return false; } return T - o.at < 8; }); } look(); }
  if (turnDoors(world.doors, dt, [{ x: P.x, z: P.z, push: (x, z) => phys?.nudge(x, z) }])) dirty = 2; $('note').hidden = T > note;
  const s = mode === 'plan' ? `${plan.cx},${plan.cz},${plan.span}` : `${P.x},${P.y},${P.z},${walk.yaw},${walk.pitch}`; if (s !== sig) { sig = s; dirty = 2; if (mode === 'plan') placeLabels(); else { const r = world.roomAt(P.x, P.z); $('where').textContent = r ? `${FLATS[r.flat].name} · ${r.name}` : ''; } }
  if (dirty > 0) { dirty--; if (mode === 'plan') vis.showAll(); else vis.update(camera, walk.yaw, walk.pitch); renderer.render(scene, mode === 'plan' ? plan.camera : camera); }
}
const frame = now => { requestAnimationFrame(frame); step(now); };
world.doors.forEach(d => { d.angle0 = d.open; }); resize(); setMode('walk'); goTo(START); const nav = makeNav(world);
phys = walk.phys = await makePhysics(world, scene, vis); if (phys) { placeThings(world, phys)(nav.seats); let roll = 0; const loud = (x, z) => clamp(1 - Math.hypot(x - P.x, z - P.z) / 9, 0, 1); phys.on = { bang(o, hit) { const t = o.body.translation(), v = loud(t.x, t.z) * clamp(hit / 5, 0.05, 1); if (v < 0.02 || T - (o.heard ?? -1) < 0.07) return; o.heard = T; o.kind === 'paper' ? sound.rustle(v) : o.K.r ? sound.bounce(v) : sound.knock(v, o.kind === 'box'); }, kick(o, f) { sound.bounce(clamp(f / 4, 0.2, 0.8)); }, chair(o, v) { if (v > 0.9 && T - roll > 0.45) { roll = T; o.wheels ? sound.roll(clamp(v / 3, 0.3, 1)) : sound.knock(0.3, true); } } }; }
await Promise.all([loadLight(world, mats), artReady()]); captureReflections(renderer, scene, world, mats, [world.capMesh, glare]); ready = true; setMode('walk'); $('title').textContent = 'Desol Int. office in 3D'; $('play').hidden = $('keys').hidden = false; requestAnimationFrame(frame);
$('play').onclick = () => { $('load').hidden = true; started = true; walk.enabled = mode === 'walk'; sound.start(); if (touch) document.documentElement.requestFullscreen?.().catch(() => {}); else walk.lock(); };
touchControls(walk, canvas, $('pad'), $('knob')); $('b-door').onclick = () => { if (phys?.held) toss(0.6); else walk.useDoor(); };
window.office = { step, phys, vis, scene, world, walk, renderer, camera, goTo, setMode, VIEWS, redraw() { dirty = 3; }, get held() { return phys?.held; }, use: () => near?.act(), near: () => near?.text, toss };
