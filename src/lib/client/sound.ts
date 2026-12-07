/**
 * Countdown and shutter sounds, made with Web Audio so there are no files to load.
 * Browsers only allow sound after a tap, so call unlockSound() from the tap that starts shooting.
 */
let ctx: AudioContext | null = null;

export function unlockSound() {
  if (typeof window === "undefined" || !("AudioContext" in window)) return;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
}

function beep(frequency: number, duration: number, volume: number) {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

/** One second of the countdown. The last second is higher, so people know the photo is next. */
export function countdownTick(secondsLeft: number) {
  if (secondsLeft === 1) beep(1320, 0.18, 0.22);
  else beep(880, 0.12, 0.16);
}

/** A soft click as the photo is taken. */
export function shutterSound() {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const length = Math.floor(ctx.sampleRate * 0.08);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 2400;
  const gain = ctx.createGain();
  gain.gain.value = 0.5;
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(t);
}
