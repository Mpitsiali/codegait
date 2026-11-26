/** Tiny WebAudio blips. No files to load. Silently does nothing if audio is unavailable. */

let ctx: AudioContext | null = null;

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export type Sound = "key" | "error" | "round" | "finish" | "level";

export function play(sound: Sound): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    switch (sound) {
      case "key":
        tone(1400 + Math.random() * 200, 0, 0.025, "triangle", 0.025);
        break;
      case "error":
        tone(160, 0, 0.09, "sawtooth", 0.035);
        break;
      case "round":
        tone(660, 0, 0.09, "sine", 0.06);
        tone(990, 0.08, 0.14, "sine", 0.06);
        break;
      case "finish":
        [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.18, "sine", 0.06));
        break;
      case "level":
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.22, "triangle", 0.06));
        break;
    }
  } catch {
    /* audio unavailable */
  }
}
