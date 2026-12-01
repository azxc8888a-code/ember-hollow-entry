// Tiny procedural WebAudio bleeps — no audio files, no network.
// Everything is guarded: in headless or muted environments this is a no-op
// and must never throw.

let ctx = null;
let enabled = false;

export function initSound() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    enabled = true;
  } catch {
    ctx = null;
    enabled = false;
  }
}

function blip(freq, dur, type, gain) {
  if (!enabled || !ctx) return;
  try {
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.06, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Never let audio break the game.
  }
}

export const sfx = {
  gather() {
    blip(520, 0.08, 'triangle', 0.05);
  },
  eat() {
    blip(340, 0.12, 'sine', 0.06);
    setTimeout(() => blip(440, 0.1, 'sine', 0.05), 70);
  },
  build() {
    blip(220, 0.14, 'square', 0.045);
    setTimeout(() => blip(330, 0.12, 'square', 0.04), 60);
  },
  swing() {
    blip(180, 0.06, 'sawtooth', 0.03);
  },
  hit() {
    blip(140, 0.12, 'sawtooth', 0.06);
  },
  hurt() {
    blip(110, 0.18, 'sawtooth', 0.07);
  },
  poof() {
    blip(700, 0.1, 'sine', 0.05);
    setTimeout(() => blip(980, 0.14, 'sine', 0.04), 50);
  },
  dawn() {
    blip(523, 0.16, 'sine', 0.05);
    setTimeout(() => blip(659, 0.16, 'sine', 0.05), 120);
    setTimeout(() => blip(784, 0.22, 'sine', 0.05), 240);
  },
  night() {
    blip(196, 0.3, 'sine', 0.05);
  },
};
