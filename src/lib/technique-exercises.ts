// Reviewed, deterministic technique exercises. No model output and no inferred fingerings.
import type { KeyMark, Marking, PlaybackHands, PlayNote } from "@/lib/music";
import { keyName, type KeySection, type Mode } from "@/lib/technique-detect";
import { pitchToMidi } from "@/lib/piano-roll";

export type PatternDegree = number | { degree: number; alter?: -1 | 0 | 1 };
/** An empty degrees list is a rest. An explicit staff supports independent hand rhythms. */
export type PatternEvent = { degrees: readonly PatternDegree[]; beats: number; staff?: 1 | 2 };
export type LevelRange = { min: number; max: number };
export type TechniqueExercise = {
  id: string;
  skillId: string;
  title: string;
  instructions: string;
  hands: PlaybackHands;
  level: LevelRange;
  /** Percent of the piece's current tempo. */
  tempoPercent: number;
  pattern: readonly PatternEvent[];
};
export type ExerciseScore = { notes: PlayNote[]; measureStarts: number[]; chords: []; keys: KeyMark[]; markings: Marking[] };
export type PreparedExercise = TechniqueExercise & { key: KeySection; tempo: number; score: ExerciseScore };

const ev = (degrees: readonly PatternDegree[], beats: number, staff?: 1 | 2): PatternEvent => staff ? { degrees, beats, staff } : { degrees, beats };
const line = (degrees: readonly PatternDegree[], beats = 1, staff?: 1 | 2): PatternEvent[] => degrees.map((degree) => ev([degree], beats, staff));

/** Fixed list order is the final recommendation tie-breaker. */
export const TECHNIQUE_EXERCISES = [
  { id: "scale-five-finger", skillId: "scale-passages", title: "{key} {mode} five-finger scale", instructions: "Play the {key} {mode} pattern slowly and evenly. Keep each note connected; repeat with the other hand when comfortable.", hands: "right", level: { min: 400, max: 900 }, tempoPercent: 50, pattern: line([1, 2, 3, 4, 5, 4, 3, 2, 1]) },
  { id: "scale-one-octave", skillId: "scale-passages", title: "{key} {mode} one-octave scale", instructions: "Play one octave up and down in {key} {mode}. Keep the pulse steady and listen for even notes.", hands: "both", level: { min: 800, max: 1500 }, tempoPercent: 60, pattern: line([1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1], 0.5) },
  { id: "arpeggio-triad", skillId: "arpeggios-broken-chords", title: "{key} {mode} tonic arpeggio", instructions: "Play the tonic chord tones of {key} {mode} one at a time. Shape a smooth line without accents.", hands: "right", level: { min: 700, max: 1200 }, tempoPercent: 50, pattern: line([1, 3, 5, 8, 5, 3, 1]) },
  { id: "arpeggio-two-octaves", skillId: "arpeggios-broken-chords", title: "{key} {mode} two-octave arpeggio", instructions: "Play the {key} {mode} chord tones across two octaves and back. Stay relaxed through the position changes.", hands: "right", level: { min: 1100, max: 1800 }, tempoPercent: 55, pattern: line([1, 3, 5, 8, 10, 12, 15, 12, 10, 8, 5, 3, 1], 0.5) },
  { id: "inversions-blocked", skillId: "chord-inversions", title: "{key} {mode} chord inversions", instructions: "Play the tonic chord of {key} {mode} in root position, first inversion and second inversion. Listen for the same harmony in each shape.", hands: "right", level: { min: 1000, max: 1600 }, tempoPercent: 45, pattern: [ev([1, 3, 5], 2), ev([3, 5, 8], 2), ev([5, 8, 10], 2), ev([1, 3, 5], 2)] },
  { id: "inversions-broken", skillId: "chord-inversions", title: "Broken {key} {mode} inversions", instructions: "Play each inversion of the {key} {mode} tonic chord one note at a time. Keep the three shapes distinct.", hands: "left", level: { min: 1200, max: 1800 }, tempoPercent: 50, pattern: line([1, 3, 5, 3, 5, 8, 5, 8, 10, 8, 5, 3], 0.75) },
  { id: "cadence-iv-v-i", skillId: "cadences-key-harmony", title: "{key} {mode} IV–V–I cadence", instructions: "Play IV, V, then I in {key} {mode}. Pause between chords and hear how the harmony settles on the tonic.", hands: "right", level: { min: 900, max: 1500 }, tempoPercent: 45, pattern: [ev([4, 6, 8], 2), ev([5, 7, 9], 2), ev([8, 10, 12], 3)] },
  { id: "cadence-i-iv-v-i", skillId: "cadences-key-harmony", title: "{key} {mode} I–IV–V–I cadence", instructions: "Play the full I–IV–V–I progression in {key} {mode}. Give the final tonic time to sound.", hands: "left", level: { min: 1100, max: 1700 }, tempoPercent: 50, pattern: [ev([1, 3, 5], 1), ev([4, 6, 8], 1), ev([5, 7, 9], 1), ev([8, 10, 12], 3)] },
  { id: "shift-neighbour-position", skillId: "position-shifts", title: "{key} {mode} neighbouring positions", instructions: "Move from a five-note position to the next in {key} {mode}. Look ahead and keep the movement quiet and controlled.", hands: "right", level: { min: 700, max: 1300 }, tempoPercent: 45, pattern: line([1, 2, 3, 4, 5, 6, 5, 6, 7, 8, 7, 6, 5]) },
  { id: "shift-scale-octave", skillId: "position-shifts", title: "{key} {mode} position journey", instructions: "Travel through one octave of {key} {mode}, pausing before each new position. Accuracy matters more than speed.", hands: "left", level: { min: 1100, max: 1700 }, tempoPercent: 50, pattern: line([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]) },
  { id: "independence-quarter-half", skillId: "hand-independence", title: "Two-hand pulse contrast", instructions: "Play steady quarter notes in the right hand against half notes in the left. Keep each hand's rhythm independent.", hands: "both", level: { min: 500, max: 1100 }, tempoPercent: 45, pattern: [...line([1, 2, 3, 4], 1, 1), ...line([1, 5], 2, 2)] },
  { id: "independence-sustained-bass", skillId: "hand-independence", title: "Moving melody over a held bass", instructions: "Hold each left-hand note while the right hand moves. Do not let the melody disturb the sustained bass.", hands: "both", level: { min: 900, max: 1500 }, tempoPercent: 50, pattern: [...line([1, 2, 3, 4, 5, 6, 7, 8], 0.5, 1), ev([1], 4, 2)] },
  { id: "leaps-octave-echo", skillId: "hand-leaps", title: "{key} octave echoes", instructions: "Move between the low and high tonic notes in {key} {mode}. Look before moving and land quietly.", hands: "right", level: { min: 700, max: 1400 }, tempoPercent: 40, pattern: line([1, 8, 2, 9, 1, 8], 1.5) },
  { id: "dotted-long-short", skillId: "dotted-rhythms", title: "Long–short dotted rhythm", instructions: "Count every beat. Give the dotted note its full length, then place the short note precisely.", hands: "right", level: { min: 500, max: 1200 }, tempoPercent: 50, pattern: [ev([1], 1.5), ev([2], 0.5), ev([3], 1.5), ev([4], 0.5), ev([1], 2)] },
  { id: "syncopation-offbeat", skillId: "syncopation", title: "Offbeat entries", instructions: "Count the main pulse aloud. Enter between beats and sustain across the next beat without rushing.", hands: "right", level: { min: 900, max: 1600 }, tempoPercent: 45, pattern: [ev([], 0.5), ev([1], 1.5), ev([2], 1), ev([3], 1.5), ev([4], 0.5)] },
  { id: "cross-rhythm-three-two", skillId: "cross-rhythms", title: "Three against two", instructions: "Play three even right-hand notes in the time of two left-hand notes. Begin slowly and keep both patterns even.", hands: "both", level: { min: 1300, max: 2000 }, tempoPercent: 35, pattern: [...line([1, 2, 3], 2 / 3, 1), ...line([1, 5], 1, 2)] },
  { id: "ornament-light-turn", skillId: "ornaments", title: "Light ornament preparation", instructions: "Practise the quick notes around the main note lightly. Keep the main beat clear; add the ornament only when the pattern is secure.", hands: "right", level: { min: 1200, max: 1900 }, tempoPercent: 40, pattern: line([2, 3, 2, 1, 2], 0.5) },
  { id: "staccato-repeated-notes", skillId: "staccato-touch", title: "Released staccato notes", instructions: "Play each note short and released, with a quiet hand between notes. Keep the spaces exactly even.", hands: "right", level: { min: 400, max: 1100 }, tempoPercent: 50, pattern: [ev([1], 0.5), ev([], 0.5), ev([2], 0.5), ev([], 0.5), ev([3], 0.5), ev([], 0.5), ev([2], 0.5), ev([], 0.5), ev([1], 1)] },
  { id: "legato-connected-line", skillId: "legato-touch", title: "Connected singing line", instructions: "Connect each note to the next without gaps or bumps. Listen for one smooth, singing line.", hands: "right", level: { min: 400, max: 1200 }, tempoPercent: 45, pattern: line([1, 2, 3, 4, 5, 4, 3, 2, 1]) },
  { id: "dynamics-crescendo", skillId: "dynamics-shaping", title: "Crescendo and diminuendo", instructions: "Begin softly, grow smoothly to the highest note, then soften again. Keep the tempo unchanged.", hands: "right", level: { min: 600, max: 1400 }, tempoPercent: 45, pattern: line([1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1]) },
  { id: "pedal-chord-changes", skillId: "pedalling", title: "Clear pedal changes", instructions: "Change the pedal as each harmony changes. Lift fully, then pedal again without blurring the chords.", hands: "right", level: { min: 1000, max: 1700 }, tempoPercent: 40, pattern: [ev([1, 3, 5], 2), ev([4, 6, 8], 2), ev([5, 7, 9], 2), ev([8, 10, 12], 3)] },
  { id: "accidentals-raised-fourth", skillId: "accidentals-reading", title: "Raised-fourth reading", instructions: "In {key} {mode}, watch for the raised fourth scale degree. Say its altered note name before playing it.", hands: "right", level: { min: 700, max: 1500 }, tempoPercent: 45, pattern: line([1, 2, 3, { degree: 4, alter: 1 }, 5, { degree: 4, alter: 1 }, 3, 2, 1]) },
] satisfies readonly TechniqueExercise[];

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const MAJOR_TONICS = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
const MINOR_TONICS = ["Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#"];
const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
const FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];

export function keyTonic(fifths: number, mode: Mode): string {
  const index = Math.max(-7, Math.min(7, Math.round(fifths))) + 7;
  return (mode === "major" ? MAJOR_TONICS : MINOR_TONICS)[index]!;
}

function signatureAlter(fifths: number, letter: string): number {
  if (fifths > 0 && SHARP_ORDER.slice(0, fifths).includes(letter)) return 1;
  if (fifths < 0 && FLAT_ORDER.slice(0, -fifths).includes(letter)) return -1;
  return 0;
}
const accidental = (alter: number) => alter > 0 ? "#".repeat(alter) : "b".repeat(-alter);

/** Spell a diatonic degree in the selected key signature; degree 8 is the tonic an octave up. */
export function degreePitch(degree: PatternDegree, fifths: number, mode: Mode, baseOctave: number): string {
  const value = typeof degree === "number" ? { degree } : degree;
  if (!Number.isInteger(value.degree) || value.degree < 1) throw new Error("Scale degrees start at 1.");
  const tonic = keyTonic(fifths, mode);
  const tonicLetter = tonic[0]!;
  const tonicIndex = LETTERS.indexOf(tonicLetter as (typeof LETTERS)[number]);
  const absolute = tonicIndex + value.degree - 1;
  const letter = LETTERS[absolute % 7]!;
  const octave = baseOctave + Math.floor(absolute / 7);
  const alter = signatureAlter(fifths, letter) + (value.alter ?? 0);
  return `${letter}${accidental(alter)}${octave}`;
}

export function fillExerciseText(text: string, key: KeySection): string {
  return text.replaceAll("{key}", keyTonic(key.fifths, key.mode)).replaceAll("{mode}", key.mode);
}

/** Build browser-safe playback and falling-notes data directly from the reviewed pattern. */
export function prepareExercise(exercise: TechniqueExercise, key: KeySection, pieceTempo: number): PreparedExercise {
  const cursors = [0, 0];
  const notes: PlayNote[] = [];
  const targets: (1 | 2)[] = exercise.hands === "both" ? [1, 2] : [exercise.hands === "right" ? 1 : 2];
  for (const event of exercise.pattern) {
    if (!(event.beats > 0)) throw new Error(`Exercise ${exercise.id} has a non-positive rhythm value.`);
    const staffs = event.staff ? [event.staff] : targets;
    for (const staff of staffs) {
      const start = cursors[staff - 1]!;
      const baseOctave = staff === 1 ? 4 : 3;
      for (const degree of event.degrees) {
        const pitch = degreePitch(degree, key.fifths, key.mode, baseOctave);
        if (pitchToMidi(pitch) === null) throw new Error(`Exercise ${exercise.id} produced an invalid pitch.`);
        notes.push({ pitch, start, duration: event.beats, staff, measure: Math.floor(start / 4) });
      }
      cursors[staff - 1] = start + event.beats;
    }
  }
  const total = Math.max(...cursors, 1);
  const measureStarts = Array.from({ length: Math.ceil(total / 4) + 1 }, (_, index) => index * 4);
  const score: ExerciseScore = { notes: notes.sort((a, b) => a.start - b.start || a.staff - b.staff), measureStarts, chords: [], keys: [{ measure: 0, fifths: key.fifths, mode: key.mode }], markings: [] };
  return { ...exercise, title: fillExerciseText(exercise.title, key), instructions: fillExerciseText(exercise.instructions, key), key, tempo: Math.max(30, Math.round(pieceTempo * exercise.tempoPercent / 100)), score };
}

export function exerciseKey(fifths: number, mode: Mode): KeySection {
  return { fromBar: 1, toBar: 1, fifths, mode, name: keyName(fifths, mode) };
}
