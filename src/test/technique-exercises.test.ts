import { describe, expect, it } from "vitest";
import { TECHNIQUE_EXERCISES, degreePitch, exerciseKey, keyTonic, prepareExercise } from "@/lib/technique-exercises";
import { pitchToMidi } from "@/lib/piano-roll";

const keySkills = ["scale-passages", "arpeggios-broken-chords", "chord-inversions", "cadences-key-harmony", "position-shifts"];

 describe("curated technique exercises", () => {
  it.each(keySkills)("includes at least two reviewed exercises for %s", (skillId) => {
    expect(TECHNIQUE_EXERCISES.filter((exercise) => exercise.skillId === skillId).length).toBeGreaterThanOrEqual(2);
  });

  it("uses only taxonomy skills and unique fixed IDs", () => {
    const allowed = new Set([...keySkills, "hand-independence", "hand-leaps", "dotted-rhythms", "syncopation", "cross-rhythms", "ornaments", "staccato-touch", "legato-touch", "dynamics-shaping", "pedalling", "accidentals-reading"]);
    expect(TECHNIQUE_EXERCISES.every((exercise) => allowed.has(exercise.skillId))).toBe(true);
    expect(new Set(TECHNIQUE_EXERCISES.map((exercise) => exercise.id)).size).toBe(TECHNIQUE_EXERCISES.length);
  });

  it("fills the tonic and mode into the reviewed instructions", () => {
    const prepared = prepareExercise(TECHNIQUE_EXERCISES[0]!, exerciseKey(4, "major"), 100);
    expect(prepared.title).toBe("E major five-finger scale");
    expect(prepared.instructions).toContain("E major pattern");
    expect(prepared.instructions).not.toContain("{key}");
    expect(prepared.tempo).toBe(50);
  });

  it("builds playable notes and a falling-notes score without fingerings", () => {
    const prepared = prepareExercise(TECHNIQUE_EXERCISES[0]!, exerciseKey(0, "major"), 80);
    expect(prepared.score.notes.map((note) => note.pitch)).toEqual(["C4", "D4", "E4", "F4", "G4", "F4", "E4", "D4", "C4"]);
    expect(prepared.score.notes.every((note) => note.fingering === undefined)).toBe(true);
    expect(prepared.score.measureStarts).toEqual([0, 4, 8, 12]);
  });

  it("keeps beginner exercises free of blocked intervals and fast tempo hints", () => {
    const beginners = TECHNIQUE_EXERCISES.filter((exercise) => exercise.level.min < 700);
    expect(beginners.length).toBeGreaterThan(0);
    expect(beginners.every((exercise) => exercise.tempoPercent <= 60)).toBe(true);
    expect(beginners.every((exercise) => exercise.pattern.every((event) => event.degrees.length <= 1))).toBe(true);
  });

  it("supports independent hand rhythms", () => {
    const exercise = TECHNIQUE_EXERCISES.find((item) => item.id === "independence-quarter-half")!;
    const prepared = prepareExercise(exercise, exerciseKey(0, "major"), 80);
    expect(prepared.score.notes.filter((note) => note.staff === 1).map((note) => note.start)).toEqual([0, 1, 2, 3]);
    expect(prepared.score.notes.filter((note) => note.staff === 2).map((note) => note.start)).toEqual([0, 2]);
  });

  it.each(Array.from({ length: 15 }, (_, index) => index - 7))("builds every exercise in major key signature %i", (fifths) => {
    for (const exercise of TECHNIQUE_EXERCISES) {
      const prepared = prepareExercise(exercise, exerciseKey(fifths, "major"), 100);
      expect(prepared.score.notes.length).toBeGreaterThan(0);
      expect(prepared.score.notes.every((note) => pitchToMidi(note.pitch) !== null)).toBe(true);
      expect(prepared.instructions).not.toMatch(/\{key\}|\{mode\}/);
    }
  });

  it.each(Array.from({ length: 15 }, (_, index) => index - 7))("builds every key-dependent exercise in minor key signature %i", (fifths) => {
    for (const exercise of TECHNIQUE_EXERCISES.filter((item) => keySkills.includes(item.skillId))) {
      const prepared = prepareExercise(exercise, exerciseKey(fifths, "minor"), 100);
      expect(prepared.score.notes.length).toBeGreaterThan(0);
      expect(prepared.score.notes.every((note) => pitchToMidi(note.pitch) !== null)).toBe(true);
    }
  });

  it("spells key signatures correctly, including seven flats and sharps", () => {
    expect(keyTonic(-7, "major")).toBe("Cb");
    expect(keyTonic(7, "major")).toBe("C#");
    expect(keyTonic(-3, "minor")).toBe("C");
    expect(degreePitch(1, 4, "major", 4)).toBe("E4");
    expect(degreePitch(2, 4, "major", 4)).toBe("F#4");
    expect(degreePitch(8, 4, "major", 4)).toBe("E5");
    expect(degreePitch(3, -3, "minor", 4)).toBe("Eb4");
    expect(degreePitch(7, 3, "minor", 4)).toBe("E5");
    expect(degreePitch(2, 6, "major", 4)).toBe("G#4");
    expect(degreePitch(2, -7, "major", 4)).toBe("Db4");
    expect(degreePitch(8, 5, "major", 4)).toBe("B5");
  });
});
