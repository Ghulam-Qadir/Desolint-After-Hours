// The player's own body: hoodie, backpack, knees and elbows, so it can walk, run, sneak, carry and throw.
import * as THREE from 'three';
import { propMaterial, lightAt, blobShadow } from 'office/proplight.js';
import { buildProp } from 'office/characters.js';

const THIGH = 0.42, SHIN = 0.4, SOLE = 0.075;
const SKIN = '#c98f68', HOOD = '#e2622f', HOOD_DARK = '#b84a20', JEANS = '#2d3f5e', HAIR = '#3b2a20', BAG = '#1f6f78', BAG_DARK = '#154e55', SHOE = '#eef0f2';
const angDiff = (a, b) => { const d = b - a; return d - Math.PI * 2 * Math.round(d / (Math.PI * 2)); };

export function makePlayer() {
  const mat = propMaterial(), part = (parent, x, y, z, fn) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); g.add(buildProp(fn, mat)); return g; };
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const shadow = blobShadow(); shadow.scale.set(0.85, 0.75, 1); root.add(shadow);

  const body = part(rig, 0, 0, 0, p => {
    p.box(0.31, 0.13, 0.2, 0, 0.0, 0, JEANS, { r: 0.03 });
    p.pad(0.37, 0.1, 0.25, 0, 0.09, 0, HOOD_DARK, { r: 0.035 });
    p.pad(0.39, 0.42, 0.245, 0, 0.3, 0, HOOD, { r: 0.07, s: 2 });
    p.pad(0.23, 0.12, 0.03, 0, 0.19, 0.122, HOOD_DARK, { r: 0.014 });
    p.pad(0.25, 0.11, 0.13, 0, 0.51, -0.075, HOOD_DARK, { r: 0.045 });
    p.cyl(0.052, 0.058, 0.1, 0, 0.55, 0, SKIN, { seg: 12 });
    for (const s of [-1, 1]) { p.box(0.045, 0.34, 0.02, s * 0.12, 0.36, 0.122, BAG_DARK, { r: 0.006 }); p.box(0.045, 0.02, 0.27, s * 0.12, 0.525, -0.005, BAG_DARK, { r: 0.006 }); p.box(0.009, 0.1, 0.009, s * 0.035, 0.44, 0.13, '#f4efe6', { r: 0.003 }); }
    p.pad(0.29, 0.38, 0.14, 0, 0.3, -0.185, BAG, { r: 0.05, s: 2 });
    p.pad(0.22, 0.16, 0.05, 0, 0.21, -0.265, BAG_DARK, { r: 0.02 });
    p.box(0.2, 0.012, 0.012, 0, 0.38, -0.258, '#f2c84b', { r: 0.003 });
    p.box(0.07, 0.025, 0.02, 0, 0.5, -0.19, BAG_DARK, { r: 0.006 });
  });
  const head = part(body, 0, 0.61, 0, p => {
    p.pad(0.2, 0.235, 0.21, 0, 0.09, 0, SKIN, { r: 0.07, s: 2 });
    p.box(0.032, 0.045, 0.036, 0, 0.085, 0.108, SKIN, { r: 0.012 });
    for (const s of [-1, 1]) {
      p.ball(0.026, s * 0.103, 0.09, 0, SKIN, { s: [0.6, 1, 0.8] });
      p.box(0.034, 0.028, 0.012, s * 0.046, 0.122, 0.1, '#f8f8f5', { r: 0.003 }); p.box(0.019, 0.023, 0.014, s * 0.046, 0.122, 0.103, '#15171d', { r: 0.002 });
      p.box(0.046, 0.013, 0.014, s * 0.047, 0.152, 0.104, HAIR, { rz: -s * 0.08, r: 0.002 });
      p.pad(0.026, 0.09, 0.15, s * 0.1, 0.16, -0.03, HAIR, { r: 0.012 });
    }
    p.box(0.055, 0.01, 0.01, 0, 0.042, 0.103, '#8f5540', { r: 0.002 });
    p.pad(0.22, 0.09, 0.225, 0, 0.21, -0.01, HAIR, { r: 0.04 });
    p.pad(0.205, 0.15, 0.06, 0, 0.14, -0.092, HAIR, { r: 0.025 });
    p.pad(0.15, 0.05, 0.08, 0.02, 0.235, 0.07, HAIR, { r: 0.022, rz: 0.12 });
  });
  const leg = s => {
    const top = part(rig, s * 0.09, 0, 0, p => p.box(0.135, THIGH + 0.05, 0.15, 0, -THIGH / 2, 0, JEANS, { r: 0.035 }));
    const low = part(top, 0, -THIGH, 0, p => {
      p.box(0.118, SHIN, 0.13, 0, -SHIN / 2 + 0.03, 0, JEANS, { r: 0.03 }); p.box(0.124, 0.035, 0.136, 0, -SHIN + 0.045, 0, '#40567c', { r: 0.01 });
    });
    const foot = part(low, 0, -SHIN, 0, p => { p.pad(0.108, 0.075, 0.24, 0, -0.022, 0.04, SHOE, { r: 0.028 }); p.box(0.112, 0.022, 0.25, 0, -0.062, 0.04, HOOD, { r: 0.008 }); });
    return { top, low, foot };
  };
  const arm = s => {
    const top = part(body, s * 0.235, 0.46, 0, p => { p.ball(0.066, 0, -0.01, 0, HOOD, { s: [0.9, 1, 1] }); p.box(0.1, 0.27, 0.108, 0, -0.13, 0, HOOD, { r: 0.034 }); });
    const low = part(top, 0, -0.25, 0, p => { p.box(0.09, 0.21, 0.096, 0, -0.09, 0, HOOD, { r: 0.03 }); p.box(0.094, 0.032, 0.1, 0, -0.195, 0, HOOD_DARK, { r: 0.01 }); p.ball(0.045, 0, -0.245, 0.004, SKIN, { s: [0.85, 1.15, 0.95] }); });
    return { top, low };
  };
  const legs = [leg(-1), leg(1)], arms = [arm(-1), arm(1)];

  // where the player faces, for the view from above
  const flat = (geo, color, opacity) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 3; root.add(m); return m; };
  const rg = new THREE.RingGeometry(0.36, 0.41, 40); rg.rotateX(-Math.PI / 2); const ring = flat(rg, 0x4ade80, 0.85); ring.position.y = 0.03;
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.13, 0, 0.47, 0.13, 0, 0.47, 0, 0, 0.67], 3)); const arrow = flat(tri, 0x4ade80, 0.95); arrow.position.y = 0.03;
  const lg = new THREE.PlaneGeometry(0.05, 3.2); lg.rotateX(-Math.PI / 2); lg.translate(0, 0, 2.35); const line = flat(lg, 0xfde047, 0.4); line.position.y = 0.032;

  const c = { root, yaw: 0, phase: 0, run: 0, amp: 0, crouch: 0, carry: 0, wind: 0, toss: 0, lit: false };
  root.visible = false;
  c.face = yaw => { c.yaw = yaw; };
  c.throwNow = () => { c.toss = 1; };
  // s: x, z, speed, moveYaw, faceYaw (null = follow the walking direction), crouching, holding, big, charge, pitch, top, hidden
  c.update = (dt, T, world, s) => {
    const soft = k => 1 - Math.exp(-dt * k), moving = s.speed > 0.25;
    root.position.set(s.x, 0, s.z);
    const want = s.faceYaw ?? (moving ? s.moveYaw : c.yaw); c.yaw += angDiff(c.yaw, want) * soft(s.faceYaw === null ? 11 : 18); root.rotation.y = c.yaw;
    c.amp += ((moving ? Math.min(1, s.speed / 1.6) : 0) - c.amp) * soft(12); c.run += (Math.max(0, Math.min(1, (s.speed - 2.7) / 1.4)) - c.run) * soft(8);
    c.crouch += ((s.crouching ? 1 : 0) - c.crouch) * soft(10); c.carry += ((s.holding ? 1 : 0) - c.carry) * soft(12); c.wind += ((s.charge || 0) - c.wind) * soft(16); c.toss = Math.max(0, c.toss - dt * 3.2);
    const A = 0.5 + 0.3 * c.run - 0.1 * c.crouch, back = moving && Math.abs(angDiff(c.yaw, s.moveYaw)) > 1.75 ? -1 : 1;
    if (moving) c.phase += back * dt * s.speed * Math.PI * 2 / (4 * (THIGH + SHIN) * Math.sin(A)); // steps match the ground speed, so feet do not slide
    let hip = 0;
    legs.forEach((l, i) => {
      const f = c.phase + i * Math.PI, t = -Math.sin(f) * A * c.amp - 0.95 * c.crouch, k = Math.max(0, Math.cos(f)) * (0.75 + 0.7 * c.run) * c.amp + 0.08 * c.amp + 1.45 * c.crouch;
      l.top.rotation.x = t; l.low.rotation.x = k; l.foot.rotation.x = -(t + k) * 0.8; hip = Math.max(hip, THIGH * Math.cos(t) + SHIN * Math.cos(t + k));
      const w = Math.sin(f) * (0.45 + 0.35 * c.run) * c.amp, a = arms[i], throwArm = i === 0 ? 0 : 1; // arm 1 throws
      const reach = s.big ? 1 : throwArm, hold = c.carry * reach, swing = 1 - hold, lift = -Math.PI * 0.36 - (s.pitch || 0) * 0.7;
      a.top.rotation.x = w * swing - 0.12 * c.run + lift * hold + throwArm * (c.wind * 0.75 - Math.sin(c.toss * Math.PI) * 1.9) + 0.25 * c.crouch * swing;
      a.top.rotation.z = (i ? 1 : -1) * (0.09 + 0.03 * Math.sin(T * 1.9)) * swing + (i ? -1 : 1) * 0.1 * hold;
      a.low.rotation.x = -(0.22 + 1.15 * c.run * c.amp + 0.5 * c.crouch) * swing - (0.35 + c.wind * 1.1) * hold;
    });
    rig.position.set(0, hip + SOLE, -0.08 * c.crouch);
    body.rotation.x = 0.03 + 0.17 * c.run * c.amp + 0.5 * c.crouch; body.rotation.y = Math.sin(c.phase) * 0.1 * c.amp * (1 - c.carry) + c.wind * -0.35 + Math.sin(c.toss * Math.PI) * 0.4;
    body.position.y = Math.sin(T * 1.9) * 0.004;
    head.rotation.x = -body.rotation.x * 0.85 - Math.max(-0.5, Math.min(0.45, (s.pitch || 0) * 0.6)); head.rotation.y = -body.rotation.y * 0.8 + Math.max(-0.8, Math.min(0.8, s.look === undefined ? 0 : angDiff(c.yaw, s.look))) * (moving ? 0.4 : 0.75);
    ring.visible = arrow.visible = !!s.top; line.visible = !!s.top && s.holding; line.material.opacity = 0.35 + 0.5 * (s.charge || 0);
    lightAt(world, mat.uniforms, s.x, 1.15, s.z, c.lit ? 0.2 : 1); c.lit = true;
    root.visible = !s.hidden;
  };
  return c;
}
