// Tiny synthesized sound effects (no audio files needed).
let ctx = null;
let muted = false;
export function unlockAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setMuted(m) { muted = m; }

function tone(freq, dur = 0.12, type = 'square', vol = 0.12, when = 0, slide = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function noise(dur = 0.2, vol = 0.15, when = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf; g.gain.value = vol;
  s.connect(g).connect(ctx.destination);
  s.start(t);
}

export const sfx = {
  hop: () => tone(520, 0.07, 'square', 0.06, 0, 300),
  coin: () => { tone(988, 0.08, 'square', 0.08); tone(1319, 0.25, 'square', 0.08, 0.08); },
  bad: () => { tone(300, 0.18, 'sawtooth', 0.1, 0, -120); tone(200, 0.3, 'sawtooth', 0.1, 0.16, -80); },
  dice: () => { for (let i = 0; i < 8; i++) tone(300 + Math.random() * 600, 0.04, 'square', 0.05, i * 0.06); },
  diceStop: () => tone(880, 0.2, 'triangle', 0.15),
  select: () => tone(660, 0.06, 'square', 0.07),
  whoosh: () => noise(0.35, 0.12),
  star: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.18, 'square', 0.08, i * 0.09)); },
  fanfare: () => { [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i === 6 ? 0.6 : 0.16, 'square', 0.08, i * 0.14)); },
  encounter: () => { for (let i = 0; i < 12; i++) tone(i % 2 ? 1046 : 784, 0.06, 'square', 0.06, i * 0.07); tone(523, 0.5, 'triangle', 0.12, 0.9); },
  caught: () => { tone(1400, 0.1, 'square', 0.12); tone(1400, 0.1, 'square', 0.12, 0.15); tone(200, 0.4, 'sawtooth', 0.12, 0.3, -100); },
  beep: (f = 880) => tone(f, 0.12, 'square', 0.1),
  go: () => tone(1320, 0.4, 'square', 0.12),
  tick: () => tone(1200, 0.03, 'square', 0.04),
  bump: () => noise(0.12, 0.15),
};
