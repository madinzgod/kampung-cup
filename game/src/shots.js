// The screenshot scenes behind ?shot=kickoff|attack|goal|fulltime. Each one stages a real
// match state — real players, the real ball, the real scoreboard — and steps the real rules a
// few fixed steps, so the frame is what the game itself looks like, and the same scene always
// renders the same frame. Nothing here is drawn that the game does not draw.

import { STEP } from './config.js';
import { resetFormation } from './players.js';
import {
  PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, setupKickoff, stepMatch,
} from './match.js';

/** Find the nth player of a role on a team (players are stored team by team, in formation order). */
function findPlayer(state, team, role, nth) {
  let seen = 0;
  for (const player of state.players) {
    if (player.team === team && player.role === role) {
      if (seen === nth) return player;
      seen += 1;
    }
  }
  return null;
}

/** Put a player somewhere, facing somewhere, for a staged scene. */
function place(player, x, y, facing) {
  if (!player) return;
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.facing = facing;
}

/** The cover: kickoff formation, 0-0, the clock at 0:00, the ball on the centre spot. */
function stageKickoff(state) {
  setupKickoff(state, 0);
  state.phase = PHASE_PLAY; // frozen at the whistle: formation set, nobody has moved yet
  state.clock = 0;
  state.score = [0, 0];
  return { hint: 'ARROWS/WASD move  •  X pass  •  hold Z to shoot  •  SHIFT sprint' };
}

/** An attack: a home forward has just struck the ball — it is rising toward the far corner. */
function stageAttack(state) {
  resetFormation(state.players);
  state.phase = PHASE_PLAY;
  state.clock = 47;
  state.score = [1, 0];
  const shooter = findPlayer(state, 0, 'FW', 0);
  place(shooter, 905, 428, 0);
  place(findPlayer(state, 0, 'FW', 1), 985, 296, 0.3); // the far-post run
  place(findPlayer(state, 0, 'MF', 0), 795, 478, 0);
  place(findPlayer(state, 1, 'DF', 0), 1005, 356, Math.PI);
  place(findPlayer(state, 1, 'DF', 1), 1045, 486, Math.PI);
  place(findPlayer(state, 1, 'MF', 0), 880, 540, Math.PI);
  place(findPlayer(state, 1, 'GK', 0), 1172, 448, Math.PI);
  const ball = state.ball;
  ball.owner = null;
  ball.x = 952; ball.y = 414;
  ball.vx = 640; ball.vy = -36;
  ball.z = 20; ball.vz = 150;
  for (let i = 0; i < 7; i += 1) stepMatch(state, STEP);
  state.clock = 47; // the staged steps nudge the clock; the scene is at 0:47
  return { hint: null };
}

/** The goal moment: the ball in the net, the banner up, the crowd on its feet. */
function stageGoal(state) {
  resetFormation(state.players);
  state.phase = PHASE_GOAL;
  state.phaseTime = 0.85;
  state.clock = 63;
  state.score = [1, 0];
  state.lastScorer = 0;
  place(findPlayer(state, 0, 'FW', 0), 1108, 436, 0); // the scorer, wheeling away
  place(findPlayer(state, 0, 'FW', 1), 1010, 330, 0.4);
  place(findPlayer(state, 0, 'MF', 0), 905, 470, 0);
  place(findPlayer(state, 1, 'DF', 0), 1085, 350, Math.PI);
  place(findPlayer(state, 1, 'GK', 0), 1158, 486, Math.PI); // beaten, on the ground side
  const ball = state.ball;
  ball.owner = null;
  ball.x = 1204; ball.y = 428;
  ball.vx = 0; ball.vy = 0;
  ball.z = 0; ball.vz = 0;
  return { hint: null };
}

/** Full time: the result screen over the pitch, 2-1, the clock at FT. */
function stageFulltime(state) {
  resetFormation(state.players);
  state.phase = PHASE_FULLTIME;
  state.clock = 120;
  state.score = [2, 1];
  return { hint: null };
}

const SCENES = {
  kickoff: stageKickoff,
  attack: stageAttack,
  goal: stageGoal,
  fulltime: stageFulltime,
};

/**
 * Set `state` to the named scene (any other name is the kickoff cover) and return what the
 * caller should add: a hint line for the cover, or nothing.
 */
export function stageShot(name, state) {
  state.demo = true;
  const scene = SCENES[name] || stageKickoff;
  return scene(state);
}
