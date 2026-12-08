// Kampung Cup's boot and heartbeat: set up the canvas, the crowd and the match, then run the
// fixed-step loop — step the match, draw the frame — forever. With ?shot=<scene> in the URL it
// instead stages that one scene, draws it, and stops: that is how the screenshots are taken.

import { STEP, VIEW } from './config.js';
import { bindInput } from './input.js';
import { buildCrowd, buildConfetti } from './crowd.js';
import { createMatch, stepMatch, PHASE_GOAL, PHASE_FULLTIME } from './match.js';
import { drawFrame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const status = document.getElementById('status');
const crowd = buildCrowd();
const confetti = buildConfetti();
const state = createMatch();

bindInput(canvas);

/** Keep the screen-reader status line honest about the phase, cheaply (only on change). */
let lastPhase = '';
function announcePhase() {
  if (state.phase === lastPhase) return;
  lastPhase = state.phase;
  if (state.phase === PHASE_GOAL) status.textContent = `Goal! The score is ${state.score[0]} to ${state.score[1]}.`;
  else if (state.phase === PHASE_FULLTIME) status.textContent = `Full time. Final score ${state.score[0]} to ${state.score[1]}. Press Enter to play again.`;
}

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  // Screenshot mode: stage the scene, draw it a few times so trails and confetti settle, then
  // flag readiness for the headless browser and stop.
  const staged = stageShot(shotName, state);
  for (let frame = 0; frame < 3; frame += 1) {
    drawFrame(ctx, state, crowd, confetti, 1.25);
    if (staged.hint) {
      ctx.fillStyle = 'rgba(8,12,8,0.72)';
      ctx.fillRect(VIEW.width / 2 - 330, VIEW.height - 40, 660, 30);
      ctx.fillStyle = '#f5f2ea';
      ctx.font = 'bold 16px "Trebuchet MS", "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(staged.hint, VIEW.width / 2, VIEW.height - 19);
    }
  }
  window.__shotReady = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (accumulator >= STEP) {
      stepMatch(state, STEP);
      accumulator -= STEP;
    }
    announcePhase();
    drawFrame(ctx, state, crowd, confetti, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
