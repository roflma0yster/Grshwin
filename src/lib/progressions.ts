// Chord progressions for ear training: pure data and voicing, no React and no audio.

export type ProgressionChord = {
  /** Roman numeral shown to the learner, e.g. "ii7". */
  numeral: string;
  /** Semitones above the tonic of the key. */
  root: number;
  /** Chord tones in semitones above the chord's own root. */
  tones: readonly number[];
  /** Suffix for the chord name in the chosen key, e.g. "m7". */
  suffix: string;
};

export type Progression = { label: string; chords: readonly ProgressionChord[] };

const maj = (numeral: string, root: number): ProgressionChord => ({ numeral, root, tones: [0, 4, 7], suffix: "" });
const min = (numeral: string, root: number): ProgressionChord => ({ numeral, root, tones: [0, 3, 7], suffix: "m" });
const maj7 = (numeral: string, root: number): ProgressionChord => ({ numeral, root, tones: [0, 4, 7, 11], suffix: "maj7" });
const min7 = (numeral: string, root: number): ProgressionChord => ({ numeral, root, tones: [0, 3, 7, 10], suffix: "m7" });
const dom7 = (numeral: string, root: number): ProgressionChord => ({ numeral, root, tones: [0, 4, 7, 10], suffix: "7" });
const halfDim7 = (numeral: string, root: number): ProgressionChord => ({ numeral, root, tones: [0, 3, 6, 10], suffix: "m7♭5" });

/** Common progressions, all in the major (or, where labelled, minor) key of the tonic. */
export const PROGRESSIONS: readonly Progression[] = [
  { label: "ii – V – I", chords: [min7("ii7", 2), dom7("V7", 7), maj7("Imaj7", 0)] },
  { label: "ii – V – i (minor)", chords: [halfDim7("iiø7", 2), dom7("V7", 7), min7("i7", 0)] },
  { label: "I – IV – V – I", chords: [maj("I", 0), maj("IV", 5), maj("V", 7), maj("I", 0)] },
  { label: "I – V – vi – IV", chords: [maj("I", 0), maj("V", 7), min("vi", 9), maj("IV", 5)] },
  { label: "I – vi – IV – V", chords: [maj("I", 0), min("vi", 9), maj("IV", 5), maj("V", 7)] },
  { label: "I – vi – ii – V", chords: [maj7("Imaj7", 0), min7("vi7", 9), min7("ii7", 2), dom7("V7", 7)] },
  { label: "i – iv – V – i (minor)", chords: [min("i", 0), min("iv", 5), maj("V", 7), min("i", 0)] },
];

const NOTE_NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];

/** Name of a pitch class, e.g. 61 → "D♭". */
export function noteName(midi: number): string {
  return NOTE_NAMES[((midi % 12) + 12) % 12];
}

/** The chord names of a progression in a key, e.g. ["Dm7", "G7", "Cmaj7"] for tonic 60 (C). */
export function chordNames(progression: Progression, tonic: number): string[] {
  return progression.chords.map((c) => `${noteName(tonic + c.root)}${c.suffix}`);
}

/**
 * MIDI notes for each chord, voice-led: every chord is placed in the inversion closest to the one before it,
 * so the progression sounds like music rather than a chord jumping around the keyboard. The first chord is
 * in root position just above `tonic`. The root of each chord is also doubled in the bass an octave below the lowest tone.
 */
export function voiceProgression(progression: Progression, tonic: number): number[][] {
  const voiced: number[][] = [];
  let previous: number[] | null = null;
  for (const chord of progression.chords) {
    const root = tonic + chord.root;
    let best: number[];
    if (!previous) {
      best = chord.tones.map((t) => root + t + 12);
    } else {
      const prev: number[] = previous;
      const centre = prev.reduce((sum, n) => sum + n, 0) / prev.length;
      best = chord.tones.map((t) => root + t + 12);
      let bestCost = Infinity;
      // Try every inversion, shifted by octaves, and keep the one whose notes sit closest to the previous chord.
      for (let inversion = 0; inversion < chord.tones.length; inversion++) {
        const rotated = chord.tones.map((t, i) => (i < inversion ? t + 12 : t));
        const base = root + 12;
        for (let shift = -24; shift <= 12; shift += 12) {
          const notes = rotated.map((t) => base + t + shift).sort((a, b) => a - b);
          if (notes[0] < tonic + 5 || notes[notes.length - 1] > tonic + 31) continue;
          const mean = notes.reduce((sum, n) => sum + n, 0) / notes.length;
          const movement = notes.reduce((sum, n, i) => sum + Math.abs(n - (prev[Math.min(i, prev.length - 1)] ?? n)), 0);
          const cost = movement + Math.abs(mean - centre);
          if (cost < bestCost) { bestCost = cost; best = notes; }
        }
      }
    }
    previous = best;
    voiced.push([root - 12, ...best]);
  }
  return voiced;
}

/** Notes to hand to the audio engine: one chord per `spacing` seconds, each held for most of that time. */
export function progressionNotes(progression: Progression, tonic: number, spacing = 1.2): { midi: number; at: number; duration: number }[] {
  return voiceProgression(progression, tonic).flatMap((chord, i) =>
    chord.map((midi) => ({ midi, at: i * spacing, duration: spacing * 0.95 })));
}
