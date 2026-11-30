// All drawing: the world, the character, wolves, structures, and the HUD.
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { daylight, isNight, nearestCampfire } from './world.js';
import { RECIPES, recipeCanMake, recipeMissingText } from './craft.js';
import { hash2 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const TILE = 80;

function groundColor(x, y, seed) {
  const h = hash2(x, y, seed);
  if (h < 0.12) return '#5d8a4c';
  if (h < 0.2) return '#639050';
  return '#5f8d4e';
}

export function drawWorld(ctx, world, camera, animTime) {
  const { x: camX, y: camY } = camera;
  // Ground tiles.
  const x0 = Math.max(0, Math.floor(camX / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE));
  const x1 = Math.min(30, Math.ceil((camX + VIEW_WIDTH) / TILE));
  const y1 = Math.min(20, Math.ceil((camY + VIEW_HEIGHT) / TILE));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      ctx.fillStyle = groundColor(tx, ty, world.seed);
      ctx.fillRect(tx * TILE - camX, ty * TILE - camY, TILE, TILE);
    }
  }
  // Pond.
  const pond = world.pond;
  ctx.fillStyle = '#3f7d9e';
  ctx.beginPath();
  ctx.ellipse(pond.x - camX, pond.y - camY, pond.radius, pond.radius * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.ellipse(pond.x - camX - 30, pond.y - camY - 18, 60, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Structures (under the player).
  for (const s of world.structures) drawStructure(ctx, s, camX, camY, animTime);
  // Resources.
  for (const r of world.resources) drawResource(ctx, r, camX, camY, animTime, world);
  // Wolves.
  for (const w of world.wolves) drawWolf(ctx, w, camX, camY, animTime);
  // Player.
  drawPlayer(ctx, world, camX, camY);
  // Floating pickup text.
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px sans-serif';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.4);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - camX, f.y - camY - f.age * 30);
  }
  ctx.globalAlpha = 1;
  // Rain.
  if (world.raining) {
    ctx.strokeStyle = 'rgba(180,200,220,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 60; i += 1) {
      const rx = ((i * 173 + animTime * 400) % (VIEW_WIDTH + 40)) - 20;
      const ry = (i * 97 + animTime * 900) % (VIEW_HEIGHT + 40);
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
    }
    ctx.stroke();
  }
  // Night darkness with warm pools around fires.
  const light = daylight(world);
  if (light < 0.95) {
    ctx.fillStyle = `rgba(8,10,34,${(0.95 - light) * 0.62})`;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    for (const s of world.structures) {
      if (s.type !== 'campfire') continue;
      const glow = ctx.createRadialGradient(s.x - camX, s.y - camY, 10, s.x - camX, s.y - camY, 200);
      glow.addColorStop(0, 'rgba(255,170,60,0.55)');
      glow.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(s.x - camX - 200, s.y - camY - 200, 400, 400);
    }
    if (world.inventory.torch > 0) {
      const p = world.player;
      const glow = ctx.createRadialGradient(p.x - camX, p.y - camY, 10, p.x - camX, p.y - camY, 130);
      glow.addColorStop(0, 'rgba(255,190,90,0.4)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(p.x - camX - 130, p.y - camY - 130, 260, 260);
    }
    // Threats must still read at night: glowing eyes above the darkness.
    for (const w of world.wolves) {
      const ex = w.x - camX + 25;
      const ey = w.y - camY - 10;
      ctx.save();
      ctx.shadowColor = '#ff5252';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#ff5252';
      ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex - 6, ey + 2, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(207,216,220,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(w.x - camX, w.y - camY, 26, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawStructure(ctx, s, camX, camY, animTime) {
  const x = s.x - camX;
  const y = s.y - camY;
  if (s.type === 'campfire') {
    ctx.fillStyle = '#8d6e63';
    ctx.beginPath();
    ctx.arc(x - 18, y + 8, 7, 0, Math.PI * 2);
    ctx.arc(x + 18, y + 8, 7, 0, Math.PI * 2);
    ctx.arc(x, y + 14, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(x - 14, y + 2, 28, 6);
    const flick = Math.sin(animTime * 9 + s.x) * 3;
    ctx.fillStyle = '#ff7043';
    ctx.beginPath();
    ctx.moveTo(x, y - 26 - flick);
    ctx.quadraticCurveTo(x + 12, y - 8, x, y + 4);
    ctx.quadraticCurveTo(x - 12, y - 8, x, y - 26 - flick);
    ctx.fill();
    ctx.fillStyle = '#ffca28';
    ctx.beginPath();
    ctx.moveTo(x, y - 14 - flick);
    ctx.quadraticCurveTo(x + 6, y - 4, x, y + 4);
    ctx.quadraticCurveTo(x - 6, y - 4, x, y - 14 - flick);
    ctx.fill();
  } else if (s.type === 'shelter') {
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(x - 34, y - 30, 68, 12);
    ctx.fillStyle = '#a1887f';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(x - 34 + i * 18, y - 30, 4, 46);
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(x - 34, y + 12, 68, 6);
  }
}

function drawResource(ctx, r, camX, camY, animTime, world) {
  const x = r.x - camX;
  const y = r.y - camY;
  const sway = Math.sin(animTime * 1.5 + r.sway) * 2;
  if (r.kind === 'tree') {
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(x - 5, y - 10, 10, 34);
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath();
    ctx.arc(x + sway, y - 28, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#43a047';
    ctx.beginPath();
    ctx.arc(x + sway - 8, y - 36, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (r.kind === 'rock') {
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath();
    ctx.moveTo(x - 20, y + 12);
    ctx.lineTo(x - 12, y - 14);
    ctx.lineTo(x + 10, y - 18);
    ctx.lineTo(x + 22, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 14);
    ctx.lineTo(x + 10, y - 18);
    ctx.lineTo(x + 4, y - 2);
    ctx.closePath();
    ctx.fill();
  } else if (r.kind === 'bush') {
    ctx.fillStyle = '#33691e';
    ctx.beginPath();
    ctx.arc(x - 10, y, 14, 0, Math.PI * 2);
    ctx.arc(x + 10, y, 14, 0, Math.PI * 2);
    ctx.arc(x, y - 10, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e53935';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(x - 12 + i * 6, y - 6 + ((i * 7) % 10), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#558b2f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 8); ctx.lineTo(x - 10, y - 8);
    ctx.moveTo(x, y + 8); ctx.lineTo(x, y - 12);
    ctx.moveTo(x + 8, y + 8); ctx.lineTo(x + 10, y - 8);
    ctx.stroke();
  }
  // Gather progress ring over the target.
  if (world.gatherTarget === r && world.gatherProgress > 0) {
    ctx.strokeStyle = '#ffe082';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y - 34, 18, -Math.PI / 2, -Math.PI / 2 + world.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawWolf(ctx, w, camX, camY, animTime) {
  const x = w.x - camX;
  const y = w.y - camY;
  const bob = Math.sin(animTime * 8 + w.x) * 2;
  ctx.fillStyle = '#546e7a';
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 26, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 22, y - 8 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#546e7a';
  ctx.beginPath();
  ctx.moveTo(x + 16, y - 16 + bob); ctx.lineTo(x + 20, y - 28 + bob); ctx.lineTo(x + 24, y - 16 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5252';
  ctx.beginPath();
  ctx.arc(x + 25, y - 10 + bob, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Health bar.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x - 20, y - 34 + bob, 40, 5);
  ctx.fillStyle = '#ef5350';
  ctx.fillRect(x - 20, y - 34 + bob, 40 * Math.max(0, w.health / 40), 5);
}

function drawPlayer(ctx, world, camX, camY) {
  const p = world.player;
  const x = p.x - camX;
  const y = p.y - camY;
  const bob = Math.abs(Math.sin(p.swing)) * 2;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 20, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak (green hood, the survivor of Embervale).
  ctx.fillStyle = '#2e7d32';
  ctx.beginPath();
  ctx.moveTo(x, y - 26 - bob);
  ctx.quadraticCurveTo(x + 16, y - 10, x + 12, y + 18);
  ctx.lineTo(x - 12, y + 18);
  ctx.quadraticCurveTo(x - 16, y - 10, x, y - 26 - bob);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#1b5e20';
  ctx.beginPath();
  ctx.arc(x, y - 22 - bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffccbc';
  ctx.beginPath();
  ctx.arc(x + p.faceX * 3, y - 20 - bob, 7, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand, when owned.
  if (world.inventory.spear > 0) {
    const angle = -0.6 + Math.sin(p.swing * 0.4) * 0.1;
    ctx.save();
    ctx.translate(x + 14, y - 4 - bob);
    ctx.rotate(angle);
    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, -26); ctx.stroke();
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath(); ctx.moveTo(-4, -26); ctx.lineTo(0, -36); ctx.lineTo(4, -26); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Torch glow in hand.
  if (world.inventory.torch > 0) {
    ctx.fillStyle = '#ffca28';
    ctx.beginPath();
    ctx.arc(x - 16, y - 12 - bob, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A small drawn icon for one inventory item, centred at (x, y). */
function drawItemIcon(ctx, item, x, y) {
  if (item === 'wood') {
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(x - 11, y - 5, 22, 10);
    ctx.fillStyle = '#a1887f';
    ctx.beginPath(); ctx.arc(x - 11, y, 5, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'stone') {
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 7); ctx.lineTo(x - 5, y - 8); ctx.lineTo(x + 6, y - 9); ctx.lineTo(x + 11, y + 7);
    ctx.closePath(); ctx.fill();
  } else if (item === 'berry') {
    ctx.fillStyle = '#e53935';
    for (const [dx, dy] of [[-6, 2], [5, 3], [0, -6]]) {
      ctx.beginPath(); ctx.arc(x + dx, y + dy, 4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (item === 'fiber') {
    ctx.strokeStyle = '#66bb6a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 8); ctx.lineTo(x - 10, y - 8);
    ctx.moveTo(x, y + 8); ctx.lineTo(x, y - 10);
    ctx.moveTo(x + 8, y + 8); ctx.lineTo(x + 10, y - 8);
    ctx.stroke();
  } else if (item === 'torch') {
    ctx.fillStyle = '#ff7043';
    ctx.beginPath();
    ctx.moveTo(x, y - 12);
    ctx.quadraticCurveTo(x + 7, y - 2, x, y + 4);
    ctx.quadraticCurveTo(x - 7, y - 2, x, y - 12);
    ctx.fill();
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(x - 2, y + 4, 4, 8);
  } else if (item === 'spear') {
    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 8, y + 9); ctx.lineTo(x + 8, y - 9); ctx.stroke();
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath(); ctx.moveTo(x + 8, y - 9); ctx.lineTo(x + 13, y - 4); ctx.lineTo(x + 4, y - 4); ctx.closePath(); ctx.fill();
  }
}

function bar(ctx, x, y, width, height, fraction, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, (width - 4) * Math.max(0, Math.min(1, fraction)), height - 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + height / 2 + 5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + width - 8, y + height / 2 + 5);
}

export function drawHud(ctx, world, screen) {
  // Top bar.
  ctx.fillStyle = 'rgba(20,26,18,0.82)';
  ctx.fillRect(0, 0, VIEW_WIDTH, 64);
  ctx.fillStyle = '#fff8e1';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`EMBERVALE — Day ${world.day}`, 16, 26);
  // Day/night dial.
  const dialX = 300;
  const dialY = 32;
  ctx.strokeStyle = '#fff8e1';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(dialX, dialY, 18, 0, Math.PI * 2); ctx.stroke();
  const sunAngle = -Math.PI / 2 + world.timeOfDay * Math.PI * 2;
  const sunX = dialX + Math.cos(sunAngle) * 18;
  const sunY = dialY + Math.sin(sunAngle) * 18;
  ctx.fillStyle = isNight(world) ? '#b0bec5' : '#ffca28';
  ctx.beginPath(); ctx.arc(sunX, sunY, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff8e1';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(isNight(world) ? 'NIGHT — wolves hunt' : world.timeOfDay < 0.5 ? 'DAY' : 'DUSK', dialX + 30, 37);
  bar(ctx, 560, 14, 220, 20, world.health / 100, '#e53935', 'HEALTH', `${Math.ceil(world.health)}`);
  bar(ctx, 560, 40, 220, 20, world.hunger / 100, '#fb8c00', 'HUNGER', `${Math.ceil(world.hunger)}`);
  ctx.fillStyle = '#fff8e1';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Survived ${world.survivedDays} day${world.survivedDays === 1 ? '' : 's'}  •  Gathered ${world.gatheredTotal}  •  Crafted ${world.craftedTotal}`, VIEW_WIDTH - 16, 26);
  ctx.fillText(world.raining ? 'Rain — the fire hisses' : 'Clear skies over the pines', VIEW_WIDTH - 16, 48);

  // Inventory bar (bottom centre). Icons are drawn shapes, never emoji fonts.
  const slots = [
    { item: 'wood', label: 'Wood' },
    { item: 'stone', label: 'Stone' },
    { item: 'berry', label: 'Berry' },
    { item: 'fiber', label: 'Fiber' },
    { item: 'torch', label: 'Torch' },
    { item: 'spear', label: 'Spear' },
  ];
  const slotW = 92;
  const barX = (VIEW_WIDTH - slots.length * slotW) / 2;
  const barY = VIEW_HEIGHT - 64;
  ctx.fillStyle = 'rgba(20,26,18,0.82)';
  ctx.fillRect(barX - 8, barY - 8, slots.length * slotW + 16, 62);
  ctx.textAlign = 'center';
  slots.forEach((slot, i) => {
    const x = barX + i * slotW;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 4, barY, slotW - 8, 40);
    drawItemIcon(ctx, slot.item, x + slotW / 2, barY + 16);
    ctx.fillStyle = '#fff8e1';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`×${world.inventory[slot.item] ?? 0}`, x + slotW / 2, barY + 38);
    ctx.fillStyle = '#d7ccc8';
    ctx.font = '11px sans-serif';
    ctx.fillText(slot.label, x + slotW / 2, barY + 52);
  });
  ctx.fillStyle = '#fff8e1';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('INVENTORY', barX - 8, barY - 14);

  // Craft panel (right).
  const panelX = VIEW_WIDTH - 250;
  const panelY = 84;
  ctx.fillStyle = 'rgba(20,26,18,0.82)';
  ctx.fillRect(panelX, panelY, 234, 30 + RECIPES.length * 52);
  ctx.fillStyle = '#ffe082';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRAFT  (click or press 1–5)', panelX + 12, panelY + 20);
  RECIPES.forEach((recipe, i) => {
    const y = panelY + 30 + i * 52;
    const can = recipeCanMake(recipe, world.inventory, nearestCampfire(world, world.player.x, world.player.y) !== null);
    ctx.fillStyle = can ? 'rgba(165,214,167,0.25)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(panelX + 8, y, 218, 46);
    ctx.fillStyle = can ? '#e8f5e9' : '#bcaaa4';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`[${recipe.key}] ${recipe.name}`, panelX + 16, y + 18);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = can ? '#c8e6c9' : '#8d6e63';
    const cost = Object.entries(recipe.cost).map(([item, n]) => `${n} ${item}`).join(' + ');
    ctx.fillText(can ? cost : recipeMissingText(recipe, world.inventory), panelX + 16, y + 36);
  });

  // Messages (bottom left).
  ctx.textAlign = 'left';
  ctx.font = '14px sans-serif';
  world.messages.forEach((m, i) => {
    ctx.globalAlpha = Math.max(0.25, 1 - m.age / 6);
    ctx.fillStyle = 'rgba(20,26,18,0.75)';
    ctx.fillRect(12, VIEW_HEIGHT - 150 + i * 24, ctx.measureText(m.text).width + 16, 20);
    ctx.fillStyle = '#fff8e1';
    ctx.fillText(m.text, 20, VIEW_HEIGHT - 135 + i * 24);
  });
  ctx.globalAlpha = 1;

  // Controls hint.
  ctx.fillStyle = 'rgba(20,26,18,0.7)';
  ctx.fillRect(12, 76, 330, 44);
  ctx.fillStyle = '#fff8e1';
  ctx.font = '13px sans-serif';
  ctx.fillText('WASD / arrows — move    E or click — gather', 20, 93);
  ctx.fillText('Q — eat berry    SPACE — strike    R — restart', 20, 112);

  // Gather prompt.
  if (world.gatherTarget && screen === SCREEN_PLAY) {
    const names = { tree: 'Pine Tree', rock: 'Stone', bush: 'Berry Bush', grass: 'Tall Grass' };
    ctx.fillStyle = 'rgba(20,26,18,0.8)';
    ctx.fillRect(VIEW_WIDTH / 2 - 150, VIEW_HEIGHT - 120, 300, 28);
    ctx.fillStyle = '#ffe082';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Hold E — gather ${names[world.gatherTarget.kind]}`, VIEW_WIDTH / 2, VIEW_HEIGHT - 101);
  }
}

export function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(10,16,10,0.72)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe082';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERVALE', VIEW_WIDTH / 2, 220);
  ctx.fillStyle = '#fff8e1';
  ctx.font = '28px Georgia, serif';
  ctx.fillText('— Last Hearth —', VIEW_WIDTH / 2, 262);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#d7ccc8';
  ctx.fillText('One survivor. One pinewood valley. Gather by day,', VIEW_WIDTH / 2, 320);
  ctx.fillText('build your camp, and keep the fire lit when the wolves come.', VIEW_WIDTH / 2, 348);
  ctx.fillStyle = '#a5d6a7';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('WASD move  •  E / click gather  •  1–5 craft  •  Q eat  •  SPACE strike', VIEW_WIDTH / 2, 410);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press ENTER or click to begin', VIEW_WIDTH / 2, 470);
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#bcaaa4';
  ctx.fillText('Survive the nights. Every dawn is a day earned.', VIEW_WIDTH / 2, 510);
}

export function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(10,8,8,0.78)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ef5350';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText('THE HEARTH GOES DARK', VIEW_WIDTH / 2, 280);
  ctx.fillStyle = '#fff8e1';
  ctx.font = '20px sans-serif';
  ctx.fillText(world.gameOverReason, VIEW_WIDTH / 2, 330);
  ctx.fillText(`You survived ${world.survivedDays} day${world.survivedDays === 1 ? '' : 's'}  •  gathered ${world.gatheredTotal}  •  crafted ${world.craftedTotal}  •  wolves driven off ${world.wolvesDrivenOff}`, VIEW_WIDTH / 2, 368);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to try again', VIEW_WIDTH / 2, 430);
}
