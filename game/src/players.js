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

/**
 * Draw one player: a little footballer seen from above at a slight tilt — a soft shadow,
 * two boots swinging against each other as it runs, shorts, a numbered shirt, arms at its
 * sides (thrown up when `celebrating` a goal), and a head with a hair cap, the whole figure
 * turned to face the way it moves. Drawn in a local frame where -y is where it faces.
 */
export function drawPlayer(ctx, player, isActive, celebrating = false, time = 0) {
  const { x, y } = player;
  const scale = player.role === 'GK' ? 1.12 : 1;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y + 15 * scale, 16 * scale, 6 * scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(player.facing + Math.PI / 2);
  ctx.scale(scale, scale);
  const stride = Math.sin(player.runPhase) * 4.5;
  // legs: socked shins swinging against each other, dark boots on the ends
  ctx.strokeStyle = player.kit.socks;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, 7); ctx.lineTo(-6, 16 - stride);
  ctx.moveTo(5, 7); ctx.lineTo(6, 16 + stride);
  ctx.stroke();
  ctx.fillStyle = '#22242a';
  ctx.beginPath(); ctx.arc(-6, 17 - stride, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6, 17 + stride, 3.2, 0, Math.PI * 2); ctx.fill();
  // the shorts block, peeking out below the shirt
  ctx.fillStyle = player.kit.shorts;
  ctx.beginPath(); ctx.roundRect(-11, 4, 22, 12, 4); ctx.fill();
  // arms: hanging at the sides, or thrown up when this side has just scored
  ctx.strokeStyle = player.kit.shirt;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  if (celebrating) {
    ctx.moveTo(-11, -4); ctx.lineTo(-17, -16);
    ctx.moveTo(11, -4); ctx.lineTo(17, -16);
  } else {
    ctx.moveTo(-12, -3); ctx.lineTo(-15.5, 5);
    ctx.moveTo(12, -3); ctx.lineTo(15.5, 5);
  }
  ctx.stroke();
  // hands — the keeper's are big pale gloves, easy to spot
  const handRadius = player.role === 'GK' ? 4.4 : 2.7;
  ctx.fillStyle = player.role === 'GK' ? '#f5f2ea' : player.kit.skin;
  const hands = celebrating ? [[-17.5, -17], [17.5, -17]] : [[-16, 6], [16, 6]];
  for (const [handX, handY] of hands) {
    ctx.beginPath(); ctx.arc(handX, handY, handRadius, 0, Math.PI * 2); ctx.fill();
  }
  // the shirt: a broad torso with a shaded rim along its lower edge
  ctx.fillStyle = player.kit.shirt;
  ctx.beginPath(); ctx.arc(0, -2, 13.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, -2, 12.4, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  // the number on its back
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.index + 1), 0, 7);
  // the head: skin, with the hair cap over the back of it
  ctx.fillStyle = player.kit.skin;
  ctx.beginPath(); ctx.arc(0, -14, 7.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = player.kit.hair;
  ctx.beginPath(); ctx.arc(0, -14, 7.9, 0, Math.PI); ctx.fill();
  ctx.restore();
  if (isActive) drawActiveMarker(ctx, player, time);
}

/** The ring and bouncing chevron over the human's active player, so it is never lost. */
export function drawActiveMarker(ctx, player, time = 0) {
  ctx.strokeStyle = '#ffd83d';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(player.x, player.y + 2, 26, 0, Math.PI * 2); ctx.stroke();
  const bounce = Math.sin(time * 5) * 2.5;
  ctx.fillStyle = '#ffd83d';
  ctx.beginPath();
  ctx.moveTo(player.x - 7, player.y - 40 + bounce);
  ctx.lineTo(player.x + 7, player.y - 40 + bounce);
  ctx.lineTo(player.x, player.y - 32 + bounce);
  ctx.closePath(); ctx.fill();
}

/** The stamina bar over the active player, green while fresh, red when drained. */
export function drawStaminaBar(ctx, player) {
  const width = 44;
  const ratio = player.stamina / PLAYER.staminaMax;
  ctx.fillStyle = 'rgba(10,14,10,0.65)';
  ctx.fillRect(player.x - width / 2 - 1, player.y - 54, width + 2, 6);
  ctx.fillStyle = ratio > 0.3 ? '#7ed957' : '#e5534b';
  ctx.fillRect(player.x - width / 2, player.y - 53, width * ratio, 4);
}
