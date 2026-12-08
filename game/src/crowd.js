// The crowd: rows of drawn villagers on the bamboo stands around the pitch. They idle with a
// slow wave and jump in unison when a goal goes in, while confetti falls. Deterministic —
// positions and colours come from a seeded generator, so screenshots always match.

import { PALETTE, PITCH, VIEW } from './config.js';

const FAN_COLOURS = ['#e5534b', '#f2c230', '#4fc3f7', '#7ed957', '#f5f2ea', '#ff9f43', '#c86dd7', '#54a0ff'];
const SKIN_TONES = ['#8a5a34', '#c98d54', '#6e4525', '#a06a3a'];

/** A tiny seeded random so the crowd is the same crowd on every machine. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Every fan on both stands, built once: position, shirt colour and wave phase. */
export function buildCrowd() {
  const random = seededRandom(20261208);
  const fans = [];
  const addStand = (x0, y0, rows, perRow, width) => {
    for (let row = 0; row < rows; row += 1) {
      for (let i = 0; i < perRow; i += 1) {
        fans.push({
          x: x0 + (i / (perRow - 1)) * width + (random() - 0.5) * 6,
          y: y0 + row * 17,
          colour: FAN_COLOURS[Math.floor(random() * FAN_COLOURS.length)],
          skin: SKIN_TONES[Math.floor(random() * SKIN_TONES.length)],
          phase: random() * Math.PI * 2,
        });
      }
    }
  };
  addStand(70, 22, 3, 74, VIEW.width - 140); // north stand, above the pitch
  addStand(70, VIEW.height - 62, 3, 74, VIEW.width - 140); // south stand
  addStand(14, PITCH.y + 30, 16, 2, 10); // west bank, beside the pitch
  addStand(VIEW.width - 26, PITCH.y + 30, 16, 2, 10); // east bank
  return fans;
}

/** The stand structures themselves: bench rows and a corrugated roof over the north stand. */
export function drawStands(ctx) {
  ctx.fillStyle = PALETTE.standA;
  ctx.fillRect(48, 12, VIEW.width - 96, 58);
  ctx.fillRect(48, VIEW.height - 70, VIEW.width - 96, 58);
  ctx.fillStyle = PALETTE.standB;
  for (let row = 0; row < 3; row += 1) {
    ctx.fillRect(48, 12 + row * 19, VIEW.width - 96, 3);
    ctx.fillRect(48, VIEW.height - 70 + row * 19, VIEW.width - 96, 3);
  }
  ctx.fillStyle = PALETTE.roof;
  ctx.fillRect(40, 2, VIEW.width - 80, 9);
}

/**
 * Draw every fan. `excitement` runs 0 (idle wave) to 1 (goal eruption): at 1 the whole crowd
 * jumps together and throws its arms up.
 */
export function drawCrowd(ctx, fans, time, excitement) {
  for (const fan of fans) {
    const wave = Math.sin(time * 2.1 + fan.phase + fan.x * 0.012);
    const bounce = excitement > 0
      ? Math.abs(Math.sin(time * 11 + fan.phase)) * 9 * excitement
      : Math.max(0, wave) * 2.2;
    const y = fan.y - bounce;
    ctx.fillStyle = fan.skin;
    ctx.beginPath(); ctx.arc(fan.x, y, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fan.colour;
    ctx.fillRect(fan.x - 4.3, y + 3.6, 8.6, 7.4);
    if (excitement > 0.4) {
      ctx.strokeStyle = fan.skin;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(fan.x - 3.6, y + 4.8); ctx.lineTo(fan.x - 7.2, y - 3.6);
      ctx.moveTo(fan.x + 3.6, y + 4.8); ctx.lineTo(fan.x + 7.2, y - 3.6);
      ctx.stroke();
    }
  }
}

/** Confetti pieces for a goal: recycled squares that fall and spin while `active`. */
export function buildConfetti() {
  const random = seededRandom(777);
  const pieces = [];
  for (let i = 0; i < 130; i += 1) {
    pieces.push({
      x: random() * VIEW.width,
      y: random() * 820 - 120,
      speed: 60 + random() * 130,
      drift: (random() - 0.5) * 40,
      size: 4 + random() * 4,
      colour: FAN_COLOURS[Math.floor(random() * FAN_COLOURS.length)],
      spin: random() * Math.PI,
    });
  }
  return pieces;
}

/** Advance and draw the confetti for one frame; `age` is seconds since the goal. */
export function drawConfetti(ctx, pieces, age) {
  for (const piece of pieces) {
    const y = piece.y + piece.speed * age;
    if (y > VIEW.height + 10) continue;
    const x = piece.x + Math.sin(age * 2 + piece.spin) * 18 + piece.drift * age * 0.3;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(piece.spin + age * 3);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}
