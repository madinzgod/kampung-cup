// The players: their shapes on the grass and the way they move. A player is a plain object —
// position, velocity, facing, stamina, kit colours, a home spot to return to — made here and
// steered by ai.js (computer players) and match.js (the human's active player).

import { KEEPER, PLAYER, TEAMS } from './config.js';

/** Formation spots for one team, as fractions of the pitch (x from its own goal, y across). */
const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.46, y: 0.5 },
  { role: 'FW', x: 0.62, y: 0.34 },
  { role: 'FW', x: 0.62, y: 0.66 },
];

/** One player object. `team` 0 defends the left goal and attacks right; team 1 mirrors. */
export function createPlayer(team, index, bounds) {
  const spot = FORMATION[index];
  const homeX = team === 0
    ? bounds.left + spot.x * (bounds.right - bounds.left)
    : bounds.right - spot.x * (bounds.right - bounds.left);
  const kit = spot.role === 'GK' ? KEEPER : TEAMS[team];
  return {
    team,
    index,
    role: spot.role,
    x: homeX,
    y: bounds.top + spot.y * (bounds.bottom - bounds.top),
    vx: 0,
    vy: 0,
    homeX,
    homeY: bounds.top + spot.y * (bounds.bottom - bounds.top),
    facing: team === 0 ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    runPhase: index * 1.7 + team * 0.9,
    kit,
  };
}

/** Both squads, six a side, each in its formation. */
export function createSquads(bounds) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < FORMATION.length; index += 1) {
      players.push(createPlayer(team, index, bounds));
    }
  }
  return players;
}

/** Send every player back to its formation spot (kickoff), stamina untouched. */
export function resetFormation(players) {
  for (const player of players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.facing = player.team === 0 ? 0 : Math.PI;
  }
}

/**
 * Move a player toward (targetX, targetY) for one step, honouring stamina: sprinting is fast
 * but drains the bar, and a drained player runs at tired speed until the bar recovers.
 */
export function movePlayer(player, targetX, targetY, sprint, dt) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.hypot(dx, dy);
  player.sprinting = sprint && player.stamina > 4 && distance > 6;
  if (player.sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrainPerSecond * dt);
  else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegenPerSecond * dt);
  let speed = player.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (player.stamina <= 4) speed *= PLAYER.tiredSpeedScale;
  if (distance < 2) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const stepLength = Math.min(distance, speed * dt);
  player.vx = (dx / distance) * speed;
  player.vy = (dy / distance) * speed;
  player.x += (dx / distance) * stepLength;
  player.y += (dy / distance) * stepLength;
  player.facing = Math.atan2(dy, dx);
  player.runPhase += dt * (player.sprinting ? 13 : 9);
}

/** Keep two players from standing inside each other: a soft shoulder push, both ways. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (distance > 0.01 && distance < min) {
        const push = ((min - distance) / 2) * 0.8;
        const ux = dx / distance;
        const uy = dy / distance;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
      }
    }
  }
}

/** Draw one player: shadow, legs mid-stride, shorts, shirt, head, and a facing tick. */
export function drawPlayer(ctx, player, isActive) {
  const { x, y } = player;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 12, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  const stride = Math.sin(player.runPhase) * 5;
  const fx = Math.cos(player.facing);
  const fy = Math.sin(player.facing);
  const px = -fy;
  const py = fx;
  ctx.strokeStyle = player.kit.socks;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y + 4); ctx.lineTo(x + px * 5 + fx * stride, y + 9 + Math.abs(stride) * 0.4);
  ctx.moveTo(x, y + 4); ctx.lineTo(x - px * 5 - fx * stride, y + 9 + Math.abs(stride) * 0.4);
  ctx.stroke();
  // shorts, then shirt, then head
  ctx.fillStyle = player.kit.shorts;
  ctx.beginPath(); ctx.arc(x, y + 3, 8.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = player.kit.shirt;
  ctx.beginPath(); ctx.arc(x, y - 1, 10.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = player.kit.skin;
  ctx.beginPath(); ctx.arc(x + fx * 2.5, y - 2.5, 5.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = player.kit.hair;
  ctx.beginPath(); ctx.arc(x + fx * 1.6, y - 4.4, 4.4, Math.PI, Math.PI * 2); ctx.fill();
  if (isActive) drawActiveMarker(ctx, player);
}

/** The ring and arrow under the human's active player, so it is never lost in a crowd. */
export function drawActiveMarker(ctx, player) {
  ctx.strokeStyle = '#ffd83d';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(player.x, player.y + 2, 16.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd83d';
  ctx.beginPath();
  ctx.moveTo(player.x - 6, player.y - 26);
  ctx.lineTo(player.x + 6, player.y - 26);
  ctx.lineTo(player.x, player.y - 19);
  ctx.closePath(); ctx.fill();
}

/** The stamina bar over the active player, green while fresh, red when drained. */
export function drawStaminaBar(ctx, player) {
  const width = 36;
  const ratio = player.stamina / PLAYER.staminaMax;
  ctx.fillStyle = 'rgba(10,14,10,0.65)';
  ctx.fillRect(player.x - width / 2 - 1, player.y - 36, width + 2, 6);
  ctx.fillStyle = ratio > 0.3 ? '#7ed957' : '#e5534b';
  ctx.fillRect(player.x - width / 2, player.y - 35, width * ratio, 4);
}
