// World generation and game state for Ember Hollow.
// createGame(seed) builds the whole state object; updateGame advances it.
// Rendering lives in render.js — this file has no DOM access so it can be
// sanity-checked in Node.

import { CONFIG, RESOURCE_KINDS } from './config.js';
import { clamp, dist, makeRng, pick, rngInt, rngRange } from './random.js';

export const NODE_TYPES = {
  tree: { resource: 'wood', hp: 3, radius: 15, label: 'Tree' },
  rock: { resource: 'stone', hp: 3, radius: 14, label: 'Rock' },
  bush: { resource: 'berries', hp: 2, radius: 13, label: 'Berry bush' },
  plant: { resource: 'fiber', hp: 2, radius: 11, label: 'Fiber plant' },
};

export function createGame(seed) {
  const rng = makeRng(seed);
  const W = CONFIG.worldW;
  const H = CONFIG.worldH;

  // Ground variation: a grid of grass tints, precomputed from the seed.
  const cols = Math.ceil(W / CONFIG.tile);
  const rows = Math.ceil(H / CONFIG.tile);
  const ground = new Float32Array(cols * rows);
  for (let i = 0; i < ground.length; i++) ground[i] = rng();

  // Scatter resource nodes, keeping a small clearing around the spawn point.
  const spawn = { x: W / 2, y: H / 2 };
  const nodes = [];
  const plan = [
    ['tree', 130],
    ['rock', 70],
    ['bush', 60],
    ['plant', 80],
  ];
  let id = 0;
  for (const [type, count] of plan) {
    for (let n = 0; n < count; n++) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 12; tries++) {
        x = rngRange(rng, 60, W - 60);
        y = rngRange(rng, 60, H - 60);
        if (dist(x, y, spawn.x, spawn.y) > 130) break;
      }
      nodes.push({
        id: id++,
        type,
        x,
        y,
        hp: NODE_TYPES[type].hp,
        maxHp: NODE_TYPES[type].hp,
        alive: true,
        regrow: 0,
        sway: rngRange(rng, 0, Math.PI * 2),
        scale: rngRange(rng, 0.85, 1.2),
        variant: rngInt(rng, 0, 2),
      });
    }
  }

  // A few hand-placed nodes near spawn so the first minute always has
  // something to gather (also makes screenshots read well).
  const near = [
    ['tree', -120, -70],
    ['tree', 150, -90],
    ['rock', 110, 80],
    ['bush', -100, 90],
    ['plant', 60, -140],
    ['plant', -160, 10],
    ['rock', -60, -150],
    ['bush', 170, 30],
  ];
  for (const [type, dx, dy] of near) {
    nodes.push({
      id: id++,
      type,
      x: spawn.x + dx,
      y: spawn.y + dy,
      hp: NODE_TYPES[type].hp,
      maxHp: NODE_TYPES[type].hp,
      alive: true,
      regrow: 0,
      sway: rngRange(rng, 0, Math.PI * 2),
      scale: 1,
      variant: 0,
    });
  }

  return {
    seed,
    rng,
    phase: 'title', // 'title' | 'playing' | 'paused' | 'over'
    time: 0,
    timeOfDay: 0.12, // morning
    day: 1,
    daysSurvived: 0,
    wasNight: false,
    ground,
    groundCols: cols,
    groundRows: rows,
    nodes,
    structures: [], // {id, kind, x, y, hp}
    monsters: [], // {id, x, y, hp, hitCd, wob}
    particles: [],
    floaters: [], // floating text {x, y, text, t, color}
    player: {
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      facing: 1, // 1 right, -1 left
      health: CONFIG.maxHealth,
      hunger: CONFIG.maxHunger,
      attackCd: 0,
      gatherCd: 0,
      hurtCd: 0,
      swing: 0, // attack animation timer
      bob: 0, // walk bob phase
      moving: false,
    },
    inventory: { wood: 0, stone: 0, berries: 0, fiber: 0 },
    buildMode: null, // 'campfire' | 'wall' | 'torch' | null
    buildX: spawn.x,
    buildY: spawn.y,
    kills: 0,
    gathered: 0,
    spawnTimer: 0,
    message: '',
    messageT: 0,
    nextId: 10000,
    shotMode: null,
  };
}

export function isNight(state) {
  return state.timeOfDay >= CONFIG.nightAt && state.timeOfDay < CONFIG.dawnAt;
}

export function darkness(state) {
  // 0 = full day, 1 = full night. Smooth ramps at dusk and dawn.
  const t = state.timeOfDay;
  if (t < CONFIG.duskAt) return 0;
  if (t < CONFIG.nightAt) return (t - CONFIG.duskAt) / (CONFIG.nightAt - CONFIG.duskAt);
  if (t < CONFIG.dawnAt) return 1;
  return 1 - (t - CONFIG.dawnAt) / (1 - CONFIG.dawnAt);
}

export function nearestNode(state, maxDist) {
  const p = state.player;
  let best = null;
  let bestD = maxDist;
  for (const node of state.nodes) {
    if (!node.alive) continue;
    const d = dist(p.x, p.y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

export function canAfford(state, kind) {
  const cost = CONFIG.costs[kind];
  if (!cost) return false;
  return RESOURCE_KINDS.every((k) => (cost[k] || 0) <= state.inventory[k]);
}

export function payCost(state, kind) {
  const cost = CONFIG.costs[kind];
  for (const k of RESOURCE_KINDS) {
    if (cost[k]) state.inventory[k] -= cost[k];
  }
}

export function setMessage(state, text) {
  state.message = text;
  state.messageT = 3.2;
}

export function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, t: 0, color: color || '#fff7d6' });
  if (state.floaters.length > 24) state.floaters.shift();
}

export function addParticles(state, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const sp = rngRange(state.rng, 20, 90);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      t: 0,
      life: rngRange(state.rng, 0.3, 0.7),
      color,
    });
  }
  if (state.particles.length > 300) state.particles.splice(0, state.particles.length - 300);
}

export function gather(state) {
  const p = state.player;
  if (p.gatherCd > 0) return null;
  const node = nearestNode(state, CONFIG.gatherRange);
  if (!node) return null;
  p.gatherCd = CONFIG.gatherCooldown;
  p.swing = 0.25;
  p.facing = node.x >= p.x ? 1 : -1;
  node.hp -= 1;
  const resource = NODE_TYPES[node.type].resource;
  state.inventory[resource] += 1;
  state.gathered += 1;
  addFloater(state, node.x, node.y - 22, `+1 ${resource}`);
  const colors = { tree: '#7ac74f', rock: '#b8bcc4', bush: '#e56b8c', plant: '#d9c46a' };
  addParticles(state, node.x, node.y - 8, colors[node.type], 5);
  if (node.hp <= 0) {
    node.alive = false;
    node.regrow = 55; // seconds until it comes back
    addParticles(state, node.x, node.y, colors[node.type], 10);
  }
  return resource;
}

export function eatBerry(state) {
  const p = state.player;
  if (state.inventory.berries <= 0) {
    setMessage(state, 'No berries — gather from a bush (E)');
    return false;
  }
  if (p.hunger >= CONFIG.maxHunger - 1) {
    setMessage(state, 'You are full');
    return false;
  }
  state.inventory.berries -= 1;
  p.hunger = clamp(p.hunger + CONFIG.eatHunger, 0, CONFIG.maxHunger);
  p.health = clamp(p.health + CONFIG.eatHealth, 0, CONFIG.maxHealth);
  addFloater(state, p.x, p.y - 28, 'yum!', '#ffd9e8');
  return true;
}

export function tryBuild(state, kind, x, y) {
  if (!canAfford(state, kind)) {
    setMessage(state, `Not enough resources for ${kind}`);
    return false;
  }
  // Keep builds inside the world and not on top of each other.
  x = clamp(x, 30, CONFIG.worldW - 30);
  y = clamp(y, 30, CONFIG.worldH - 30);
  for (const s of state.structures) {
    if (dist(x, y, s.x, s.y) < 34) {
      setMessage(state, 'Too close to another build');
      return false;
    }
  }
  payCost(state, kind);
  state.structures.push({
    id: state.nextId++,
    kind,
    x,
    y,
    hp: kind === 'wall' ? 120 : 9999,
    flicker: state.rng() * 10,
  });
  addParticles(state, x, y, '#ffcf7d', 8);
  setMessage(state, `${kind} built`);
  return true;
}

export function attack(state) {
  const p = state.player;
  if (p.attackCd > 0) return 0;
  p.attackCd = CONFIG.attackCooldown;
  p.swing = 0.3;
  let hits = 0;
  for (const m of state.monsters) {
    if (dist(p.x, p.y, m.x, m.y) <= CONFIG.attackRange + 14) {
      m.hp -= CONFIG.attackDamage;
      // Knockback away from the player.
      const dx = m.x - p.x;
      const dy = m.y - p.y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      m.x += (dx / len) * 16;
      m.y += (dy / len) * 16;
      addParticles(state, m.x, m.y - 10, '#c9a7ff', 6);
      hits++;
    }
  }
  // Swinging also chops/harvests, so one button works for both.
  if (hits === 0) gather(state);
  return hits;
}

function spawnMonster(state) {
  const p = state.player;
  const angle = state.rng() * Math.PI * 2;
  const r = rngRange(state.rng, 520, 640);
  const x = clamp(p.x + Math.cos(angle) * r, 30, CONFIG.worldW - 30);
  const y = clamp(p.y + Math.sin(angle) * r, 30, CONFIG.worldH - 30);
  state.monsters.push({
    id: state.nextId++,
    x,
    y,
    hp: CONFIG.monsterHp,
    maxHp: CONFIG.monsterHp,
    hitCd: 0,
    wob: state.rng() * 10,
    speedJitter: rngRange(state.rng, 0.85, 1.15),
  });
}

function fireLightAt(state, x, y) {
  // Strongest light influence at a point (0..1), from fires and torches.
  let best = 0;
  for (const s of state.structures) {
    let radius = 0;
    if (s.kind === 'campfire') radius = CONFIG.campfireLight;
    else if (s.kind === 'torch') radius = CONFIG.torchLight;
    else continue;
    const d = dist(x, y, s.x, s.y);
    if (d < radius) best = Math.max(best, 1 - d / radius);
  }
  return best;
}

export function updateGame(state, dt, input) {
  if (state.phase !== 'playing') return;
  const p = state.player;
  state.time += dt;

  // Clock
  const prevDay = Math.floor(state.time / CONFIG.dayLength);
  state.timeOfDay = (state.time / CONFIG.dayLength) % 1;
  state.day = prevDay + 1;
  const night = isNight(state);
  if (night && !state.wasNight) setMessage(state, 'Night falls — stay near the fire!');
  if (!night && state.wasNight) {
    state.daysSurvived += 1;
    setMessage(state, `Dawn of day ${state.day}. You survived!`);
    state.monsters.length = 0; // shadows melt at dawn
  }
  state.wasNight = night;

  // Movement
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.sqrt(mx * mx + my * my);
  p.moving = len > 0;
  if (p.moving) {
    mx /= len;
    my /= len;
    p.x += mx * CONFIG.playerSpeed * dt;
    p.y += my * CONFIG.playerSpeed * dt;
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
    p.bob += dt * 10;
  }
  p.x = clamp(p.x, CONFIG.playerRadius, CONFIG.worldW - CONFIG.playerRadius);
  p.y = clamp(p.y, CONFIG.playerRadius, CONFIG.worldH - CONFIG.playerRadius);

  // Walls block the player (simple circle push-out).
  for (const s of state.structures) {
    if (s.kind !== 'wall') continue;
    const d = dist(p.x, p.y, s.x, s.y);
    const minD = CONFIG.playerRadius + 16;
    if (d > 0 && d < minD) {
      p.x += ((p.x - s.x) / d) * (minD - d);
      p.y += ((p.y - s.y) / d) * (minD - d);
    }
  }

  // Build ghost follows the mouse (world coords supplied by main.js).
  state.buildX = input.mouseWorldX ?? p.x;
  state.buildY = input.mouseWorldY ?? p.y;

  // Survival stats
  p.hunger = clamp(p.hunger - CONFIG.hungerPerSecond * dt, 0, CONFIG.maxHunger);
  if (p.hunger <= 0) {
    p.health -= CONFIG.starveDps * dt;
  }
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.gatherCd = Math.max(0, p.gatherCd - dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  p.swing = Math.max(0, p.swing - dt);

  // Nodes regrow
  for (const node of state.nodes) {
    if (!node.alive) {
      node.regrow -= dt;
      if (node.regrow <= 0) {
        node.alive = true;
        node.hp = node.maxHp;
      }
    }
  }

  // Monsters
  if (night) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.monsters.length < CONFIG.maxMonsters) {
      spawnMonster(state);
      state.spawnTimer = CONFIG.monsterSpawnInterval;
    }
  }
  for (let i = state.monsters.length - 1; i >= 0; i--) {
    const m = state.monsters[i];
    m.wob += dt * 4;
    m.hitCd = Math.max(0, m.hitCd - dt);
    if (m.hp <= 0) {
      state.kills += 1;
      addFloater(state, m.x, m.y - 24, 'poof!', '#c9a7ff');
      addParticles(state, m.x, m.y, '#8f7bd8', 12);
      state.monsters.splice(i, 1);
      continue;
    }
    const dx = p.x - m.x;
    const dy = p.y - m.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    // Firelight slows and repels shadows.
    const light = fireLightAt(state, m.x, m.y);
    const speed = CONFIG.monsterSpeed * m.speedJitter * (1 - light * 0.85);
    let vx = (dx / d) * speed;
    let vy = (dy / d) * speed;
    if (light > 0.45) {
      vx -= (dx / d) * 26;
      vy -= (dy / d) * 26;
    }
    // Walls block monsters too.
    let nx = m.x + vx * dt;
    let ny = m.y + vy * dt;
    for (const s of state.structures) {
      if (s.kind !== 'wall') continue;
      const wd = dist(nx, ny, s.x, s.y);
      if (wd < 30 && wd > 0) {
        nx = s.x + ((nx - s.x) / wd) * 30;
        ny = s.y + ((ny - s.y) / wd) * 30;
      }
    }
    m.x = clamp(nx, 16, CONFIG.worldW - 16);
    m.y = clamp(ny, 16, CONFIG.worldH - 16);
    if (d < CONFIG.playerRadius + 16 && m.hitCd <= 0) {
      m.hitCd = CONFIG.monsterHitCooldown;
      p.health -= CONFIG.monsterDamage;
      p.hurtCd = 0.35;
      addFloater(state, p.x, p.y - 30, `-${CONFIG.monsterDamage}`, '#ff9d9d');
    }
  }

  // Particles & floaters
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 120 * dt;
    if (pt.t > pt.life) state.particles.splice(i, 1);
  }
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    const f = state.floaters[i];
    f.t += dt;
    f.y -= 22 * dt;
    if (f.t > 1.1) state.floaters.splice(i, 1);
  }
  if (state.messageT > 0) state.messageT -= dt;

  // Death
  if (p.health <= 0) {
    p.health = 0;
    state.phase = 'over';
  }
}

export function score(state) {
  return state.daysSurvived * 100 + state.kills * 25 + state.gathered * 2;
}

export { pick };
