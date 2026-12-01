// Ember Hollow — entry point. Wires input, world, render and sound together
// and runs the frame loop. Screenshot mode (?shot=...) freezes the clock
// after arranging a fixed scene, so captures are deterministic.

import { CONFIG } from './config.js';
import { createInput } from './input.js';
import { render, cameraFor } from './render.js';
import { applyShot, parseShotParams } from './shots.js';
import { initSound, sfx } from './sound.js';
import {
  attack,
  canAfford,
  createGame,
  eatBerry,
  gather,
  isNight,
  score,
  setMessage,
  tryBuild,
  updateGame,
} from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = CONFIG.viewW;
canvas.height = CONFIG.viewH;
const ctx = canvas.getContext('2d');

const shotInfo = parseShotParams(window.location.search);
const seed = shotInfo ? shotInfo.seed : (Math.random() * 1e9) | 0;

let state = createGame(seed);
if (shotInfo) applyShot(state, shotInfo.shot);

const input = createInput(canvas);
let soundStarted = false;
let prevNight = isNight(state);
let prevHealth = state.player.health;

function ensureSound() {
  if (!soundStarted) {
    soundStarted = true;
    initSound();
  }
}

function startGame() {
  ensureSound();
  if (state.phase === 'title') {
    state.phase = 'playing';
    setMessage(state, 'Gather wood, stone, berries and fiber (E)');
    announce('Day 1. Gather resources before nightfall.');
  } else if (state.phase === 'over') {
    restart();
  }
}

function restart() {
  const fresh = createGame((Math.random() * 1e9) | 0);
  fresh.phase = 'playing';
  state = fresh;
  prevNight = false;
  prevHealth = state.player.health;
  setMessage(state, 'A new dawn in the Hollow');
  announce('New game. Day 1.');
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function handleActions() {
  // Title / game-over transitions
  if (state.phase === 'title') {
    if (input.clicked || input.wasPressed('Enter')) startGame();
    return;
  }
  if (state.phase === 'over') {
    if (input.clicked || input.wasPressed('KeyR')) restart();
    return;
  }
  if (state.phase === 'paused') {
    if (input.wasPressed('Escape') || input.wasPressed('KeyP')) state.phase = 'playing';
    if (input.wasPressed('KeyR')) restart();
    return;
  }
  if (state.phase !== 'playing') return;

  if (input.wasPressed('Escape') || input.wasPressed('KeyP')) {
    state.phase = 'paused';
    return;
  }

  // Build mode selection
  if (input.wasPressed('Digit1')) state.buildMode = state.buildMode === 'campfire' ? null : 'campfire';
  if (input.wasPressed('Digit2')) state.buildMode = state.buildMode === 'wall' ? null : 'wall';
  if (input.wasPressed('Digit3')) state.buildMode = state.buildMode === 'torch' ? null : 'torch';
  if (input.wasPressed('KeyQ')) state.buildMode = null;

  if (input.clicked) {
    ensureSound();
    if (state.buildMode) {
      if (canAfford(state, state.buildMode)) {
        if (tryBuild(state, state.buildMode, state.buildX, state.buildY)) sfx.build();
      } else {
        setMessage(state, `Not enough resources for ${state.buildMode}`);
      }
    } else {
      const before = state.kills;
      attack(state);
      sfx.swing();
      if (state.kills > before) sfx.poof();
    }
  }

  if (input.wasPressed('KeyE')) {
    ensureSound();
    if (gather(state)) sfx.gather();
  }
  if (input.wasPressed('Space')) {
    ensureSound();
    attack(state);
    sfx.swing();
  }
  if (input.wasPressed('KeyF')) {
    ensureSound();
    if (eatBerry(state)) sfx.eat();
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Mouse in world coordinates (for the build ghost).
  const cam = cameraFor(state, canvas);
  input.mouseWorldX = cam.x + input.mouseX;
  input.mouseWorldY = cam.y + input.mouseY;

  handleActions();

  if (!state.shotMode) {
    updateGame(state, dt, input);
  } else {
    // Frozen tableau: keep flames/sway alive without moving the clock.
    state.time += dt;
  }

  // Sound cues on transitions
  const night = isNight(state);
  if (night && !prevNight) sfx.night();
  if (!night && prevNight && state.phase === 'playing') sfx.dawn();
  prevNight = night;
  if (state.player.health < prevHealth - 0.5 && state.phase === 'playing') sfx.hurt();
  prevHealth = state.player.health;

  render(ctx, state, score(state));
  input.endFrame();
}
requestAnimationFrame(frame);
