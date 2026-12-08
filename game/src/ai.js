// The computer's football brain, shared by the away team and (in the demo match) both teams.
// It thinks in team shape: the carrier dribbles, passes or shoots; team-mates make runs into
// space or hold the formation; without the ball the nearest man presses the carrier while the
// rest fall back goal-side. The goalkeeper tracks the ball along his line and rushes a loose
// ball close to his box.

import { PITCH } from './config.js';

/** The goal a team attacks: team 0 shoots at the right goal, team 1 at the left. */
export function attackGoal(team, bounds) {
  return { x: team === 0 ? bounds.right : bounds.left, y: bounds.centreY };
}

/** The goal a team defends. */
export function ownGoal(team, bounds) {
  return { x: team === 0 ? bounds.left : bounds.right, y: bounds.centreY };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The closest player of `team` to a point (optionally skipping the keeper). */
export function nearestOfTeam(players, team, point, skipKeeper) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of players) {
    if (player.team !== team) continue;
    if (skipKeeper && player.role === 'GK') continue;
    const d = distance(player, point);
    if (d < bestDistance) { bestDistance = d; best = player; }
  }
  return best;
}

/** Where a loose ball will be shortly, so chasers run to meet it, not to where it was. */
export function interceptPoint(ball) {
  const lead = 0.45;
  return { x: ball.x + ball.vx * lead, y: ball.y + ball.vy * lead };
}

/** How much danger the carrier is under: the nearest opponent's distance. */
function pressureOn(state, carrier) {
  let nearest = Infinity;
  for (const player of state.players) {
    if (player.team === carrier.team) continue;
    nearest = Math.min(nearest, distance(player, carrier));
  }
  return nearest;
}

/**
 * The carrier's plan: shoot when close with a sight of goal, pass when pressed or when a
 * team-mate stands clearly better, otherwise dribble at the goal, veering off the nearest man.
 */
export function carrierPlan(state, carrier) {
  const goal = attackGoal(carrier.team, state.bounds);
  const toGoal = distance(carrier, goal);
  const pressure = pressureOn(state, carrier);
  if (toGoal < 235 && Math.abs(carrier.y - goal.y) < 190) {
    return { action: 'shoot', power: 0.55 + Math.min(0.45, (235 - toGoal) / 300) };
  }
  let bestMate = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== carrier.team || mate === carrier || mate.role === 'GK') continue;
    const mateGoalDistance = distance(mate, goal);
    const laneRisk = pressureOn(state, mate);
    const score = (toGoal - mateGoalDistance) + Math.min(60, laneRisk) * 0.5 - distance(carrier, mate) * 0.12;
    if (score > bestScore) { bestScore = score; bestMate = mate; }
  }
  if (bestMate && (pressure < 74 || bestScore > 46)) {
    return { action: 'pass', target: bestMate };
  }
  // dribble: at the goal, bending away from the nearest opponent
  let nearestOpponent = null;
  let nearestDistance = Infinity;
  for (const player of state.players) {
    if (player.team === carrier.team) continue;
    const d = distance(player, carrier);
    if (d < nearestDistance) { nearestDistance = d; nearestOpponent = player; }
  }
  let tx = goal.x;
  let ty = goal.y + (carrier.y > goal.y ? -54 : 54);
  if (nearestOpponent && nearestDistance < 110) {
    ty += (carrier.y - nearestOpponent.y) * 1.4;
  }
  return { action: 'dribble', tx, ty, sprint: toGoal > 320 && pressure > 130 };
}

/** The keeper's spot: on his line, shifted toward the ball, out a little when it is far away. */
export function keeperTarget(state, keeper) {
  const goal = ownGoal(keeper.team, state.bounds);
  const dir = keeper.team === 0 ? 1 : -1;
  const ballDistance = Math.abs(state.ball.x - goal.x);
  const out = ballDistance > 420 ? 30 : 15;
  const y = goal.y + (state.ball.y - goal.y) * 0.42;
  const clampedY = Math.max(goal.y - PITCH.goalWidth / 2 - 8, Math.min(goal.y + PITCH.goalWidth / 2 + 8, y));
  return { x: goal.x + dir * out, y: clampedY };
}

/**
 * Decide one team's whole move for this step. Returns { targets, action } where targets maps
 * each player to { x, y, sprint } and action is the carrier's pass/shoot, if any.
 */
export function decideTeamActions(state, team) {
  const targets = new Map();
  const ball = state.ball;
  const owner = ball.owner;
  const weHaveBall = owner && owner.team === team;
  const theyHaveBall = owner && owner.team !== team;
  const presser = theyHaveBall ? nearestOfTeam(state.players, team, owner, true) : null;
  const chaser = !owner ? nearestOfTeam(state.players, team, ball, true) : null;
  let action = null;

  for (const player of state.players) {
    if (player.team !== team) continue;
    if (player.role === 'GK') {
      const loose = !owner && Math.abs(ball.x - ownGoal(team, state.bounds).x) < 170
        && Math.abs(ball.y - state.bounds.centreY) < 190;
      targets.set(player, loose ? { x: ball.x, y: ball.y, sprint: true } : { ...keeperTarget(state, player), sprint: false });
      continue;
    }
    if (weHaveBall && player === owner) {
      const plan = carrierPlan(state, player);
      if (plan.action === 'dribble') targets.set(player, { x: plan.tx, y: plan.ty, sprint: plan.sprint });
      else {
        action = plan;
        targets.set(player, { x: player.x, y: player.y, sprint: false });
      }
      continue;
    }
    if (weHaveBall) {
      // support: push toward the attacked goal, spread wide, offer a lane ahead of the carrier
      const goal = attackGoal(team, state.bounds);
      const push = player.role === 'FW' ? 0.42 : player.role === 'MF' ? 0.3 : 0.14;
      const tx = player.homeX + (goal.x - player.homeX) * push;
      const ty = player.homeY + (owner.y - player.homeY) * 0.22;
      const makingRun = player.role === 'FW' && Math.abs(player.homeY - owner.y) > 60;
      targets.set(player, { x: tx, y: ty, sprint: makingRun });
      continue;
    }
    if (theyHaveBall && player === presser) {
      targets.set(player, { x: owner.x, y: owner.y, sprint: true });
      continue;
    }
    if (!owner && player === chaser) {
      const point = interceptPoint(ball);
      targets.set(player, { x: point.x, y: point.y, sprint: true });
      continue;
    }
    // default: hold formation, shaded toward the ball and a step goal-side when defending
    const shade = theyHaveBall ? 0.16 : 0.08;
    const goal = ownGoal(team, state.bounds);
    const tx = player.homeX + (ball.x - player.homeX) * shade + (goal.x - player.homeX) * (theyHaveBall ? 0.06 : 0);
    const ty = player.homeY + (ball.y - player.homeY) * shade;
    targets.set(player, { x: tx, y: ty, sprint: false });
  }
  return { targets, action };
}

/** A pass is worth making when the lane is not blocked: no opponent near the line between. */
export function passLaneClear(state, from, to) {
  for (const player of state.players) {
    if (player.team === from.team) continue;
    const t = Math.max(0, Math.min(1, ((player.x - from.x) * (to.x - from.x) + (player.y - from.y) * (to.y - from.y))
      / Math.max(1, (to.x - from.x) ** 2 + (to.y - from.y) ** 2)));
    const closestX = from.x + (to.x - from.x) * t;
    const closestY = from.y + (to.y - from.y) * t;
    if (Math.hypot(player.x - closestX, player.y - closestY) < 26) return false;
  }
  return true;
}

/** The human's best pass target: the team-mate most nearly in the aim direction, lane clear. */
export function bestPassTarget(state, carrier, aimAngle) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== carrier.team || mate === carrier) continue;
    const angle = Math.atan2(mate.y - carrier.y, mate.x - carrier.x);
    let diff = Math.abs(angle - aimAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    const lane = passLaneClear(state, carrier, mate) ? 0 : 0.6;
    const score = -diff - lane - distance(carrier, mate) * 0.0006;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}
