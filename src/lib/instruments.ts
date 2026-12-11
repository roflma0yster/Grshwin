// Instrument voices for score playback. Everything is synthesised with Tone.js built-ins,
// so nothing is downloaded. Tone itself is passed in by the caller, which loads it
// dynamically after a user gesture (see AGENTS.md).
type ToneModule = typeof import("tone");

/** The few methods playback needs, so voices with extra nodes (filters) can clean up after themselves. */
export type Voice = {
  triggerAttackRelease: (note: string, duration: number, time: number) => void;
  /** Start a note and hold it until `triggerRelease` (live playing from a keyboard). Velocity is 0 to 1. */
  triggerAttack: (note: string, velocity?: number) => void;
  triggerRelease: (note: string) => void;
  dispose: () => void;
};

type PolyLike = {
  triggerAttackRelease: (note: string, duration: number, time: number) => unknown;
  triggerAttack: (note: string, time?: number, velocity?: number) => unknown;
  triggerRelease: (note: string) => unknown;
  dispose: () => unknown;
};

/** Wraps a polyphonic synth as a Voice; `extra` frees any other nodes the voice built (filters). */
const voiceOf = (synth: PolyLike, extra: () => void = () => {}): Voice => ({
  triggerAttackRelease: (n, d, t) => { synth.triggerAttackRelease(n, d, t); },
  triggerAttack: (n, velocity) => { synth.triggerAttack(n, undefined, velocity); },
  triggerRelease: (n) => { synth.triggerRelease(n); },
  dispose: () => { synth.dispose(); extra(); },
});

export type Instrument = { id: string; label: string; create: (Tone: ToneModule) => Voice };

export const DEFAULT_INSTRUMENT_ID = "soft-piano";
export const INSTRUMENT_STORAGE_KEY = "grshwin.instrument";

export const INSTRUMENTS = [
  {
    // The sound the app has always used.
    id: "soft-piano", label: "Soft piano",
    create: (Tone) => {
      const synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "triangle" }, envelope: { attack: 0.005, decay: 0.3, sustain: 0.3, release: 0.8 } }).toDestination();
      synth.volume.value = -8;
      return voiceOf(synth);
    },
  },
  {
    id: "electric-piano", label: "Electric piano",
    create: (Tone) => {
      const synth = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 3, modulationIndex: 1.4, oscillator: { type: "sine" },
        envelope: { attack: 0.005, decay: 0.7, sustain: 0.2, release: 0.8 },
        modulation: { type: "sine" }, modulationEnvelope: { attack: 0.01, decay: 0.4, sustain: 0.1, release: 0.5 },
      }).toDestination();
      synth.volume.value = -12;
      return voiceOf(synth);
    },
  },
  {
    id: "organ", label: "Organ",
    create: (Tone) => {
      const synth = new Tone.PolySynth(Tone.AMSynth, {
        harmonicity: 2, oscillator: { type: "sine" },
        envelope: { attack: 0.02, decay: 0.1, sustain: 0.9, release: 0.25 },
        modulation: { type: "square" }, modulationEnvelope: { attack: 0.02, decay: 0.1, sustain: 1, release: 0.25 },
      }).toDestination();
      synth.volume.value = -16; // sustains at full level, so it needs more headroom
      return voiceOf(synth);
    },
  },
  {
    id: "music-box", label: "Music box",
    create: (Tone) => {
      const synth = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 8, modulationIndex: 2, oscillator: { type: "sine" },
        envelope: { attack: 0.001, decay: 1.2, sustain: 0, release: 1 },
        modulation: { type: "square" }, modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.2 },
      }).toDestination();
      synth.volume.value = -14;
      return voiceOf(synth);
    },
  },
  {
    id: "strings", label: "Strings",
    create: (Tone) => {
      const filter = new Tone.Filter(1800, "lowpass").toDestination();
      const synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "fatsawtooth", count: 3, spread: 20 },
        envelope: { attack: 0.25, decay: 0.2, sustain: 0.8, release: 1.2 },
      }).connect(filter);
      synth.volume.value = -18;
      return voiceOf(synth, () => filter.dispose());
    },
  },
  {
    id: "harpsichord", label: "Harpsichord",
    create: (Tone) => {
      const filter = new Tone.Filter(3500, "lowpass").toDestination();
      const synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "sawtooth" },
        envelope: { attack: 0.001, decay: 0.25, sustain: 0.05, release: 0.3 },
      }).connect(filter);
      synth.volume.value = -16;
      return voiceOf(synth, () => filter.dispose());
    },
  },
  {
    id: "bright-piano", label: "Bright piano",
    create: (Tone) => {
      const synth = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 2, modulationIndex: 2.2, oscillator: { type: "sine" },
        envelope: { attack: 0.002, decay: 0.5, sustain: 0.25, release: 0.6 },
        modulation: { type: "sine" }, modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0.1, release: 0.4 },
      }).toDestination();
      synth.volume.value = -12;
      return voiceOf(synth);
    },
  },
  {
    id: "vibraphone", label: "Vibraphone",
    create: (Tone) => {
      const synth = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 3.01, modulationIndex: 0.8, oscillator: { type: "sine" },
        envelope: { attack: 0.001, decay: 1.6, sustain: 0.1, release: 1.5 },
        modulation: { type: "sine" }, modulationEnvelope: { attack: 0.002, decay: 0.6, sustain: 0, release: 0.5 },
      }).toDestination();
      synth.volume.value = -12;
      return voiceOf(synth);
    },
  },
  {
    id: "marimba", label: "Marimba",
    create: (Tone) => {
      const synth = new Tone.PolySynth(Tone.FMSynth, {
        harmonicity: 3.9, modulationIndex: 1, oscillator: { type: "sine" },
        envelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.4 },
        modulation: { type: "sine" }, modulationEnvelope: { attack: 0.001, decay: 0.15, sustain: 0, release: 0.15 },
      }).toDestination();
      synth.volume.value = -10;
      return voiceOf(synth);
    },
  },
  {
    id: "warm-pad", label: "Warm pad",
    create: (Tone) => {
      const filter = new Tone.Filter(1400, "lowpass").toDestination();
      const synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "fatsine", count: 3, spread: 18 },
        envelope: { attack: 0.6, decay: 0.3, sustain: 0.8, release: 1.8 },
      }).connect(filter);
      synth.volume.value = -14;
      return voiceOf(synth, () => filter.dispose());
    },
  },
] as const satisfies readonly Instrument[];

export type InstrumentId = (typeof INSTRUMENTS)[number]["id"];

export function isInstrumentId(value: unknown): value is InstrumentId {
  return INSTRUMENTS.some((i) => i.id === value);
}

/** Anything unknown (an old or edited stored value) falls back to the default sound. */
export function resolveInstrumentId(value: unknown): InstrumentId {
  return isInstrumentId(value) ? value : DEFAULT_INSTRUMENT_ID;
}

export function getInstrument(id: unknown): Instrument {
  return INSTRUMENTS.find((i) => i.id === resolveInstrumentId(id))!;
}
