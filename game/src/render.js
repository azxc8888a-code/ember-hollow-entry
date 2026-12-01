// Canvas rendering for Ember Hollow: ground, nodes, structures, actors,
// night lighting, HUD and the title / pause / game-over screens.
// Pure drawing — all rules live in world.js.

import { BUILD_DEFS, CONFIG, RESOURCE_KINDS } from './config.js';
import { darkness, nearestNode } from './world.js';

const GRASS = ['#5d9c4a', '#64a352', '#57a047', '#6aab57', '#529b45'];
const RESOURCE_COLORS = {
  wood: '#b07a3f',
  stone: '#9aa1ad',
  berries: '#e56b8c',
  fiber: '#d9c46a',
};
const RESOURCE_LABELS = { wood: 'Wood', stone: 'Stone', berries: 'Berry', fiber: 'Fiber' };

export function cameraFor(state, canvas) {
  const p = state.player;
  const x = Math.max(0, Math.min(CONFIG.worldW - canvas.width, p.x - canvas.width / 2));
  const y = Math.max(0, Math.min(CONFIG.worldH - canvas.height, p.y - canvas.height / 2));
  return { x, y };
}

function drawGround(ctx, state, cam) {
  const t = CONFIG.tile;
  const x0 = Math.max(0, Math.floor(cam.x / t));
  const y0 = Math.max(0, Math.floor(cam.y / t));
  const x1 = Math.min(state.groundCols - 1, Math.ceil((cam.x + ctx.canvas.width) / t));
  const y1 = Math.min(state.groundRows - 1, Math.ceil((cam.y + ctx.canvas.height) / t));
  for (let gy = y0; gy <= y1; gy++) {
    for (let gx = x0; gx <= x1; gx++) {
      const v = state.ground[gy * state.groundCols + gx];
      ctx.fillStyle = GRASS[Math.floor(v * GRASS.length) % GRASS.length];
      ctx.fillRect(gx * t - cam.x, gy * t - cam.y, t + 1, t + 1);
    }
  }
  // Scattered grass tufts for texture (derived from the same grid values).
  ctx.strokeStyle = 'rgba(46,94,38,0.55)';
  ctx.lineWidth = 2;
  for (let gy = y0; gy <= y1; gy++) {
    for (let gx = x0; gx <= x1; gx++) {
      const v = state.ground[gy * state.groundCols + gx];
      if (v < 0.72) continue;
      const px = gx * t - cam.x + 8 + v * 14;
      const py = gy * t - cam.y + 20;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 3, py - 8);
      ctx.moveTo(px + 4, py);
      ctx.lineTo(px + 5, py - 9);
      ctx.stroke();
    }
  }
}

function drawNode(ctx, node, cam, time) {
  const x = node.x - cam.x;
  const y = node.y - cam.y;
  const s = node.scale;
  const sway = Math.sin(time * 1.3 + node.sway) * 1.6;

  // Soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10 * s, 16 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  if (node.type === 'tree') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x - 4 * s, y - 6 * s, 8 * s, 18 * s);
    ctx.fillStyle = '#2f7d32';
    ctx.beginPath();
    ctx.arc(x + sway, y - 22 * s, 19 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#43a047';
    ctx.beginPath();
    ctx.arc(x - 9 * s + sway, y - 14 * s, 13 * s, 0, Math.PI * 2);
    ctx.arc(x + 10 * s + sway, y - 15 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(x - 5 * s + sway, y - 27 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (node.type === 'rock') {
    ctx.fillStyle = '#8d949e';
    ctx.beginPath();
    ctx.moveTo(x - 15 * s, y + 8 * s);
    ctx.lineTo(x - 8 * s, y - 10 * s);
    ctx.lineTo(x + 4 * s, y - 14 * s);
    ctx.lineTo(x + 15 * s, y - 4 * s);
    ctx.lineTo(x + 12 * s, y + 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aeb6c0';
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, y - 10 * s);
    ctx.lineTo(x + 4 * s, y - 14 * s);
    ctx.lineTo(x + 6 * s, y - 2 * s);
    ctx.lineTo(x - 3 * s, y + 1 * s);
    ctx.closePath();
    ctx.fill();
  } else if (node.type === 'bush') {
    ctx.fillStyle = '#33691e';
    ctx.beginPath();
    ctx.arc(x, y - 4 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#558b2f';
    ctx.beginPath();
    ctx.arc(x - 8 * s, y - 8 * s, 9 * s, 0, Math.PI * 2);
    ctx.arc(x + 8 * s, y - 7 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e56b8c';
    const berries = [[-6, -8], [3, -12], [8, -3], [-2, -2], [5, -7]];
    for (const [bx, by] of berries) {
      ctx.beginPath();
      ctx.arc(x + bx * s, y + by * s, 2.6 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (node.type === 'plant') {
    ctx.strokeStyle = '#c9a83c';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 4 * s, y + 8 * s);
      ctx.quadraticCurveTo(
        x + i * 5 * s + sway,
        y - 4 * s,
        x + i * 7 * s + sway * 1.6,
        y - 14 * s - Math.abs(i) * -2,
      );
      ctx.stroke();
    }
    ctx.fillStyle = '#e8d27a';
    ctx.beginPath();
    ctx.arc(x + sway * 1.6, y - 15 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Damage pips when partly harvested
  if (node.hp < node.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 12, y - 34 * s, 24, 4);
    ctx.fillStyle = '#ffd54f';
    ctx.fillRect(x - 12, y - 34 * s, (24 * node.hp) / node.maxHp, 4);
  }
}

function drawFlame(ctx, x, y, scale, time, seed) {
  const f = 1 + Math.sin(time * 11 + seed) * 0.18 + Math.sin(time * 23 + seed * 2) * 0.1;
  ctx.fillStyle = '#ff8f2e';
  ctx.beginPath();
  ctx.moveTo(x - 7 * scale, y);
  ctx.quadraticCurveTo(x - 6 * scale, y - 12 * scale * f, x, y - 20 * scale * f);
  ctx.quadraticCurveTo(x + 6 * scale, y - 12 * scale * f, x + 7 * scale, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd54f';
  ctx.beginPath();
  ctx.moveTo(x - 4 * scale, y);
  ctx.quadraticCurveTo(x - 3 * scale, y - 7 * scale * f, x, y - 12 * scale * f);
  ctx.quadraticCurveTo(x + 3 * scale, y - 7 * scale * f, x + 4 * scale, y);
  ctx.closePath();
  ctx.fill();
}

function drawStructure(ctx, s, cam, time) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (s.kind === 'campfire') {
    // Stone ring
    ctx.fillStyle = '#8d949e';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 13, y + 4 + Math.sin(a) * 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs
    ctx.strokeStyle = '#6d4c2f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 5);
    ctx.lineTo(x + 9, y - 1);
    ctx.moveTo(x - 8, y - 2);
    ctx.lineTo(x + 10, y + 5);
    ctx.stroke();
    drawFlame(ctx, x, y + 2, 1, time, s.flicker);
  } else if (s.kind === 'wall') {
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(x - 17, y - 16, 34, 26);
    ctx.fillStyle = '#a06a3a';
    ctx.fillRect(x - 17, y - 16, 34, 6);
    ctx.fillRect(x - 17, y - 4, 34, 5);
    ctx.strokeStyle = '#5d3d22';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 17, y - 16, 34, 26);
    ctx.beginPath();
    ctx.moveTo(x - 17, y - 10);
    ctx.lineTo(x + 17, y - 10);
    ctx.moveTo(x - 17, y + 2);
    ctx.lineTo(x + 17, y + 2);
    ctx.stroke();
  } else if (s.kind === 'torch') {
    ctx.fillStyle = '#6d4c2f';
    ctx.fillRect(x - 3, y - 18, 6, 26);
    ctx.fillStyle = '#4a3320';
    ctx.fillRect(x - 5, y - 22, 10, 5);
    drawFlame(ctx, x, y - 20, 0.62, time, s.flicker);
  }
}

function drawMonster(ctx, m, cam, time) {
  const x = m.x - cam.x;
  const y = m.y - cam.y + Math.sin(m.wob) * 3;
  // Faint violet aura so shadows stay readable against the night overlay.
  const aura = ctx.createRadialGradient(x, y, 0, x, y, 30);
  aura.addColorStop(0, 'rgba(120,90,220,0.35)');
  aura.addColorStop(1, 'rgba(120,90,220,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fill();
  // Shadow body
  ctx.fillStyle = 'rgba(24,16,48,0.92)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 16, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(52,36,96,0.9)';
  ctx.beginPath();
  ctx.ellipse(x, y - 6, 12, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wispy tail
  ctx.fillStyle = 'rgba(24,16,48,0.6)';
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 16);
  ctx.quadraticCurveTo(x, y + 26 + Math.sin(m.wob * 1.4) * 3, x + 12, y + 16);
  ctx.closePath();
  ctx.fill();
  // Glowing eyes
  ctx.fillStyle = '#ff5d73';
  ctx.beginPath();
  ctx.arc(x - 5, y - 8, 2.4, 0, Math.PI * 2);
  ctx.arc(x + 5, y - 8, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // HP bar when hurt
  if (m.hp < m.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 14, y - 26, 28, 4);
    ctx.fillStyle = '#b39ddb';
    ctx.fillRect(x - 14, y - 26, (28 * Math.max(0, m.hp)) / m.maxHp, 4);
  }
}

function drawPlayer(ctx, state, cam) {
  const p = state.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y + (p.moving ? Math.abs(Math.sin(p.bob)) * -2 : 0);
  const f = p.facing;

  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#4a3b2c';
  const step = p.moving ? Math.sin(p.bob) * 4 : 0;
  ctx.fillRect(x - 7, y + 6, 5, 8 + step * 0.4);
  ctx.fillRect(x + 2, y + 6, 5, 8 - step * 0.4);

  // Body (tunic)
  ctx.fillStyle = p.hurtCd > 0 ? '#e57373' : '#c96f2e';
  ctx.beginPath();
  ctx.roundRect(x - 9, y - 8, 18, 16, 5);
  ctx.fill();

  // Head
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(x, y - 15, 8, 0, Math.PI * 2);
  ctx.fill();
  // Hair
  ctx.fillStyle = '#5d4037';
  ctx.beginPath();
  ctx.arc(x, y - 18, 8, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();

  // Axe arm — swings when attacking/gathering
  const swingAngle = p.swing > 0 ? -1.4 + (0.3 - p.swing) * 6 : -0.5;
  const hx = x + f * 10;
  const hy = y - 2;
  ctx.strokeStyle = '#f2c79b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + f * 7, y - 4);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(f * swingAngle);
  ctx.strokeStyle = '#6d4c2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(f * 12, -4);
  ctx.stroke();
  ctx.fillStyle = '#9aa1ad';
  ctx.beginPath();
  ctx.moveTo(f * 10, -9);
  ctx.lineTo(f * 17, -5);
  ctx.lineTo(f * 10, -1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawNightOverlay(ctx, state, cam) {
  const dark = darkness(state);
  if (dark <= 0.01) return;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  // Offscreen darkness layer with holes punched for lights.
  const layer = drawNightOverlay._layer || (drawNightOverlay._layer = document.createElement('canvas'));
  if (layer.width !== w || layer.height !== h) {
    layer.width = w;
    layer.height = h;
  }
  const lctx = layer.getContext('2d');
  lctx.clearRect(0, 0, w, h);
  lctx.fillStyle = `rgba(8,10,38,${0.82 * dark})`;
  lctx.fillRect(0, 0, w, h);
  lctx.globalCompositeOperation = 'destination-out';

  const punch = (wx, wy, radius, strength) => {
    const x = wx - cam.x;
    const y = wy - cam.y;
    const g = lctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, radius, 0, Math.PI * 2);
    lctx.fill();
  };

  // The player carries a faint lantern glow so the hero stays readable.
  punch(state.player.x, state.player.y, 130, 0.55);
  for (const s of state.structures) {
    if (s.kind === 'campfire') punch(s.x, s.y, CONFIG.campfireLight, 0.95);
    else if (s.kind === 'torch') punch(s.x, s.y, CONFIG.torchLight, 0.9);
  }
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(layer, 0, 0);

  // Warm tint inside firelight
  for (const s of state.structures) {
    if (s.kind !== 'campfire' && s.kind !== 'torch') continue;
    const radius = s.kind === 'campfire' ? CONFIG.campfireLight : CONFIG.torchLight;
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, 'rgba(255,170,60,0.20)');
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 4, w + 8, h + 20, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 8);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 52, y, w - 52, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 52, y, (w - 52) * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#ffffff';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y + 8);
  ctx.textAlign = 'left';
}

function drawInventory(ctx, state) {
  const w = ctx.canvas.width;
  const slotW = 86;
  const slotH = 52;
  const totalW = slotW * 4 + 12;
  const x0 = (w - totalW) / 2;
  const y0 = ctx.canvas.height - slotH - 14;
  RESOURCE_KINDS.forEach((kind, i) => {
    const x = x0 + i * (slotW + 4);
    ctx.fillStyle = 'rgba(12,16,12,0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y0, slotW, slotH, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Icon
    const ix = x + 20;
    const iy = y0 + 26;
    if (kind === 'wood') {
      ctx.fillStyle = RESOURCE_COLORS.wood;
      ctx.fillRect(ix - 10, iy - 5, 20, 10);
      ctx.fillStyle = '#8a5a33';
      ctx.fillRect(ix - 10, iy - 1, 20, 2);
    } else if (kind === 'stone') {
      ctx.fillStyle = RESOURCE_COLORS.stone;
      ctx.beginPath();
      ctx.moveTo(ix - 9, iy + 6);
      ctx.lineTo(ix - 4, iy - 7);
      ctx.lineTo(ix + 6, iy - 8);
      ctx.lineTo(ix + 10, iy + 2);
      ctx.lineTo(ix + 6, iy + 6);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'berries') {
      ctx.fillStyle = RESOURCE_COLORS.berries;
      ctx.beginPath();
      ctx.arc(ix - 5, iy + 2, 5, 0, Math.PI * 2);
      ctx.arc(ix + 5, iy + 3, 5, 0, Math.PI * 2);
      ctx.arc(ix, iy - 4, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = RESOURCE_COLORS.fiber;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ix - 7, iy + 7);
      ctx.quadraticCurveTo(ix, iy - 8, ix + 7, iy + 7);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(RESOURCE_LABELS[kind], x + 36, y0 + 22);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(String(state.inventory[kind]), x + 36, y0 + 42);
  });
}

function drawBuildMenu(ctx, state) {
  const x0 = 16;
  const y0 = 118;
  ctx.fillStyle = 'rgba(12,16,12,0.78)';
  ctx.beginPath();
  ctx.roundRect(x0 - 6, y0 - 22, 196, 108, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('BUILD (click to place)', x0, y0 - 6);
  BUILD_DEFS.forEach((def, i) => {
    const y = y0 + 14 + i * 24;
    const active = state.buildMode === def.id;
    if (active) {
      ctx.fillStyle = 'rgba(255,213,79,0.25)';
      ctx.fillRect(x0 - 2, y - 13, 188, 20);
    }
    ctx.fillStyle = active ? '#ffd54f' : '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`${def.key}  ${def.name}`, x0, y);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(def.hint, x0 + 184, y);
    ctx.textAlign = 'left';
  });
}

function drawHud(ctx, state) {
  const p = state.player;
  const w = ctx.canvas.width;

  drawBar(ctx, 16, 16, 230, 12, p.health / CONFIG.maxHealth, '#ef5350', '♥ HP', `${Math.ceil(p.health)}`);
  drawBar(ctx, 16, 52, 230, 12, p.hunger / CONFIG.maxHunger, '#ffb300', '🍗 Food', `${Math.ceil(p.hunger)}`);

  // Day + clock chip (top centre)
  const phaseText = state.timeOfDay < CONFIG.duskAt ? 'Day' : state.timeOfDay < CONFIG.nightAt ? 'Dusk' : state.timeOfDay < CONFIG.dawnAt ? 'Night' : 'Dawn';
  const clock = `Day ${state.day} · ${phaseText}`;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const tw = ctx.measureText(clock).width;
  ctx.fillStyle = 'rgba(12,16,12,0.78)';
  ctx.beginPath();
  ctx.roundRect((w - tw) / 2 - 14, 12, tw + 28, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(clock, w / 2, 33);
  ctx.textAlign = 'left';
  // Day progress strip
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect((w - tw) / 2 - 14, 44, tw + 28, 4);
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect((w - tw) / 2 - 14, 44, (tw + 28) * state.timeOfDay, 4);

  // Score chip (top right)
  const scoreText = `Survived ${state.daysSurvived} · Kills ${state.kills}`;
  ctx.font = 'bold 12px system-ui, sans-serif';
  const sw = ctx.measureText(scoreText).width;
  ctx.fillStyle = 'rgba(12,16,12,0.78)';
  ctx.beginPath();
  ctx.roundRect(w - sw - 40, 12, sw + 24, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(scoreText, w - sw - 28, 31);

  drawBuildMenu(ctx, state);
  drawInventory(ctx, state);

  // Controls line (bottom left)
  ctx.fillStyle = 'rgba(12,16,12,0.7)';
  ctx.beginPath();
  ctx.roundRect(12, ctx.canvas.height - 44, 330, 32, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('WASD move · E gather · Space/click attack · F eat', 20, ctx.canvas.height - 31);
  ctx.fillText('1/2/3 build · Esc pause', 20, ctx.canvas.height - 18);

  // Context prompt near the player
  const node = nearestNode(state, CONFIG.gatherRange);
  if (node && state.phase === 'playing') {
    const labels = { tree: 'chop wood', rock: 'mine stone', bush: 'pick berries', plant: 'cut fiber' };
    const text = `E — ${labels[node.type]}`;
    ctx.font = 'bold 13px system-ui, sans-serif';
    const pw = ctx.measureText(text).width;
    const px = state.player.x - drawHud._cam.x;
    const py = state.player.y - drawHud._cam.y - 44;
    ctx.fillStyle = 'rgba(12,16,12,0.8)';
    ctx.beginPath();
    ctx.roundRect(px - pw / 2 - 8, py - 16, pw + 16, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.textAlign = 'center';
    ctx.fillText(text, px, py);
    ctx.textAlign = 'left';
  }

  // Toast message
  if (state.messageT > 0 && state.message) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    const mw = ctx.measureText(state.message).width;
    ctx.fillStyle = 'rgba(12,16,12,0.82)';
    ctx.beginPath();
    ctx.roundRect((w - mw) / 2 - 14, 58, mw + 28, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fff7d6';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, w / 2, 79);
    ctx.textAlign = 'left';
  }
}

function drawBuildGhost(ctx, state, cam) {
  if (!state.buildMode) return;
  const x = state.buildX - cam.x;
  const y = state.buildY - cam.y;
  ctx.globalAlpha = 0.55;
  drawStructure(ctx, { kind: state.buildMode, x: state.buildX, y: state.buildY, flicker: 1 }, cam, state.time);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (state.buildMode === 'campfire') {
    ctx.strokeStyle = 'rgba(255,170,60,0.35)';
    ctx.beginPath();
    ctx.arc(x, y, CONFIG.campfireSafe, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawTitle(ctx, state) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = 'rgba(10,16,10,0.45)';
  ctx.fillRect(0, 0, w, h);

  const pw = 560;
  const ph = 330;
  const px = (w - pw) / 2;
  const py = (h - ph) / 2 - 20;
  ctx.fillStyle = 'rgba(16,24,16,0.92)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,213,79,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('EMBER HOLLOW', w / 2, py + 76);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Gather by day. Build by dusk. Survive the night.', w / 2, py + 106);

  ctx.fillStyle = '#ffffff';
  ctx.font = '14px system-ui, sans-serif';
  const lines = [
    'WASD / Arrows — move        E — gather wood, stone, berries, fiber',
    'Space / Click — attack        F — eat a berry (restores hunger)',
    '1 / 2 / 3 — build campfire, wall, torch (then click to place)',
    'Esc / P — pause',
    '',
    'Shadows hunt at night. Firelight keeps them back.',
    'How many dawns can you survive?',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, w / 2, py + 146 + i * 22);
  });

  const blink = 0.65 + Math.sin(state.time * 3) * 0.35;
  ctx.fillStyle = `rgba(255,213,79,${blink})`;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('▶  Click or press Enter to start', w / 2, py + ph - 26);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = 'rgba(8,10,8,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('PAUSED', w / 2, h / 2 - 10);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Esc / P — resume · R — restart', w / 2, h / 2 + 22);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, state, finalScore) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = 'rgba(20,6,6,0.62)';
  ctx.fillRect(0, 0, w, h);
  const pw = 480;
  const ph = 260;
  const px = (w - pw) / 2;
  const py = (h - ph) / 2;
  ctx.fillStyle = 'rgba(24,12,12,0.94)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(229,115,115,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ef9a9a';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('THE HOLLOW CLAIMS YOU', w / 2, py + 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Days survived: ${state.daysSurvived}`, w / 2, py + 106);
  ctx.fillText(`Shadows banished: ${state.kills}   ·   Resources gathered: ${state.gathered}`, w / 2, py + 132);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd54f';
  ctx.fillText(`Score: ${finalScore}`, w / 2, py + 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Press R or click to try again', w / 2, py + ph - 28);
  ctx.textAlign = 'left';
}

export function render(ctx, state, finalScore) {
  const cam = cameraFor(state, ctx.canvas);
  drawHud._cam = cam;

  drawGround(ctx, state, cam);

  // Structures under actors, nodes sorted so taller things overlap nicely.
  const drawables = [];
  for (const s of state.structures) drawables.push({ y: s.y, draw: () => drawStructure(ctx, s, cam, state.time) });
  for (const node of state.nodes) {
    if (!node.alive) continue;
    if (node.x < cam.x - 60 || node.x > cam.x + ctx.canvas.width + 60) continue;
    if (node.y < cam.y - 60 || node.y > cam.y + ctx.canvas.height + 60) continue;
    drawables.push({ y: node.y, draw: () => drawNode(ctx, node, cam, state.time) });
  }
  for (const m of state.monsters) drawables.push({ y: m.y, draw: () => drawMonster(ctx, m, cam, state.time) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state, cam) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Highlight ring on the node the player can gather right now.
  const target = state.phase === 'playing' ? nearestNode(state, CONFIG.gatherRange) : null;
  if (target) {
    ctx.strokeStyle = 'rgba(255,213,79,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(target.x - cam.x, target.y - cam.y, 20 + Math.sin(state.time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Particles
  for (const pt of state.particles) {
    ctx.globalAlpha = 1 - pt.t / pt.life;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - cam.x - 2, pt.y - cam.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;

  drawBuildGhost(ctx, state, cam);
  drawNightOverlay(ctx, state, cam);

  // Monster eyes glow through the dark so the threat reads at night.
  if (darkness(state) > 0.05) {
    for (const m of state.monsters) {
      const x = m.x - cam.x;
      const y = m.y - cam.y + Math.sin(m.wob) * 3;
      ctx.fillStyle = '#ff5d73';
      ctx.beginPath();
      ctx.arc(x - 5, y - 8, 2.6, 0, Math.PI * 2);
      ctx.arc(x + 5, y - 8, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,120,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(x, y + 2, 17, 19, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Floaters above the darkness so feedback stays readable at night.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = 1 - f.t / 1.1;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  if (state.phase === 'playing' || state.phase === 'paused') drawHud(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx);
  if (state.phase === 'over') drawGameOver(ctx, state, finalScore);
}
