import { describe, expect, it } from "vitest";
import { PROGRESSIONS, voiceProgression } from "@/lib/progressions";
import { chordAriaLabel, noteLabel, progressionVisual, visualRange } from "@/lib/progression-visual";

describe("noteLabel", () => {
  it("names MIDI notes with flats and octave", () => {
    expect(noteLabel(60)).toBe("C4");
    expect(noteLabel(49)).toBe("D♭3");
  });
});

describe("progressionVisual", () => {
  it("shows ii – V – I in C with the expected pitch classes", () => {
    const v = progressionVisual(PROGRESSIONS[0]!, 60);
    expect(v.map((c) => c.name)).toEqual(["Dm7", "G7", "Cmaj7"]);
    expect(v.map((c) => c.numeral)).toEqual(["ii7", "V7", "Imaj7"]);
    const classes = (i: number) => [...new Set(v[i]!.midis.map((m) => m % 12))].sort((a, b) => a - b);
    expect(classes(0)).toEqual([0, 2, 5, 9]); // D F A C
    expect(classes(1)).toEqual([2, 5, 7, 11]); // G B D F
    expect(classes(2)).toEqual([0, 4, 7, 11]); // C E G B
  });
  it("uses exactly the voicing that is played, bass lowest", () => {
    for (const p of PROGRESSIONS) {
      const played = voiceProgression(p, 53);
      progressionVisual(p, 53).forEach((c, i) => {
        expect(c.midis).toEqual([...played[i]!].sort((a, b) => a - b));
        expect(c.midis[0]).toBe(played[i]![0]);
        expect(c.labels).toHaveLength(c.midis.length);
      });
    }
  });
  it("keeps every note inside one shared range", () => {
    for (const p of PROGRESSIONS) for (const tonic of [48, 55]) {
      const v = progressionVisual(p, tonic);
      const { low, high } = visualRange(v);
      expect(low).toBeLessThanOrEqual(Math.min(...v.flatMap((c) => c.midis)));
      expect(high).toBeGreaterThanOrEqual(Math.max(...v.flatMap((c) => c.midis)));
    }
  });
  it("describes a chord for screen readers", () => {
    const c = progressionVisual(PROGRESSIONS[2]!, 60)[0]!;
    expect(chordAriaLabel(c)).toBe(`C: ${c.labels.join(", ")}`);
  });
});
