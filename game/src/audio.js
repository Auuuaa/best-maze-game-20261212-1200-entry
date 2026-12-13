// audio.js — every sound is synthesized with WebAudio: soft footsteps, gem
// chimes, a key's clink, the frost bell, the sentry alarm and the win jingle.
// No audio files, nothing loaded, and M mutes the whole archive.

let ctx = null;
let master = null;
let muted = false;
let ambienceTimer = 0;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch (err) {
    ctx = null;
  }
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, filterFreq, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(t0);
}

export function playStep() {
  noiseBurst(0.055, 0.045, 620);
}

export function playBump() {
  tone(96, 0.09, 'triangle', 0.1, 70);
}

export function playGem(combo = 0) {
  const base = 880 * Math.pow(1.059, Math.min(combo, 8));
  tone(base, 0.16, 'sine', 0.16);
  tone(base * 1.5, 0.22, 'sine', 0.1, null, 0.045);
}

export function playKey() {
  tone(1320, 0.1, 'triangle', 0.14);
  tone(1760, 0.16, 'triangle', 0.12, null, 0.07);
  noiseBurst(0.06, 0.05, 4200, 0.02);
}

export function playDoor() {
  noiseBurst(0.42, 0.16, 340);
  tone(140, 0.42, 'sawtooth', 0.05, 92);
  tone(523, 0.3, 'sine', 0.1, null, 0.3);
}

export function playLocked() {
  tone(196, 0.12, 'square', 0.05);
  tone(185, 0.16, 'square', 0.05, null, 0.1);
}

export function playFlare() {
  noiseBurst(0.5, 0.14, 2600);
  tone(660, 0.5, 'sine', 0.1, 1320);
}

export function playFreezeBell() {
  tone(1568, 0.9, 'sine', 0.14);
  tone(2093, 0.8, 'sine', 0.07, null, 0.03);
  tone(784, 1.0, 'triangle', 0.06, null, 0.02);
}

export function playAlarm() {
  tone(988, 0.13, 'triangle', 0.09, 880);
  tone(988, 0.13, 'triangle', 0.09, 880, 0.16);
}

export function playCatch() {
  tone(392, 0.35, 'sawtooth', 0.12, 130);
  noiseBurst(0.3, 0.14, 900);
}

export function playClick() {
  tone(740, 0.06, 'triangle', 0.08);
}

export function playDepthClear() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.13, null, i * 0.11));
}

export function playVictory() {
  [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
    tone(f, 0.42, 'triangle', 0.14, null, i * 0.14));
  tone(262, 1.4, 'sine', 0.08, null, 0.1);
}

export function playGameOver() {
  [440, 349, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.12, null, i * 0.2));
}

export function playWarp() {
  tone(392, 0.42, 'sine', 0.14, 1568);
  tone(1568, 0.3, 'triangle', 0.08, 784, 0.18);
  noiseBurst(0.32, 0.07, 3200);
}

export function playEclipseWarn() {
  tone(220, 0.7, 'triangle', 0.12, 196);
  tone(233, 0.7, 'triangle', 0.1, 208, 0.12);
}

export function playEclipseEnd() {
  [392, 523, 659].forEach((f, i) => tone(f, 0.36, 'sine', 0.11, null, i * 0.1));
}

export function playMedal() {
  [1047, 1319, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, null, i * 0.08));
}

export function playBossAlarm() {
  tone(147, 0.55, 'sawtooth', 0.11, 110);
  tone(155, 0.55, 'sawtooth', 0.09, 116, 0.14);
}

// A slow drip-and-hum ambience while playing; called every frame, self-paced.
export function updateAmbience(dt, active) {
  if (!ctx || muted || !active) return;
  ambienceTimer -= dt;
  if (ambienceTimer <= 0) {
    ambienceTimer = 2.6 + Math.random() * 3.4;
    if (Math.random() < 0.55) tone(1175 + Math.random() * 700, 0.5, 'sine', 0.016, 700);
    else tone(98, 1.8, 'sine', 0.022, 92);
  }
}
