// Everything Kampung Cup draws, in one place: the ground, the crowd, the players and ball,
// the scoreboard that never leaves the screen, and the title, countdown, goal and full-time
// overlays. match.js decides what is true; this file only shows it.

import { COUNTDOWN_SECONDS, FONT, PALETTE, TEAMS, VIEW } from './config.js';
import { drawGrass, drawPitchMarkings, drawGoal, drawSurround } from './pitch.js';
import { drawStands, drawCrowd, drawConfetti } from './crowd.js';
import { drawPlayer, drawStaminaBar } from './players.js';
import { drawBall } from './ball.js';
import {
  PHASE_COUNTDOWN, PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE,
  activePlayer, clockText,
} from './match.js';

export const SCREEN_WIDTH = VIEW.width;
export const SCREEN_HEIGHT = VIEW.height;

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 8);
  ctx.fill();
  ctx.stroke();
}

function centredText(ctx, text, x, y, size, colour, bold) {
  ctx.fillStyle = colour || PALETTE.text;
  ctx.font = `${bold === false ? '' : 'bold '}${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

/** The scoreboard: always on screen, in every phase — teams, score, clock, stamina hint. */
export function drawScoreboard(ctx, state) {
  panel(ctx, VIEW.width / 2 - 215, 76, 430, 38);
  const y = 102;
  ctx.textAlign = 'right';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText(TEAMS[0].short, VIEW.width / 2 - 108, y);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score[0]}  -  ${state.score[1]}`, VIEW.width / 2 - 28, y);
  ctx.textAlign = 'left';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillStyle = '#7ea4f2';
  ctx.fillText(TEAMS[1].short, VIEW.width / 2 + 62, y);
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 21px ${FONT}`;
  ctx.textAlign = 'right';
  const label = state.phase === PHASE_FULLTIME ? 'FT' : clockText(state);
  ctx.fillText(label, VIEW.width / 2 + 198, y);
  // team stamina pips under the names: the side's average legs, at a glance
  for (const team of [0, 1]) {
    const squad = state.players.filter((p) => p.team === team && p.role !== 'GK');
    const average = squad.reduce((sum, p) => sum + p.stamina, 0) / squad.length / 100;
    const x = team === 0 ? VIEW.width / 2 - 148 : VIEW.width / 2 + 66;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x, y + 6, 52, 4);
    ctx.fillStyle = average > 0.3 ? PALETTE.stamina : PALETTE.staminaLow;
    ctx.fillRect(x, y + 6, 52 * average, 4);
  }
}

/** The shot-charge bar over the active player while a shot is being wound up. */
export function drawChargeBar(ctx, state) {
  if (!state.charging) return;
  const me = activePlayer(state);
  const width = 46;
  ctx.fillStyle = 'rgba(10,14,10,0.7)';
  ctx.fillRect(me.x - width / 2 - 1, me.y - 66, width + 2, 8);
  ctx.fillStyle = PALETTE.charge;
  ctx.fillRect(me.x - width / 2, me.y - 65, width * state.charge, 6);
}

/** The 3-2-1 over the centre circle while the teams wait for the whistle. */
export function drawCountdown(ctx, state) {
  const number = Math.max(1, 3 - Math.floor(state.phaseTime / (COUNTDOWN_SECONDS / 3)));
  ctx.fillStyle = 'rgba(8,12,8,0.35)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centredText(ctx, String(number), VIEW.width / 2, VIEW.height / 2 + 30, 110, '#ffd83d');
  centredText(ctx, 'KICK OFF', VIEW.width / 2, VIEW.height / 2 - 62, 30, PALETTE.text);
}

/** The GOAL banner: scorer's team, the new score, confetti over everything. */
export function drawGoalBanner(ctx, state, confetti) {
  drawConfetti(ctx, confetti, state.phaseTime);
  const team = TEAMS[state.lastScorer];
  ctx.fillStyle = 'rgba(8,12,8,0.30)';
  ctx.fillRect(0, VIEW.height / 2 - 96, VIEW.width, 168);
  centredText(ctx, 'GOAL!', VIEW.width / 2, VIEW.height / 2 - 6, 96, '#ffd83d');
  centredText(ctx, `${team.name}  •  ${state.score[0]} - ${state.score[1]}`, VIEW.width / 2, VIEW.height / 2 + 48, 30, PALETTE.text);
}

/** The title screen: the game's name over the ground, the teams, and how to play. */
export function drawTitleScreen(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,8,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centredText(ctx, 'KAMPUNG CUP', VIEW.width / 2, 268, 84, '#ffd83d');
  centredText(ctx, 'sepak bola kampung — five-a-side village league', VIEW.width / 2, 306, 22, PALETTE.text);
  centredText(ctx, `${TEAMS[0].name}  vs  ${TEAMS[1].name}`, VIEW.width / 2, 356, 28, PALETTE.text);
  const lines = [
    'Move: Arrow keys or WASD        Sprint: Shift (watch the stamina bar)',
    'Pass: X — to the team-mate you are facing      Shoot: hold Z, release to fire',
    'Switch player: C        First to the whistle at 2:00 wins the kampung bragging rights',
  ];
  lines.forEach((line, i) => centredText(ctx, line, VIEW.width / 2, 420 + i * 30, 19, PALETTE.muted, false));
  centredText(ctx, 'PRESS ENTER TO KICK OFF', VIEW.width / 2, 540, 26, '#ffd83d');
}

/** Full time: the result over the pitch, and the way back in. */
export function drawFulltimeScreen(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,8,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  centredText(ctx, 'FULL TIME', VIEW.width / 2, 300, 54, PALETTE.text);
  centredText(ctx, `${TEAMS[0].name}  ${state.score[0]}  -  ${state.score[1]}  ${TEAMS[1].name}`, VIEW.width / 2, 372, 40, '#ffd83d');
  const verdict = state.score[0] === state.score[1]
    ? 'Honours even — the kampung demands a rematch'
    : `${state.score[0] > state.score[1] ? TEAMS[0].name : TEAMS[1].name} take the bragging rights!`;
  centredText(ctx, verdict, VIEW.width / 2, 420, 22, PALETTE.text);
  centredText(ctx, 'PRESS ENTER TO PLAY AGAIN', VIEW.width / 2, 492, 24, '#ffd83d');
}

/** One whole frame. `crowd` and `confetti` are the objects crowd.js built at boot. */
export function drawFrame(ctx, state, crowd, confetti, time) {
  drawGrass(ctx);
  drawStands(ctx);
  const excitement = state.phase === PHASE_GOAL ? 1 : 0;
  drawCrowd(ctx, crowd, time, excitement);
  drawSurround(ctx);
  drawPitchMarkings(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  // players sorted by y so lower ones overlap higher ones, ball last when low
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) {
    const celebrating = state.phase === PHASE_GOAL && player.team === state.lastScorer;
    drawPlayer(ctx, player, !state.demo && player === activePlayer(state), celebrating, time);
  }
  drawBall(ctx, state.ball);
  if (!state.demo && state.phase === PHASE_PLAY) {
    drawStaminaBar(ctx, activePlayer(state));
    drawChargeBar(ctx, state);
  }
  drawScoreboard(ctx, state);
  if (state.phase === PHASE_COUNTDOWN) drawCountdown(ctx, state);
  if (state.phase === PHASE_GOAL) drawGoalBanner(ctx, state, confetti);
  if (state.phase === PHASE_TITLE) drawTitleScreen(ctx, state);
  if (state.phase === PHASE_FULLTIME) drawFulltimeScreen(ctx, state);
}
