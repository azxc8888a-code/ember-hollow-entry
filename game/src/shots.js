// Deterministic screenshot scenes: ?shot=day|build|night|title&seed=7
// Each scene arranges the seeded world into a fixed, readable tableau and
// freezes it (phase stays 'playing' but main.js stops the clock in shot
// mode), so headless Chrome captures the same frame every time.

import { CONFIG } from './config.js';
import { setMessage } from './world.js';

export function parseShotParams(search) {
  const params = new URLSearchParams(search || '');
  const shot = params.get('shot');
  const seedRaw = params.get('seed');
  const seed = seedRaw === null ? 7 : Number(seedRaw);
  if (!['day', 'build', 'night', 'title'].includes(shot)) return null;
  return { shot, seed: Number.isFinite(seed) ? seed : 7 };
}

function placePlayer(state, x, y) {
  state.player.x = x;
  state.player.y = y;
}

function addStructure(state, kind, x, y) {
  state.structures.push({
    id: state.nextId++,
    kind,
    x,
    y,
    hp: kind === 'wall' ? 120 : 9999,
    flicker: 3.7,
  });
}

function addMonster(state, x, y) {
  state.monsters.push({
    id: state.nextId++,
    x,
    y,
    hp: CONFIG.monsterHp,
    maxHp: CONFIG.monsterHp,
    hitCd: 0,
    wob: 2.1,
    speedJitter: 1,
  });
}

export function applyShot(state, shot) {
  state.shotMode = shot;
  const cx = CONFIG.worldW / 2;
  const cy = CONFIG.worldH / 2;
  const p = state.player;

  if (shot === 'title') {
    state.phase = 'title';
    state.timeOfDay = 0.22;
    state.time = CONFIG.dayLength * 0.22;
    placePlayer(state, cx, cy);
    // A welcoming camp behind the title panel.
    addStructure(state, 'campfire', cx + 130, cy + 60);
    addStructure(state, 'torch', cx - 150, cy - 40);
    addStructure(state, 'wall', cx + 40, cy + 150);
    p.health = 100;
    p.hunger = 92;
    return state;
  }

  state.phase = 'playing';

  if (shot === 'day') {
    state.timeOfDay = 0.18;
    state.time = CONFIG.dayLength * 0.18;
    state.day = 1;
    placePlayer(state, cx - 40, cy + 10);
    p.facing = 1;
    p.health = 96;
    p.hunger = 74;
    state.inventory = { wood: 5, stone: 2, berries: 3, fiber: 4 };
    state.gathered = 14;
    setMessage(state, 'Gather wood, stone, berries and fiber (E)');
    return state;
  }

  if (shot === 'build') {
    state.timeOfDay = 0.42; // late afternoon, warm light
    state.time = CONFIG.dayLength * 0.42;
    state.day = 1;
    placePlayer(state, cx - 60, cy + 30);
    p.facing = 1;
    p.health = 100;
    p.hunger = 68;
    state.inventory = { wood: 6, stone: 3, berries: 2, fiber: 5 };
    state.gathered = 21;
    // A small camp: fire in the middle, walls on two sides, torches at corners.
    addStructure(state, 'campfire', cx + 70, cy + 10);
    addStructure(state, 'wall', cx + 150, cy + 10);
    addStructure(state, 'wall', cx + 70, cy + 95);
    addStructure(state, 'torch', cx - 10, cy - 60);
    addStructure(state, 'torch', cx + 150, cy - 70);
    setMessage(state, 'Camp built — fire keeps the shadows back');
    return state;
  }

  if (shot === 'night') {
    state.timeOfDay = 0.78; // deep night
    state.time = CONFIG.dayLength * 0.78;
    state.day = 1;
    state.wasNight = true;
    placePlayer(state, cx - 20, cy + 20);
    p.facing = 1;
    p.health = 82;
    p.hunger = 55;
    state.inventory = { wood: 2, stone: 1, berries: 1, fiber: 2 };
    state.gathered = 26;
    state.kills = 1;
    addStructure(state, 'campfire', cx + 90, cy + 30);
    addStructure(state, 'torch', cx - 110, cy - 50);
    addStructure(state, 'wall', cx + 170, cy + 110);
    // Shadows closing in from the dark, held at the edge of the firelight.
    addMonster(state, cx + 300, cy - 60);
    addMonster(state, cx - 280, cy + 130);
    addMonster(state, cx + 140, cy - 220);
    addMonster(state, cx - 200, cy - 180);
    setMessage(state, 'Night — stay in the firelight!');
    return state;
  }

  return state;
}
