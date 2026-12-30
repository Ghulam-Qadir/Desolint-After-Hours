// Pictures and signs. Most are drawn here on small canvases; the ones in PHOTO are cut out of the office photos (assets/art).
import * as THREE from 'three';

const PX = 256; // pixels per metre (capped below)
const FONT = 'Arial, Helvetica, sans-serif';
const cache = new Map();

const text = (g, s, x, y, size, color = '#222', o = {}) => {
  g.fillStyle = color; g.font = `${o.w || 'bold'} ${size}px ${o.f || FONT}`; g.textAlign = o.a || 'center'; g.textBaseline = 'middle';
  g.fillText(s, x, y, o.max);
};
const fill = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const circle = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const line = (g, c, lw, pts) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); };
const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); };
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const grad = (g, w, h, ...c) => { const l = g.createLinearGradient(0, 0, 0, h); c.forEach((k, i) => l.addColorStop(i / (c.length - 1), k)); g.fillStyle = l; g.fillRect(0, 0, w, h); };

// Desol Int. mark: red hexagon with an S-shaped cut
function mark(g, x, y, r, col = '#c5283d', cut = '#eeeeec') {
  poly(g, col, [0, 1, 2, 3, 4, 5].map(i => [x + r * Math.cos(Math.PI / 6 + i * Math.PI / 3 - Math.PI / 6), y + r * Math.sin(i * Math.PI / 3)]));
  const l = r * 0.17;
  line(g, cut, l, [[x + r * 0.95, y - r * 0.32], [x - r * 0.28, y - r * 0.32], [x - r * 0.45, y - r * 0.02], [x + r * 0.2, y - r * 0.02]]);
  line(g, cut, l, [[x - r * 0.95, y + r * 0.36], [x + r * 0.3, y + r * 0.36], [x + r * 0.48, y + r * 0.02]]);
}
function logo(g, x, y, h, dark = '#26262a', cut) {
  mark(g, x + h * 0.55, y, h * 0.55, '#c5283d', cut);
  fill(g, dark, x + h * 1.22, y - h * 0.55, h * 0.08, h * 1.1);
  text(g, 'DESOL INT.', x + h * 1.42, y + h * 0.04, h * 0.82, dark, { a: 'left', max: h * 3.75 });
}
const quotes = [['#1d2b33', 'DREAM', 'BIG'], ['#5a2430', 'KEEP', 'GOING'], ['#cfe0cb', 'WORK', 'SMART'], ['#4a93ad', 'STAY', 'CALM'], ['#16181d', 'MAKE IT', 'HAPPEN'], ['#d9782a', 'GOOD', 'IDEAS'], ['#b23a4a', 'TEAM', 'WORK']];
const framed = (g, w, h, bg) => { fill(g, '#141414', 0, 0, w, h); const b = Math.min(w, h) * 0.08; fill(g, bg, b, b, w - 2 * b, h - 2 * b); };

const D = {
  logo(g, w, h) { logo(g, w * 0.01, h / 2, h * 0.86); },
  success(g, w, h) {
    const s = h / 400, B = '#2a2a2a', F = '"Comic Sans MS", "Segoe Print", cursive';
    const pts = [['think', 215, 45], ['idea', 290, 125], ['try', 312, 200], ['do', 275, 275], ['do again', 190, 300], ['and again', 105, 235], ['keep doing', 110, 130]];
    pts.forEach(([t, x, y]) => text(g, t, x * s, y * s, 26 * s, B, { f: F, max: 95 * s }));
    text(g, 'Success!', 205 * s, 185 * s, 34 * s, B, { f: F }); line(g, B, 3 * s, [[180 * s, 210 * s], [240 * s, 205 * s], [195 * s, 220 * s], [225 * s, 217 * s]]);
    const ar = (a, b, c, d) => { line(g, B, 3 * s, [[a * s, b * s], [c * s, d * s]]); const t = Math.atan2(d - b, c - a); [-0.5, 0.5].forEach(k => line(g, B, 3 * s, [[c * s, d * s], [(c - 13 * Math.cos(t + k)) * s, (d - 13 * Math.sin(t + k)) * s]])); };
    ar(250, 58, 283, 100); ar(300, 145, 308, 178); ar(308, 222, 290, 255); ar(255, 282, 232, 294); ar(148, 290, 118, 258); ar(98, 212, 100, 158); ar(152, 140, 180, 165);
    const r = rng(77), n = [], cols = ['#2f3fae', '#d63a4a', '#e8952c', '#2a9d78'];
    for (let i = 0; i < 62; i++) { const t = 0.3 + r() * 0.7, base = 1 - (t - 0.3) * 0.75; n.push([t * w, h * Math.min(0.97, Math.max(0.03, base - r() * (0.25 + t * 0.55))), cols[i % 4], (4 + r() * 5) * s]); }
    n.forEach((a, i) => n.slice(i + 1).forEach(b => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 72 * s) line(g, '#a4abb5', 1.8 * s, [[a[0], a[1]], [b[0], b[1]]]); }));
    n.forEach(a => circle(g, a[2], a[0], a[1], a[3]));
  },
  calligraphy(g, w, h) { grad(g, w, h, '#c98a1f', '#c4481d', '#6d1b12'); g.strokeStyle = '#f6ead0'; g.lineWidth = w * 0.028; g.lineCap = 'round';
    for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(w * (0.18 + i * 0.085), h * 0.25); g.bezierCurveTo(w * (0.16 + i * 0.085), h * 0.6, w * (0.3 + i * 0.07), h * 0.7, w * (0.1 + i * 0.1), h * (0.6 + (i % 3) * 0.06)); g.stroke(); }
    g.beginPath(); g.arc(w * 0.5, h * 0.6, w * 0.3, 0.2, 2.8); g.stroke(); },
  calligraphy2(g, w, h) { fill(g, '#23242c', 0, 0, w, h); g.strokeStyle = '#e8e6dd'; g.lineWidth = w * 0.012; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, 7); g.stroke();
    for (let r = 0; r < 6; r++) { const y = h * (0.24 + r * 0.105), hw = w * [0.18, 0.31, 0.36, 0.36, 0.31, 0.18][r]; g.beginPath(); g.moveTo(w / 2 - hw, y); for (let x = -hw; x < hw; x += w * 0.045) g.quadraticCurveTo(w / 2 + x + w * 0.01, y - h * 0.05 * (1 + Math.sin(x * 3 + r)), w / 2 + x + w * 0.045, y); g.stroke(); } },
  mindset(g, w, h) { const c = w / 2, t = h * 0.03, s = w * 0.3, P = (x, y) => [c + (x - y) * s, t + (x + y) * s * 0.62];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const q = (a, b) => P((i + a) / 3 + 0.02, (j + b) / 3 + 0.02); if ((i + j) % 2) poly(g, '#2b2b2b', [q(0, 0), q(.85, 0), q(.85, .85), q(0, .85)]);
      const L = (a, b) => [c - s + (i + a) / 3 * s, t + s * 0.62 + (i + a) / 3 * s * 0.62 + (j + b) / 3 * s * 0.95], R = (a, b) => [c + (i + a) / 3 * s, t + s * 1.24 - (i + a) / 3 * s * 0.62 + (j + b) / 3 * s * 0.95];
      if ((i * 2 + j) % 3) poly(g, '#2b2b2b', [L(0.1, 0.1), L(0.9, 0.1), L(0.9, 0.9), L(0.1, 0.9)]); poly(g, (i + j) % 2 ? '#2b2b2b' : '#777', [R(0.1, 0.1), R(0.9, 0.1), R(0.9, 0.9), R(0.1, 0.9)]); }
    text(g, 'MINDSET IS', c, h * 0.84, h * 0.09, '#2b2b2b'); text(g, 'EVERYTHING.', c, h * 0.94, h * 0.09, '#2b2b2b', { max: w * 0.95 }); },
  canvas5(g, w, h) { const y = [0.2, 0.09, 0, 0.09, 0.2], hh = [0.55, 0.78, 1, 0.78, 0.55]; for (let i = 0; i < 5; i++) { g.save(); g.beginPath(); g.rect(w * (i / 5 + 0.008), h * y[i], w * 0.184, h * hh[i]); g.clip(); grad(g, w, h, '#4b3c86', '#d45a9a', '#6a4aa8', '#2f6fd0'); poly(g, '#2a2152', [[w * .3, h * .55], [w * .48, h * .2], [w * .62, h * .55]]); poly(g, '#f3a5b8', [[w * .5, h * .55], [w * .64, h * .3], [w * .8, h * .55]]); g.restore(); } },
  birthday(g, w, h) { fill(g, '#c9ccd0', 0, 0, w, h * 0.96); fill(g, '#15211b', w * .03, h * .03, w * .94, h * .88);
    [...'HAPPY'].forEach((c, i) => { fill(g, '#1e63c8', w * (0.24 + i * .14), h * .04, w * .12, h * .13); text(g, c, w * (0.3 + i * .14), h * .1, h * .1, '#f4c430'); });
    [...'BIRTHDAY'].forEach((c, i) => { fill(g, '#1e63c8', w * (0.06 + i * .112), h * .21, w * .1, h * .13); text(g, c, w * (0.11 + i * .112), h * .27, h * .1, '#f4c430'); });
    ['#e5383b', '#2a9d5c', '#f4a62a'].forEach((c, i) => circle(g, c, w * (.09 + i * .05), h * (.1 + (i % 2) * .05), w * .045));
    fill(g, '#f3d9a4', w * .15, h * .45, w * .22, h * .13); fill(g, '#5db7e8', w * .15, h * .45, w * .22, h * .04); [0, 1, 2].forEach(i => fill(g, '#e5383b', w * (.19 + i * .06), h * .39, w * .015, h * .06));
    const r = rng(5); for (let i = 0; i < 7; i++) fill(g, '#ecebe6', w * (.45 + (i % 4) * .13), h * (.42 + (i / 4 | 0) * .17), w * .1, h * .12);
    [...'ANNIVERSARY'].forEach((c, i) => { const x = w * (.05 + i * .085), y = h * (.62 + Math.sin(i / 10 * Math.PI) * .22); poly(g, '#d61f69', [[x, y], [x + w * .08, y], [x + w * .08, y + h * .14], [x + w * .04, y + h * .11], [x, y + h * .14]]); text(g, c, x + w * .04, y + h * .06, h * .085, '#f4c430'); }); },
  walker(g, w, h) { ['There is a whole world', 'outside waiting for me', 'I have to take a look'].forEach((t, i) => text(g, t, w * (.02 + i * .08), h * (.2 + i * .28), h * .19, '#222', { a: 'left', max: w * .62 }));
    const x = w * .92; circle(g, '#1c1c1c', x, h * .12, h * .08); fill(g, '#1c1c1c', x - h * .1, h * .22, h * .2, h * .35); line(g, '#1c1c1c', h * .08, [[x, h * .55], [x - h * .12, h * .92]]); line(g, '#1c1c1c', h * .08, [[x, h * .55], [x + h * .12, h * .92]]); },
  frog(g, w, h) { fill(g, '#5fae2c', 0, 0, w, h); circle(g, '#2c6d22', w * .5, h * .62, w * .2); circle(g, '#2c6d22', w * .6, h * .45, w * .14); circle(g, '#d6352b', w * .4, h * .42, w * .09); },
  cert(g, w, h) { framed(g, w, h, '#f4f1e6'); text(g, 'Certificate', w / 2, h * .32, Math.min(w, h) * .13, '#4a4a55', { w: 'normal', max: w * .7 }); [.48, .56, .64].forEach(y => fill(g, '#b9b7ae', w * .25, h * y, w * .5, h * .02)); circle(g, '#b8902f', w * .75, h * .78, Math.min(w, h) * .05); },
  clockA(g, w, h) { circle(g, '#8b8f94', w / 2, h / 2, w * .49); circle(g, '#e9ecec', w / 2, h / 2, w * .42); line(g, '#222', w * .03, [[w * .5, h * .25], [w * .5, h * .5], [w * .66, h * .58]]); },
  signBlack(g, w, h) { fill(g, '#17171a', 0, 0, w, h); fill(g, '#b3202e', 0, 0, w * .2, h); fill(g, '#cfcfcf', w * .3, h * .42, w * .55, h * .16); },
  idea(g, w, h) { fill(g, '#eceae4', 0, 0, w, h); const r = rng(9), c = ['#7d8a8f', '#d47a2a', '#3a86c8', '#3f9d57', '#c94f6d', '#9a9a9a'];
    for (let i = 0; i < 170; i++) { const x = r() * w, y = r() * h; if (Math.hypot((x - w / 2) / w, (y - h * .5) / h) < .24) continue; g.strokeStyle = c[i % 6]; g.lineWidth = 2; const s = 5 + r() * 14; g.beginPath(); i % 3 ? g.arc(x, y, s / 2, 0, 7) : g.rect(x, y, s, s * .7); g.stroke(); }
    g.lineWidth = h * .012; g.strokeStyle = '#333'; circle(g, '#f8f7f2', w / 2, h * .45, h * .24); g.beginPath(); g.arc(w / 2, h * .45, h * .24, 0, 7); g.stroke(); fill(g, '#555', w * .455, h * .69, w * .09, h * .12);
    text(g, 'idea', w / 2, h * .46, h * .17, '#222', { f: '"Segoe Print", cursive', w: 'normal' });
    line(g, '#e0862a', h * .035, [[w * .16, h * .1], [w * .34, h * .32]]); line(g, '#6bb544', h * .035, [[w * .63, h * .5], [w * .83, h * .7]]); line(g, '#2f7fd0', h * .03, [[w * .12, h * .88], [w * .36, h * .84]]); },
  sunset(g, w, h) { grad(g, w, h, '#1d7d6d', '#7fb35a', '#f2c230', '#ef7d1e', '#c5461a'); ['EVERY SUNSET', 'IS AN', 'OPPORTUNITY', 'TO RESET'].forEach((t, i) => text(g, t, w / 2, h * (.1 + i * .075), h * (i % 2 ? .04 : .065), '#f3efda', { max: w * .85 })); circle(g, '#fff0b0', w * .55, h * .76, w * .09); fill(g, '#5b2412', 0, h * .88, w, h * .12);
    [[.12, .5], [.25, .62], [.82, .55], [.93, .68], [.7, .72]].forEach(([x, y]) => { line(g, '#2b1510', w * .014, [[w * x, h * .9], [w * (x + .01), h * y]]); for (let a = 0; a < 7; a++) line(g, '#2b1510', w * .016, [[w * (x + .01), h * y], [w * (x + .01) + Math.cos(a) * w * .09, h * y + Math.sin(a) * w * .05]]); }); },
  words(g, w, h) { const L = [['BUSINESS', .3, .1, .08], ['TEAM', .62, .1, .12], ['PERSONAL', .4, .26, .1], ['CAREER', .78, .26, .1], ['GOALS', .16, .45, .12], ['MOTIVATION', .64, .45, .2], ['IMPROVE', .3, .64, .12], ['TRAINING', .76, .63, .11], ['LEADERSHIP', .28, .82, .1], ['EXPERIENCE', .74, .77, .09], ['LEARN', .72, .92, .12], ['LIFE', .1, .28, .1], ['STRATEGY', .14, .95, .08]]; L.forEach(([t, x, y, s]) => text(g, t, w * x, h * y, h * s, t === 'MOTIVATION' ? '#d43a3a' : '#3c3a36')); },
  popart(g, w, h) { fill(g, '#1a6f7c', 0, 0, w, h); const r = rng(31), c = ['#e8352c', '#f4c01e', '#2f9e4f', '#1d8fb3', '#e86a1e', '#7b2f86', '#f2e8c8', '#111']; for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, s = w * (.06 + r() * .2); poly(g, c[i % 8], [[x, y], [x + s, y + s * (r() - .3)], [x + s * r(), y + s], [x - s * .3, y + s * .5]]); }
    circle(g, '#8d5a3a', w * .55, h * .27, w * .2); fill(g, '#5b2f7a', w * .36, h * .42, w * .4, h * .22); circle(g, '#f4e9d0', w * .55, h * .34, w * .05); [[.47, .25], [.63, .25]].forEach(([x, y]) => circle(g, '#111', w * x, h * y, w * .025));
    text(g, 'TO THE MOON', w * .3, h * .12, h * .035, '#fff'); text(g, 'NEVER', w * .5, h * .72, h * .06, '#fff'); text(g, 'GIVE UP', w * .5, h * .79, h * .06, '#f4c01e'); },
  banner(g, w, h) { for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) { const d = (i + j) % 2 === 0, x = i * w / 6, y = j * h / 7; fill(g, d ? '#2a2322' : '#f0f0ee', x, y, w / 6 + 1, h / 7 + 1); logo(g, x + w * .018, y + h / 14, h * .026, d ? '#eee' : '#222', d ? '#2a2322' : '#f0f0ee'); } },
  mural(g, w, h) { fill(g, '#cfd2d3', 0, 0, w, h); circle(g, '#dcdedf', w * .3, h * .5, h * .33);
    text(g, 'INNOVATE', w * .53, h * .43, h * .085, '#2a2321', { f: 'Impact, sans-serif', w: 'normal' }); text(g, 'ACHIEVE', w * .53, h * .52, h * .085, '#2a2321', { f: 'Impact, sans-serif', w: 'normal' }); text(g, 'EXCEL', w * .53, h * .61, h * .085, '#2a2321', { f: 'Impact, sans-serif', w: 'normal' });
    const R = '#c2272d', P = '#4a239b', Y = '#e2aa12', K = '#161114', S = '#f0b8a0';
    // left figure
    circle(g, P, w * .1, h * .68, h * .1); circle(g, Y, w * .3, h * .7, h * .1); poly(g, Y, [[w * .13, h * .58], [w * .24, h * .56], [w * .33, h * .85], [w * .24, h * .95], [w * .18, h * .95]]); poly(g, K, [[w * .16, h * .82], [w * .19, h * .82], [w * .19, h * .93], [w * .16, h * .95]]);
    poly(g, R, [[w * .02, h * .56], [w * .08, h * .4], [w * .2, h * .42], [w * .27, h * .36], [w * .21, h * .27], [w * .25, h * .24], [w * .32, h * .36], [w * .24, h * .5], [w * .25, h * .58], [w * .12, h * .6]]); poly(g, P, [[w * .15, h * .46], [w * .2, h * .45], [w * .23, h * .56], [w * .16, h * .58]]); poly(g, K, [[w * .01, h * .44], [w * .05, h * .38], [w * .16, h * .38], [w * .16, h * .46], [w * .1, h * .43]]); circle(g, S, w * .17, h * .43, h * .025); circle(g, S, w * .23, h * .24, h * .015);
    // right figure
    poly(g, Y, [[w * .72, h * .92], [w * .8, h * .6], [w, h * .5], [w, h * .9]]); poly(g, R, [[w * .66, h * .92], [w * .67, h * .62], [w * .8, h * .5], [w * .91, h * .52], [w * .9, h * .68], [w * .99, h * .85], [w * .96, h * .9], [w * .84, h * .72], [w * .84, h * .62], [w * .74, h * .7], [w * .74, h * .92]]);
    poly(g, P, [[w * .72, h * .28], [w * .87, h * .4], [w * .95, h * .36], [w, h * .47], [w * .93, h * .48], [w * .92, h * .54], [w * .8, h * .52], [w * .82, h * .46], [w * .74, h * .34]]); circle(g, S, w * .89, h * .38, h * .022); poly(g, P, [[w * .87, h * .35], [w * .91, h * .34], [w * .91, h * .37], [w * .87, h * .37]]); fill(g, K, w * .64, h * .91, w * .1, h * .02); poly(g, K, [[w * .97, h * .9], [w * .99, h * .8], [w, h * .82], [w * .99, h * .92]]);
    [[.14, .07], [.14, .11]].forEach(([x, y]) => poly(g, P, [[w * (x - .015), h * y], [w * (x + .015), h * y], [w * x, h * (y + .025)]])); [[.8, .24], [.825, .24]].forEach(([x, y]) => poly(g, P, [[w * x, h * y], [w * (x + .02), h * (y - .015)], [w * (x + .02), h * (y + .015)]]));
    circle(g, R, w * .44, h * .68, h * .017); circle(g, R, w * .56, h * .9, h * .011); for (let a = 0; a <= 14; a++) { const t = a / 14 * Math.PI; line(g, K, 2, [[w * .7 + Math.cos(t) * w * .03, h * .03 + Math.sin(t) * w * .03], [w * .7 + Math.cos(t) * w * .08, h * .03 + Math.sin(t) * w * .08]]); } },
  values(g, w, h) { const L = [['INNOVATION', 'Turning ideas into smarter solutions.'], ['INTEGRITY', 'Doing the right thing, even when unseen.'], ['IMPACT', 'Creating real value for people and communities.'], ['LEARNING', 'Growing through curiosity and improvement.'], ['COLLABORATION', 'Winning together as one team.'], ['EXCELLENCE', 'Delivering quality that truly lasts.'], ['GROWTH', 'Evolving to stay ahead and help others grow'], ['OWNERSHIP', 'Taking responsibility with purpose.'], ['PASSION', 'Working with heart so excellence follows.']];
    g.save(); g.translate(w * .025, h / 2); g.rotate(-Math.PI / 2); text(g, 'OUR CORE VALUES', 0, 0, h * .075, '#b3202e'); g.restore(); fill(g, '#b3202e', w * .055, h * .08, w * .005, h * .84);
    L.forEach(([a, b], i) => { const y = h * (.1 + i * .1), s = h * .052; text(g, a, w * .075, y, s, '#1d1d1f', { a: 'left' }); const x = w * .075 + g.measureText(a).width; text(g, ' – ' + b, x, y, s, '#1d1d1f', { a: 'left', w: 'normal' }); }); },
  bulb(g, w, h) { [[.12, .12], [.35, .08], [.1, .33], [.75, .47], [.2, .62]].forEach(([x, y]) => { circle(g, '#f3ecd2', w * x, h * y, w * .05); circle(g, '#f3ecd2', w * (x + .06), h * (y + .005), w * .04); circle(g, '#f3ecd2', w * (x - .05), h * (y + .008), w * .035); });
    circle(g, '#fbf3cf', w * .66, h * .12, w * .12); fill(g, '#8a7d58', w * .62, h * .17, w * .08, h * .035); line(g, '#2c2614', w * .012, [[w * .66, h * .21], [w * .66, h * .3], [w * .4, h * .3], [w * .4, h * .42], [w * .25, h * .42], [w * .25, h * .54], [w * .5, h * .54], [w * .5, h * .6]]);
    const x = w * .62, y = h * .56, K = '#2c1f14'; circle(g, K, x, y - h * .035, w * .035); line(g, K, w * .05, [[x, y - h * .01], [x - w * .03, y + h * .05]]); line(g, K, w * .03, [[x - w * .03, y + h * .05], [x + w * .1, y + h * .07], [x + w * .1, y + h * .1]]); line(g, K, w * .03, [[x - w * .03, y + h * .05], [x - w * .14, y + h * .09]]); line(g, K, w * .025, [[x, y], [x + w * .12, y - h * .01]]); fill(g, K, x + w * .1, y, w * .1, h * .03); },
  goat(g, w, h) { framed(g, w, h, '#1f2230'); const c = w / 2; line(g, '#5fb7c9', w * .07, [[c - w * .1, h * .36], [c - w * .22, h * .24], [c - w * .32, h * .36]]); line(g, '#a06fc0', w * .07, [[c + w * .1, h * .36], [c + w * .22, h * .24], [c + w * .32, h * .36]]); poly(g, '#57b7a8', [[c - w * .16, h * .33], [c + w * .16, h * .33], [c + w * .08, h * .62], [c, h * .7], [c - w * .08, h * .62]]); fill(g, '#e2467a', c - w * .19, h * .4, w * .16, h * .07); fill(g, '#f08a3c', c + w * .03, h * .4, w * .16, h * .07); text(g, 'THE GOAT ZONE', c, h * .78, h * .07, '#fff', { max: w * .8 }); text(g, 'GREATEST OF ALL TIME', c, h * .85, h * .035, '#ddd', { max: w * .75 }); },
  gameon(g, w, h) { fill(g, '#191a20', 0, 0, w, h); const C = ['#1c62d8', '#39a9dc', '#f5cf12', '#e52a2a']; C.forEach((c, i) => { fill(g, c, w * (.16 + i * .17), h * .27, w * .171, h * .53); text(g, 'GAME'[i], w * (.245 + i * .17), h * .19, h * .17, c, { f: 'Impact, sans-serif', w: 'normal' }); });
    g.fillStyle = '#191a20'; g.beginPath(); g.moveTo(w * .28, h * .37); g.bezierCurveTo(w * .4, h * .34, w * .6, h * .34, w * .72, h * .37); g.bezierCurveTo(w * .86, h * .42, w * .9, h * .72, w * .8, h * .74); g.bezierCurveTo(w * .72, h * .74, w * .68, h * .6, w * .6, h * .6); g.lineTo(w * .4, h * .6); g.bezierCurveTo(w * .32, h * .6, w * .28, h * .74, w * .2, h * .74); g.bezierCurveTo(w * .1, h * .72, w * .14, h * .42, w * .28, h * .37); g.fill();
    line(g, C[0], w * .03, [[w * .25, h * .46], [w * .35, h * .46]]); line(g, C[0], w * .03, [[w * .3, h * .43], [w * .3, h * .49]]); circle(g, C[1], w * .42, h * .53, w * .045); circle(g, C[2], w * .58, h * .53, w * .045); circle(g, C[3], w * .7, h * .46, w * .05); text(g, 'game on', w / 2, h * .88, h * .09, '#39a9dc', { f: '"Comic Sans MS", cursive' }); },
  controller(g, w, h) { g.fillStyle = '#a3303a'; g.beginPath(); g.moveTo(w * .25, h * .15); g.lineTo(w * .75, h * .15); g.bezierCurveTo(w, h * .2, w, h, w * .85, h * .95); g.lineTo(w * .65, h * .6); g.lineTo(w * .35, h * .6); g.lineTo(w * .15, h * .95); g.bezierCurveTo(0, h, 0, h * .2, w * .25, h * .15); g.fill(); circle(g, '#e4e2dc', w * .3, h * .38, w * .06); circle(g, '#e4e2dc', w * .7, h * .38, w * .06); },
  tile(g, w, h) { fill(g, '#d5cbb0', 0, 0, w, h); const r = rng(3); for (let i = 0; i < 60; i++) { g.globalAlpha = .08; circle(g, i % 2 ? '#fff6dc' : '#b9ab88', r() * w, r() * h, w * .12 * r()); } g.globalAlpha = 1; g.strokeStyle = '#a99d80'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); },
  greytile(g, w, h) { fill(g, '#b9bab4', 0, 0, w, h); g.strokeStyle = '#8d8e89'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); },
  carpet(g, w, h) { fill(g, '#7a2a22', 0, 0, w, h); const r = rng(4); for (let i = 0; i < 300; i++) fill(g, i % 2 ? '#6d231c' : '#883228', r() * w, r() * h, 3, 3); },
  turf(g, w, h) { fill(g, '#2f7d2c', 0, 0, w, h); const r = rng(6); for (let i = 0; i < 1400; i++) fill(g, ['#3f9638', '#256b24', '#4aa742'][i % 3], r() * w, r() * h, 2, 5); },
  ceilgrid(g, w, h) { fill(g, '#dddddb', 0, 0, w, h); g.strokeStyle = '#a4a5a6'; g.lineWidth = 7; g.strokeRect(0, 0, w, h); },
  curtain(g, w, h) { const b = ['#e8b71c', '#efe9e0', '#c98f1d', '#3b1a18', '#efe9e0', '#3b1a18', '#e8b71c', '#efe9e0', '#c98f1d', '#4a4048', '#efe9e0', '#6d4a18'], k = h / b.length; b.forEach((c, i) => { fill(g, c, 0, i * k, w, k + 1); const d = c === '#3b1a18' ? '#e9ded0' : i % 2 ? '#a5332a' : '#7a4a1a'; for (let x = 0; x < w; x += k * .8) { poly(g, d, [[x + k * .4, i * k + k * .2], [x + k * .65, i * k + k * .5], [x + k * .4, i * k + k * .8], [x + k * .15, i * k + k * .5]]); } }); for (let x = 0; x < w; x += w / 14) { g.globalAlpha = .18; fill(g, '#000', x, 0, w / 34, h); g.globalAlpha = 1; } },
  prayer(g, w, h) { fill(g, '#1f6b32', 0, 0, w, h); g.strokeStyle = '#d8c64a'; g.lineWidth = w * .1; g.strokeRect(w * .08, w * .08, w * .84, h - w * .16); const r = rng(8); for (let y = .2; y < .85; y += .05) for (let x = .25; x < .8; x += .1) circle(g, '#d8c64a', w * x, h * y, 1.6); },
  marble(g, w, h) { fill(g, '#eceae6', 0, 0, w, h); const r = rng(14); for (let i = 0; i < 16; i++) { let x = r() * w, y = 0; const p = [[x, y]]; while (y < h) { x += (r() - .5) * w * .15; y += h * .12; p.push([x, y]); } line(g, i % 3 ? '#4a4540' : '#b9975a', 1 + r() * 4, p); } },
  dart(g, w, h) { circle(g, '#1b1b1b', w / 2, h / 2, w * .49); for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#e8dfc4' : '#23241f'; g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, w * .4, i * Math.PI / 10, (i + 1) * Math.PI / 10); g.fill(); } circle(g, '#b3202e', w / 2, h / 2, w * .04); },
  cctv(g, w, h) { fill(g, '#0c0d10', 0, 0, w, h); const r = rng(21); for (let i = 0; i < 24; i++) { const x = (i % 6) * w / 6, y = (i / 6 | 0) * h / 4.6; fill(g, ['#8c93a0', '#a59c8c', '#6f7683', '#b4a878'][r() * 4 | 0], x + 2, y + 2, w / 6 - 4, h / 4.6 - 4); fill(g, '#3a3d45', x + r() * 30, y + 18, 26, 14); } },
  screen(g, w, h) { fill(g, '#1a1f2b', 0, 0, w, h); const r = rng(12); for (let i = 0; i < 14; i++) fill(g, ['#7f8da3', '#c98b5a', '#6aa58a'][i % 3], w * (.08 + (i % 4) * .03), h * (.08 + i * .06), w * (.15 + r() * .5), h * .022); fill(g, '#1f6fd0', 0, h * .95, w, h * .05); },
  leafwall(g, w, h) { fill(g, '#1d4d20', 0, 0, w, h); const r = rng(41); for (let i = 0; i < 1500; i++) { g.fillStyle = ['#2f7a2c', '#4d9a33', '#1f5a27', '#7fae3a'][i % 4]; g.beginPath(); g.ellipse(r() * w, r() * h, 7, 3.5, r() * 6, 0, 7); g.fill(); } },
  off(g, w, h) { fill(g, '#060709', 0, 0, w, h); },
  keys(g, w, h) { fill(g, '#121316', 0, 0, w, h); const n = 15, r = 5, k = w / n, q = h / r; for (let j = 0; j < r; j++) for (let i = 0; i < n; i++) { if (j === 4 && i > 3 && i < 9) { if (i === 4) { fill(g, '#2a2c31', i * k + 1, j * q + 1, k * 5 - 2, q - 2); } continue; } fill(g, '#2a2c31', i * k + 1, j * q + 1, k - 2, q - 2.5); fill(g, '#8d9198', i * k + k * .3, j * q + q * .25, k * .22, q * .2); } },
  notes(g, w, h) { fill(g, '#f4f3ee', 0, 0, w, h); const r = rng(77); for (let i = 0; i < 13; i++) fill(g, '#6d7280', w * .12, h * (.12 + i * .058), w * (.35 + r() * .42), h * .012); fill(g, '#b3202e', w * .12, h * .06, w * .3, h * .025); },
  waves(g, w, h) { fill(g, '#dedbd3', 0, 0, w, h); for (let i = 0; i < 15; i++) { const x = (i + .5) * w / 15, p = []; for (let y = 0; y <= h; y += h / 24) p.push([x + Math.sin(y / h * 11 + i * 1.7) * w * .02, y]); line(g, '#77746d', 1.6, p); } },
  net(g, w, h) { g.clearRect(0, 0, w, h); for (let x = 0; x < w; x += 5) fill(g, '#1f2f66', x, 0, 1.4, h); for (let y = 0; y < h; y += 5) fill(g, '#1f2f66', 0, y, w, 1.4); fill(g, '#f0f0ee', 0, 0, w, h * .1); },
  retro(g, w, h) { fill(g, '#0b0b0c', 0, 0, w, h); const r = rng(19); g.lineWidth = 1.1; for (let i = 0; i < 620; i++) { const a = (8 + r() * 22) * w / 600, b = (6 + r() * 12) * w / 600, x = r() * w, y = r() * h; g.strokeStyle = ['#3f3c34', '#4f4b40', '#2b2a26'][i % 3]; g.beginPath(); g.roundRect(x, y, i % 2 ? a : b, i % 2 ? b : a, 3 * w / 600); g.stroke(); } },
  notice(g, w, h) { fill(g, '#f3f1ec', 0, 0, w, h); text(g, 'NOTICE', w / 2, h * .15, h * .09, '#b3202e'); [.32, .4, .48, .56, .64].forEach(y => fill(g, '#9a9a98', w * .18, h * y, w * .64, h * .015)); },
  plate(g, w, h) { fill(g, '#19191b', 0, 0, w, h); text(g, 'FF#2', w * .62, h * .35, h * .3, '#d8b04a'); text(g, 'DESOL INT', w * .55, h * .72, h * .2, '#d8b04a'); },
};
for (let i = 0; i < 7; i++) D['frame' + i] = (g, w, h) => { const [c, a, b] = quotes[i]; framed(g, w, h, c); const k = i === 2 ? '#2b4a3a' : '#f3ead2'; text(g, a, w / 2, h * .42, h * .13, k, { max: w * .75 }); text(g, b, w / 2, h * .58, h * .15, i === 2 ? '#c5462e' : '#f1b83a', { max: w * .75 }); };
for (let i = 0; i < 3; i++) D['mountain' + i] = (g, w, h) => { grad(g, w, h, '#8f8aa6', '#a9a3b8', '#d9a07a'); poly(g, '#e0762f', [[0, h * .75], [w * .45, h * .5], [w, h * .72], [w, h], [0, h]]); poly(g, '#2f5fa8', [[0, h * .85], [w * .4, h * .62], [w * .7, h * .8], [w, h * .68], [w, h], [0, h]]); poly(g, '#1d2f55', [[0, h * .95], [w * .5, h * .8], [w, h * .92], [w, h], [0, h]]); const t = [['PROGRESS', 'NEVER FAILS'], ['STAY', 'CREATIVE'], ['EXPLORE', 'MORE']][i]; t.forEach((s, k) => text(g, s, w / 2, h * (.18 + k * .1), h * .065, '#4a3f58', { max: w * .8 })); };
for (let i = 0; i < 9; i++) D['award' + i] = (g, w, h) => { framed(g, w, h, i < 4 ? '#3a1f2e' : ['#1f1a16', '#5a2c18', '#2f1d18', '#142a40', '#3a2036'][i - 4]); if (i < 4) { circle(g, '#8b8d99', w / 2, h * .32, w * .1); fill(g, '#565a6b', w * .33, h * .39, w * .34, h * .17); fill(g, '#e79a1f', w * .16, h * .56, w * .68, h * .07); text(g, 'AWARD', w / 2, h * .76, h * .09, '#f3ead8'); } else { circle(g, ['#e8742c', '#e56a50', '#c9a08a', '#3f8fd0', '#4a5fb0'][i - 4], w / 2, h * .36, w * .18); [.62, .7, .78].forEach(y => fill(g, '#e9dfcf', w * .22, h * y, w * .56, h * .03)); } };

// real artwork cut from the photos by tools/art.js; the drawn version shows until the file is loaded, or if it is missing
const PHOTO = { mural: 1, gameon: 1, goat: 1, award4: 1, award5: 1, award7: 1 }, loading = [];
export const artReady = () => Promise.all(loading);

export function getTexture(name, w = 1, h = 1) {
  const key = `${name}|${w}|${h}`;
  if (cache.has(key)) return cache.get(key);
  const k = Math.min(PX * (Math.max(w, h) < 0.7 ? 2.4 : 1.6), 1024 / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.max(16, w * k | 0); c.height = Math.max(16, h * k | 0);
  const g = c.getContext('2d'); D[name](g, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (PHOTO[name]) { const img = new Image(); loading.push(new Promise(done => { img.onload = () => { g.drawImage(img, 0, 0, c.width, c.height); t.needsUpdate = true; done(); }; img.onerror = () => done(); })); img.src = OFFICE_ART[name] || ''; }
  cache.set(key, t); return t;
}
