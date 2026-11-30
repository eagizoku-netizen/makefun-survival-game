// Embervale: Last Hearth — game loop, screens, camera, and click-to-craft.
import { VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { createInput, endFrameInput, wasPressed } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, updateWorld, craftRecipe } from './world.js';
import { RECIPES } from './craft.js';
import { drawGameOver, drawHud, drawTitle, drawWorld, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

const input = createInput(canvas);
const audio = createAudio();
const rng = mulberry32(seed * 7919 + 13);

let world;
let screen;

if (shotName) {
  // Screenshot mode: stage one fixed scene and render it, frozen in time.
  const staged = stageShot(shotName, seed);
  world = staged.world;
  screen = staged.screen;
  const camera = cameraFor(world);
  drawWorld(ctx, world, camera, 2.0);
  drawHud(ctx, world, screen);
  if (screen === SCREEN_OVER) drawGameOver(ctx, world);
} else {
  world = createWorld(seed);
  screen = SCREEN_TITLE;
  let lastTime = performance.now();
  let animTime = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    animTime += dt;

    if (screen === SCREEN_TITLE) {
      if (wasPressed(input, 'Enter') || input.mouseClicked) {
        screen = SCREEN_PLAY;
        audio.unlock();
      }
    } else if (screen === SCREEN_PLAY) {
      handleCraftClicks();
      updateWorld(world, dt, input, rng, audio);
      if (world.gameOver) screen = SCREEN_OVER;
    } else if (screen === SCREEN_OVER) {
      if (wasPressed(input, 'KeyR')) {
        world = createWorld(seed);
        screen = SCREEN_PLAY;
      }
    }

    const camera = cameraFor(world);
    ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    drawWorld(ctx, world, camera, animTime);
    drawHud(ctx, world, screen);
    if (screen === SCREEN_TITLE) drawTitle(ctx, world);
    if (screen === SCREEN_OVER) drawGameOver(ctx, world);

    endFrameInput(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function cameraFor(world) {
  const x = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, world.player.x - VIEW_WIDTH / 2));
  const y = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, world.player.y - VIEW_HEIGHT / 2));
  return { x, y };
}

/** Clicks on the craft panel (right side) craft that recipe. */
function handleCraftClicks() {
  if (!input.mouseClicked) return;
  const panelX = VIEW_WIDTH - 250;
  const panelY = 84;
  RECIPES.forEach((recipe, i) => {
    const y = panelY + 30 + i * 52;
    if (input.mouseX >= panelX + 8 && input.mouseX <= panelX + 226 && input.mouseY >= y && input.mouseY <= y + 46) {
      if (craftRecipe(world, recipe.id)) audio.playCraft();
    }
  });
}
