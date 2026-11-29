// Tumbleyard — the physics: verlet particles joined by distance constraints.
// A beam is two particles and one stiff constraint; a crate is four particles and
// six; a ball or wheel is one particle with a radius. Constraints can snap when a
// build is strained past its limit, which is what makes towers fall properly.
// Nothing here knows about the screen, the mouse or the score.
import { PHYSICS } from './config.js';

export const KIND_POINT = 0;
export const KIND_BALL = 1;
export const KIND_WHEEL = 2;
export const KIND_BALLOON = 3;

export function createEngine() {
  const particles = [];
  const constraints = [];
  // Static ledges the world stands on: {x1,y1,x2,y2}. The ground is one of them.
  const statics = [];
  const events = { broke: [], banked: [], thuds: [] };
  let nextId = 1;

  function addParticle(x, y, opts = {}) {
    if (particles.length >= PHYSICS.maxParticles) return -1;
    const p = {
      id: nextId++,
      x, y, px: x, py: y,
      invMass: opts.pinned ? 0 : 1 / (opts.mass ?? 1),
      r: opts.radius ?? 3,
      kind: opts.kind ?? KIND_POINT,
      color: opts.color ?? '#cccccc',
      edge: opts.edge ?? '#888888',
      lift: opts.lift ?? 0,
      dead: false,
    };
    particles.push(p);
    return particles.length - 1;
  }

  function addConstraint(a, b, opts = {}) {
    if (a < 0 || b < 0 || a >= particles.length || b >= particles.length) return -1;
    if (constraints.length >= PHYSICS.maxConstraints) return -1;
    const pa = particles[a];
    const pb = particles[b];
    const dx = pb.x - pa.x;
    const dy = pb.y - pa.y;
    const rest = opts.rest ?? Math.hypot(dx, dy);
    const c = {
      a, b, rest,
      stiff: opts.stiff ?? 1,
      kind: opts.kind ?? 'beam',
      width: opts.width ?? 8,
      color: opts.color ?? '#b07a3f',
      edge: opts.edge ?? '#7d5426',
      // Strain past this snaps the joint; 0 means it never snaps.
      breakStrain: opts.breakStrain ?? 0,
      broken: false,
    };
    constraints.push(c);
    return constraints.length - 1;
  }

  // A static ledge: {x1,y1,x2,y2} plus its outward normal (nx,ny), the side
  // the game is played on — up for the floor, into the yard for the walls.
  // The normal is (dy,-dx) of the segment as written, so wind each segment
  // so that normal points at the game: the right wall runs bottom to top.
  function addStatic(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    statics.push({ x1, y1, x2, y2, nx: dy / len, ny: -dx / len });
    return statics.length - 1;
  }

  function removeParticle(index) {
    const p = particles[index];
    if (!p || p.dead) return;
    p.dead = true;
    for (const c of constraints) {
      if (!c.broken && (c.a === index || c.b === index)) c.broken = true;
    }
  }

  function particleCount() {
    let n = 0;
    for (const p of particles) if (!p.dead) n++;
    return n;
  }

  function integrate(dt) {
    const g = PHYSICS.gravity * dt * dt;
    for (const p of particles) {
      if (p.dead || p.invMass === 0) continue;
      const vx = (p.x - p.px) * PHYSICS.airDrag;
      const vy = (p.y - p.py) * PHYSICS.airDrag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g - p.lift * dt * dt;
    }
  }

  function solveConstraints() {
    for (let iter = 0; iter < PHYSICS.iterations; iter++) {
      for (const c of constraints) {
        if (c.broken) continue;
        const pa = particles[c.a];
        const pb = particles[c.b];
        if (pa.dead || pb.dead) continue;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy);
        if (dist === 0) continue;
        const strain = Math.abs(dist - c.rest) / c.rest;
        if (c.breakStrain > 0 && strain > c.breakStrain) {
          c.broken = true;
          events.broke.push({ x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2, kind: c.kind });
          continue;
        }
        const diff = (dist - c.rest) / dist;
        const wSum = pa.invMass + pb.invMass;
        if (wSum === 0) continue;
        // Ropes only resist being pulled apart, never being pushed together.
        if (c.kind === 'rope' && dist < c.rest) continue;
        const k = c.stiff * 0.5;
        const fa = (pa.invMass / wSum) * k;
        const fb = (pb.invMass / wSum) * k;
        pa.x += dx * diff * fa;
        pa.y += dy * diff * fa;
        pb.x -= dx * diff * fb;
        pb.y -= dy * diff * fb;
      }
    }
  }

  function collideStatics() {
    for (const p of particles) {
      if (p.dead || p.invMass === 0) continue;
      for (const s of statics) {
        const dx = s.x2 - s.x1;
        const dy = s.y2 - s.y1;
        const len2 = dx * dx + dy * dy;
        let t = len2 === 0 ? 0 : ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
        const clamped = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = s.x1 + dx * clamped;
        const cy = s.y1 + dy * clamped;
        const min = p.r;
        if (t > 0 && t < 1) {
          // Over the face of the surface: signed distance along its outward
          // normal. Negative means the particle is behind the surface — it
          // tunnelled through, or a contact below shoved it there. The
          // push-out puts it back on the game's side either way, so a shove
          // can never bury a particle under the floor for good.
          //
          // Only when the particle is actually near the segment, though: the
          // signed distance is measured to the surface's infinite line, so a
          // particle far past an end of a short ledge (a tower joint beside
          // the ramp's top end) would read hundreds of pixels "behind" it
          // and be thrown across the yard. The rescue is for a particle that
          // crossed the face just in front of it, not one standing beside it.
          const ox = p.x - cx;
          const oy = p.y - cy;
          const distE = Math.hypot(ox, oy);
          if (distE >= 60) continue;
          const d = ox * s.nx + oy * s.ny;
          if (d < min) {
            // Approach speed along the normal BEFORE the push-out: only a real
            // impact bounces. A particle resting on the surface has ~0 here;
            // the push-out itself must not invent a velocity, or the joint
            // above it gets yanked every substep and snaps.
            const vnx = (p.x - p.px) * s.nx + (p.y - p.py) * s.ny;
            const push = min - d;
            p.x += s.nx * push;
            p.y += s.ny * push;
            // Set the normal velocity: bounce off a real impact, zero it for
            // a resting contact.
            const target = vnx < -1 ? -vnx * PHYSICS.bounce : 0;
            const vnAfter = (p.x - p.px) * s.nx + (p.y - p.py) * s.ny;
            const dv = target - vnAfter;
            p.px -= s.nx * dv;
            p.py -= s.ny * dv;
            if (vnx < -9) events.thuds.push({ x: p.x, y: p.y, hard: -vnx });
            // Scrub the sideways slide on flat ground so wheels grip and boxes settle.
            if (Math.abs(dy) < 0.01) {
              const vx2 = p.x - p.px;
              p.px = p.x - vx2 * PHYSICS.groundFriction;
            }
          }
          continue;
        }
        // Past an end of the segment the surface is a corner, not a face:
        // push out radially, and only when already touching, so a ball that
        // fell into the gap is not shoved back up onto the floor.
        const ox = p.x - cx;
        const oy = p.y - cy;
        const dist = Math.hypot(ox, oy);
        if (dist < min && dist > 0.0001) {
          const nx = ox / dist;
          const ny = oy / dist;
          const vnx = (p.x - p.px) * nx + (p.y - p.py) * ny;
          const push = (min - dist) / dist;
          p.x += ox * push;
          p.y += oy * push;
          const target = vnx < -1 ? -vnx * PHYSICS.bounce : 0;
          const vnAfter = (p.x - p.px) * nx + (p.y - p.py) * ny;
          const dv = target - vnAfter;
          p.px -= nx * dv;
          p.py -= ny * dv;
          if (vnx < -9) events.thuds.push({ x: p.x, y: p.y, hard: -vnx });
        }
      }
    }
  }

  // Balls, wheels and balloons rest on planks, not just on their joints: each
  // beam and girder is a solid capsule along its whole length. Without this a
  // ball slips between two joints spaced wider than it is.
  function collideCapsules() {
    for (let pi = 0; pi < particles.length; pi++) {
      const p = particles[pi];
      if (p.dead || p.r <= 3) continue;
      for (const c of constraints) {
        if (c.broken || (c.kind !== 'beam' && c.kind !== 'girder')) continue;
        // A joint never collides with its own beam: at its own endpoint the
        // closest point is itself, and the push would be meaningless.
        if (c.a === pi || c.b === pi) continue;
        const pa = particles[c.a];
        const pb = particles[c.b];
        if (pa.dead || pb.dead) continue;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const len2 = dx * dx + dy * dy;
        let t = len2 === 0 ? 0 : ((p.x - pa.x) * dx + (p.y - pa.y) * dy) / len2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = pa.x + dx * t;
        const cy = pa.y + dy * t;
        const ox = p.x - cx;
        const oy = p.y - cy;
        const dist = Math.hypot(ox, oy);
        const min = p.r + c.width / 2;
        if (dist < min && dist > 0.0001) {
          // A joint beside a beam's tip, at the same height, meets the beam
          // end-on: the push would be sideways, and two crates standing
          // shoulder to shoulder would shove each other apart. Joints never
          // push each other sideways — that is the same rule that keeps
          // point-to-point contact out of collideCircles. A joint above a
          // beam (the push mostly vertical) still rests on it, so stacked
          // crates keep their support; only the sideways graze is skipped.
          // Balls, wheels and balloons keep every contact: a ball must be
          // able to rest on a beam's tip.
          const nx0 = ox / dist;
          const ny0 = oy / dist;
          if (p.kind === KIND_POINT && Math.abs(ny0) < 0.5) continue;
          // Share the push-out between the particle and the beam's two joints,
          // by inverse mass, the way the constraint solver shares a pull: a
          // one-sided shove strains the particle's own joints until they snap,
          // and a beam that sags under a load is the game working.
          const nx = ox / dist;
          const ny = oy / dist;
          const pen = min - dist;
          const wSum = p.invMass + pa.invMass + pb.invMass;
          if (wSum === 0) continue;
          p.x += nx * pen * (p.invMass / wSum);
          p.y += ny * pen * (p.invMass / wSum);
          pa.x -= nx * pen * (pa.invMass / wSum);
          pa.y -= ny * pen * (pa.invMass / wSum);
          pb.x -= nx * pen * (pb.invMass / wSum);
          pb.y -= ny * pen * (pb.invMass / wSum);
          // Grip: a joint resting on a beam is a crate stacked on a crate, and
          // a stack of round corners with no grip slides apart sideways. Damp
          // the joint's slide along the beam hard, so stacks hold. Balls and
          // wheels keep their roll: this is joints only.
          if (p.kind === KIND_POINT) {
            const tx = -ny;
            const ty = nx;
            const vt = (p.x - p.px) * tx + (p.y - p.py) * ty;
            p.px += tx * vt * 0.6;
            p.py += ty * vt * 0.6;
          }
        }
      }
    }
  }

  function collideCircles() {    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      if (a.dead || a.r <= 3) continue;
      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        if (b.dead || b.r <= 3) continue;
        // Two joints never push each other: stacked crates stay stacked, and
        // only balls, wheels and balloons rest on the joints.
        if (a.kind === KIND_POINT && b.kind === KIND_POINT) continue;
        // Joined neighbours never push each other apart.
        let joined = false;
        for (const c of constraints) {
          if (!c.broken && ((c.a === i && c.b === j) || (c.a === j && c.b === i))) { joined = true; break; }
        }
        if (joined) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const dist = Math.sqrt(d2);
        const push = (min - dist) / dist;
        const wSum = a.invMass + b.invMass;
        if (wSum === 0) continue;
        const fa = (a.invMass / wSum) * push;
        const fb = (b.invMass / wSum) * push;
        a.x -= dx * fa;
        a.y -= dy * fa;
        b.x += dx * fb;
        b.y += dy * fb;
        // Balls thud, they do not ping: bleed off some of the approach speed
        // along the normal, so a rear-end nudge pushes forward instead of
        // scattering both balls.
        const nx = dx / dist;
        const ny = dy / dist;
        const rel = ((b.x - b.px) - (a.x - a.px)) * nx + ((b.y - b.py) - (a.y - a.py)) * ny;
        if (rel < 0) {
          const j = (-(1 + 0.4) * rel) / wSum;
          a.px += j * a.invMass * nx;
          a.py += j * a.invMass * ny;
          b.px -= j * b.invMass * nx;
          b.py -= j * b.invMass * ny;
        }
      }
    }
  }

  function step(dt) {
    events.broke.length = 0;
    events.banked.length = 0;
    events.thuds.length = 0;
    const sub = PHYSICS.substeps;
    const h = dt / sub;
    for (let s = 0; s < sub; s++) {
      integrate(h);
      solveConstraints();
      collideStatics();
      collideCapsules();
      collideCircles();
    }
    return events;
  }

  function explode(x, y, radius, power) {
    let snapped = 0;
    for (const p of particles) {
      if (p.dead || p.invMass === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist < 0.001) continue;
      const fall = 1 - dist / radius;
      const kick = power * fall;
      p.px -= (dx / dist) * kick;
      p.py -= (dy / dist) * kick;
    }
    for (const c of constraints) {
      if (c.broken) continue;
      const pa = particles[c.a];
      const pb = particles[c.b];
      const mx = (pa.x + pb.x) / 2;
      const my = (pa.y + pb.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.7) {
        c.broken = true;
        snapped++;
      }
    }
    return snapped;
  }

  function clear() {
    particles.length = 0;
    constraints.length = 0;
    statics.length = 0;
    nextId = 1;
  }

  return {
    particles, constraints, statics, events,
    addParticle, addConstraint, addStatic, removeParticle,
    particleCount, step, explode, clear,
  };
}
