// The match itself: the state of one Kampung Cup game and every rule that moves it — kickoff,
// possession, passes, shots, goals, the clock and full time. Rendering lives in render.js; this
// file only decides what is true. Phases: title, countdown, play, goal, fulltime.

import {
  BALL, CELEBRATION_SECONDS, COUNTDOWN_SECONDS, MATCH_SECONDS, PLAYER, SHOOT,
} from './config.js';
import { pitchBounds, goalMouth } from './pitch.js';
import { createSquads, resetFormation, movePlayer, separatePlayers } from './players.js';
import { createBall, resetBall, kickBall, updateBall, ballSpeed } from './ball.js';
import { decideTeamActions, bestPassTarget, attackGoal } from './ai.js';
import { input, moveVector, takePress } from './input.js';
import { playKick, playWhistle, playCrowdRoar } from './audio.js';

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

/** A fresh match: squads, ball, score and clock, waiting on the title screen. */
export function createMatch() {
  const bounds = pitchBounds();
  const players = createSquads(bounds);
  return {
    bounds,
    players,
    ball: createBall(bounds.centreX, bounds.centreY),
    phase: PHASE_TITLE,
    phaseTime: 0,
    clock: 0,
    score: [0, 0],
    activeIndex: 4, // the human starts on a home forward
    charge: 0,
    charging: false,
    lastScorer: -1,
    kickoffTeam: 0,
    demo: false,
    events: [],
  };
}

/** The human's active player object. */
export function activePlayer(state) {
  return state.players[state.activeIndex];
}

/** Start (or restart) the match: score and clock to zero, then the kickoff countdown. */
export function startMatch(state) {
  state.score = [0, 0];
  state.clock = 0;
  state.kickoffTeam = 0;
  state.lastScorer = -1;
  setupKickoff(state, 0);
}

/** Everyone to formation, ball on the spot, countdown running. `team` takes the kickoff. */
export function setupKickoff(state, team) {
  resetFormation(state.players);
  resetBall(state.ball, state.bounds.centreX, state.bounds.centreY);
  state.kickoffTeam = team;
  state.phase = PHASE_COUNTDOWN;
  state.phaseTime = 0;
  state.charge = 0;
  state.charging = false;
  // the kicking team's midfielder starts on the ball
  const taker = state.players.find((p) => p.team === team && p.role === 'MF');
  if (taker) {
    taker.x = state.bounds.centreX - (team === 0 ? 20 : -20);
    taker.y = state.bounds.centreY;
    state.ball.owner = taker;
  }
  if (team === 0 && !state.demo) {
    const mf = state.players.findIndex((p) => p.team === 0 && p.role === 'MF');
    if (mf >= 0) state.activeIndex = mf;
  }
}

/** Switch the human's control to the home player nearest the ball (not the keeper). */
export function switchActivePlayer(state) {
  let best = -1;
  let bestDistance = Infinity;
  state.players.forEach((player, index) => {
    if (player.team !== 0 || player.role === 'GK' || index === state.activeIndex) return;
    const d = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
    if (d < bestDistance) { bestDistance = d; best = index; }
  });
  if (best >= 0) state.activeIndex = best;
}

/** The clock as the scoreboard shows it: minutes:seconds, never past full time. */
export function clockText(state) {
  const total = Math.min(MATCH_SECONDS, Math.floor(state.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Kick the ball toward a point with a pass's pace, aimed a touch ahead of a moving receiver. */
export function passBall(state, from, target) {
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const angle = Math.atan2(ty - from.y, tx - from.x);
  kickBall(state.ball, angle, BALL.passSpeed, 0);
  playKick(0.4);
}

/** Shoot: power 0..1 maps to pace and lift — a full-power shot rises over the keeper. */
export function shootBall(state, from, power) {
  const goal = attackGoal(from.team, state.bounds);
  const angle = Math.atan2(goal.y - from.y, goal.x - from.x);
  const speed = SHOOT.minPower + (SHOOT.maxPower - SHOOT.minPower) * power;
  kickBall(state.ball, angle, speed, 120 + power * 320);
  playKick(power);
}

/** A goal for `team`: score it, roar, whistle, celebrate, then the other side kicks off. */
function awardGoal(state, team) {
  state.score[team] += 1;
  state.lastScorer = team;
  state.phase = PHASE_GOAL;
  state.phaseTime = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  playWhistle(false);
  playCrowdRoar();
}

/** Is the ball over a goal line inside the mouth? Returns the scoring team or -1. */
function goalScored(state) {
  const mouth = goalMouth();
  const ball = state.ball;
  if (ball.y <= mouth.top || ball.y >= mouth.bottom) return -1;
  if (ball.x < state.bounds.left - 4) return 1;
  if (ball.x > state.bounds.right + 4) return 0;
  return -1;
}

/** Keep a loose ball in play: bounce off the goal posts, stop at the lines (no throw-ins). */
function containBall(state) {
  const ball = state.ball;
  const mouth = goalMouth();
  const b = state.bounds;
  const inMouthBand = ball.y > mouth.top && ball.y < mouth.bottom;
  if (ball.y < b.top + BALL.radius) { ball.y = b.top + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.6; }
  if (ball.y > b.bottom - BALL.radius) { ball.y = b.bottom - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.6; }
  for (const side of [0, 1]) {
    const lineX = side === 0 ? b.left : b.right;
    const postTop = mouth.top;
    const postBottom = mouth.bottom;
    for (const postY of [postTop, postBottom]) {
      const d = Math.hypot(ball.x - lineX, ball.y - postY);
      if (d < BALL.radius + 3) {
        const angle = Math.atan2(ball.y - postY, ball.x - lineX);
        ball.vx = Math.cos(angle) * Math.max(120, ballSpeed(ball) * 0.7);
        ball.vy = Math.sin(angle) * Math.max(120, ballSpeed(ball) * 0.7);
      }
    }
    if (!inMouthBand) {
      if (side === 0 && ball.x < lineX + BALL.radius) { ball.x = lineX + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.6; }
      if (side === 1 && ball.x > lineX - BALL.radius) { ball.x = lineX - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.6; }
    } else if (ball.x < b.left - 30 || ball.x > b.right + 30) {
      ball.vx = 0; ball.vy = 0; // deep in the net: dead ball, the goal check already fired
    }
  }
}

/** Give the ball to a player who has run onto it, if it is slow enough to gather. */
function tryCollect(state) {
  const ball = state.ball;
  if (ball.owner || ball.z > 6) return;
  if (ballSpeed(ball) > 330) return;
  for (const player of state.players) {
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < PLAYER.reach + BALL.radius) {
      ball.owner = player;
      if (player.team === 0 && !state.demo) {
        const index = state.players.indexOf(player);
        if (player.role !== 'GK') state.activeIndex = index;
      }
      return;
    }
  }
}

/** The human's turn with the ball and without it: move, pass, charge a shot, switch player. */
function updateHuman(state, dt) {
  const me = activePlayer(state);
  const move = moveVector();
  const hasBall = state.ball.owner === me;
  if (move.x !== 0 || move.y !== 0) {
    const reach = 2600;
    movePlayer(me, me.x + move.x * reach, me.y + move.y * reach, input.sprint, dt);
    me.facing = Math.atan2(move.y, move.x);
  } else {
    movePlayer(me, me.x, me.y, false, dt);
  }
  if (takePress('switchPressed') && !hasBall) switchActivePlayer(state);
  if (hasBall && takePress('passPressed')) {
    const aim = (move.x !== 0 || move.y !== 0) ? Math.atan2(move.y, move.x) : me.facing;
    const target = bestPassTarget(state, me, aim);
    if (target) passBall(state, me, target);
    return;
  }
  if (hasBall) {
    if (input.shootHeld) {
      state.charging = true;
      state.charge = Math.min(1, state.charge + dt / SHOOT.chargeSeconds);
    } else if (state.charging) {
      shootBall(state, me, 0.3 + state.charge * 0.7);
      state.charging = false;
      state.charge = 0;
    }
  } else {
    state.charging = false;
    state.charge = 0;
  }
}

/** One fixed step of the match; the only function main.js calls to advance the world. */
export function stepMatch(state, dt) {
  state.phaseTime += dt;
  if (state.phase === PHASE_TITLE) {
    if (!state.demo && takePress('enterPressed')) startMatch(state);
    return;
  }
  if (state.phase === PHASE_FULLTIME) {
    if (!state.demo && takePress('enterPressed')) startMatch(state);
    return;
  }
  if (state.phase === PHASE_COUNTDOWN) {
    if (state.phaseTime >= COUNTDOWN_SECONDS) {
      state.phase = PHASE_PLAY;
      state.phaseTime = 0;
    }
    return;
  }
  if (state.phase === PHASE_GOAL) {
    updateBall(state.ball, dt);
    if (state.phaseTime >= CELEBRATION_SECONDS) setupKickoff(state, 1 - state.lastScorer);
    return;
  }
  // PHASE_PLAY
  state.clock += dt;
  if (state.clock >= MATCH_SECONDS) {
    state.clock = MATCH_SECONDS;
    state.phase = PHASE_FULLTIME;
    state.phaseTime = 0;
    playWhistle(true);
    return;
  }
  // both teams' brains decide: the away side in full, the home side for everyone but the
  // human's active player (and for the keeper's clearances)
  const plans = new Map();
  for (const team of [0, 1]) plans.set(team, decideTeamActions(state, team));
  for (const team of [0, 1]) {
    const plan = plans.get(team);
    if (!plan || !plan.action) continue;
    const carrier = state.ball.owner;
    if (!carrier || carrier.team !== team) continue;
    if (!state.demo && team === 0 && carrier.role !== 'GK') continue; // the human decides
    if (plan.action.action === 'pass') passBall(state, carrier, plan.action.target);
    else if (plan.action.action === 'shoot') shootBall(state, carrier, plan.action.power);
  }
  // move everyone
  for (const player of state.players) {
    if (!state.demo && player.team === 0 && player === activePlayer(state)) continue;
    const plan = plans.get(player.team);
    const target = plan ? plan.targets.get(player) : null;
    if (target) movePlayer(player, target.x, target.y, target.sprint, dt);
    else movePlayer(player, player.homeX, player.homeY, false, dt);
  }
  if (!state.demo) updateHuman(state, dt);
  separatePlayers(state.players);
  updateBall(state.ball, dt);
  containBall(state);
  const scorer = goalScored(state);
  if (scorer >= 0) {
    awardGoal(state, scorer);
    return;
  }
  tryCollect(state);
}
