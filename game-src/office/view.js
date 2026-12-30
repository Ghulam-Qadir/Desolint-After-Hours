// The camera that draws the game: over the shoulder (third person) or from above. The player's head stays a separate camera, which the rules use.
import * as THREE from 'three';
import { FLATS } from 'office/layout.js';

export const VIEW_NAMES = { third: 'Third person', top: 'Top view' };
const KEY = 'desol_afterhours_view', clamp = THREE.MathUtils.clamp;

export function makeView(head, world, walk, dom) {
  const eye = new THREE.PerspectiveCamera(62, 1, 0.05, 60), fwd = new THREE.Vector3(), aim = new THREE.Vector3(), at = new THREE.Vector3(), want = new THREE.Vector3();
  let mode = 'third'; try { if (localStorage.getItem(KEY) === 'top') mode = 'top'; } catch { /* private mode */ }
  let dist = 2, side = 0.3, lift = 0, snap = true, fov = 62; const zoom = { third: 2.15, top: 8.6 };
  const V = {
    eye, dist: 2,
    get mode() { return mode; },
    set(m) { mode = m; snap = true; walk.setTop(m === 'top'); try { localStorage.setItem(KEY, m); } catch { /* private mode */ } },
    snap() { snap = true; },
    zoom(k) { zoom[mode] = clamp(zoom[mode] * k, ...(mode === 'top' ? [5.5, 14] : [1.2, 3.2])); },
    // menu: look through the head camera
    copyHead() { eye.position.copy(head.position); eye.quaternion.copy(head.quaternion); V.lens(67); snap = true; V.dist = 0; },
    lens(f) { const a = dom.clientWidth / Math.max(1, dom.clientHeight); if (Math.abs(eye.fov - f) > 0.01 || eye.aspect !== a) { eye.fov = f; eye.aspect = a; eye.updateProjectionMatrix(); } },
    update(dt, phys, sprint) {
      const P = head.position, k = s => snap ? 1 : 1 - Math.exp(-dt * s);
      if (mode === 'top') {
        const h = zoom.top, n = Math.hypot(walk.aim[0], walk.aim[1]) || 1, r = Math.min(0.7, n * 0.3);
        want.set(P.x + walk.aim[0] / n * r, 0, P.z + walk.aim[1] / n * r); if (snap) at.copy(want); else at.lerp(want, k(7));
        eye.position.set(at.x, h, at.z + h * 0.3); eye.rotation.set(-Math.atan2(h - 0.7, h * 0.3), 0, 0, 'YXZ'); V.dist = h; V.lens(46); snap = false; return;
      }
      const yaw = walk.yaw, pitch = clamp(walk.pitch - 0.1, -1.25, 0.95), c = Math.cos(pitch); fwd.set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw), y = P.y + 0.12, free = (x, py, z, dx, dy, dz, m) => phys ? phys.sweep(x, py, z, dx, dy, dz, 0.1, m) : m;
      const back = q => free(P.x + rx * q, y, P.z + rz * q, -fwd.x, -fwd.y, -fwd.z, zoom.third); let s = free(P.x, y, P.z, rx, 0, rz, 0.28);
      if (back(0) > back(s) + 0.25) s = 0; // in a doorway: straight behind the player
      side = snap ? s : s < side && s > 0 ? s : side + (s - side) * k(9); const px = P.x + rx * side, pz = P.z + rz * side;
      const d = free(px, y, pz, -fwd.x, -fwd.y, -fwd.z, zoom.third); dist = d < dist || snap ? d : dist + (d - dist) * k(5); // comes closer at once (never inside a wall), goes back slowly
      const up = clamp((1.15 - dist) / 0.7, 0, 1); lift += (up - lift) * k(9); // back against a wall: look over the head instead of through it
      eye.position.set(px - fwd.x * dist, y - fwd.y * dist + lift * free(px, y, pz, 0, 1, 0, 0.55), pz - fwd.z * dist); const room = world.roomAt(eye.position.x, eye.position.z); eye.position.y = clamp(eye.position.y, 0.15, (room ? FLATS[room.flat].ceiling : 2.8) - 0.14);
      eye.rotation.set(Math.max(-1.3, pitch - lift * 0.42), yaw, 0, 'YXZ'); fov += ((sprint ? 69 : 62) - fov) * k(6); V.lens(fov); V.dist = dist + lift * 0.6; snap = false;
    },
    // direction from a point (the hand) to what the middle of the screen shows
    aimFrom(phys, x, y, z) {
      eye.getWorldDirection(fwd); aim.copy(eye.position).addScaledVector(fwd, dist + 0.35); const d = phys ? phys.look(aim.x, aim.y, aim.z, fwd.x, fwd.y, fwd.z, 9) : 9;
      aim.addScaledVector(fwd, Math.max(0.6, d)); const v = [aim.x - x, aim.y - y, aim.z - z], l = Math.hypot(...v) || 1; return v.map(q => q / l);
    },
  };
  dom.addEventListener('wheel', e => { if (!walk.enabled) return; e.preventDefault(); V.zoom(e.deltaY > 0 ? 1.1 : 0.91); }, { passive: false });
  walk.setTop(mode === 'top');
  return V;
}
