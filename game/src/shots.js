// Tumbleyard — the screenshot scenes behind ?shot=start|play|end. Each one plays
// the real rules forward from a fresh yard for a fixed number of steps, so the
// frame is what a short game really looks like and the same seed always gives
// the same frame. Staging runs synchronously at load, before the first paint.
import { FIELD } from './config.js';

const STEP = 1 / 60;

function run(engine, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) engine.step(STEP);
}

function fling(engine, index, vx, vy) {
  const p = engine.particles[index];
  if (!p) return;
  p.px = p.x - vx * STEP;
  p.py = p.y - vy * STEP;
}

/**
 * Set the yard to the named scene and return the screen to draw over it.
 * start: the title over a tower with balls in the air.
 * play: a bridge with balls rolling and a cart flying the gap.
 * end: a tower mid-collapse after a bomb at its foot.
 */
export function stageShot(name, world, engine) {
  if (name === 'play') {
    world.reset('bridge');
    run(engine, 5);
    // The cart, built in the air over the gap and flung right, mid-flight.
    const w1 = world.spawn('wheel', 900, 420);
    const w2 = world.spawn('wheel', 966, 420);
    const c1 = engine.addParticle(900, 376, { radius: 3, color: '#b07a3f', edge: '#7d5426' });
    const c2 = engine.addParticle(966, 376, { radius: 3, color: '#b07a3f', edge: '#7d5426' });
    const link = (a, b) => engine.addConstraint(a, b, {
      kind: 'beam', width: 10, color: '#b07a3f', edge: '#7d5426', stiff: 1, breakStrain: 0.18,
    });
    link(w1, c1);
    link(w2, c2);
    link(c1, c2);
    link(w1, c2);
    link(w2, c1);
    world.spawn('box', 933, 344);
    for (const i of [w1, w2, c1, c2]) fling(engine, i, 190, -60);
    world.spawn('ball', 700, 200);
    run(engine, 0.45);
    world.state.screen = 'play';
    world.state.message = 'Drawbridge — roll a ball across the gap!';
    world.state.messageUntil = 99;
    // The HUD shows what the frame shows: how tall the build stands, and
    // any ball already resting in the goal.
    world.state.tallest = world.topmostHeight();
    world.state.banked = countBanked(world);
    return { screen: 'play' };
  }
  if (name === 'end') {
    world.reset('tower');
    run(engine, 3);
    // A bomb at the tower's foot and two heavy balls dropped on its crown.
    world.spawn('bomb', 150, FIELD.groundY - 30);
    world.spawn('ball', 120, 120, undefined, undefined);
    world.spawn('ball', 190, 80, undefined, undefined);
    run(engine, 1.1);
    world.state.screen = 'play';
    world.state.message = 'Something snapped!';
    world.state.messageUntil = 99;
    world.state.tallest = world.topmostHeight();
    return { screen: 'play' };
  }
  // start (and anything else): the title over a lively yard.
  world.reset('tower');
  world.spawn('balloon', 980, 260);
  world.spawn('ball', 620, 180);
  run(engine, 4);
  world.state.screen = 'title';
  world.state.tallest = world.topmostHeight();
  return { screen: 'title' };
}

function countBanked(world) {
  const goal = FIELD.goal;
  let n = 0;
  for (const i of world.state.balls) {
    const p = world.engine.particles[i];
    if (p && !p.dead && p.x > goal.x && p.x < goal.x + goal.w && p.y > goal.y && p.y < goal.y + goal.h) n++;
  }
  return n;
}
