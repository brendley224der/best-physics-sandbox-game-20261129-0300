// Tumbleyard — the yard itself: what is built, what the player is trying to do,
// and what counts as a result. The physics engine does the moving; this file
// decides what a beam, a crate, a cart or a goal means.
import { FIELD, GOALS, PARTS } from './config.js';
import { KIND_BALL, KIND_BALLOON, KIND_POINT, KIND_WHEEL } from './physics.js';
import { clamp } from './random.js';

export const PRESETS = ['tower', 'bridge', 'roller', 'cart'];

export function createWorld(engine, random) {
  const state = {
    screen: 'title',
    paused: false,
    tool: 'build',
    part: 'beam',
    elapsed: 0,
    standTime: 0,
    tallest: 0,
    banked: 0,
    broken: 0,
    bombs: 0,
    message: '',
    messageUntil: 0,
    preset: null,
    cheered: false,
    balls: [],
  };

  function groundStatics() {
    // The yard floor, the high ledge on the left, the launch ramp (high on the
    // left, low on the right, so carts and balls roll toward the gap), the
    // kicker lip at the gap's edge that throws a fast roller into the air, and
    // the far ledge past the gap the goal sits on. Walls at both ends keep
    // runaway balls in the yard.
    engine.addStatic(0, FIELD.groundY, FIELD.gapX0, FIELD.groundY);
    engine.addStatic(FIELD.gapX1, FIELD.groundY, FIELD.width, FIELD.groundY);
    engine.addStatic(300, 410, 700, 648);
    // The kicker lip at the gap's edge: low and gentle, so a fast roller keeps
    // most of its speed and flies the gap instead of spending it climbing.
    engine.addStatic(790, FIELD.groundY, 880, 635);
    engine.addStatic(1120, FIELD.groundY, 1280, FIELD.groundY);
    engine.addStatic(0, 0, 0, FIELD.groundY);
    engine.addStatic(FIELD.width, FIELD.groundY, FIELD.width, 0);
  }

  // One stiff joint between two particles that already exist.
  function strut(a, b, kind = 'beam') {
    const spec = PARTS[kind];
    return engine.addConstraint(a, b, {
      kind,
      width: spec.width,
      color: spec.color,
      edge: spec.edge,
      stiff: kind === 'girder' ? 1 : 0.9,
      breakStrain: kind === 'girder' ? 0.35 : 0.25,
    });
  }

  function reset(preset) {
    engine.clear();
    groundStatics();
    state.elapsed = 0;
    state.standTime = 0;
    state.tallest = 0;
    state.banked = 0;
    state.broken = 0;
    state.bombs = 0;
    state.message = '';
    state.preset = preset ?? null;
    state.cheered = false;
    state.balls = [];
    state.screen = 'play';
    if (preset === 'tower') buildTower();
    else if (preset === 'bridge') buildBridge();
    else if (preset === 'roller') buildRoller();
    else if (preset === 'cart') buildCart();
  }

  function beam(x1, y1, x2, y2, kind = 'beam') {
    const spec = PARTS[kind];
    // Joints are fat enough (r=7) that balls and wheels rest on a plank instead
    // of falling through it.
    const a = engine.addParticle(x1, y1, { radius: 3, color: spec.color, edge: spec.edge });
    const b = engine.addParticle(x2, y2, { radius: 3, color: spec.color, edge: spec.edge });
    if (a < 0 || b < 0) return null;
    engine.addConstraint(a, b, {
      kind,
      width: spec.width,
      color: spec.color,
      edge: spec.edge,
      stiff: kind === 'girder' ? 1 : 0.9,
      breakStrain: kind === 'girder' ? 0.35 : 0.25,
    });
    return { a, b };
  }

  function crate(x, y, size = PARTS.box.size) {
    const h = size / 2;
    const c = PARTS.box;
    const idx = [
      engine.addParticle(x - h, y - h, { radius: 7, color: c.color, edge: c.edge }),
      engine.addParticle(x + h, y - h, { radius: 7, color: c.color, edge: c.edge }),
      engine.addParticle(x + h, y + h, { radius: 7, color: c.color, edge: c.edge }),
      engine.addParticle(x - h, y + h, { radius: 7, color: c.color, edge: c.edge }),
    ];
    if (idx.includes(-1)) return null;
    const link = (a, b) => engine.addConstraint(a, b, {
      kind: 'beam', width: 10, color: c.color, edge: c.edge, stiff: 1, breakStrain: 0.3,
    });
    link(idx[0], idx[1]);
    link(idx[1], idx[2]);
    link(idx[2], idx[3]);
    link(idx[3], idx[0]);
    link(idx[0], idx[2]);
    link(idx[1], idx[3]);
    return idx;
  }

  function ball(x, y, radius = PARTS.ball.radius, color = PARTS.ball.color) {
    const i = engine.addParticle(x, y, {
      kind: KIND_BALL, radius, mass: 1.4,
      color, edge: PARTS.ball.edge,
    });
    if (i >= 0) state.balls.push(i);
    return i;
  }

  function wheel(x, y, radius = PARTS.wheel.radius) {
    return engine.addParticle(x, y, {
      kind: KIND_WHEEL, radius, mass: 2.2,
      color: PARTS.wheel.color, edge: PARTS.wheel.edge,
    });
  }

  function balloon(x, y) {
    const i = engine.addParticle(x, y, {
      // Lift must clear gravity for the balloon AND the anchor it drags
      // (1500 each): 1560 barely lifts the balloon alone, so it sank.
      kind: KIND_BALLOON, radius: PARTS.balloon.radius, mass: 0.6,
      color: PARTS.balloon.color, edge: PARTS.balloon.edge, lift: 1900,
    });
    if (i >= 0) {
      // The anchor is a knot, not a weight: light enough for the balloon to
      // lift it off the ground and dangle it.
      const anchor = engine.addParticle(x, y + 64, { mass: 0.2, color: '#8a6d3b', edge: '#6b5227' });
      engine.addConstraint(i, anchor, {
        kind: 'rope', width: 3, color: PARTS.rope.color, edge: PARTS.rope.edge, stiff: 1,
      });
    }
    return i;
  }

  function rope(x1, y1, x2, y2) {
    const segs = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 26));
    let prev = engine.addParticle(x1, y1, { color: PARTS.rope.color, edge: PARTS.rope.edge });
    for (let s = 1; s <= segs; s++) {
      const t = s / segs;
      const i = engine.addParticle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, { color: PARTS.rope.color, edge: PARTS.rope.edge });
      if (i < 0 || prev < 0) return;
      engine.addConstraint(prev, i, {
        kind: 'rope', width: 4, color: PARTS.rope.color, edge: PARTS.rope.edge, stiff: 1,
      });
      prev = i;
    }
  }

  function bomb(x, y) {
    const i = engine.addParticle(x, y, {
      kind: KIND_BALL, radius: PARTS.bomb.radius, mass: 1,
      color: PARTS.bomb.color, edge: PARTS.bomb.edge,
    });
    if (i >= 0) {
      state.bombs++;
      engine.explode(x, y, 170, 26);
      state.message = 'BOOM!';
      state.messageUntil = state.elapsed + 1.2;
    }
    return i;
  }

  // A pyramid of crates on the left flat, stacked directly on each other so it
  // stands on its own: three on the ground, two, two, then one on top, with a
  // girder for a roof. Built to wobble, not to last.
  //
  // The spacing is the physics, not a guess: a crate corner rests 12 px from
  // the beam below it (corner radius 7 + half the beam's width 5), so rows sit
  // 56 px apart centre to centre — exactly at contact, never pressed into
  // each other. Crates built 2 px apart sit 10 px inside that contact
  // distance, and the solver answers the first step by throwing the whole
  // tower across the yard. Neighbours in a row stand 56 px apart too: their
  // corners graze the next crate's edge ends, but the engine skips the
  // sideways graze (see collideCapsules), so the row holds.
  function buildTower() {
    const baseY = FIELD.groundY;
    crate(102, baseY - 22, 44);
    crate(158, baseY - 22, 44);
    crate(214, baseY - 22, 44);
    crate(130, baseY - 78, 44);
    crate(186, baseY - 78, 44);
    // One crate bridging the two below it: a pair of crates side by side in a
    // row spread apart and shed the outer one, but a single crate resting on
    // two edges below it stays put.
    crate(158, baseY - 134, 44);
    crate(158, baseY - 190, 44);
    beam(130, baseY - 224, 186, baseY - 224, 'girder');
    ball(420, 200);
    ball(470, 140, 15, '#2e86e4');
    state.message = 'Sky Tower — keep it standing!';
    state.messageUntil = state.elapsed + 3;
  }

  // Planks across the gap, hung from two posts and sloping down to the right,
  // so a ball dropped on the left end rolls down the deck and off the far end
  // into the goal below. Walk a ball over it, or watch it sag.
  function buildBridge() {
    const x0 = 830;
    const x1 = 1110;
    const y0 = 500;
    const y1 = 620;
    // The posts' bottom joints ARE the deck's ends, and the masts stand on the
    // ground with pinned feet, so the bridge holds instead of dangling. Every
    // mast joint is pinned: a mast is a bolted frame, not a tree to topple.
    const g = PARTS.girder;
    const baseL = engine.addParticle(x0, FIELD.groundY, { pinned: true, radius: 3, color: g.color, edge: g.edge });
    const deckL = engine.addParticle(x0, y0, { pinned: true, radius: 3, color: g.color, edge: g.edge });
    const topL = engine.addParticle(x0, y0 - 90, { pinned: true, radius: 3, color: g.color, edge: g.edge });
    const baseR = engine.addParticle(x1, FIELD.groundY, { pinned: true, radius: 3, color: g.color, edge: g.edge });
    const deckR = engine.addParticle(x1, y1, { pinned: true, radius: 3, color: g.color, edge: g.edge });
    const topR = engine.addParticle(x1, y1 - 90, { pinned: true, radius: 3, color: g.color, edge: g.edge });
    strut(baseL, deckL, 'girder');
    strut(deckL, topL, 'girder');
    strut(baseR, deckR, 'girder');
    strut(deckR, topR, 'girder');
    const planks = 8;
    let prev = deckL;
    let midL = -1;
    let midR = -1;
    const joints = [deckL];
    for (let s = 1; s < planks; s++) {
      const t = s / planks;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      const i = engine.addParticle(x, y, {
        pinned: s === 3 || s === 5, radius: 3, color: PARTS.beam.color, edge: PARTS.beam.edge,
      });
      if (s === 3) midL = i;
      if (s === 5) midR = i;
      joints.push(i);
      if (prev !== null && i >= 0) {
        engine.addConstraint(prev, i, {
          kind: 'beam', width: 12, color: PARTS.beam.color, edge: PARTS.beam.edge,
          stiff: 1, breakStrain: 0.25,
        });
      }
      prev = i;
    }
    joints.push(deckR);
    // Suspension cables from the mast tops to the deck's middle joints: they
    // hold the middle up, so the deck stays a slope instead of a valley.
    if (midL >= 0) {
      engine.addConstraint(topL, midL, {
        kind: 'rope', width: 3, color: PARTS.rope.color, edge: PARTS.rope.edge, stiff: 1,
      });
    }
    if (midR >= 0) {
      engine.addConstraint(topR, midR, {
        kind: 'rope', width: 3, color: PARTS.rope.color, edge: PARTS.rope.edge, stiff: 1,
      });
    }
    if (prev !== null) {
      engine.addConstraint(prev, deckR, {
        kind: 'beam', width: 12, color: PARTS.beam.color, edge: PARTS.beam.edge,
        stiff: 1, breakStrain: 0.25,
      });
    }
    rope(x0, y0 - 90, x0 + 40, y0);
    rope(x1, y1 - 90, x1 - 40, y1);
    ball(850, 380);
    ball(790, 300, 15, '#2e86e4');
    wheel(700, 420);
    state.message = 'Drawbridge — roll a ball across the gap!';
    state.messageUntil = state.elapsed + 3;
  }

  // Balls rain down the ramp, bounce through the crates and into the goal.
  // A hopper at the top of the ramp releases one ball every few seconds, so
  // each one rolls down cleanly, keeps its speed, hits the kicker and flies
  // the gap toward the goal instead of piling up at the kicker's foot.
  function buildRoller() {
    // Same contact spacing as the tower (rows 58 px apart for 46 px crates,
    // neighbours 56 px apart; the sideways graze between neighbours is
    // skipped by the engine, so the row holds).
    crate(80, FIELD.groundY - 22, 46);
    crate(138, FIELD.groundY - 22, 46);
    crate(109, FIELD.groundY - 80, 46);
    // No girder over this stack: its weight pressed the upper crate until
    // its joints gave way late in the run, and the yard banks its balls
    // without it.
    // The wheel starts on the ramp, not on the crates: it rolls down and
    // flies the gap. The balloon starts high over the ramp, clear of the
    // stack, so it drifts up instead of sinking onto the crates and
    // shoving them apart.
    wheel(330, 380);
    balloon(620, 220);
    state.rollerReleased = 0;
    state.rollerNext = 0.5;
    state.message = 'Roller Run — bank 3 balls in the green goal!';
    state.messageUntil = state.elapsed + 3;
  }

  // A little cart on the ramp: two wheels, a beam chassis and a crate of cargo.
  // It rolls down the ramp, picks up speed, hits the kicker and flies the gap.
  function buildCart() {
    const w1 = wheel(360, 422);
    const w2 = wheel(430, 463);
    const c1 = engine.addParticle(360, 374, { radius: 3, color: PARTS.beam.color, edge: PARTS.beam.edge });
    const c2 = engine.addParticle(430, 415, { radius: 3, color: PARTS.beam.color, edge: PARTS.beam.edge });
    const link = (a, b, kind = 'beam') => engine.addConstraint(a, b, {
      kind, width: 10, color: PARTS.beam.color, edge: PARTS.beam.edge, stiff: 1,
      // A cart frame is a vehicle, not a structure: its joints never snap
      // from driving over the kicker — the bomb still takes it apart, and
      // the player can erase it. Its cargo crate can still break.
      breakStrain: 0,
    });
    link(w1, c1);
    link(w2, c2);
    link(c1, c2);
    // One diagonal only: two diagonals over-constrain the frame and the
    // solver answers by throwing a wheel across the yard.
    link(w1, c2);
    const cargo = crate(395, 342, 40);
    ball(600, 300);
    ball(650, 220, 15, '#2e86e4');
    // The cart starts rolling: a shove to the right, so it runs down the ramp
    // with speed, hits the kicker and flies the gap instead of crawling to
    // its foot and dropping in. Same trick the screenshot staging uses.
    const STEP = 1 / 60;
    for (const i of [w1, w2, c1, c2, ...(cargo ?? [])]) {
      const p = engine.particles[i];
      if (p) p.px = p.x - 100 * STEP;
    }
    state.message = 'Catapult Cart — give it a push and mind the gap!';
    state.messageUntil = state.elapsed + 3;
  }

  function spawn(kind, x, y, x2, y2) {
    const cx = clamp(x, 20, FIELD.width - 20);
    const cy = clamp(y, 20, FIELD.groundY - 10);
    if (kind === 'beam' || kind === 'girder') {
      const ex = x2 === undefined ? cx + 90 : clamp(x2, 20, FIELD.width - 20);
      const ey = y2 === undefined ? cy : clamp(y2, 20, FIELD.groundY - 10);
      return beam(cx, cy, ex, ey, kind);
    }
    if (kind === 'box') return crate(cx, cy);
    if (kind === 'ball') return ball(cx, cy);
    if (kind === 'wheel') return wheel(cx, cy);
    if (kind === 'rope') {
      const ex = x2 === undefined ? cx + 110 : x2;
      const ey = y2 === undefined ? cy + 40 : y2;
      rope(cx, cy, ex, ey);
      return true;
    }
    if (kind === 'balloon') return balloon(cx, cy);
    if (kind === 'bomb') return bomb(cx, cy);
    return null;
  }

  function eraseAt(x, y, radius = 34) {
    let removed = 0;
    for (let i = 0; i < engine.particles.length; i++) {
      const p = engine.particles[i];
      if (p.dead || p.invMass === 0) continue;
      if (Math.hypot(p.x - x, p.y - y) < radius + p.r) {
        engine.removeParticle(i);
        removed++;
      }
    }
    return removed;
  }

  function nearestParticle(x, y, maxDist = 42) {
    let best = -1;
    let bestD = maxDist;
    for (let i = 0; i < engine.particles.length; i++) {
      const p = engine.particles[i];
      if (p.dead || p.invMass === 0) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  // Tallest counts the structure, not the shrapnel: only joints still
  // holding onto something count, and only while they are inside the yard.
  // A bomb flings whole crates off the top of the screen; without the
  // in-yard rule one of those would report a tower 1,410 px tall in a
  // 720 px yard, and the stand timer would keep running on debris.
  function topmostHeight() {
    const held = new Set();
    for (const c of engine.constraints) {
      if (c.broken) continue;
      held.add(c.a);
      held.add(c.b);
    }
    let top = FIELD.groundY;
    for (let i = 0; i < engine.particles.length; i++) {
      const p = engine.particles[i];
      if (p.dead || !held.has(i) || p.y < 0) continue;
      if (p.y < top) top = p.y;
    }
    return FIELD.groundY - top;
  }

  function step(dt) {
    if (state.paused || state.screen !== 'play') return;
    state.elapsed += dt;
    const events = engine.step(dt);
    // The roller yard's hopper: one ball every few seconds, so each rolls down
    // cleanly instead of piling up at the kicker's foot.
    if (state.preset === 'roller' && state.rollerReleased < 6 && state.elapsed >= state.rollerNext) {
      ball(340, 417, 16, state.rollerReleased % 2 ? '#2e86e4' : '#e4572e');
      state.rollerReleased++;
      state.rollerNext += 2.5;
    }
    // Anything that fell out of the yard (down the gap, or a balloon that
    // drifted off the top) is gone for good.
    for (let i = 0; i < engine.particles.length; i++) {
      const p = engine.particles[i];
      if (!p.dead && (p.y > 900 || p.y < -240)) engine.removeParticle(i);
    }
    state.broken += events.broke.length;
    if (events.broke.length > 0 && state.messageUntil < state.elapsed) {
      state.message = 'Something snapped!';
      state.messageUntil = state.elapsed + 1.4;
    }
    // A ball resting inside the green goal is banked, cheered and respawned.
    const goal = FIELD.goal;    for (const i of state.balls) {
      const p = engine.particles[i];
      if (!p || p.dead) continue;
      if (p.x > goal.x && p.x < goal.x + goal.w && p.y > goal.y && p.y < goal.y + goal.h) {
        const speed = Math.hypot(p.x - p.px, p.y - p.py);
        if (speed < 2.2) {
          state.banked++;
          engine.removeParticle(i);
          state.message = `Banked! ${state.banked} of ${GOALS.ballsToBank} balls in the goal.`;
          state.messageUntil = state.elapsed + 2;
          // A fresh ball drops in while the yard is still young; after a few
          // banks the player spawns their own.
          if (state.banked < 6) ball(360 + random() * 200, 120, 16, '#2e86e4');
        }
      }
    }
    const height = topmostHeight();
    if (height > state.tallest) state.tallest = height;
    if (height > 120) state.standTime += dt;
    else state.standTime = Math.max(0, state.standTime - dt * 2);
    if (!state.cheered && state.banked >= GOALS.ballsToBank) {
      state.cheered = true;
      state.message = 'Goal complete — the yard cheers!';
      state.messageUntil = state.elapsed + 3;
    }
  }

  return {
    state, reset, spawn, eraseAt, nearestParticle, topmostHeight, step,
    buildTower, buildBridge, buildRoller, buildCart,
  };
}
