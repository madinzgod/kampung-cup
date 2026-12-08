// Tiny WebAudio bleeps for Kampung Cup: a kick thump, the referee's whistle and a short crowd
// roar, all synthesised — no audio files. Sound starts on the first key press (browser rules)
// and every failure is silent: the game never depends on it.

let context = null;
let noiseBuffer = null;

/** Create the audio context on first use; returns null where WebAudio is unavailable. */
export function audioContext() {
  if (context) return context;
  try {
    context = new (window.AudioContext || window.webkitAudioContext)();
    const length = context.sampleRate;
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  } catch {
    context = null;
  }
  return context;
}

/** One short sine blip at `frequency`, sliding to `slideTo`, over `seconds`. */
export function playBlip(frequency, seconds, slideTo, volume) {
  const ctx = audioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(frequency, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}

/** The thump of boot on ball; harder kicks sound deeper. */
export function playKick(power) {
  playBlip(120 + power * 60, 0.09, 55, 0.25);
}

/** The referee's whistle: two quick trills for full time, one for a goal. */
export function playWhistle(long) {
  const ctx = audioContext();
  if (!ctx) return;
  const times = long ? [0, 0.28, 0.56] : [0];
  for (const offset of times) {
    setTimeout(() => playBlip(2350, 0.16, 2250, 0.12), offset * 1000);
  }
}

/** A burst of filtered noise: the crowd roaring at a goal. */
export function playCrowdRoar() {
  const ctx = audioContext();
  if (!ctx || !noiseBuffer) return;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 700;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.6);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
  source.stop(ctx.currentTime + 1.7);
}
