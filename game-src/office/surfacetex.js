// Draws every surface texture in code (no downloads). One layer per surface:
// red = light/dark detail, green = roughness detail, blue + alpha = surface slope (tiny bumps)
import * as THREE from 'three';
import { SURF, SURF_NAMES } from 'office/surfaces.js';
const N = 512, PI2 = Math.PI * 2;
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const cache = new Map();
function noise(cx, cy, seed) { // smooth repeating noise, -1..1
  const key = `${cx},${cy},${seed}`; if (cache.has(key)) return cache.get(key);
  const r = rng(seed * 7919 + cx * 31 + cy * 17 + 1), g = new Float32Array(cx * cy).map(() => r() * 2 - 1), o = new Float32Array(N * N), X0 = new Int32Array(N), X1 = new Int32Array(N), FX = new Float32Array(N);
  for (let x = 0; x < N; x++) { const u = x / N * cx, i = u | 0, f = u - i; X0[x] = i % cx; X1[x] = (i + 1) % cx; FX[x] = f * f * (3 - 2 * f); }
  for (let y = 0; y < N; y++) { const w = y / N * cy, j = w | 0, f = w - j, fy = f * f * (3 - 2 * f), a = (j % cy) * cx, b = ((j + 1) % cy) * cx; for (let x = 0; x < N; x++) { const p = g[a + X0[x]], q = g[a + X1[x]], s = g[b + X0[x]], t = g[b + X1[x]], fx = FX[x], k = p + (q - p) * fx; o[y * N + x] = k + (s + (t - s) * fx - k) * fy; } }
  cache.set(key, o); return o;
}
const fbm = (c, seed, oct = 4, ky = 1) => { const o = new Float32Array(N * N); let a = 0.55; for (let k = 0; k < oct; k++) { const n = noise(c << k, Math.max(1, Math.round((c << k) * ky)), seed + k); for (let i = 0; i < o.length; i++) o[i] += n[i] * a; a *= 0.5; } return o; };
const at = (a, x, y) => a[((y % N + N) % N | 0) * N + ((x % N + N) % N | 0)];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const edge = (x, y) => Math.min(x, y, N - 1 - x, N - 1 - y); // pixels from the tile border

// each layer: (x, y, i) -> [brightness ~1, roughness shift ~0, height in millimetre-like units]
const L = {
  smooth() { const a = fbm(4, 1), b = noise(9, 9, 2); return (x, y, i) => [1 + a[i] * 0.025, a[i] * 0.12, b[i] * 0.5 + a[i]]; },
  paint() { const a = fbm(3, 5, 5), b = noise(150, 150, 6), c = noise(70, 70, 7), d = fbm(9, 8, 3); return (x, y, i) => [1 + a[i] * 0.05 + b[i] * 0.012 + Math.min(0, d[i] + 0.35) * 0.09, a[i] * 0.12, b[i] * 0.55 + c[i] * 0.8 + a[i] * 2]; },
  tile() { const a = fbm(3, 11, 5), b = fbm(8, 12, 4), c = noise(200, 200, 13); return (x, y, i) => { const e = edge(x, y), g = smooth(0.6, 2.6, e), v = 1 - smooth(0, 0.05, Math.abs(b[i] + a[i] * 0.4)); return [(1 + a[i] * 0.07 + v * 0.025 + c[i] * 0.01) * (0.42 + 0.58 * g), (1 - g) * 0.9 + a[i] * 0.07, g * 5 + smooth(2, 7, e) * 1.5 + b[i] * 0.35]; }; },
  greytile() { const a = fbm(4, 21, 5), c = noise(256, 256, 22), b = noise(120, 120, 23); return (x, y, i) => { const g = smooth(1.5, 5, edge(x, y)); return [(1 + a[i] * 0.09 + (c[i] > 0.55 ? -0.13 : 0) + b[i] * 0.04) * (0.5 + 0.5 * g), (1 - g) * 0.7 + a[i] * 0.15, g * 7 + b[i] * 0.4]; }; },
  walltile() { const a = fbm(3, 25, 4); return (x, y, i) => { const g = smooth(1.5, 5, edge(x, y)); return [(1 + a[i] * 0.05) * (0.7 + 0.3 * g), (1 - g) * 0.6, g * 7 + a[i] * 1.2]; }; },
  ceil() { const a = fbm(4, 31, 4), b = noise(230, 230, 32); return (x, y, i) => { const e = edge(x, y), bar = 1 - smooth(9, 11, e), gap = smooth(10, 12, e) * (1 - smooth(12, 16, e)), u = x % 16 - 8, w = y % 16 - 8, dot = e > 22 && u * u + w * w < 7 ? 1 : 0; return [(1 + a[i] * 0.04 + b[i] * 0.03 - dot * 0.16) * (1 - gap * 0.45) * (1 - bar * 0.14), bar * -0.35, bar * 7 - dot * 2 + b[i] * 0.6]; }; },
  carpet() { const a = noise(170, 170, 41), b = noise(250, 250, 42), c = fbm(5, 43); return (x, y, i) => [1 + a[i] * 0.32 + b[i] * 0.2 + c[i] * 0.12, 0, a[i] * 5 + b[i] * 3]; },
  turf() { const a = noise(190, 50, 51), b = noise(60, 170, 52), c = noise(256, 90, 53), d = fbm(5, 54); return (x, y, i) => { const h = Math.max(a[i], b[i], c[i]); return [0.45 + (h + 0.4) * 0.75 + d[i] * 0.15, 0, h * 9]; }; },
  wood() { const w = fbm(3, 61, 3, 0.4), s = noise(110, 3, 62), s2 = noise(230, 6, 63), p = noise(256, 22, 64), k = fbm(4, 65, 3, 0.3); return (x, y, i) => { const r = Math.sin((x / N * 7 + w[i] * 0.85) * PI2), po = p[i] > 0.45 ? -1 : 0; return [1 + r * 0.13 + s[i] * 0.16 + s2[i] * 0.09 + po * 0.16 + k[i] * 0.12, -r * 0.05 - po * 0.2 + k[i] * 0.1, s[i] * 1.2 + po * 1.6 + r * 0.5]; }; },
  oak() { const w = fbm(3, 71, 4, 0.35), s = noise(150, 4, 72), p = noise(256, 30, 73); return (x, y, i) => { const r = Math.abs(Math.sin((x / N * 9 + w[i] * 1.6) * Math.PI)), l = smooth(0, 0.35, r), po = p[i] > 0.3 ? -1 : 0; return [0.72 + l * 0.42 + s[i] * 0.15 + po * 0.17, (1 - l) * 0.25, l * 2 + po * 2 + s[i]]; }; },
  grain() { const a = noise(128, 128, 81), b = noise(256, 256, 82), c = fbm(4, 83, 3); return (x, y, i) => [1 + a[i] * 0.04 + c[i] * 0.05, a[i] * 0.1 + c[i] * 0.1, a[i] * 2 + b[i] * 1.2]; },
  mesh() { const n = noise(90, 90, 91); return (x, y, i) => { const s = N / 32, row = (y / s | 0) % 2, u = (x + row * s / 2) % s - s / 2, w = y % s - s / 2, h = 1 - smooth(s * 0.2, s * 0.42, Math.hypot(u, w * 0.8)); return [(1.35 - h * 1.2) * (1 + n[i] * 0.12), h * 0.3, -h * 9]; }; },
  fabric() { const n = noise(120, 120, 95), m = noise(40, 40, 96), k = noise(256, 60, 97), q = noise(60, 256, 98); return (x, y, i) => { const s = N / 48, u = x / s, w = y / s, o = ((u | 0) + (w | 0)) % 2, fu = u % 1 - 0.5, fw = w % 1 - 0.5, h = o ? 1 - fu * fu * 3 - fw * fw * 1.2 : 1 - fw * fw * 3 - fu * fu * 1.2; return [0.62 + h * 0.42 + n[i] * 0.1 + m[i] * 0.09 + (o ? k[i] : q[i]) * 0.13, 0, h * 11 + n[i] * 2]; }; },
  leather() { const a = noise(46, 46, 101), b = noise(92, 92, 102), c = fbm(4, 103); return (x, y, i) => { const r = Math.min(Math.abs(a[i]), Math.abs(b[i]) * 1.5), g = smooth(0, 0.22, r); return [0.86 + g * 0.15 + c[i] * 0.06, (1 - g) * 0.2 + c[i] * 0.1, g * 5]; }; },
  brushed() { const a = noise(2, 256, 111), b = noise(5, 200, 112), c = fbm(4, 113); return (x, y, i) => [1 + a[i] * 0.05 + b[i] * 0.05, a[i] * 0.12 + c[i] * 0.14, a[i] * 1.5]; },
  laminate() { const a = noise(256, 256, 121), b = noise(130, 130, 122), c = fbm(4, 123); return (x, y, i) => [1 + a[i] * 0.05 + b[i] * 0.03 + c[i] * 0.035, c[i] * 0.12, b[i]]; },
  granite() { const a = noise(110, 110, 131), b = noise(60, 60, 132), c = fbm(4, 133, 5), d = noise(220, 220, 134); return (x, y, i) => { const v = 1 - smooth(0, 0.09, Math.abs(c[i])); return [0.95 + (a[i] > 0.3 ? -0.33 : 0) + (b[i] > 0.42 ? 0.28 : 0) + d[i] * 0.16 - v * 0.22, 0, a[i]]; }; },
  marble() { const w = fbm(2, 141, 5), f = fbm(4, 142, 5), c = fbm(7, 143, 4); return (x, y, i) => { const t = at(w, x + f[i] * 90, y + f[(i + 7777) % (N * N)] * 90), v = 1 - smooth(0, 0.07, Math.abs(t)), v2 = 1 - smooth(0, 0.045, Math.abs(at(c, x + f[i] * 60, y))); return [1.02 - v * 0.26 - v2 * 0.09 + f[i] * 0.09, 0, 0]; }; },
  leaf() { const a = fbm(6, 151, 3); return (x, y, i) => { const u = Math.abs(((x / N * 2) % 1) - 0.5), v = Math.abs(Math.sin((y / N * 14 + u * 8) * Math.PI)); return [0.9 + a[i] * 0.2 + (1 - smooth(0, 0.16, v)) * 0.12, a[i] * 0.2, smooth(0, 0.3, v) * 4 + a[i] * 3]; }; },
};
export function surfaceArray() {
  const names = [...new Set(SURF_NAMES.map(n => SURF[n].layer))], data = new Uint8Array(N * N * 4 * names.length), h = new Float32Array(N * N);
  names.forEach((n, k) => { const f = L[n](), o = k * N * N * 4; for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const [b, r, z] = f(x, y, i); data[o + i * 4] = Math.max(0, Math.min(255, b * 127.5)); data[o + i * 4 + 1] = Math.max(0, Math.min(255, 127.5 + r * 127.5)); h[i] = z; }
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { const dx = h[y * N + (x + N - 1) % N] - h[y * N + (x + 1) % N], dy = h[((y + N - 1) % N) * N + x] - h[((y + 1) % N) * N + x]; data[o + i * 4 + 2] = Math.max(0, Math.min(255, 127.5 + dx * 12)); data[o + i * 4 + 3] = Math.max(0, Math.min(255, 127.5 + dy * 12)); } });
  cache.clear(); const t = new THREE.DataArrayTexture(data, N, N, names.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return { tex: t, layerOf: n => names.indexOf(n) };
}
