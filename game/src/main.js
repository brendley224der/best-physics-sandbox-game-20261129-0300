// Tumbleyard — the front door: it builds the yard, wires the toolbar to it, and
// runs the loop. A screenshot scene (?shot=start|play|end) stages synchronously
// and holds its frame; a player gets the title screen and the live yard.
import { GOALS, PARTS, TOOLS } from './config.js';
import { createEngine } from './physics.js';
import { createWorld } from './world.js';
import { drawOverlay, drawWorld } from './render.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { mulberry32 } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '7') || 7;
const shot = params.get('shot');
const random = mulberry32(seed);

const engine = createEngine();
const world = createWorld(engine, random);
const sound = createSound();
world.engine = engine;

const hud = {
  parts: document.getElementById('stat-parts'),
  banked: document.getElementById('stat-banked'),
  tallest: document.getElementById('stat-tallest'),
  standing: document.getElementById('stat-standing'),
  tool: document.getElementById('stat-tool'),
};

function refreshToolbar() {
  const s = world.state;
  for (const button of document.querySelectorAll('[data-part]')) {
    button.classList.toggle('active', s.part === button.dataset.part && s.tool === 'build');
  }
  for (const button of document.querySelectorAll('[data-tool]')) {
    button.classList.toggle('active', s.tool === button.dataset.tool);
  }
  for (const button of document.querySelectorAll('[data-preset]')) {
    button.classList.toggle('active', s.preset === button.dataset.preset);
  }
  const partLabel = s.tool === 'build' ? PARTS[s.part].label : TOOLS[s.tool].label;
  hud.tool.textContent = `Tool: ${partLabel}`;
}

function refreshHud() {
  const s = world.state;
  hud.parts.textContent = `Parts: ${engine.particleCount()}`;
  hud.banked.textContent = `Banked: ${s.banked}/${GOALS.ballsToBank}`;
  hud.tallest.textContent = `Tallest: ${Math.round(s.tallest)} px`;
  hud.standing.textContent = `Standing: ${s.standTime.toFixed(1)}s`;
}

for (const button of document.querySelectorAll('[data-part]')) {
  button.addEventListener('click', () => {
    world.state.part = button.dataset.part;
    world.state.tool = 'build';
    sound.ensure();
    refreshToolbar();
  });
}
for (const button of document.querySelectorAll('[data-tool]')) {
  button.addEventListener('click', () => {
    world.state.tool = button.dataset.tool;
    refreshToolbar();
  });
}
for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    world.reset(button.dataset.preset);
    sound.ensure();
    refreshToolbar();
  });
}
document.getElementById('btn-pause').addEventListener('click', () => {
  if (world.state.screen === 'play') world.state.paused = !world.state.paused;
});
document.getElementById('btn-clear').addEventListener('click', () => {
  world.reset(world.state.preset);
  refreshToolbar();
});
document.getElementById('btn-sound').addEventListener('click', (event) => {
  sound.ensure();
  event.currentTarget.classList.toggle('muted');
});

const input = createInput(canvas, world, sound);
void input;

// The loop: fixed steps, so the physics never depends on the frame rate.
let last = performance.now();
let bankedSeen = 0;
let brokenSeen = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (world.state.screen === 'title') {
    // The yard idles behind the title: the tower sways, the balls drift.
    engine.step(dt);
  } else {
    world.step(dt);
  }
  if (world.state.banked > bankedSeen) {
    bankedSeen = world.state.banked;
    sound.chime();
  }
  if (world.state.broken > brokenSeen) {
    brokenSeen = world.state.broken;
    sound.snap();
  }
  drawWorld(ctx, engine, world, now / 1000);
  drawOverlay(ctx, world);
  refreshHud();
  requestAnimationFrame(frame);
}

if (shot) {
  stageShot(shot, world, engine);
  refreshToolbar();
  refreshHud();
  drawWorld(ctx, engine, world, 1.2);
  drawOverlay(ctx, world);
  // Hold the staged frame: no loop, so the screenshot is exactly this moment.
  document.title = `Tumbleyard — ${shot}`;
} else {
  world.reset('tower');
  world.state.screen = 'title';
  refreshToolbar();
  requestAnimationFrame(frame);
}
