// Pure MIDI helpers: no React, no Web MIDI access, no audio.

export type MidiNoteEvent = { type: "on"; midi: number; /** 0 to 1 */ velocity: number } | { type: "off"; midi: number };

/** MIDI velocity (1-127) as a 0-1 loudness. Never silent for a real key press, so a soft touch is still heard. */
export function velocityToGain(velocity: number): number {
  if (!Number.isFinite(velocity)) return 0.8;
  return Math.max(0.05, Math.min(1, velocity / 127));
}

/** Turn one raw MIDI message into a note event, or null for anything else (note-on with velocity 0 is a note-off). */
export function parseMidiMessage(data: ArrayLike<number> | null | undefined): MidiNoteEvent | null {
  if (!data || data.length < 3) return null;
  const status = (data[0] ?? 0) & 0xf0;
  const midi = data[1] ?? 0;
  const velocity = data[2] ?? 0;
  if (status === 0x90 && velocity > 0) return { type: "on", midi, velocity: velocityToGain(velocity) };
  if (status === 0x80 || (status === 0x90 && velocity === 0)) return { type: "off", midi };
  return null;
}

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/** 60 → "C4", 61 → "C#4": the pitch names the instrument voices play. */
export function midiToPitch(midi: number): string {
  const n = Math.round(midi);
  return `${NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}
