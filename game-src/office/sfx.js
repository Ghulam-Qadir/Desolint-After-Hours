// Extra synthesized sound effects for gameplay: alerts, stings, pickups and fanfares. No sound files.
export function makeSfx() {
  let ac = null, out = null, muted = false;
  const ready = () => ac && ac.state === 'running' && !muted;
  const tone = (f, d, v = 0.12, type = 'sine', at = 0, to = f) => {
    if (!ready()) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(20, f), t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(1e-4, t + d);
    o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.03);
  };
  const noise = (d, v, freq, q = 1, at = 0, type = 'bandpass') => {
    if (!ready()) return;
    const t = ac.currentTime + at, len = Math.ceil(ac.sampleRate * d), buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; b.type = type; b.frequency.value = freq; b.Q.value = q; g.gain.value = v;
    s.connect(b).connect(g).connect(out); s.start(t);
  };
  return {
    start() { try { ac ??= new AudioContext(); ac.resume(); if (!out) { out = ac.createGain(); out.gain.value = muted ? 0 : 0.75; out.connect(ac.destination); } } catch { /* no audio */ } },
    setMute(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.75; },
    get muted() { return muted; },
    ui() { tone(720, 0.06, 0.06, 'triangle', 0, 920); },
    keycard(n = 1) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { tone(f, 0.24, 0.11, 'triangle', i * 0.075); tone(f * 2, 0.16, 0.04, 'sine', i * 0.075); });
      tone(1318.5 + n * 60, 0.45, 0.08, 'sine', 0.32);
    },
    unlock() { for (let i = 0; i < 5; i++) tone(440 * Math.pow(1.25, i), 0.22, 0.1, 'sawtooth', i * 0.08, 440 * Math.pow(1.25, i) * 1.01); tone(1760, 0.8, 0.08, 'triangle', 0.42); },
    suspect(v = 1) { tone(520, 0.16, 0.09 * v, 'triangle', 0, 780); tone(780, 0.2, 0.07 * v, 'sine', 0.13, 880); },
    spotted(v = 1) {
      const k = Math.max(0.15, Math.min(1, v));
      tone(440, 0.42, 0.14 * k, 'sawtooth', 0, 660); tone(466, 0.42, 0.11 * k, 'sawtooth', 0.01, 699);
      tone(880, 0.35, 0.09 * k, 'square', 0.05, 1174); noise(0.25, 0.16 * k, 1400, 1.2);
    },
    bonk(heavy = false, combo = 1) {
      const p = Math.min(1.6, 1 + (combo - 1) * 0.08);
      tone(heavy ? 220 : 320, 0.18, 0.22, 'sine', 0, heavy ? 70 : 110); noise(0.1, 0.25, 900, 0.8);
      tone(880 * p, 0.16, 0.09, 'triangle', 0.04, 1320 * p);
    },
    stunLoopTick(v = 1) { tone(980 + Math.random() * 300, 0.07, 0.03 * v, 'sine'); },
    caught() {
      tone(311, 0.35, 0.16, 'sawtooth', 0, 233); tone(233, 0.5, 0.16, 'sawtooth', 0.22, 155);
      noise(0.22, 0.28, 420, 0.7, 0, 'lowpass'); tone(110, 0.45, 0.2, 'sine', 0.2, 45);
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      const at = [0, 0.12, 0.24, 0.38, 0.56, 0.68, 0.82];
      notes.forEach((f, i) => { tone(f, i === notes.length - 1 ? 0.9 : 0.22, 0.13, 'triangle', at[i]); tone(f / 2, 0.24, 0.07, 'sine', at[i]); });
    },
    lose() {
      [392, 369.99, 349.23, 329.63, 261.63].forEach((f, i) => tone(f, i === 4 ? 0.85 : 0.26, 0.13, 'sawtooth', i * 0.22, f * 0.98));
      tone(65.4, 1.0, 0.15, 'sine', 0.88, 42);
    },
    heart() { tone(58, 0.14, 0.16, 'sine', 0, 40); tone(54, 0.12, 0.12, 'sine', 0.16, 38); },
    ping() { tone(1180, 0.14, 0.08, 'sine'); tone(1180, 0.3, 0.05, 'sine', 0.16, 1180); tone(1560, 0.22, 0.05, 'sine', 0.32); },
    supply() { for (let i = 0; i < 4; i++) tone(660 + i * 110, 0.1, 0.08, 'square', i * 0.11); },
    combo(mult = 2) { const b = 440 + Math.min(8, mult) * 80; tone(b, 0.12, 0.09, 'triangle'); tone(b * 1.25, 0.14, 0.09, 'triangle', 0.06); tone(b * 1.5, 0.2, 0.09, 'triangle', 0.12); },
    bin(distance = 2) { const k = 1 + Math.min(1, distance / 10); tone(784, 0.14, 0.11, 'triangle'); tone(1046 * k, 0.24, 0.11, 'triangle', 0.08); tone(1568, 0.32, 0.08, 'sine', 0.18); },
    tickUrgent() { tone(1250, 0.05, 0.07, 'triangle'); },
  };
}
