// The ball: a white sphere with a pentagon pattern, a shadow that betrays its height, and a
// short fading trail so a fast pass or a rising shot still reads at a glance. While it flies
// (a shot) it carries a height, `z`, that lifts the drawing and grows the shadow's offset.

import { BALL } from './config.js';

const TRAIL_LENGTH = 13;

/** The ball is drawn a touch larger than its physics radius, so it reads at speed. */
const DRAW_RADIUS = BALL.radius * 1.3;

/** Trace one regular pentagon centred on (cx, cy) with radius r, point up, rotated by spin. */
function pentagonPath(ctx, cx, cy, r, spin) {
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const angle = spin - Math.PI / 2 + (i / 5) * Math.PI * 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** A fresh ball at the centre spot, still. */
export function createBall(centreX, centreY) {
  return {
    x: centreX, y: centreY, vx: 0, vy: 0,
    z: 0, vz: 0,
    owner: null,
    trail: [],
  };
}

/** Put the ball back on the centre spot for a kickoff. */
export function resetBall(ball, centreX, centreY) {
  ball.x = centreX; ball.y = centreY;
  ball.vx = 0; ball.vy = 0;
  ball.z = 0; ball.vz = 0;
  ball.owner = null;
  ball.trail.length = 0;
}

/** Kick the ball from its owner (or from rest): direction, speed and lift for a shot. */
export function kickBall(ball, angle, speed, lift) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift || 0;
  ball.owner = null;
}

/**
 * Advance the ball one step: friction on the ground, gravity on a flying ball, and the trail
 * remembers where it has been. Returns nothing; the match reads the new position.
 */
export function updateBall(ball, dt) {
  if (ball.owner) {
    const angle = ball.owner.facing;
    ball.x = ball.owner.x + Math.cos(angle) * BALL.dribbleOffset;
    ball.y = ball.owner.y + Math.sin(angle) * BALL.dribbleOffset;
    ball.vx = ball.owner.vx;
    ball.vy = ball.owner.vy;
    ball.z = 0;
    ball.vz = 0;
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.max(0, 1 - BALL.frictionPerSecond * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (ball.z > 0 || ball.vz > 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 620 * dt;
      if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
    }
  }
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > TRAIL_LENGTH) ball.trail.pop();
}

/** The ball's ground speed, for deciding when a loose ball can be gathered. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Draw the trail first (fading ghosts), then the shadow, then the ball at its height. */
export function drawBall(ctx, ball) {
  for (let i = ball.trail.length - 1; i >= 1; i -= 1) {
    const ghost = ball.trail[i];
    const alpha = 0.16 * (1 - i / ball.trail.length);
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y - ghost.z * 0.55, DRAW_RADIUS * (1 - i / (ball.trail.length * 1.6)), 0, Math.PI * 2);
    ctx.fill();
  }
  // shadow: on the ground under the ball, drifting and shrinking as the ball rises
  const lift = ball.z * 0.55;
  ctx.fillStyle = `rgba(0,0,0,${(0.32 - Math.min(0.18, ball.z * 0.004)).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + lift * 0.5, ball.y + 5 + lift * 0.3, DRAW_RADIUS * (1 - Math.min(0.35, ball.z * 0.008)), 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // the ball itself, lifted by its height: white leather, one black pentagon at its heart
  // and five more around it, the classic pattern
  const drawY = ball.y - lift;
  ctx.fillStyle = '#fdfdf8';
  ctx.strokeStyle = '#22242a';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(ball.x, drawY, DRAW_RADIUS, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#22242a';
  pentagonPath(ctx, ball.x, drawY, 4, 0.5);
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 + 0.5;
    pentagonPath(ctx, ball.x + Math.cos(angle) * 7.6, drawY + Math.sin(angle) * 7.6, 2.3, angle + 0.5);
    ctx.fill();
  }
}
