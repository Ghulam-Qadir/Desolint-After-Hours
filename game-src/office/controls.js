// WalkControls steers the player (third person or from above), PlanControls moves the floor plan.
import * as THREE from 'three';

export class WalkControls {
  constructor(camera, dom, world) {
    Object.assign(this, { camera, dom, world, keys: new Set(), yaw: 0, pitch: 0, enabled: true, eye: 1.6, radius: 0.2, stick: [0, 0], vel: [0, 0], step: 0, top: false, aim: [0, -1.5], aimT: 9, aimLock: false });
    const typing = e => /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
    addEventListener('keydown', e => { if (!this.enabled || typing(e)) return; if (/^(Key[WASD]|Arrow|Shift|ControlLeft|ControlRight|KeyC)/.test(e.code)) { this.keys.add(e.code); if (e.code.startsWith('Arrow') || e.code.startsWith('Control')) e.preventDefault(); } if (e.code === 'KeyE' && !e.repeat) this.useDoor(); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    const turn = this.turn = (dx, dy, k) => { if (this.top) { this.aimBy(dx * k * 2.2, dy * k * 2.2); return; } this.yaw -= dx * k; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * k, -1.45, 1.45); };
    let drag = false, moved = 0;
    dom.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; if (document.pointerLockElement === dom && this.enabled && !this.gameGrab) this.useDoor(); drag = true; moved = 0; });
    addEventListener('pointerup', e => { if (this.enabled && drag && moved < 4 && e.target === dom && !document.pointerLockElement) this.lock(); drag = false; });
    addEventListener('pointermove', e => { if (!this.enabled || e.pointerType === 'touch') return; if (document.pointerLockElement === dom) turn(e.movementX, e.movementY, 0.0022); else if (drag) { moved += Math.abs(e.movementX) + Math.abs(e.movementY); const s = this.top ? 1 : -1; turn(s * e.movementX, s * e.movementY, 0.0035); } });
  }
  // from above: the mouse moves a point around the player, and the player faces it
  aimBy(x, z) { const a = this.aim; a[0] += x; a[1] += z; const l = Math.hypot(a[0], a[1]); if (l > 1.5) { a[0] *= 1.5 / l; a[1] *= 1.5 / l; } if (l > 0.15) this.yaw = Math.atan2(-a[0], -a[1]); this.aimT = 0; }
  aimAlong(yaw) { this.aim = [-Math.sin(yaw) * 1.5, -Math.cos(yaw) * 1.5]; this.yaw = yaw; }
  setTop(on) { if (on === this.top) return; this.top = on; if (on) this.aimAlong(this.yaw); this.pitch = 0; }
  lock() { try { this.dom.requestPointerLock()?.catch?.(() => {}); } catch { /* dragging still works */ } }
  place(x, z, tx, tz, y = 1.6, ty = y) { this.camera.position.set(x, y, z); const d = Math.hypot(tx - x, tz - z); this.vel = [0, 0]; this.yaw = Math.atan2(-(tx - x), -(tz - z)); this.pitch = this.top ? 0 : Math.atan2(ty - y, d); this.aimAlong(this.yaw); this.apply(); }
  apply() { this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); }
  blocked(x, z) { const r = this.radius, hit = c => { const dx = x - Math.max(c.x1, Math.min(x, c.x2)), dz = z - Math.max(c.z1, Math.min(z, c.z2)); return dx * dx + dz * dz < r * r; };
    return this.world.colliders.some(hit) || this.world.doors.some(d => d.now < 0.03 && hit(d.collider)); }
  useDoor() { const p = this.camera.position; const d = this.nearDoor(p.x, p.z); if (d && !d.locked) d.open = !d.open; }
  nearDoor(x, z) { let best = null, m = 1.7; for (const d of this.world.doors) { const k = Math.hypot(d.center[0] - x, d.center[1] - z); if (k < m) { m = k; best = d; } } return best; }
  update(dt) {
    if (!this.enabled || this.seated) this.phys?.walk(null); if (!this.enabled) return; const k = this.keys, S = this.stick;
    if (this.seated) { this.apply(); if (['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].some(c => k.has(c)) || Math.hypot(...S) > 0.7) this.onRise?.(); return; }
    let f = (k.has('KeyW') || k.has('ArrowUp')) - (k.has('KeyS') || k.has('ArrowDown')) + S[1], s = k.has('KeyD') - k.has('KeyA') + S[0]; if (this.top) s = Math.max(-1, Math.min(1, s + k.has('ArrowRight') - k.has('ArrowLeft'))); const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
    if (!this.top) this.yaw += ((k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0)) * dt * 1.8;
    else { this.aimT += dt; if (l > 0.2 && this.aimT > 0.6 && !this.aimLock) { const d = Math.atan2(-s, f) - this.yaw; this.aimAlong(this.yaw + (d - Math.PI * 2 * Math.round(d / (Math.PI * 2))) * (1 - Math.exp(-dt * 10))); } }
    const dirYaw = this.top ? 0 : this.yaw; // from above, W is always up on the screen
    const p = this.camera.position, V = this.vel, max = (k.has('ShiftLeft') || k.has('ShiftRight') ? 4.4 : 2.5) * (this.slow || 1);
    // speed builds up and fades quickly, so walking feels smooth
    const wx = (-Math.sin(dirYaw) * f + Math.cos(dirYaw) * s) * max, wz = (-Math.cos(dirYaw) * f - Math.sin(dirYaw) * s) * max, a = 1 - Math.exp(-dt * 11); V[0] += (wx - V[0]) * a; V[1] += (wz - V[1]) * a; const v = Math.hypot(V[0], V[1]);
    if (v < 0.02 && !l) { V[0] = V[1] = 0; this.phys?.walk(V, p.x, p.z); p.y += (this.eye - p.y) * Math.min(1, dt * 10); this.apply(); return; }
    if (this.phys) this.phys.walk(V, p.x, p.z); else { const n = Math.ceil(v * dt / 0.08); for (let i = 0; i < n; i++) { const dx = V[0] * dt / n, dz = V[1] * dt / n, stuck = this.blocked(p.x, p.z); // small steps: never jump through a wall, slide along it
      if (stuck || !this.blocked(p.x + dx, p.z)) p.x += dx; else V[0] = 0; if (stuck || !this.blocked(p.x, p.z + dz)) p.z += dz; else V[1] = 0; } }
    const s0 = Math.floor(this.step / Math.PI); const go = this.phys ? Math.min(v, this.real ?? v) : v; this.step += go * dt * 4.6; if (Math.floor(this.step / Math.PI) !== s0) this.stepSound?.(); const y = this.eye + Math.sin(this.step) * 0.012 * Math.min(1, v / 2); p.y += (y - p.y) * Math.min(1, dt * 10); this.apply();
  }
  // the physics decides where the body really is
  settle(dt) { const f = this.phys, p = this.camera.position; if (!f || !this.enabled || this.seated || f.pos.sx === undefined) return; const x = f.pos.sx, z = f.pos.sz; this.real = dt ? Math.hypot(x - p.x, z - p.z) / dt : 0; p.x = x; p.z = z; }
}

export class PlanControls {
  constructor(dom, bounds) {
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100); this.camera.up.set(0, 0, -1); this.bounds = bounds; this.enabled = false; this.dom = dom; this.fit();
    let drag = false; dom.addEventListener('pointerdown', () => { drag = this.enabled; }); addEventListener('pointerup', () => { drag = false; });
    addEventListener('pointermove', e => { if (!drag) return; const k = this.span / dom.clientHeight; this.cx -= e.movementX * k; this.cz -= e.movementY * k; this.apply(); });
    dom.addEventListener('wheel', e => { if (!this.enabled) return; e.preventDefault(); const r = dom.getBoundingClientRect(), a = dom.clientWidth / dom.clientHeight, u = (e.clientX - r.left) / r.width - 0.5, v = (e.clientY - r.top) / r.height - 0.5, old = this.span; this.span = THREE.MathUtils.clamp(old * (e.deltaY > 0 ? 1.12 : 0.89), 3, 60); this.cx += u * a * (old - this.span); this.cz += v * (old - this.span); this.apply(); }, { passive: false });
  }
  fit() { const b = this.bounds, a = this.dom.clientWidth / Math.max(1, this.dom.clientHeight); this.cx = (b.x1 + b.x2) / 2; this.cz = (b.z1 + b.z2) / 2; this.span = Math.max(((b.z2 - b.z1) + 1.8) * this.dom.clientHeight / Math.max(1, this.dom.clientHeight - 116), ((b.x2 - b.x1) + 1) / a); this.apply(); }
  apply() { const a = this.dom.clientWidth / Math.max(1, this.dom.clientHeight), h = this.span / 2; Object.assign(this.camera, { left: -h * a, right: h * a, top: h, bottom: -h }); this.camera.position.set(this.cx, 30, this.cz); this.camera.lookAt(this.cx, 0, this.cz); this.camera.updateProjectionMatrix(); }
}

// phones and tablets: left thumb walks, right thumb looks
export function touchControls(walk, dom, pad, knob) {
  let move = null, look = null; const R = 46;
  dom.addEventListener('touchstart', e => { if (!walk.enabled) return; for (const t of e.changedTouches) { if (t.clientX < innerWidth * 0.45 && move === null) { move = { id: t.identifier, x: t.clientX, y: t.clientY }; Object.assign(pad.style, { left: t.clientX + 'px', top: t.clientY + 'px', opacity: 1 }); } else if (look === null) look = { id: t.identifier, x: t.clientX, y: t.clientY }; } e.preventDefault(); }, { passive: false });
  dom.addEventListener('touchmove', e => { if (!walk.enabled) return; for (const t of e.changedTouches) { if (move?.id === t.identifier) { let x = (t.clientX - move.x) / R, y = (t.clientY - move.y) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } walk.stick = [x, -y]; knob.style.transform = `translate(${x * R}px, ${y * R}px)`; } else if (look?.id === t.identifier) { walk.turn(t.clientX - look.x, t.clientY - look.y, 0.005); look.x = t.clientX; look.y = t.clientY; } } e.preventDefault(); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (move?.id === t.identifier) { move = null; walk.stick = [0, 0]; knob.style.transform = ''; pad.style.opacity = 0; } if (look?.id === t.identifier) look = null; } }; dom.addEventListener('touchend', end); dom.addEventListener('touchcancel', end);
}
