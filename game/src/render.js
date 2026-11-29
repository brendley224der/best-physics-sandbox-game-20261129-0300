// Tumbleyard — everything the eye sees: the yard, the sky, the parts and the
// words over them. It only reads the world; it never moves a particle.
import { FIELD } from './config.js';
import { KIND_BALLOON, KIND_BALL, KIND_WHEEL } from './physics.js';

const SKY_TOP = '#7ec8ee';
const SKY_BOTTOM = '#e8f6ff';
const HILL_FAR = '#a8d08a';
const HILL_NEAR = '#7fb069';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, SKY_TOP);
  g.addColorStop(1, SKY_BOTTOM);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // The sun, low and warm, and three clouds drifting on the wind.
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1120, 96, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 244, 180, 0.55)';
  ctx.beginPath();
  ctx.arc(1120, 96, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  for (let i = 0; i < 3; i++) {
    const cx = ((180 + i * 420 + t * (6 + i * 3)) % (FIELD.width + 240)) - 120;
    const cy = 70 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 44, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 38, cy + 7, 40, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Two hills behind the yard so the scene reads as a place, not a void.
  ctx.fillStyle = HILL_FAR;
  ctx.beginPath();
  ctx.moveTo(0, FIELD.groundY);
  ctx.quadraticCurveTo(320, 470, 640, FIELD.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = HILL_NEAR;
  ctx.beginPath();
  ctx.moveTo(560, FIELD.groundY);
  ctx.quadraticCurveTo(900, 500, 1280, FIELD.groundY);
  ctx.closePath();
  ctx.fill();
}

function drawStatics(ctx, engine) {
  for (const s of engine.statics) {
    const isGround = Math.abs(s.y1 - FIELD.groundY) < 1 && Math.abs(s.y2 - FIELD.groundY) < 1;
    ctx.strokeStyle = isGround ? '#6b4a2b' : '#8a6d4b';
    ctx.lineWidth = isGround ? 14 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1 - 4);
    ctx.lineTo(s.x2, s.y2 - 4);
    ctx.stroke();
  }
  // Grass tufts along the floor.
  ctx.strokeStyle = '#4e9b47';
  ctx.lineWidth = 2;
  for (let x = 20; x < FIELD.width; x += 46) {
    if (x > FIELD.gapX0 - 10 && x < FIELD.gapX1 + 10) continue;
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY - 6);
    ctx.lineTo(x + 4, FIELD.groundY - 16);
    ctx.moveTo(x + 8, FIELD.groundY - 6);
    ctx.lineTo(x + 10, FIELD.groundY - 14);
    ctx.stroke();
  }
}

function drawGoal(ctx, t) {
  const g = FIELD.goal;
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(46, 204, 113, ${0.22 + pulse * 0.12})`;
  ctx.strokeStyle = '#27ae60';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 6]);
  roundRect(ctx, g.x, g.y, g.w, g.h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#1e8449';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL', g.x + g.w / 2, g.y + 30);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('bank balls here', g.x + g.w / 2, g.y + 52);
}

function drawConstraint(ctx, c, pa, pb) {
  const dx = pb.x - pa.x;
  const dy = pb.y - pa.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(pa.x, pa.y);
  ctx.rotate(angle);
  if (c.kind === 'rope') {
    ctx.strokeStyle = c.color;
    ctx.lineWidth = c.width;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
  } else {
    ctx.fillStyle = c.color;
    ctx.strokeStyle = c.edge;
    ctx.lineWidth = 2;
    roundRect(ctx, -4, -c.width / 2, len + 8, c.width, c.width / 2);
    ctx.fill();
    ctx.stroke();
    // Wood grain on beams, rivets on girders: texture that says what it is.
    if (c.kind === 'beam') {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(6, -c.width / 4);
      ctx.lineTo(len - 6, -c.width / 4);
      ctx.moveTo(6, c.width / 4);
      ctx.lineTo(len - 6, c.width / 4);
      ctx.stroke();
    } else if (c.kind === 'girder') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let x = 10; x < len - 4; x += 22) {
        ctx.beginPath();
        ctx.arc(x, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawParticle(ctx, p, t) {
  if (p.kind === KIND_BALL || p.kind === KIND_WHEEL || p.kind === KIND_BALLOON) {
    const angle = Math.atan2(p.y - p.py, p.x - p.px);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.edge;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    if (p.kind === KIND_WHEEL) {
      // Spokes and a hub, so a rolling wheel reads as rolling.
      ctx.strokeStyle = p.edge;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let s = 0; s < 3; s++) {
        const a = angle + (s * Math.PI * 2) / 3;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 2), p.y + Math.sin(a) * (p.r - 2));
      }
      ctx.stroke();
      ctx.fillStyle = '#d9d9d9';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.kind === KIND_BALLOON) {
      // A little knot and a string down to whatever it lifts.
      ctx.fillStyle = p.edge;
      ctx.beginPath();
      ctx.moveTo(p.x - 5, p.y + p.r - 2);
      ctx.lineTo(p.x + 5, p.y + p.r - 2);
      ctx.lineTo(p.x, p.y + p.r + 7);
      ctx.closePath();
      ctx.fill();
    }
    if (p.color === '#23232b') {
      // A bomb's sparking fuse.
      const spark = 3 + Math.sin(t * 18) * 2;
      ctx.strokeStyle = '#8a6d3b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.r);
      ctx.quadraticCurveTo(p.x + 6, p.y - p.r - 10, p.x + 12, p.y - p.r - 8);
      ctx.stroke();
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(p.x + 12, p.y - p.r - 8, spark, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // A joint: a bolt where beams meet.
    ctx.fillStyle = '#3a3f4a';
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawWorld(ctx, engine, world, t) {
  drawSky(ctx, t);
  drawStatics(ctx, engine);
  drawGoal(ctx, t);
  for (const c of engine.constraints) {
    if (c.broken) continue;
    drawConstraint(ctx, c, engine.particles[c.a], engine.particles[c.b]);
  }
  for (const p of engine.particles) {
    if (p.dead) continue;
    drawParticle(ctx, p, t);
  }
}

export function drawOverlay(ctx, world) {
  const s = world.state;
  if (s.screen === 'title') {
    ctx.fillStyle = 'rgba(20, 32, 48, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('TUMBLEYARD', FIELD.width / 2, 250);
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('Build it. Break it. Bank the balls.', FIELD.width / 2, 300);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Drag with the mouse to place beams and ropes — click to drop balls,', FIELD.width / 2, 380);
    ctx.fillText('wheels and crates. Grab parts to drag them. Bombs bring towers down.', FIELD.width / 2, 408);
    ctx.fillStyle = '#7ec8ee';
    roundRect(ctx, FIELD.width / 2 - 190, 450, 380, 62, 12);
    ctx.fill();
    ctx.fillStyle = '#12324a';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Click a preset, or press Enter to play', FIELD.width / 2, 489);
    return;
  }
  if (s.paused) {
    ctx.fillStyle = 'rgba(20, 32, 48, 0.4)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('Paused — Space to resume', FIELD.width / 2, FIELD.height / 2);
  }
  if (s.message && s.elapsed < s.messageUntil) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px system-ui, sans-serif';
    const w = ctx.measureText(s.message).width + 36;
    ctx.fillStyle = 'rgba(20, 32, 48, 0.75)';
    roundRect(ctx, FIELD.width / 2 - w / 2, 84, w, 44, 10);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(s.message, FIELD.width / 2, 115);
  }
}
