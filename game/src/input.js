// Tumbleyard — hands on the yard: the mouse places, drags and erases parts, the
// keyboard picks parts and tools. It translates screen pixels into yard
// coordinates and hands the world clean intents, never physics of its own.
import { FIELD, PARTS } from './config.js';

export function createInput(canvas, world, sound) {
  const state = {
    mouseX: 0, mouseY: 0, down: false,
    dragStart: null, grabbed: -1, dragPart: null,
  };

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onPointerDown(event) {
    const pos = toWorld(event);
    state.down = true;
    state.mouseX = pos.x;
    state.mouseY = pos.y;
    const s = world.state;
    if (s.screen !== 'play') return;
    if (s.tool === 'grab') {
      const i = world.nearestParticle(pos.x, pos.y, 48);
      if (i >= 0) {
        state.grabbed = i;
        const p = world.engine.particles[i];
        p.px = p.x;
        p.py = p.y;
      }
      return;
    }
    if (s.tool === 'erase') {
      world.eraseAt(pos.x, pos.y, 40);
      sound.blip(180, 0.08, 'square');
      return;
    }
    // Build: drag-to-place parts remember where the drag began.
    if (['beam', 'girder', 'rope'].includes(s.part)) {
      state.dragStart = pos;
    } else {
      world.spawn(s.part, pos.x, pos.y);
      sound.blip(520, 0.06, 'sine');
    }
  }

  function onPointerMove(event) {
    const pos = toWorld(event);
    state.mouseX = pos.x;
    state.mouseY = pos.y;
    const s = world.state;
    if (!state.down || s.screen !== 'play') return;
    if (state.grabbed >= 0) {
      const p = world.engine.particles[state.grabbed];
      if (p && !p.dead) {
        p.x = pos.x;
        p.y = pos.y;
        p.px = pos.x;
        p.py = pos.y;
      }
    } else if (s.tool === 'erase') {
      world.eraseAt(pos.x, pos.y, 40);
    }
  }

  function onPointerUp(event) {
    const pos = toWorld(event);
    const s = world.state;
    if (state.down && s.screen === 'play' && s.tool === 'build' && state.dragStart) {
      const start = state.dragStart;
      const dist = Math.hypot(pos.x - start.x, pos.y - start.y);
      if (dist > 24) {
        world.spawn(s.part, start.x, start.y, pos.x, pos.y);
        sound.blip(440, 0.07, 'triangle');
      } else {
        world.spawn(s.part, pos.x, pos.y);
        sound.blip(520, 0.06, 'sine');
      }
    }
    state.down = false;
    state.dragStart = null;
    state.grabbed = -1;
  }

  function onKey(event) {
    const s = world.state;
    const key = event.key.toLowerCase();
    for (const [name, spec] of Object.entries(PARTS)) {
      if (key === spec.key) {
        s.part = name;
        s.tool = 'build';
        return;
      }
    }
    if (key === 'g') s.tool = 'grab';
    else if (key === 'e') s.tool = 'erase';
    else if (key === 'b') s.tool = 'build';
    else if (key === ' ') {
      if (s.screen === 'play') s.paused = !s.paused;
      event.preventDefault();
    } else if (key === 'c') world.reset(s.preset);
    else if (key === 'enter' && s.screen === 'title') world.reset('tower');
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('keydown', onKey);

  return state;
}
