// The Kampung Cup ground: striped grass, every marking a real pitch has, a goal with a net at
// each end, and the apron and fences around it. Pure drawing — the match state never lives here.

import { PALETTE, PITCH, VIEW } from './config.js';

/** The goal mouth's vertical span, shared by the rules (match.js) and the drawing. */
export function goalMouth() {
  const centreY = PITCH.y + PITCH.height / 2;
  return { top: centreY - PITCH.goalWidth / 2, bottom: centreY + PITCH.goalWidth / 2, centreY };
}

/** The pitch rectangle's edges, for boundary rules. */
export function pitchBounds() {
  return {
    left: PITCH.x, right: PITCH.x + PITCH.width,
    top: PITCH.y, bottom: PITCH.y + PITCH.height,
    centreX: PITCH.x + PITCH.width / 2, centreY: PITCH.y + PITCH.height / 2,
  };
}

/** A tiny seeded random, so the grass texture is the same grass on every machine. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Grass speckle — hundreds of tiny light and dark flecks — scattered once, at boot. */
const SPECKLE = (() => {
  const random = seededRandom(4242);
  const flecks = [];
  for (let i = 0; i < 750; i += 1) {
    flecks.push({
      x: PITCH.x + random() * PITCH.width,
      y: PITCH.y + random() * PITCH.height,
      size: 1 + random() * 1.8,
      light: random() > 0.5,
    });
  }
  return flecks;
})();

/** Mown stripes across the grass plus the darker apron outside the lines. */
export function drawGrass(ctx) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.apron;
  ctx.fillRect(PITCH.x - 34, PITCH.y - 30, PITCH.width + 68, PITCH.height + 60);
  const stripes = 11;
  const stripeWidth = PITCH.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + i * stripeWidth, PITCH.y, stripeWidth + 1, PITCH.height);
    // a wash over the dark stripes deepens the mown contrast
    if (i % 2 === 1) {
      ctx.fillStyle = 'rgba(0,46,0,0.07)';
      ctx.fillRect(PITCH.x + i * stripeWidth, PITCH.y, stripeWidth + 1, PITCH.height);
    }
  }
  // the speckle: grass is not a billboard, up close
  for (const fleck of SPECKLE) {
    ctx.fillStyle = fleck.light ? 'rgba(255,255,230,0.05)' : 'rgba(0,40,0,0.06)';
    ctx.fillRect(fleck.x, fleck.y, fleck.size, fleck.size);
  }
  // the worn patch around the centre spot, where every kickoff scuffs the turf
  const b = pitchBounds();
  ctx.fillStyle = 'rgba(150,124,64,0.10)';
  ctx.beginPath(); ctx.arc(b.centreX, b.centreY, PITCH.centreRadius * 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(150,124,64,0.08)';
  ctx.beginPath(); ctx.arc(b.centreX, b.centreY, PITCH.centreRadius * 0.72, 0, Math.PI * 2); ctx.fill();
}

/** Every white line: halfway, centre circle, both boxes, spots and corner arcs. */
export function drawPitchMarkings(ctx) {
  const b = pitchBounds();
  ctx.strokeStyle = PALETTE.line;
  ctx.fillStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // halfway line and centre circle + spot
  ctx.beginPath(); ctx.moveTo(b.centreX, PITCH.y); ctx.lineTo(b.centreX, PITCH.y + PITCH.height); ctx.stroke();
  ctx.beginPath(); ctx.arc(b.centreX, b.centreY, PITCH.centreRadius, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(b.centreX, b.centreY, 4, 0, Math.PI * 2); ctx.fill();
  for (const side of [0, 1]) {
    const dir = side === 0 ? 1 : -1;
    const edgeX = side === 0 ? b.left : b.right;
    // penalty box and six-yard box
    ctx.strokeRect(
      Math.min(edgeX, edgeX + dir * PITCH.boxWidth),
      b.centreY - PITCH.boxHeight / 2, PITCH.boxWidth, PITCH.boxHeight,
    );
    ctx.strokeRect(
      Math.min(edgeX, edgeX + dir * PITCH.smallBoxWidth),
      b.centreY - PITCH.smallBoxHeight / 2, PITCH.smallBoxWidth, PITCH.smallBoxHeight,
    );
    // penalty spot and the D arc
    const spotX = edgeX + dir * 104;
    ctx.beginPath(); ctx.arc(spotX, b.centreY, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, b.centreY, 62, dir === 1 ? -0.74 : Math.PI - 0.74, dir === 1 ? 0.74 : Math.PI + 0.74, false);
    ctx.stroke();
  }
  // corner arcs: a quarter circle inside each corner
  const corners = [
    { x: b.left, y: PITCH.y, from: 0 },
    { x: b.left, y: PITCH.y + PITCH.height, from: -Math.PI / 2 },
    { x: b.right, y: PITCH.y, from: Math.PI / 2 },
    { x: b.right, y: PITCH.y + PITCH.height, from: Math.PI },
  ];
  for (const corner of corners) {
    ctx.beginPath();
    ctx.arc(corner.x, corner.y, PITCH.cornerRadius, corner.from, corner.from + Math.PI / 2);
    ctx.stroke();
  }
}

/** One goal: white posts and a diamond-mesh net behind the line, at either end. */
export function drawGoal(ctx, side) {
  const mouth = goalMouth();
  const b = pitchBounds();
  const edgeX = side === 0 ? b.left : b.right;
  const dir = side === 0 ? -1 : 1;
  const backX = edgeX + dir * PITCH.goalDepth;
  // net box
  ctx.fillStyle = 'rgba(240,244,238,0.20)';
  ctx.fillRect(Math.min(edgeX, backX), mouth.top, PITCH.goalDepth, PITCH.goalWidth);
  ctx.strokeStyle = 'rgba(240,244,238,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = mouth.top + (PITCH.goalWidth / 4) * i;
    ctx.beginPath(); ctx.moveTo(edgeX, y); ctx.lineTo(backX, y); ctx.stroke();
    const x = edgeX + dir * (PITCH.goalDepth / 4) * i;
    ctx.beginPath(); ctx.moveTo(x, mouth.top); ctx.lineTo(x, mouth.bottom); ctx.stroke();
  }
  // posts
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(edgeX, mouth.top);
  ctx.lineTo(backX, mouth.top);
  ctx.lineTo(backX, mouth.bottom);
  ctx.lineTo(edgeX, mouth.bottom);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(edgeX, mouth.top, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(edgeX, mouth.bottom, 4, 0, Math.PI * 2); ctx.fill();
}

/** The bamboo fence and the advertising boards (village sponsors) around the apron. */
export function drawSurround(ctx) {
  ctx.fillStyle = '#7a5c2e';
  ctx.fillRect(PITCH.x - 44, PITCH.y - 40, PITCH.width + 88, 6);
  ctx.fillRect(PITCH.x - 44, PITCH.y + PITCH.height + 34, PITCH.width + 88, 6);
  const boards = ['WARUNG BU TINI', 'KOPI KAMPUNG', 'BENGKEL PAK DE', 'TOKO BERAS JAYA', 'ES TEH SEGAR'];
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const boardWidth = (PITCH.width + 60) / boards.length;
  for (let i = 0; i < boards.length; i += 1) {
    const x = PITCH.x - 30 + i * boardWidth;
    ctx.fillStyle = i % 2 === 0 ? '#f5f2ea' : PALETTE.banner;
    ctx.fillRect(x + 3, PITCH.y + PITCH.height + 8, boardWidth - 6, 24);
    ctx.fillStyle = '#20301c';
    ctx.fillText(boards[i], x + boardWidth / 2, PITCH.y + PITCH.height + 25);
  }
}
