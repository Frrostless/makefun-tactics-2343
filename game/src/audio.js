// Synthesized WebAudio: no assets. Pitch climbs with height advantage, so
// a downhill strike literally sounds higher than an uphill one.
let ctx = null, muted = false;
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur = 0.12, type = 'triangle', gain = 0.08, slide = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), a.currentTime + dur);
  g.gain.setValueAtTime(gain, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
}
export const sfx = {
  select: () => tone(660, 0.06, 'sine', 0.05),
  move: () => tone(330, 0.08, 'sine', 0.04, 80),
  hit: (dh = 0) => tone(220 + dh * 90, 0.16, 'square', 0.06, -120),
  crit: () => { tone(880, 0.2, 'square', 0.07, 440); tone(1320, 0.25, 'triangle', 0.06); },
  miss: () => tone(180, 0.14, 'sawtooth', 0.03, -80),
  heal: () => { tone(523, 0.15, 'sine', 0.06); setTimeout(() => tone(784, 0.2, 'sine', 0.06), 90); },
  tempo: () => tone(990, 0.18, 'triangle', 0.07, 330),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.08), i * 140)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.08), i * 160)),
  turn: () => tone(440, 0.1, 'sine', 0.05, 110),
};
