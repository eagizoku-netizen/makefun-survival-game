// Screenshot scenes: each one stages a real world state, then the normal renderer draws it,
// so every screenshot is a genuine render of the game's own code from a fixed seed.
import { createWorld, addFloater, addMessage } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function baseWorld(seed) {
  const world = createWorld(seed);
  world.messages = [];
  return world;
}

function placeCampfire(world, dx, dy) {
  world.structures.push({ type: 'campfire', x: world.player.x + dx, y: world.player.y + dy });
}

function stageCover(world) {
  world.timeOfDay = 0.3;
  world.inventory = { wood: 8, stone: 5, berry: 4, fiber: 3, torch: 0, spear: 0 };
  placeCampfire(world, 120, 60);
  addFloater(world, world.player.x + 40, world.player.y - 60, '+3 Wood', '#ffe9a8');
  addMessage(world, 'Day 1 — gather wood and stone before dark.');
  return { screen: SCREEN_PLAY };
}

function stageGather(world) {
  world.timeOfDay = 0.35;
  world.inventory = { wood: 3, stone: 2, berry: 2, fiber: 1, torch: 0, spear: 0 };
  // Stand beside a pine and mid-chop it.
  const tree = world.resources.find((r) => r.kind === 'tree');
  if (tree) {
    world.player.x = tree.x - 60;
    world.player.y = tree.y + 20;
    world.gatherTarget = tree;
    world.gatherProgress = 0.65;
  }
  addMessage(world, 'Hold E — chopping pine for your campfire.');
  return { screen: SCREEN_PLAY };
}

function stageNight(world) {
  world.timeOfDay = 0.78;
  world.health = 62;
  world.hunger = 41;
  world.inventory = { wood: 4, stone: 2, berry: 1, fiber: 1, torch: 1, spear: 1 };
  placeCampfire(world, 90, 40);
  const p = world.player;
  world.wolves = [
    { x: p.x - 180, y: p.y - 120, health: 40, attackTimer: 0, howl: 0 },
    { x: p.x + 200, y: p.y - 60, health: 28, attackTimer: 0, howl: 0 },
    { x: p.x + 120, y: p.y + 170, health: 40, attackTimer: 0, howl: 0 },
  ];
  addMessage(world, 'Night falls — wolves are coming. Get to your fire!');
  return { screen: SCREEN_PLAY };
}

function stageBase(world) {
  world.timeOfDay = 0.22;
  world.health = 94;
  world.hunger = 76;
  world.inventory = { wood: 12, stone: 8, berry: 6, fiber: 4, torch: 1, spear: 1 };
  placeCampfire(world, 100, 50);
  world.structures.push({ type: 'shelter', x: world.player.x - 110, y: world.player.y + 30 });
  world.structures.push({ type: 'shelter', x: world.player.x + 190, y: world.player.y - 40 });
  addMessage(world, 'Your camp stands: fire, shelter, spear — ready for night.');
  return { screen: SCREEN_PLAY };
}

/** Set `world` to the named scene and return the screen to draw. Unknown names stage the title. */
export function stageShot(name, seed) {
  const world = baseWorld(seed);
  if (name === 'cover') return { world, ...stageCover(world) };
  if (name === 'gather') return { world, ...stageGather(world) };
  if (name === 'night') return { world, ...stageNight(world) };
  if (name === 'base') return { world, ...stageBase(world) };
  if (name === 'end') {
    world.gameOver = true;
    world.gameOverReason = 'Taken by the wolves of Embervale.';
    world.survivedDays = 3;
    return { world, screen: SCREEN_OVER };
  }
  return { world, screen: SCREEN_TITLE };
}
