// Tiny WebAudio synth: no audio files to download. Everything is generated on the fly.
let ctx: AudioContext | null = null;
let muted = false;

export function loadMuted(): boolean {
  try {
    muted = localStorage.getItem("crw_muted") === "1";
  } catch {
    muted = false;
  }
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem("crw_muted", m ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
}

export function isMuted() {
  return muted;
}

/** Must be called from a user gesture at least once (mobile browsers require it). */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
  } catch {
    /* audio unsupported */
  }
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = "sine", vol = 0.18, slideTo?: number) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(at: number, dur: number, f0: number, f1: number, vol = 0.15) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(f0, t0);
  filter.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  pop() {
    tone(420, 0, 0.12, "sine", 0.25, 900);
    tone(900, 0.05, 0.1, "triangle", 0.12, 1300);
  },
  ding() {
    tone(988, 0, 0.18, "triangle", 0.2);
    tone(1319, 0.09, 0.32, "triangle", 0.2);
  },
  whoosh() {
    noise(0, 0.4, 300, 2600, 0.18);
  },
  tick() {
    tone(660, 0, 0.07, "square", 0.07);
  },
  go() {
    tone(880, 0, 0.25, "square", 0.1);
    tone(1320, 0.05, 0.3, "triangle", 0.12);
  },
  bonk() {
    tone(220, 0, 0.18, "sine", 0.3, 70);
    noise(0, 0.08, 900, 300, 0.12);
  },
  splat() {
    noise(0, 0.14, 1200, 250, 0.16);
    tone(160, 0, 0.12, "sine", 0.12, 80);
  },
  jingle() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.22, "triangle", 0.2));
    tone(1319, 0.5, 0.5, "triangle", 0.2);
    tone(1047, 0.5, 0.5, "sine", 0.12);
  },
  sad() {
    [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.26, "sine", 0.18));
  },
};
