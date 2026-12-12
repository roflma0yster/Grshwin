// Microphone matching for "Wait for me". Pure: no React, no browser APIs, no timers.
//
// It does NOT transcribe free playing. The app already knows which notes the current step expects, so it only
// VERIFIES them: for each expected note it looks for a spectral peak at the note's fundamental, well above the
// local noise level, that is clearly stronger than the neighbouring semitones, and that began with a fresh attack
// since the last step was passed. It never claims that a wrong note was played.
//
// Known limits (also stated in the UI): dense chords, heavy pedal, very low notes (below about A2 the semitones
// are closer than one frequency bin, so the octave above is listened for instead) and notes played faster than
// about five a second.

export const TUNING_CENTS = 35; // how far a note may be out of tune and still count
export const PRESENT_RATIO = 8; // fundamental peak must be this many times the local median level
export const NEIGHBOUR_RATIO = 1.3; // ...and this many times stronger than an unexpected neighbouring semitone
export const ALIAS_RATIO = 1; // a note an octave (or a twelfth) below this strong is probably its source, not an echo
export const RELATIVE_MIN = 0.03; // ...and at least this fraction of the strongest peak in the frame (about -30 dB)
export const RISE_RATIO = 1.8; // a new attack lifts a note's energy at least this much above its recent minimum
export const RISE_LOOKBACK = 6; // frames (about 180 ms)
export const STABLE_FRAMES = 2; // frames a note must stay present before the step passes (about 60 ms)
export const HISTORY_FRAMES = 100; // about 3 s: a chord's notes may be struck a little apart
export const CALIBRATION_FRAMES = 45; // about 1.4 s of room noise
export const MIN_GATE = 0.0004; // frame RMS below this is treated as silence
export const GATE_FACTOR = 2.5; // the frame must also be this much louder than the room
export const LOW_NOTE = 45; // below A2 the octave above is listened for
const NOTE_LOW = 21, NOTE_HIGH = 108, PC_LOW = 36, PC_HIGH = 96;

/** FFT size for a sample rate: the next power of two covering about 170 ms, so low piano notes resolve. */
export function frameSizeFor(sampleRate: number): number {
  let n = 1024;
  while (n < sampleRate * 0.17) n <<= 1;
  return n;
}
/** Samples between frames (about 30 ms). */
export const hopFor = (sampleRate: number) => Math.max(256, Math.round(sampleRate * 0.03));
export const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// ---- framing ------------------------------------------------------------------------------------------------

/** Turns a stream of small audio blocks into overlapping frames of `frameSize` samples, one every `hop` samples. */
export class RingFramer {
  private readonly ring: Float32Array;
  private write = 0;
  private total = 0;
  private sinceEmit = 0;
  readonly frameSize: number;
  readonly hop: number;
  constructor(frameSize: number, hop: number) { this.frameSize = frameSize; this.hop = hop; this.ring = new Float32Array(frameSize); }
  push(block: ArrayLike<number>, emit: (frame: Float32Array) => void): void {
    for (let i = 0; i < block.length; i++) {
      this.ring[this.write] = block[i] ?? 0;
      this.write = (this.write + 1) % this.frameSize;
      this.total++; this.sinceEmit++;
      if (this.sinceEmit >= this.hop && this.total >= this.frameSize) {
        this.sinceEmit = 0;
        const out = new Float32Array(this.frameSize);
        out.set(this.ring.subarray(this.write), 0);
        out.set(this.ring.subarray(0, this.write), this.frameSize - this.write);
        emit(out);
      }
    }
  }
}

// ---- spectrum -----------------------------------------------------------------------------------------------

type Plan = { n: number; rev: Uint32Array; cos: Float64Array; sin: Float64Array; window: Float64Array; re: Float64Array; im: Float64Array };
const plans = new Map<number, Plan>();
function planFor(n: number): Plan {
  const cached = plans.get(n);
  if (cached) return cached;
  const bits = Math.log2(n);
  if (!Number.isInteger(bits)) throw new Error("The frame size must be a power of two.");
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; }
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), window = new Float64Array(n);
  for (let k = 0; k < n / 2; k++) { cos[k] = Math.cos((2 * Math.PI * k) / n); sin[k] = Math.sin((2 * Math.PI * k) / n); }
  for (let i = 0; i < n; i++) window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  const plan = { n, rev, cos, sin, window, re: new Float64Array(n), im: new Float64Array(n) };
  plans.set(n, plan);
  return plan;
}

/** Magnitudes of bins 0..n/2-1 of the Hann-windowed frame. The length must be a power of two. */
export function spectrumOf(frame: ArrayLike<number>): Float32Array {
  const n = frame.length, p = planFor(n), { re, im } = p;
  im.fill(0);
  for (let i = 0; i < n; i++) re[p.rev[i]!] = (frame[i] ?? 0) * p.window[i]!;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0; j < half; j++) {
        const a = i + j, b = a + half, c = p.cos[j * step]!, s = p.sin[j * step]!;
        const tr = re[b]! * c + im[b]! * s, ti = im[b]! * c - re[b]! * s;
        re[b] = re[a]! - tr; im[b] = im[a]! - ti; re[a] = re[a]! + tr; im[a] = im[a]! + ti;
      }
    }
  }
  const out = new Float32Array(n / 2);
  for (let k = 0; k < n / 2; k++) out[k] = Math.hypot(re[k]!, im[k]!);
  return out;
}

const median = (values: Float32Array) => { const copy = Float32Array.from(values).sort(); return copy[copy.length >> 1] ?? 0; };

type Measure = { peak: number; ratio: number; /** How far the strongest peak within a semitone either side is from the note, in cents (Infinity if none). */ off: number };
class Frame {
  readonly cache = new Map<string, unknown>();
  readonly maxPeak: number;
  readonly index: number;
  readonly spectrum: Float32Array;
  readonly rms: number;
  constructor(index: number, spectrum: Float32Array, rms: number) {
    this.index = index; this.spectrum = spectrum; this.rms = rms;
    let max = 0;
    for (let k = 1; k < spectrum.length; k++) if (spectrum[k]! > max) max = spectrum[k]!;
    this.maxPeak = max;
  }
}

/** Peak near a note's fundamental (within the tuning tolerance) and how far it stands above the local median. */
function measure(frame: Frame, midi: number, sampleRate: number): Measure {
  const key = `m${midi}`;
  const cached = frame.cache.get(key) as Measure | undefined;
  if (cached) return cached;
  const spec = frame.spectrum, binHz = sampleRate / (spec.length * 2), f = midiToHz(midi);
  let result: Measure = { peak: 0, ratio: 0, off: Infinity };
  if (f >= 30 && f * 1.6 < sampleRate * 0.45) {
    const cents = 2 ** (TUNING_CENTS / 1200);
    const lo = Math.max(1, Math.floor(f / cents / binHz));
    const hi = Math.min(spec.length - 2, Math.max(lo + 1, Math.ceil((f * cents) / binHz)));
    let peak = 0;
    for (let k = lo; k <= hi; k++) if (spec[k]! > peak) peak = spec[k]!;
    const region = spec.subarray(Math.max(1, Math.floor(f / 1.6 / binHz)), Math.min(spec.length, Math.ceil((f * 1.6) / binHz) + 1));
    // Locate the strongest peak within a semitone either side and interpolate between bins, so a note a semitone
    // away is rejected even where neighbouring semitones are narrower than a bin.
    const semi = 2 ** (1 / 12);
    const a = Math.max(2, Math.floor(f / semi / binHz)), b = Math.min(spec.length - 3, Math.ceil((f * semi) / binHz));
    let best = a;
    for (let k = a; k <= b; k++) if (spec[k]! > spec[best]!) best = k;
    let off = Infinity;
    if (spec[best]! > 0) {
      const l = Math.log(spec[best - 1]! + 1e-12), c = Math.log(spec[best]! + 1e-12), r = Math.log(spec[best + 1]! + 1e-12);
      const denom = l - 2 * c + r;
      const delta = denom < 0 ? (0.5 * (l - r)) / denom : 0;
      off = Math.abs(1200 * Math.log2(((best + delta) * binHz) / f));
    }
    result = { peak, ratio: peak / (median(region) + 1e-9), off };
  }
  frame.cache.set(key, result);
  return result;
}

/** Below A2 the semitones are closer than a frequency bin, so the octave above is listened for instead. */
const listenedFor = (midi: number) => (midi < LOW_NOTE ? midi + 12 : midi);

type Context = { sampleRate: number; gate: number; ignoreOctave: boolean; expectedHas: (midi: number) => boolean };
type Observation = { present: boolean; energy: number };

function passes(frame: Frame, midi: number, ctx: Context, aliasGuard: boolean): { ok: boolean; peak: number } {
  const own = measure(frame, midi, ctx.sampleRate);
  if (frame.rms < ctx.gate || own.ratio < PRESENT_RATIO || own.peak < RELATIVE_MIN * frame.maxPeak) return { ok: false, peak: own.peak };
  if (!ctx.expectedHas(midi - 1) && !ctx.expectedHas(midi + 1) && own.off > TUNING_CENTS) return { ok: false, peak: own.peak };
  // Where a semitone is narrower than about 2.5 bins the neighbours leak into each other, so the check is skipped.
  const resolvable = midiToHz(midi) * 0.0595 >= 2.5 * (ctx.sampleRate / (frame.spectrum.length * 2));
  for (const n of resolvable ? [midi - 1, midi + 1] : []) {
    if (ctx.expectedHas(n)) continue; // a cluster of neighbouring notes is allowed
    if (own.peak < NEIGHBOUR_RATIO * measure(frame, n, ctx.sampleRate).peak) return { ok: false, peak: own.peak };
  }
  // The note must be the lowest of its own harmonic family: a loud note a fifth (3rd harmonic), a major third two
  // octaves (5th) or a minor seventh two octaves (7th) below would otherwise be taken for it. The octaves below
  // are only checked when the octave matters, since with "any octave" they are the same note.
  for (const d of aliasGuard ? [12, 19, 24, 28, 34] : [19, 28, 34]) {
    const below = midi - d;
    if (below < NOTE_LOW || ctx.expectedHas(below)) continue;
    if (measure(frame, below, ctx.sampleRate).peak > ALIAS_RATIO * own.peak) return { ok: false, peak: own.peak };
  }
  return { ok: true, peak: own.peak };
}

function observe(frame: Frame, note: number, ctx: Context): Observation {
  if (!ctx.ignoreOctave) {
    const p = passes(frame, listenedFor(note), ctx, true);
    return { present: p.ok, energy: p.peak };
  }
  let present = false, energy = 0;
  for (let c = PC_LOW + (((note % 12) - (PC_LOW % 12) + 12) % 12); c <= PC_HIGH; c += 12) {
    const p = passes(frame, c, ctx, false);
    present ||= p.ok;
    energy = Math.max(energy, p.peak);
  }
  return { present, energy };
}

// ---- follower -----------------------------------------------------------------------------------------------

export type PitchFollowerOptions = { sampleRate: number; calibrationFrames?: number };
export type Heard = {
  status: "heard" | "partial" | "silent";
  /** Expected notes that are sounding and were freshly struck. */
  present: number[];
  missing: number[];
  };

/**
 * Feed it frames; ask it whether the notes of the current step are being played; tell it when the step is passed.
 * The room noise is measured first (calibration), then `evaluate` can be used.
 */
export class PitchFollower {
  readonly frameSize: number;
  readonly hop: number;
  private readonly sampleRate: number;
  private readonly calibrationFrames: number;
  private frames: Frame[] = [];
  private count = 0;
  private roomRms: number[] = [];
  private gate = MIN_GATE;
  private since = -1;

  constructor(options: PitchFollowerOptions) {
    this.sampleRate = options.sampleRate;
    this.frameSize = frameSizeFor(options.sampleRate);
    this.hop = hopFor(options.sampleRate);
    this.calibrationFrames = options.calibrationFrames ?? CALIBRATION_FRAMES;
  }

  get calibrated() { return this.count >= this.calibrationFrames; }
  get frameCount() { return this.count; }

  /** Add the newest frame (`frameSize` samples). */
  push(samples: ArrayLike<number>): { level: number; calibrating: boolean; progress: number } {
    let sum = 0;
    for (let i = 0; i < samples.length; i++) sum += (samples[i] ?? 0) ** 2;
    const rms = Math.sqrt(sum / Math.max(1, samples.length));
    this.frames.push(new Frame(this.count, spectrumOf(samples), rms));
    if (this.frames.length > HISTORY_FRAMES) this.frames.shift();
    this.count++;
    if (this.count <= this.calibrationFrames) {
      this.roomRms.push(rms);
      if (this.count === this.calibrationFrames) {
        const sorted = [...this.roomRms].sort((a, b) => a - b);
        this.gate = Math.max(MIN_GATE, GATE_FACTOR * (sorted[sorted.length >> 1] ?? 0));
        this.since = this.count - 1; // whatever was ringing during calibration does not count
      }
    }
    return { level: rms, calibrating: !this.calibrated, progress: Math.min(1, this.count / this.calibrationFrames) };
  }

  /** Are the expected notes being played? `ignoreOctave` accepts a note in any octave. */
  evaluate(expected: readonly number[], ignoreOctave: boolean): Heard {
    const notes = [...new Set(expected)];
    const latest = this.frames.length - 1;
    if (!this.calibrated || latest < 0 || !notes.length) return { status: "silent", present: [], missing: notes };
    const has = ignoreOctave ? new Set(notes.map((n) => n % 12)) : new Set([...notes, ...notes.map(listenedFor)]);
    const signature = `${ignoreOctave ? "p" : "x"}:${[...has].sort((a, b) => a - b).join(",")}:${this.gate}`;
    const ctx: Context = { sampleRate: this.sampleRate, gate: this.gate, ignoreOctave, expectedHas: ignoreOctave ? (m) => has.has(((m % 12) + 12) % 12) : (m) => has.has(m) };
    const present: number[] = [], missing: number[] = [];
    let anySounding = false;
    for (const note of notes) {
      const series = this.frames.map((frame) => {
        const key = `o${note}|${signature}`;
        let obs = frame.cache.get(key) as Observation | undefined;
        if (!obs) { obs = observe(frame, note, ctx); frame.cache.set(key, obs); }
        return obs;
      });
      let stable = true;
      for (let i = 0; i < STABLE_FRAMES; i++) if (!series[latest - i]?.present) stable = false;
      if (series[latest]?.present) anySounding = true;
      const attack = this.latestAttack(series);
      if (stable && attack) present.push(note);
      else missing.push(note);
    }
    const status = missing.length === 0 ? "heard" : present.length > 0 || anySounding ? "partial" : "silent";
    return { status, present, missing };
  }

  /** Is there a fresh attack, begun since the last passed step, in the history? */
  private latestAttack(series: readonly Observation[]): boolean {
    let found = false, runStart = -1, runHasPresent = false;
    const close = () => { if (runStart >= 0 && runHasPresent && runStart > this.since) found = true; runStart = -1; runHasPresent = false; };
    for (let j = 0; j < series.length; j++) {
      const e = series[j]!.energy, absolute = this.frames[j]!.index;
      let min = Infinity;
      for (let k = Math.max(0, j - RISE_LOOKBACK); k < j; k++) min = Math.min(min, series[k]!.energy);
      const rising = min === Infinity ? absolute === 0 && e > 0 : min > 0 ? e >= RISE_RATIO * min : e > 0;
      if (rising) { if (runStart < 0) runStart = absolute; runHasPresent ||= series[j]!.present; }
      else close();
    }
    close();
    return found;
  }

  /** The step was passed: only attacks that begin after this moment count for the next one. */
  advance() { this.since = this.count - 1; }
  /** The step was changed some other way (skip, back, restart): ignore anything already sounding. */
  reset() { this.since = this.count - 1; }
}
