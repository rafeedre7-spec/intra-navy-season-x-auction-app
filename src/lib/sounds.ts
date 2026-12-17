"use client";

/**
 * Broadcast-style sound effects, synthesised with the Web Audio API (no audio files to host).
 * Browsers only allow audio after a user gesture, so sound starts disabled until the viewer
 * taps the speaker button; the choice is remembered on that device.
 */

const STORAGE_KEY = "inx-sound";
type Listener = (enabled: boolean) => void;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let reverb: ConvolverNode | null = null;
let enabled = false;
const listeners = new Set<Listener>();

export function soundEnabled(): boolean {
  return enabled;
}

export function onSoundChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Reads the saved preference. Audio still needs a tap to unlock on first use in a session. */
export function loadSoundPreference(): boolean {
  try {
    enabled = localStorage.getItem(STORAGE_KEY) === "on";
  } catch {
    enabled = false;
  }
  return enabled;
}

function build(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 6;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.2;
  limiter.connect(ctx.destination);

  master = ctx.createGain();
  master.gain.value = 0.85;
  master.connect(limiter);

  // Small-hall reverb from a decaying noise impulse.
  reverb = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 2.2);
  const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  reverb.buffer = impulse;
  const wet = ctx.createGain();
  wet.gain.value = 0.28;
  reverb.connect(wet).connect(master);
  return ctx;
}

/** Call from a click/tap handler. */
export async function setSoundEnabled(on: boolean): Promise<void> {
  enabled = on;
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    /* private mode */
  }
  if (on) {
    const c = build();
    if (c && c.state !== "running") await c.resume().catch(() => {});
    tick();
  }
  listeners.forEach((l) => l(on));
}

/** Resume a suspended context on any later user gesture (e.g. after the tab slept). */
export function unlockOnGesture(): () => void {
  const handler = () => {
    if (enabled) {
      const c = build();
      if (c && c.state !== "running") void c.resume();
    }
  };
  window.addEventListener("pointerdown", handler);
  window.addEventListener("keydown", handler);
  return () => {
    window.removeEventListener("pointerdown", handler);
    window.removeEventListener("keydown", handler);
  };
}

function ready(): AudioContext | null {
  if (!enabled) return null;
  const c = build();
  if (!c || !master) return null;
  if (c.state !== "running") void c.resume();
  return c;
}

// ---------- building blocks ----------

function noiseBuffer(c: AudioContext, seconds: number): AudioBuffer {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function envGain(c: AudioContext, t: number, peak: number, attack: number, decay: number): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function out(c: AudioContext, node: AudioNode, wet = true) {
  node.connect(master!);
  if (wet && reverb) node.connect(reverb);
  void c;
}

/** Wooden gavel strike: pitched thump + short filtered click. */
function gavel(c: AudioContext, t: number, level = 1) {
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
  const g = envGain(c, t, 0.9 * level, 0.004, 0.18);
  o.connect(g);
  out(c, g);
  o.start(t);
  o.stop(t + 0.25);

  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c, 0.05);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2200;
  bp.Q.value = 1.2;
  const ng = envGain(c, t, 0.55 * level, 0.001, 0.04);
  n.connect(bp).connect(ng);
  out(c, ng);
  n.start(t);
}

/** Bell-like tone (triangle + octave sine). */
function chime(c: AudioContext, t: number, freq: number, level = 0.25, decay = 1.3) {
  for (const [type, mult, lvl] of [
    ["triangle", 1, level],
    ["sine", 2, level * 0.35],
  ] as const) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = freq * mult;
    const g = envGain(c, t, lvl, 0.006, decay);
    o.connect(g);
    out(c, g);
    o.start(t);
    o.stop(t + decay + 0.1);
  }
}

/** Brass-like voice: detuned saws through an opening low-pass filter. */
function brass(c: AudioContext, t: number, freq: number, dur: number, level = 0.12) {
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(700, t);
  lp.frequency.linearRampToValueAtTime(2600, t + 0.08);
  lp.frequency.linearRampToValueAtTime(1500, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + 0.04);
  g.gain.setValueAtTime(level, t + Math.max(0.05, dur - 0.12));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
  lp.connect(g);
  out(c, g);
  for (const cents of [-7, 0, 7]) {
    const o = c.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = freq;
    o.detune.value = cents;
    o.connect(lp);
    o.start(t);
    o.stop(t + dur + 0.3);
  }
}

/** Cymbal swell (high-passed noise). */
function swell(c: AudioContext, t: number, dur: number, level = 0.12) {
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c, dur + 1.5);
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 5000;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.4);
  n.connect(hp).connect(g);
  out(c, g);
  n.start(t);
}

function tick() {
  const c = ready();
  if (!c) return;
  chime(c, c.currentTime + 0.01, 1318.5, 0.08, 0.25);
}

// ---------- public cues ----------

/** SOLD: two gavel strikes, then a bright rising C-major chime. */
export function playSold() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime + 0.03;
  gavel(c, t);
  gavel(c, t + 0.17, 0.85);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => chime(c, t + 0.42 + i * 0.085, f, 0.2));
}

/** NEW RECORD: gavel, brass fanfare and cymbal swell resolving on a full chord. */
export function playRecord() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime + 0.03;
  gavel(c, t, 1);
  swell(c, t + 0.1, 1.1, 0.1);
  const notes: Array<[number, number, number]> = [
    [392.0, 0.0, 0.14],
    [523.25, 0.16, 0.14],
    [659.25, 0.32, 0.14],
    [783.99, 0.48, 0.5],
  ];
  for (const [f, at, d] of notes) brass(c, t + 0.25 + at, f, d);
  for (const f of [523.25, 659.25, 783.99, 1046.5]) brass(c, t + 1.05, f, 1.3, 0.07);
  [1567.98, 2093.0, 2637.02, 3135.96].forEach((f, i) => chime(c, t + 1.05 + i * 0.07, f, 0.06, 1.6));
}

/** UNSOLD: a soft muted knock and a gentle falling minor third. */
export function playUnsold() {
  const c = ready();
  if (!c) return;
  const t = c.currentTime + 0.03;
  gavel(c, t, 0.45);
  for (const [f, at] of [
    [329.63, 0.2],
    [261.63, 0.48],
  ] as const) {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = f;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1100;
    const g = envGain(c, t + at, 0.16, 0.02, 0.7);
    o.connect(lp).connect(g);
    out(c, g);
    o.start(t + at);
    o.stop(t + at + 0.9);
  }
}
