// 3D characters (security guards), their icons, vision cones, keycards and the extraction pad.
import * as THREE from 'three';
import { Pen } from 'office/pen.js';
import { propMaterial, lightAt, blobShadow } from 'office/proplight.js';

const SKINS = ['#d9a582', '#c68c66', '#b87b55', '#e3b391'];

export function buildProp(fn, mat) {
  const p = new Pen(null, 0); fn(p); const g = p.build('prop');
  g.traverse(m => { if (m.isMesh) { m.material = mat; m.userData = {}; m.frustumCulled = true; } });
  return g;
}

// Ray vs axis-aligned rect (walls, closed doors) using parametric t along (dx, dz)
export function rayRect(ox, oz, dx, dz, c, maxT = 1) {
  let tmin = 0, tmax = maxT;
  if (Math.abs(dx) < 1e-9) { if (ox < c.x1 || ox > c.x2) return maxT; }
  else { let t1 = (c.x1 - ox) / dx, t2 = (c.x2 - ox) / dx; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return maxT; }
  if (Math.abs(dz) < 1e-9) { if (oz < c.z1 || oz > c.z2) return maxT; }
  else { let t1 = (c.z1 - oz) / dz, t2 = (c.z2 - oz) / dz; if (t1 > t2) { const t = t1; t1 = t2; t2 = t; } tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return maxT; }
  return tmin < maxT ? Math.max(0, tmin) : maxT;
}

export function blockedSegment(ax, az, bx, bz, world, doors = world.doors, doorNowLimit = 0.45) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  if (L2 < 1e-8) return false;
  for (const w of world.walls) {
    if (rayRect(ax, az, dx, dz, w, 1) < 1) return true;
  }
  for (const d of doors) {
    if (!d.collider || d.clear || d.now > doorNowLimit) continue;
    const c = d.collider;
    if (rayRect(ax, az, dx, dz, c, 1) < 1) return true;
  }
  return false;
}

export function rayCastDist(ox, oz, ang, maxR, world, doors = world.doors) {
  const dx = Math.sin(ang), dz = Math.cos(ang);
  const dxu = dx * maxR, dzu = dz * maxR;
  let best = 1;
  for (const w of world.walls) {
    if (Math.max(w.x1, w.x2) < Math.min(ox, ox + dxu) || Math.min(w.x1, w.x2) > Math.max(ox, ox + dxu) ||
        Math.max(w.z1, w.z2) < Math.min(oz, oz + dzu) || Math.min(w.z1, w.z2) > Math.max(oz, oz + dzu)) continue;
    const t = rayRect(ox, oz, dxu, dzu, w, 1);
    if (t < best) best = t;
  }
  for (const d of doors) {
    if (!d.collider || d.clear || d.now > 0.45) continue;
    const c = d.collider;
    if (Math.max(c.x1, c.x2) < Math.min(ox, ox + dxu) || Math.min(c.x1, c.x2) > Math.max(ox, ox + dxu) ||
        Math.max(c.z1, c.z2) < Math.min(oz, oz + dzu) || Math.min(c.z1, c.z2) > Math.max(oz, oz + dzu)) continue;
    const t = rayRect(ox, oz, dxu, dzu, c, 1);
    if (t < best) best = t;
  }
  return best * maxR;
}

let icons = null;
function iconTextures() {
  if (icons) return icons;
  const make = (draw) => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); draw(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const badge = (bg, ring, glyph, glyphColor) => (g) => {
    g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fillStyle = bg; g.fill();
    g.lineWidth = 7; g.strokeStyle = ring; g.stroke();
    g.fillStyle = glyphColor; g.font = '900 78px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(glyph, 64, glyph === '?' ? 70 : 66);
  };
  icons = {
    suspect: make(badge('rgba(250,204,21,0.96)', '#ffffff', '?', '#1f1a05')),
    chase: make(badge('rgba(239,68,68,0.97)', '#ffffff', '!', '#ffffff')),
    stun: make((g) => {
      g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fillStyle = 'rgba(14,30,48,0.85)'; g.fill();
      g.lineWidth = 5; g.strokeStyle = 'rgba(125,211,252,0.9)'; g.stroke();
      const star = (x, y, r, rot) => {
        g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
        for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.closePath(); g.fillStyle = '#fde047'; g.fill(); g.restore();
      };
      star(64, 56, 28, 0); star(30, 86, 17, 0.4); star(98, 86, 17, -0.4);
    }),
    tracker: make(badge('rgba(34,197,94,0.95)', '#ffffff', '★', '#ffffff')),
  };
  return icons;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.55)'); r.addColorStop(0.7, 'rgba(255,255,255,0.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
}
let glowTex = null;

let beamTex = null;
function beamGradient() {
  if (beamTex) return beamTex;
  const c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.3)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  beamTex = new THREE.CanvasTexture(c);
  return beamTex;
}

export function makeCharacter(kind = 'guard', variant = 0) {
  const skin = SKINS[variant % SKINS.length];
  const jacket = '#1f3358';
  const jacketDark = '#172744';
  const pants = '#192b49';
  const hair = '#2b2520';
  const mat = propMaterial();
  const root = new THREE.Group();
  const rig = new THREE.Group(); root.add(rig);

  const shadow = blobShadow(); shadow.scale.set(0.85, 0.75, 1); root.add(shadow);

  const body = new THREE.Group(); body.position.set(0, 0.9, 0); rig.add(body);
  body.add(buildProp(p => {
    // hips & belt
    p.box(0.34, 0.13, 0.22, 0, 0, 0, pants, { r: 0.03 });
    p.box(0.35, 0.045, 0.23, 0, 0.06, 0, '#141417', { r: 0.008 });
    p.box(0.06, 0.038, 0.015, 0, 0.06, 0.118, '#cfd4da', { r: 0.004 });
    // torso
    p.pad(0.42, 0.46, 0.255, 0, 0.3, 0, jacket, { r: 0.065, s: 2 });
    p.pad(0.45, 0.11, 0.26, 0, 0.48, 0, jacket, { r: 0.045 });
    // neck
    p.cyl(0.055, 0.06, 0.1, 0, 0.56, 0, skin, { seg: 12 });
      // security uniform pockets, badge and epaulettes
      p.box(0.09, 0.095, 0.018, -0.105, 0.35, 0.13, jacketDark, { r: 0.006 });
      p.box(0.09, 0.095, 0.018, 0.105, 0.35, 0.13, jacketDark, { r: 0.006 });
      p.box(0.048, 0.062, 0.022, -0.105, 0.37, 0.136, '#f2c84b', { r: 0.01 });
      p.box(0.025, 0.018, 0.023, -0.105, 0.37, 0.14, '#1f3358', { r: 0.002 });
      p.box(0.12, 0.022, 0.14, -0.17, 0.53, 0, '#101c33', { r: 0.006 });
      p.box(0.12, 0.022, 0.14, 0.17, 0.53, 0, '#101c33', { r: 0.006 });
      // radio on belt + shoulder mic wire
      p.box(0.05, 0.08, 0.035, 0.16, 0.08, -0.1, '#15171b', { r: 0.006 });
      p.cyl(0.005, 0.005, 0.09, 0.17, 0.15, -0.1, '#15171b', { seg: 6 });
  }, mat));

  const head = new THREE.Group(); head.position.set(0, 0.64, 0); body.add(head);
  head.add(buildProp(p => {
    p.pad(0.205, 0.235, 0.215, 0, 0.09, 0, skin, { r: 0.068, s: 2 });
    p.ball(0.027, -0.106, 0.09, 0, skin, { s: [0.6, 1, 0.8] }); p.ball(0.027, 0.106, 0.09, 0, skin, { s: [0.6, 1, 0.8] });
    // nose
    p.box(0.034, 0.048, 0.038, 0, 0.085, 0.112, skin, { r: 0.012 });
    // eyes: whites + dark pupils facing +z so look direction reads clearly
    for (const sx of [-1, 1]) {
      p.box(0.036, 0.028, 0.012, sx * 0.047, 0.122, 0.103, '#f8f8f5', { r: 0.003 });
      p.box(0.019, 0.022, 0.014, sx * 0.047, 0.122, 0.106, '#15171d', { r: 0.002 });
      p.box(0.046, 0.014, 0.014, sx * 0.048, 0.152, 0.107, hair, { rz: -sx * 0.08, r: 0.002 });
      p.box(0.025, 0.008, 0.012, sx * 0.06, 0.045, 0.104, '#c7886b', { r: 0.002 });
    }
      // guard cap with visor, band and badge
      p.cyl(0.118, 0.112, 0.095, 0, 0.215, -0.005, jacket, { seg: 18 });
      p.cyl(0.123, 0.123, 0.024, 0, 0.265, -0.005, jacketDark, { seg: 18 });
      p.box(0.2, 0.018, 0.115, 0, 0.172, 0.11, '#101114', { rx: -0.12, r: 0.006 });
      p.cyl(0.119, 0.119, 0.018, 0, 0.18, -0.005, '#101114', { seg: 18 });
      p.box(0.048, 0.046, 0.016, 0, 0.222, 0.111, '#f2c84b', { r: 0.01 });
      // sideburns
      p.box(0.025, 0.065, 0.06, -0.102, 0.115, -0.02, hair, { r: 0.006 });
      p.box(0.025, 0.065, 0.06, 0.102, 0.115, -0.02, hair, { r: 0.006 });
  }, mat));

  const makeLeg = (sx) => {
    const g = new THREE.Group(); g.position.set(sx * 0.102, 0.87, 0); rig.add(g);
    g.add(buildProp(p => {
      p.box(0.135, 0.74, 0.155, 0, -0.37, 0, pants, { r: 0.03 });
      p.box(0.14, 0.06, 0.16, 0, -0.72, 0, pants, { r: 0.015 });
      p.pad(0.13, 0.095, 0.245, 0, -0.815, 0.035, '#16171b', { r: 0.028 });
    }, mat));
    return g;
  };
  const legL = makeLeg(-1), legR = makeLeg(1);

  const makeArm = (sx) => {
    const g = new THREE.Group(); g.position.set(sx * 0.262, 1.36, 0); rig.add(g);
    g.add(buildProp(p => {
      p.ball(0.068, 0, -0.02, 0, jacket, { s: [0.9, 1, 1] });
      p.box(0.108, 0.32, 0.115, 0, -0.17, 0, jacket, { r: 0.03 });
      p.box(0.098, 0.17, 0.105, 0, -0.38, 0, jacketDark, { r: 0.025 });
      p.box(0.102, 0.028, 0.11, 0, -0.45, 0, jacket, { r: 0.006 });
      p.ball(0.047, 0, -0.5, 0.004, skin, { s: [0.85, 1.1, 0.95] });
      if (sx > 0) {
        // baton in guard's right hand
        p.cyl(0.019, 0.022, 0.48, 0, -0.5, 0.09, '#18191d', { rx: Math.PI / 2 - 0.5, seg: 10 });
        p.cyl(0.025, 0.025, 0.03, 0, -0.49, -0.04, '#2c2e34', { rx: Math.PI / 2 - 0.5, seg: 10 });
      }
    }, mat));
    return g;
  };
  const armL = makeArm(-1), armR = makeArm(1);

  // floor ring + vision cone (children of root so they rotate with yaw; geometry computed in local yaw-relative frame)
  const ringGeo = new THREE.RingGeometry(0.31, 0.38, 28); ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.y = 0.022; root.add(ring);

  const SEG = 24;
  const coneGeo = new THREE.BufferGeometry();
  const pos = new Float32Array((SEG + 2) * 3);
  const idx = [];
  for (let i = 0; i < SEG; i++) idx.push(0, i + 2, i + 1);
  coneGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  coneGeo.setIndex(idx);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.11, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(coneGeo, coneMat); cone.position.y = 0.028; cone.frustumCulled = false; cone.renderOrder = 2;

  // alert icon sprite above the head
  const tex = iconTextures();
  const iconMat = new THREE.SpriteMaterial({ map: tex.suspect, transparent: true, depthWrite: false });
  const icon = new THREE.Sprite(iconMat); icon.position.set(0, 2.18, 0); icon.scale.set(0.38, 0.38, 1); icon.visible = false; root.add(icon);

  return {
    root, rig, body, head, legL, legR, armL, armR, ring, cone, icon, mat,
    kind, SEG, phase: Math.random() * 6, coneT: Math.random() * 0.12, flash: 0,
  };
}

export function updateCharacterVisual(c, g, dt, T, world, vis, opts = {}) {
  const { showCone = true, coneRange = 8, coneHalf = 0.92, plan = false, visibleRooms = true } = opts;
  c.root.position.set(g.x, 0, g.z);
  c.root.rotation.y = g.yaw;
  c.cone.position.set(g.x, 0.028, g.z);
  c.cone.rotation.set(0, g.yaw, 0);

  const st = g.state;
  const spd = g.speedNow || 0;
  const moving = st !== 'stun' && spd > 0.15;
  c.phase += dt * (3.0 + spd * 3.6) * (moving ? 1 : 0);
  const w = moving ? Math.min(1, spd / 2.0) : 0, s = Math.sin(c.phase);

  if (st === 'stun') {
    c.rig.rotation.x += (-0.32 - c.rig.rotation.x) * Math.min(1, dt * 8);
    c.rig.rotation.z = Math.sin(T * 11) * 0.12;
    c.rig.position.y += (-0.06 - c.rig.position.y) * Math.min(1, dt * 8);
    c.legL.rotation.x += (0.45 - c.legL.rotation.x) * Math.min(1, dt * 8);
    c.legR.rotation.x += (0.15 - c.legR.rotation.x) * Math.min(1, dt * 8);
    c.armL.rotation.x += (-2.2 + Math.sin(T * 9) * 0.35 - c.armL.rotation.x) * Math.min(1, dt * 8);
    c.armR.rotation.x += (-2.1 - Math.sin(T * 9) * 0.35 - c.armR.rotation.x) * Math.min(1, dt * 8);
    c.armL.rotation.z += (0.4 - c.armL.rotation.z) * Math.min(1, dt * 8);
    c.armR.rotation.z += (-0.4 - c.armR.rotation.z) * Math.min(1, dt * 8);
    c.head.rotation.z = Math.sin(T * 8) * 0.28;
    c.head.rotation.y = Math.sin(T * 5) * 0.3;
    c.body.rotation.x = 0;
  } else {
    const chaseLean = st === 'chase' ? 0.14 : 0;
    c.rig.rotation.x += (chaseLean - c.rig.rotation.x) * Math.min(1, dt * 8);
    c.rig.rotation.z += ((moving ? Math.sin(c.phase) * 0.035 : 0) - c.rig.rotation.z) * Math.min(1, dt * 10);
    c.rig.position.y = moving ? Math.abs(Math.cos(c.phase)) * 0.028 * w : Math.sin(T * 2.2) * 0.006;
    c.body.rotation.x = 0;
    c.legL.rotation.x = s * 0.62 * w;
    c.legR.rotation.x = -s * 0.62 * w;
    const armSwing = st === 'chase' ? 0.9 : 0.48;
    const targetLA = -s * armSwing * w;
    const targetRA = s * armSwing * w;
    c.armL.rotation.x += (targetLA - c.armL.rotation.x) * Math.min(1, dt * 14);
    c.armR.rotation.x += (targetRA - c.armR.rotation.x) * Math.min(1, dt * 14);
    c.armL.rotation.z += (0.1 - c.armL.rotation.z) * Math.min(1, dt * 10);
    c.armR.rotation.z += ((st === 'chase' ? 0.25 : 0.1) - c.armR.rotation.z) * Math.min(1, dt * 10);
    const scanYaw = g.headYaw || 0;
    c.head.rotation.y += (scanYaw - c.head.rotation.y) * Math.min(1, dt * 8);
    c.head.rotation.z += (0 - c.head.rotation.z) * Math.min(1, dt * 8);
    c.head.rotation.x = st === 'chase' ? -0.06 : 0.02;
  }

  // lighting from room lamps
  lightAt(world, c.mat.uniforms, g.x, 1.15, g.z, g._litOnce ? 0.2 : 1);
  g._litOnce = true;

  // colors & status icon
  const col = st === 'chase' ? 0xef4444 : st === 'suspect' ? 0xfacc15 : st === 'stun' ? 0x38bdf8 : 0x60a5fa;
  c.ring.material.color.setHex(col);
  c.ring.material.opacity = st === 'patrol' ? 0.28 : 0.7;

  const tex = iconTextures();
  const wantIcon = st === 'chase' ? 'chase' : st === 'stun' ? 'stun' : st === 'suspect' ? 'suspect' : (g.alert > 0.12 ? 'suspect' : null);
  if (wantIcon) {
    c.icon.visible = true;
    if (c.icon.material.map !== tex[wantIcon]) { c.icon.material.map = tex[wantIcon]; c.icon.material.needsUpdate = true; }
    const pulse = st === 'chase' || st === 'suspect' ? 1 + Math.sin(T * 10) * 0.12 : 1;
    c.icon.scale.set(0.36 * pulse, 0.36 * pulse, 1);
    c.icon.position.y = 2.18 + Math.sin(T * 4.5 + c.SEG) * 0.045;
    c.icon.material.opacity = wantIcon === 'suspect' && st === 'patrol' ? Math.min(1, g.alert * 2) : 1;
  } else c.icon.visible = false;

  // vision cone on the floor
  c.cone.visible = showCone && st !== 'stun' && (!plan || st !== 'stun');
  if (c.cone.visible) {
    const cm = c.cone.material;
    cm.color.setHex(st === 'chase' ? 0xff3b30 : st === 'suspect' ? 0xfacc15 : 0xfde047);
    cm.opacity = st === 'chase' ? 0.2 : st === 'suspect' ? 0.16 : 0.105;
    c.coneT -= dt;
    if (c.coneT <= 0) {
      c.coneT = plan ? 0.05 : 0.12;
      const pos = c.cone.geometry.attributes.position.array;
      pos[0] = 0; pos[1] = 0; pos[2] = 0;
      for (let i = 0; i <= c.SEG; i++) {
        const a = g.yaw + (i / c.SEG * 2 - 1) * coneHalf;
        const r = rayCastDist(g.x, g.z, a, coneRange, world) - 0.05;
        const b = a - g.yaw;
        pos[(i + 1) * 3] = Math.sin(b) * Math.max(0.1, r);
        pos[(i + 1) * 3 + 1] = 0;
        pos[(i + 1) * 3 + 2] = Math.cos(b) * Math.max(0.1, r);
      }
      c.cone.geometry.attributes.position.needsUpdate = true;
      c.cone.geometry.computeBoundingSphere();
    }
  }

  // portal-culling-aware visibility without touching vis.extra
  const no = world.roomNo(g.x, g.z);
  const seenOk = visibleRooms ? (no >= 0 && vis.seen[no] === 1) : true;
  c.root.visible = seenOk;
  c.cone.visible = c.cone.visible && seenOk;
}

export function makeKeycardMesh(spec) {
  const { color, label, num } = spec;
  const group = new THREE.Group();
  const inner = new THREE.Group(); group.add(inner);

  // 3D card body (rounded slab) lit by room lamps + self-lit face planes
  const p = new Pen(null, 0);
  p.box(0.22, 0.14, 0.01, 0, 0, 0, color, { r: 0.018 });
  const mat = propMaterial();
  const slab = p.build('prop');
  slab.traverse(m => { if (m.isMesh) { m.material = mat; m.userData = {}; m.frustumCulled = true; } });
  inner.add(slab);

  // crisp face texture drawn on canvas (on both sides)
  const c = document.createElement('canvas'); c.width = 320; c.height = 204;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 320, 204);
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 52, 320, 34);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.font = '800 22px system-ui, sans-serif'; g.fillText('DESOL INT.', 20, 36);
  g.font = '700 15px system-ui, sans-serif'; g.fillText(label.toUpperCase(), 20, 188);
  // chip
  g.fillStyle = '#f8e6a0'; g.fillRect(24, 100, 46, 36);
  g.strokeStyle = '#a67c1b'; g.lineWidth = 2; g.strokeRect(24, 100, 46, 36); g.beginPath(); g.moveTo(24, 118); g.lineTo(70, 118); g.stroke();
  // big key number + key glyph
  g.fillStyle = '#101828'; g.font = '900 64px system-ui, sans-serif'; g.fillText(String(num), 232, 152);
  g.strokeStyle = '#101828'; g.lineWidth = 9; g.beginPath(); g.arc(205, 104, 15, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(220, 104); g.lineTo(260, 104); g.moveTo(250, 104); g.lineTo(250, 116); g.moveTo(260, 104); g.lineTo(260, 115); g.stroke();
  const faceTex = new THREE.CanvasTexture(c); faceTex.colorSpace = THREE.SRGBColorSpace;
  const faceGeo = new THREE.PlaneGeometry(0.214, 0.134);
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false });
  const front = new THREE.Mesh(faceGeo, faceMat); front.position.z = 0.0056; inner.add(front);
  const back = new THREE.Mesh(faceGeo, faceMat); back.position.z = -0.0056; back.rotation.y = Math.PI; inner.add(back);

  group.userData.uni = mat.uniforms;

  // pulsing ring on the surface
  const rg = new THREE.RingGeometry(0.2, 0.29, 36); rg.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
  group.add(ring);

  // vertical glow beam
  const bg = new THREE.CylinderGeometry(0.07, 0.22, 2.4, 20, 1, true);
  const beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({
    map: beamGradient(), color, transparent: true, opacity: 0.5, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  beam.position.y = 1.2; group.add(beam);

  // soft halo sprite
  glowTex ??= glowTexture();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(1.05, 1.05, 1); group.add(halo);

  return { spec, group, inner, ring, beam, halo, mat, x: spec.x, y: spec.y, z: spec.z, room: spec.room, collected: false };
}

export function updateKeycardVisual(k, T, vis, floorY) {
  const pulse = 1 + Math.sin(T * 4.5) * 0.18;
  k.inner.position.y = k.y + 0.22 + Math.sin(T * 2.8) * 0.045;
  k.inner.rotation.y = T * 1.9;
  k.inner.rotation.z = 0.12;
  k.ring.scale.set(pulse, 1, pulse);
  k.ring.material.opacity = 0.6 + Math.sin(T * 4.5) * 0.25;
  k.ring.position.y = floorY - k.group.position.y + 0.018;
  k.halo.position.y = k.inner.position.y;
  k.halo.material.opacity = 0.45 + Math.sin(T * 4.5) * 0.15;
  k.mat.uniforms.uAmb.value.setRGB(0.75, 0.75, 0.75); k.mat.uniforms.uKey.value.setRGB(0.6, 0.6, 0.6); k.mat.uniforms.uFloor.value.setRGB(0.45, 0.45, 0.45);
}

export function makeExitPad(x = 7.2, z = 0) {
  const group = new THREE.Group(); group.position.set(x, 0, z);
  const colorOn = 0x22c55e, colorOff = 0x38bdf8;

  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.32, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: colorOff, transparent: true, opacity: 0.09, depthWrite: false }));
  disc.position.y = 0.016; group.add(disc);

  const ringGeo = new THREE.RingGeometry(1.2, 1.38, 56); ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: colorOff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.y = 0.022; group.add(ring);

  const ring2Geo = new THREE.RingGeometry(0.86, 0.94, 40); ring2Geo.rotateX(-Math.PI / 2);
  const ring2 = new THREE.Mesh(ring2Geo, new THREE.MeshBasicMaterial({ color: colorOff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  ring2.position.y = 0.024; group.add(ring2);

  // rotating chevron triangles around the ring
  const chevrons = new THREE.Group(); group.add(chevrons);
  const chevGeo = new THREE.ConeGeometry(0.13, 0.28, 3); chevGeo.rotateX(Math.PI / 2);
  const chevMat = new THREE.MeshBasicMaterial({ color: colorOff, transparent: true, opacity: 0.75 });
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(chevGeo, chevMat), a = i / 8 * Math.PI * 2;
    m.position.set(Math.cos(a) * 1.55, 0.06, Math.sin(a) * 1.55);
    m.rotation.y = -a - Math.PI / 2;
    chevrons.add(m);
  }

  // holographic beam column
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 2.7, 40, 1, true),
    new THREE.MeshBasicMaterial({ map: beamGradient(), color: colorOff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  beam.position.y = 1.36; group.add(beam);

  // floating beacon above
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: colorOff }));
  beacon.position.y = 2.35; group.add(beacon);

  // label sprite drawn on canvas (switches between LOCKED / EXIT OPEN)
  const makeLabel = (txt, bg, fg) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.beginPath(); g.roundRect(8, 12, 496, 104, 26); g.fill();
    g.lineWidth = 6; g.strokeStyle = fg; g.stroke();
    g.fillStyle = fg; g.font = '900 52px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const tLocked = makeLabel('EXTRACTION LOCKED', 'rgba(8,24,36,0.85)', '#7dd3fc');
  const tOpen = makeLabel('EXIT OPEN - RUN HERE!', 'rgba(6,38,20,0.9)', '#4ade80');
  const labelMat = new THREE.SpriteMaterial({ map: tLocked, transparent: true, depthTest: false });
  const label = new THREE.Sprite(labelMat); label.position.y = 2.95; label.scale.set(2.5, 0.62, 1); label.renderOrder = 20; group.add(label);

  let unlocked = false;
  return {
    x, z, group, unlocked,
    setUnlocked(v) {
      unlocked = v; this.unlocked = v;
      const col = v ? colorOn : colorOff;
      disc.material.color.setHex(col); ringMat.color.setHex(col); ring2.material.color.setHex(col);
      chevMat.color.setHex(col); beam.material.color.setHex(col); beacon.material.color.setHex(col);
      labelMat.map = v ? tOpen : tLocked; labelMat.needsUpdate = true;
    },
    update(T, vis, seenOk = true) {
      ring2.rotation.y = T * 0.8; chevrons.rotation.y = unlocked ? -T * 1.3 : T * 0.25;
      const p = unlocked ? 1 + Math.sin(T * 6) * 0.12 : 1 + Math.sin(T * 2) * 0.04;
      ring.scale.set(p, 1, p);
      ringMat.opacity = unlocked ? 0.85 : 0.4;
      ringMat.color.offsetHSL(0, 0, 0);
      beam.material.opacity = unlocked ? 0.36 + Math.sin(T * 5) * 0.08 : 0.1;
      disc.material.opacity = unlocked ? 0.22 + Math.sin(T * 5) * 0.06 : 0.07;
      beacon.rotation.y = T * (unlocked ? 3.5 : 1.2);
      beacon.position.y = 2.35 + Math.sin(T * 3) * 0.12;
      label.position.y = 2.95 + Math.sin(T * 2.2) * 0.06;
      const no = 0; // room 0 is the landing; keep visible from landing / nearby
      group.visible = seenOk;
    },
  };
}
