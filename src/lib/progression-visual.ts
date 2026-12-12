// Pure data for the "what you heard" chord-note visual in ear training. No React, no audio.

import { noteName, voiceProgression, chordNames, type Progression } from "@/lib/progressions";
import { buildKeyboard, snapToWhite, type KeyInfo } from "@/lib/piano-roll";

export type ChordVisual = {
  numeral: string;
  /** Chord name in the played key, e.g. "Dm7". */
  name: string;
  /** The exact MIDI notes that were played (bass first), ascending. */
  midis: number[];
  /** Labels such as "D3", in the same order as `midis`. */
  labels: string[];
};

/** "D♭3" for MIDI 49, matching the flat spelling used by `noteName`. */
export function noteLabel(midi: number): string {
  return `${noteName(midi)}${Math.floor(midi / 12) - 1}`;
}

/** The progression as it was voiced for playback, ready to draw. Never adds or changes notes. */
export function progressionVisual(progression: Progression, tonic: number): ChordVisual[] {
  const names = chordNames(progression, tonic);
  return voiceProgression(progression, tonic).map((notes, i) => {
    const midis = [...notes].sort((a, b) => a - b);
    return { numeral: progression.chords[i]?.numeral ?? "", name: names[i] ?? "", midis, labels: midis.map(noteLabel) };
  });
}

/** One key range for every chord so the keyboards line up: the played span plus a key either side, edges on white keys. */
export function visualRange(chords: readonly ChordVisual[]): { low: number; high: number } {
  const all = chords.flatMap((c) => c.midis);
  if (!all.length) return { low: 48, high: 71 };
  return { low: snapToWhite(Math.max(21, Math.min(...all) - 1), -1), high: snapToWhite(Math.min(108, Math.max(...all) + 1), 1) };
}

export function visualKeys(chords: readonly ChordVisual[]): KeyInfo[] {
  const { low, high } = visualRange(chords);
  return buildKeyboard(low, high);
}

/** Spoken description for a keyboard, e.g. "Dm7: D2, D3, F3, A3, C4". */
export function chordAriaLabel(chord: ChordVisual): string {
  return `${chord.name}: ${chord.labels.join(", ")}`;
}
