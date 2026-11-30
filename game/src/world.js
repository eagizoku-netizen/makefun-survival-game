// Embervale world: generation, the day/night clock, gathering, crafting, wolves, hunger.
import {
  CAMPFIRE_HEAL_PER_SECOND, CAMPFIRE_LIGHT_RADIUS, DAY_LENGTH_SECONDS,
  GATHER_RANGE, GATHER_SECONDS, HUNGER_DRAIN_PER_SECOND, MAX_HEALTH,
  MAX_HUNGER, PLAYER_RADIUS, PLAYER_SPEED, STARVE_DAMAGE_PER_SECOND,
  TORCH_LIGHT_RADIUS, WOLF_ATTACK_DAMAGE, WOLF_SPEED, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { RECIPES, recipeCanMake } from './craft.js';
import { hash2, mulberry32 } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

const YIELDS = {
  [KIND_TREE]: { item: 'wood', amount: 3, label: '+3 Wood' },
  [KIND_ROCK]: { item: 'stone', amount: 2, label: '+2 Stone' },
  [KIND_BUSH]: { item: 'berry', amount: 3, label: '+3 Berries' },
  [KIND_GRASS]: { item: 'fiber', amount: 2, label: '+2 Fiber' },
};

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    day: 1,
    timeOfDay: 0.08,
    raining: false,
    player: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, faceX: 0, faceY: 1, swing: 0 },
    health: MAX_HEALTH,
    hunger: 82,
    inventory: { wood: 0, stone: 0, berry: 2, fiber: 0, torch: 0, spear: 0 },
    resources: [],
    wolves: [],
    structures: [],
    floaters: [],
    messages: [],
    gatherTarget: null,
    gatherProgress: 0,
    attackCooldown: 0,
    wolfSpawnTimer: 4,
    gameOver: false,
    gameOverReason: '',
    survivedDays: 0,
    gatheredTotal: 0,
    craftedTotal: 0,
    wolvesDrivenOff: 0,
  };
  scatterResources(world, rng);
  return world;
}

function scatterResources(world, rng) {
  const kinds = [KIND_TREE, KIND_TREE, KIND_TREE, KIND_ROCK, KIND_ROCK, KIND_BUSH, KIND_BUSH, KIND_GRASS];
  for (let i = 0; i < 90; i += 1) {
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const x = 120 + rng() * (WORLD_WIDTH - 240);
    const y = 120 + rng() * (WORLD_HEIGHT - 240);
    if (Math.hypot(x - world.player.x, y - world.player.y) < 220) continue;
    world.resources.push({ kind, x, y, amount: kind === KIND_TREE ? 3 : 2, sway: rng() * Math.PI * 2 });
  }
  // A pond in the north-west, drawn by the renderer from this fixed spot.
  world.pond = { x: 420, y: 340, radius: 150 };
}

export function isNight(world) {
  return world.timeOfDay >= 0.55 && world.timeOfDay < 0.97;
}

/** 0 = pitch dark, 1 = full daylight. */
export function daylight(world) {
  const t = world.timeOfDay;
  if (t < 0.05) return 0.25 + (t / 0.05) * 0.75;
  if (t < 0.5) return 1;
  if (t < 0.58) return 1 - ((t - 0.5) / 0.08) * 0.8;
  if (t < 0.95) return 0.2;
  return 0.2 + ((t - 0.95) / 0.05) * 0.8;
}

export function nearestCampfire(world, x, y, radius = 260) {
  let best = null;
  let bestDistance = radius;
  for (const s of world.structures) {
    if (s.type !== 'campfire') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestDistance) { bestDistance = d; best = s; }
  }
  return best;
}

export function hasCampfireNear(world) {
  return nearestCampfire(world, world.player.x, world.player.y) !== null;
}

export function addMessage(world, text) {
  world.messages.unshift({ text, age: 0 });
  if (world.messages.length > 4) world.messages.pop();
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color ?? '#ffe9a8', age: 0 });
}

export function nearestResource(world, x, y, range) {
  let best = null;
  let bestDistance = range;
  for (const r of world.resources) {
    if (r.amount <= 0) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestDistance) { bestDistance = d; best = r; }
  }
  return best;
}

export function gatherResource(world, resource) {
  const gain = YIELDS[resource.kind];
  resource.amount -= 1;
  world.inventory[gain.item] += gain.amount;
  world.gatheredTotal += gain.amount;
  addFloater(world, resource.x, resource.y - 30, gain.label, '#ffe9a8');
  if (resource.amount <= 0) {
    world.resources.splice(world.resources.indexOf(resource), 1);
    addFloater(world, resource.x, resource.y - 52, 'Depleted', '#cfd8dc');
  }
  return gain;
}

export function craftRecipe(world, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  if (!recipeCanMake(recipe, world.inventory, hasCampfireNear(world))) return false;
  for (const [item, amount] of Object.entries(recipe.cost)) world.inventory[item] -= amount;
  const p = world.player;
  if (recipe.id === 'campfire') {
    world.structures.push({ type: 'campfire', x: p.x + p.faceX * 60, y: p.y + p.faceY * 60 + 20 });
    addMessage(world, 'Campfire built — its glow keeps the wolves back.');
  } else if (recipe.id === 'torch') {
    world.inventory.torch += 1;
    addMessage(world, 'Torch lit. The dark feels a little smaller now.');
  } else if (recipe.id === 'spear') {
    world.inventory.spear += 1;
    addMessage(world, 'Wooden Spear crafted. Press SPACE to strike.');
  } else if (recipe.id === 'meal') {
    world.hunger = Math.min(MAX_HUNGER, world.hunger + 40);
    addMessage(world, 'Berry Meal eaten. Hunger +40.');
  } else if (recipe.id === 'shelter') {
    world.structures.push({ type: 'shelter', x: p.x + p.faceX * 70, y: p.y + p.faceY * 70 });
    addMessage(world, 'Shelter Wall raised. Your camp grows.');
  }
  world.craftedTotal += 1;
  addFloater(world, p.x, p.y - 40, recipe.name + '!', '#a5d6a7');
  return true;
}

export function spawnWolf(world, rng) {
  const angle = rng() * Math.PI * 2;
  const distance = 700 + rng() * 200;
  const x = Math.max(60, Math.min(WORLD_WIDTH - 60, world.player.x + Math.cos(angle) * distance));
  const y = Math.max(60, Math.min(WORLD_HEIGHT - 60, world.player.y + Math.sin(angle) * distance));
  world.wolves.push({ x, y, health: 40, attackTimer: 0, howl: 0 });
  addMessage(world, 'A wolf howls in the dark…');
}

export function updateWorld(world, dt, input, rng, audio) {
  if (world.gameOver) return;
  const p = world.player;

  // --- clock ---
  const before = world.timeOfDay;
  world.timeOfDay += dt / DAY_LENGTH_SECONDS;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    world.survivedDays = world.day - 1;
    world.raining = hash2(world.day, 7, world.seed) < 0.35;
    addMessage(world, `Day ${world.day} dawns over Embervale.`);
  }
  if (before < 0.55 && world.timeOfDay >= 0.55) addMessage(world, 'Night falls — wolves are coming. Get to your fire!');

  // --- movement ---
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len; my /= len;
    p.faceX = mx; p.faceY = my;
    p.x = Math.max(40, Math.min(WORLD_WIDTH - 40, p.x + mx * PLAYER_SPEED * dt));
    p.y = Math.max(40, Math.min(WORLD_HEIGHT - 40, p.y + my * PLAYER_SPEED * dt));
    p.swing += dt * 10;
  }
  const night = isNight(world);

  // --- hunger and health ---
  world.hunger = Math.max(0, world.hunger - HUNGER_DRAIN_PER_SECOND * dt);
  if (world.hunger <= 0) {
    world.health -= STARVE_DAMAGE_PER_SECOND * dt;
    if (Math.random() < dt * 0.5) addMessage(world, 'You are starving! Eat berries (Q) or cook a meal.');
  }
  if (nearestCampfire(world, p.x, p.y, CAMPFIRE_LIGHT_RADIUS)) {
    world.health = Math.min(MAX_HEALTH, world.health + CAMPFIRE_HEAL_PER_SECOND * dt);
  }

  // --- wolves ---
  if (night) {
    world.wolfSpawnTimer -= dt;
    const want = Math.min(2 + Math.floor(world.day / 2), 5);
    if (world.wolfSpawnTimer <= 0 && world.wolves.length < want) {
      spawnWolf(world, rng);
      world.wolfSpawnTimer = 6 + rng() * 6;
    }
  } else if (world.wolves.length > 0 && world.timeOfDay < 0.1) {
    world.wolvesDrivenOff += world.wolves.length;
    world.wolves = [];
    addMessage(world, 'Dawn breaks — the wolves melt back into the pines.');
  }
  for (let i = world.wolves.length - 1; i >= 0; i -= 1) {
    const w = world.wolves[i];
    w.attackTimer -= dt;
    const fire = nearestCampfire(world, w.x, w.y, CAMPFIRE_LIGHT_RADIUS);
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    let speed = WOLF_SPEED;
    if (world.inventory.torch > 0 && d < TORCH_LIGHT_RADIUS + 60) speed *= 0.6;
    if (fire) {
      // Wolves circle the firelight instead of crossing it.
      const fx = w.x - fire.x;
      const fy = w.y - fire.y;
      const fd = Math.hypot(fx, fy) || 1;
      w.x += (fx / fd) * speed * 0.5 * dt;
      w.y += (fy / fd) * speed * 0.5 * dt;
    } else {
      w.x += (dx / d) * speed * dt;
      w.y += (dy / d) * speed * dt;
    }
    if (d < PLAYER_RADIUS + 22 && w.attackTimer <= 0) {
      world.health -= WOLF_ATTACK_DAMAGE;
      w.attackTimer = 1.1;
      addFloater(world, p.x, p.y - 44, `-${WOLF_ATTACK_DAMAGE} HP`, '#ef5350');
      addMessage(world, 'A wolf bites you!');
      if (audio) audio.playHit();
    }
    if (w.health <= 0) {
      world.wolves.splice(i, 1);
      world.wolvesDrivenOff += 1;
      addFloater(world, w.x, w.y - 30, 'Wolf driven off!', '#a5d6a7');
      world.inventory.berry += 1;
      addMessage(world, 'The wolf flees — you find a dropped berry.');
    }
  }

  // --- gathering (hold E, or click a nearby resource) ---
  const target = nearestResource(world, p.x, p.y, GATHER_RANGE);
  world.gatherTarget = target;
  const gathering = input.pressed?.has('KeyE') || input.mouseDown;
  if (target && (input.keys?.has('KeyE') || input.mouseDown)) {
    world.gatherProgress += dt / GATHER_SECONDS;
    if (world.gatherProgress >= 1) {
      world.gatherProgress = 0;
      const gain = gatherResource(world, target);
      if (audio) audio.playChop();
      if (gain.item === 'berry') addMessage(world, 'Berries gathered. Press Q to eat one.');
    }
  } else {
    world.gatherProgress = Math.max(0, world.gatherProgress - dt * 2);
  }
  void gathering;

  // --- attack with spear ---
  world.attackCooldown -= dt;
  if ((input.pressed?.has('Space') || input.mouseClicked) && world.inventory.spear > 0 && world.attackCooldown <= 0) {
    world.attackCooldown = 0.45;
    p.swing = 6;
    let hit = false;
    for (const w of world.wolves) {
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < 110) {
        w.health -= 34;
        w.x += ((w.x - p.x) / (d || 1)) * 60;
        w.y += ((w.y - p.y) / (d || 1)) * 60;
        addFloater(world, w.x, w.y - 30, '-34', '#ffcc80');
        hit = true;
      }
    }
    if (hit && audio) audio.playHit();
  }

  // --- one-shot keys ---
  if (input.pressed?.has('KeyQ') && world.inventory.berry > 0) {
    world.inventory.berry -= 1;
    world.hunger = Math.min(MAX_HUNGER, world.hunger + 15);
    addFloater(world, p.x, p.y - 44, '+15 Hunger', '#ffb74d');
    if (audio) audio.playPickup();
  }
  for (const recipe of RECIPES) {
    if (input.pressed?.has('Digit' + recipe.key)) {
      if (craftRecipe(world, recipe.id) && audio) audio.playCraft();
    }
  }

  // --- timers, floaters, messages ---
  for (const f of world.floaters) f.age += dt;
  world.floaters = world.floaters.filter((f) => f.age < 1.4);
  for (const m of world.messages) m.age += dt;
  world.messages = world.messages.filter((m) => m.age < 6);

  if (world.health <= 0) {
    world.health = 0;
    world.gameOver = true;
    world.gameOverReason = world.hunger <= 0 ? 'Starved in the wilds of Embervale.' : 'Taken by the wolves of Embervale.';
  }
}
