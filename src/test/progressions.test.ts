import { describe, expect, it } from "vitest";
import { PROGRESSIONS, chordNames, noteName, progressionNotes, voiceProgression } from "@/lib/progressions";

const find = (label: string) => {
  const p = PROGRESSIONS.find((x) => x.label === label);
  if (!p) throw new Error(`missing ${label}`);
  return p;
};

describe("Chord progressions", () => {
  it("has a ii–V–I built from Dm7, G7 and Cmaj7 in C", () => {
    expect(chordNames(find("ii – V – I"), 60)).toEqual(["Dm7", "G7", "Cmaj7"]);
  });
  it("transposes chord names to the chosen key", () => {
    expect(chordNames(find("ii – V – I"), 62)).toEqual(["Em7", "A7", "Dmaj7"]);
    expect(chordNames(find("I – V – vi – IV"), 65)).toEqual(["F", "C", "Dm", "B♭"]);
  });
  it("names pitch classes across octaves", () => {
    expect(noteName(60)).toBe("C");
    expect(noteName(73)).toBe("D♭");
    expect(noteName(-1)).toBe("B");
  });
  it("gives every progression a unique label and valid chords", () => {
    expect(new Set(PROGRESSIONS.map((p) => p.label)).size).toBe(PROGRESSIONS.length);
    for (const p of PROGRESSIONS) {
      expect(p.chords.length).toBeGreaterThanOrEqual(3);
      for (const c of p.chords) { expect(c.root).toBeGreaterThanOrEqual(0); expect(c.root).toBeLessThan(12); }
    }
  });
  it("plays the right pitch classes for every chord, with the root in the bass", () => {
    for (const p of PROGRESSIONS) {
      for (const tonic of [48, 52, 55]) {
        const voiced = voiceProgression(p, tonic);
        voiced.forEach((notes, i) => {
          const chord = p.chords[i];
          const root = (tonic + chord.root) % 12;
          expect(notes[0] % 12).toBe(root);
          expect(notes.slice(1).map((n) => (n - root + 120) % 12).sort((a, b) => a - b)).toEqual([...chord.tones].sort((a, b) => a - b));
        });
      }
    }
  });
  it("keeps the upper voices close between chords", () => {
    for (const p of PROGRESSIONS) {
      const voiced = voiceProgression(p, 50).map((c) => c.slice(1));
      for (let i = 1; i < voiced.length; i++) {
        const mean = (a: number[]) => a.reduce((s, n) => s + n, 0) / a.length;
        expect(Math.abs(mean(voiced[i]) - mean(voiced[i - 1]))).toBeLessThanOrEqual(7);
      }
    }
  });
  it("schedules one chord per beat of time and holds each almost to the next", () => {
    const p = find("ii – V – I");
    const notes = progressionNotes(p, 48, 1);
    expect(new Set(notes.map((n) => n.at))).toEqual(new Set([0, 1, 2]));
    expect(notes.every((n) => n.duration < 1 && n.duration > 0.9)).toBe(true);
  });
});
