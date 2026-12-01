// Ember Hollow — shared tuning constants.
// A single plain object so every module agrees on sizes, speeds and costs.

export const CONFIG = {
  // World
  worldW: 2600,
  worldH: 2600,
  tile: 32,

  // Player
  playerSpeed: 210, // px per second
  playerRadius: 13,
  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 0.55, // full bar lasts ~3 minutes
  starveDps: 2.2, // health lost per second while hunger is empty
  eatHunger: 32, // hunger restored per berry eaten
  eatHealth: 6, // small health restored per berry eaten

  // Day / night cycle (seconds for a full day)
  dayLength: 240,
  // timeOfDay is 0..1; 0 = dawn, 0.5 = dusk, 1 = next dawn.
  duskAt: 0.5,
  nightAt: 0.62,
  dawnAt: 0.97,

  // Gathering
  gatherRange: 46,
  gatherCooldown: 0.35,

  // Combat
  attackRange: 52,
  attackCooldown: 0.4,
  attackDamage: 34,
  monsterHp: 70,
  monsterSpeed: 78,
  monsterDamage: 9,
  monsterHitCooldown: 0.8,
  monsterSpawnInterval: 4.5,
  maxMonsters: 9,

  // Light radii (px)
  campfireLight: 190,
  campfireSafe: 150, // monsters slow/stop inside this radius
  torchLight: 120,

  // Build costs
  costs: {
    campfire: { wood: 3, stone: 2 },
    wall: { wood: 2 },
    torch: { wood: 1, fiber: 2 },
  },

  // Camera
  viewW: 1280,
  viewH: 720,
};

export const RESOURCE_KINDS = ['wood', 'stone', 'berries', 'fiber'];

export const BUILD_DEFS = [
  { id: 'campfire', key: '1', name: 'Campfire', hint: '3 wood · 2 stone' },
  { id: 'wall', key: '2', name: 'Wood Wall', hint: '2 wood' },
  { id: 'torch', key: '3', name: 'Torch Post', hint: '1 wood · 2 fiber' },
];
