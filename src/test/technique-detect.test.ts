import { describe, expect, it } from "vitest";
import { detectTechniques, firstBarRange, formatBars, strengthFor, type DetectionResult, type ParsedForDetection } from "@/lib/technique-detect";
import type { Marking, PlayNote } from "@/lib/music";

function note(pitch: string, start: number, duration = 1, staff = 1, measure = 0, tuplet = false): PlayNote {
  return { pitch, start, duration, staff, measure, ...(tuplet ? { tuplet: true } : {}) };
}
function parsed(notes: PlayNote[], over: Partial<ParsedForDetection> = {}): ParsedForDetection {
  return { notes, measureStarts: [0, 4, 8, 12], chords: [], keys: [{ measure: 0, fifths: 0, mode: "major" }], markings: [], ...over };
}
function detections(input: ParsedForDetection): DetectionResult["detections"] {
  return detectTechniques(input).detections;
}
function bars(input: ParsedForDetection, skillId: string): number[] | undefined {
  return detections(input).find((detection) => detection.skillId === skillId)?.bars;
}

describe("score technique detection", () => {
  it("finds four-note stepwise scale passages in one hand", () => {
    expect(bars(parsed([note("C4", 0), note("D4", 1), note("E4", 2), note("F4", 3)]), "scale-passages")).toEqual([1]);
  });
  it("does not call skips or mixed-key notes a scale passage", () => {
    expect(bars(parsed([note("C4", 0), note("E4", 1), note("G4", 2), note("B4", 3)]), "scale-passages")).toBeUndefined();
    expect(bars(parsed([note("C4", 0), note("D4", 1), note("Eb4", 2), note("F4", 3)]), "scale-passages")).toBeUndefined();
  });
  it("finds consecutive broken chord tones", () => {
    expect(bars(parsed([note("C4", 0), note("E4", 1), note("G4", 2), note("C5", 3)]), "arpeggios-broken-chords")).toEqual([1]);
  });
  it("rejects a line that is not one triad", () => {
    expect(bars(parsed([note("C4", 0), note("E4", 1), note("F#4", 2)]), "arpeggios-broken-chords")).toBeUndefined();
  });
  it("finds clearly different rhythmic patterns in the hands", () => {
    expect(bars(parsed([note("C4", 0), note("D4", 1), note("E4", 2), note("F4", 3), note("C3", 0, 1, 2), note("G3", 1.5, 1, 2), note("C3", 2.5, 1, 2)]), "hand-independence")).toEqual([1]);
  });
  it("does not flag matching hand rhythms as independence", () => {
    expect(bars(parsed([note("C4", 0), note("D4", 1), note("C3", 0, 1, 2), note("G3", 1, 1, 2)]), "hand-independence")).toBeUndefined();
  });
  it("finds leaps of an octave or more", () => {
    expect(bars(parsed([note("C4", 0), note("C5", 1)]), "hand-leaps")).toEqual([1]);
  });
  it("does not flag movement smaller than an octave as a leap", () => {
    expect(bars(parsed([note("C4", 0), note("B4", 1)]), "hand-leaps")).toBeUndefined();
  });
  it("finds triads whose lowest note is not the root", () => {
    expect(bars(parsed([note("E3", 0), note("G3", 0), note("C4", 0)]), "chord-inversions")).toEqual([1]);
  });
  it("does not flag root-position triads as inversions", () => {
    expect(bars(parsed([note("C3", 0), note("E3", 0), note("G3", 0)]), "chord-inversions")).toBeUndefined();
  });
  it("detects cadences only from written chord symbols", () => {
    expect(bars(parsed([], { chords: [{ beat: 0, label: "G7" }, { beat: 1, label: "C" }] }), "cadences-key-harmony")).toEqual([1]);
    expect(bars(parsed([note("G3", 0), note("C3", 1)]), "cadences-key-harmony")).toBeUndefined();
  });
  it("does not invent a cadence from unrelated chord symbols", () => {
    expect(bars(parsed([], { chords: [{ beat: 0, label: "C" }, { beat: 1, label: "F" }] }), "cadences-key-harmony")).toBeUndefined();
  });
  it("finds dotted note durations", () => {
    expect(bars(parsed([note("C4", 0, 1.5), note("D4", 1.5, 0.5)]), "dotted-rhythms")).toEqual([1]);
  });
  it("does not flag ordinary quarter notes as dotted", () => {
    expect(bars(parsed([note("C4", 0, 1), note("D4", 1, 1)]), "dotted-rhythms")).toBeUndefined();
  });
  it("finds offbeat notes sustained across the next beat", () => {
    expect(bars(parsed([note("C4", 0.5, 1.5)]), "syncopation")).toEqual([1]);
  });
  it("does not flag notes contained within one beat as syncopation", () => {
    expect(bars(parsed([note("C4", 0, 1), note("D4", 1, 0.5)]), "syncopation")).toBeUndefined();
  });
  it("finds triplets against duplets in the other hand", () => {
    expect(bars(parsed([note("C4", 0, 2 / 3, 1, 0, true), note("D4", 2 / 3, 2 / 3, 1, 0, true), note("E4", 4 / 3, 2 / 3, 1, 0, true), note("C3", 0, 1, 2), note("G3", 1, 1, 2)]), "cross-rhythms")).toEqual([1]);
  });
  it("does not flag tuplets without a contrasting duple pattern", () => {
    expect(bars(parsed([note("C4", 0, 2 / 3, 1, 0, true), note("D4", 2 / 3, 2 / 3, 1, 0, true), note("E4", 4 / 3, 2 / 3, 1, 0, true)]), "cross-rhythms")).toBeUndefined();
  });
  it("does not call quintuplets against duplets a three-against-two rhythm", () => {
    const quintuplets = [0, 0.4, 0.8, 1.2, 1.6].map((start, index) => ({ ...note(["C4", "D4", "E4", "F4", "G4"][index]!, start, 0.4, 1, 0, true), tupletActual: 5, tupletNormal: 4 }));
    expect(bars(parsed([...quintuplets, note("C3", 0, 1, 2), note("G3", 1, 1, 2)]), "cross-rhythms")).toBeUndefined();
  });
  it("reads ornament markings and nothing else", () => {
    expect(bars(parsed([], { markings: [{ measure: 1, staff: 1, kind: "ornament" }] }), "ornaments")).toEqual([2]);
    expect(bars(parsed([]), "ornaments")).toBeUndefined();
  });
  it("reads staccato markings and nothing else", () => {
    expect(bars(parsed([], { markings: [{ measure: 0, staff: 1, kind: "staccato" }] }), "staccato-touch")).toEqual([1]);
    expect(bars(parsed([]), "staccato-touch")).toBeUndefined();
  });
  it("reads slurs as legato markings and nothing else", () => {
    expect(bars(parsed([], { markings: [{ measure: 2, staff: 1, kind: "slur" }] }), "legato-touch")).toEqual([3]);
    expect(bars(parsed([]), "legato-touch")).toBeUndefined();
  });
  it("reads dynamics markings and nothing else", () => {
    expect(bars(parsed([], { markings: [{ measure: 0, staff: 1, kind: "dynamics" }] }), "dynamics-shaping")).toEqual([1]);
    expect(bars(parsed([]), "dynamics-shaping")).toBeUndefined();
  });
  it("reads pedal markings and nothing else", () => {
    expect(bars(parsed([], { markings: [{ measure: 0, staff: 2, kind: "pedal" }] }), "pedalling")).toEqual([1]);
    expect(bars(parsed([]), "pedalling")).toBeUndefined();
  });
  it("counts accidentals outside the current key signature", () => {
    expect(bars(parsed([note("F#4", 0), note("F#4", 1)]), "accidentals-reading")).toEqual([1]);
  });
  it("does not count key-signature notes as accidentals", () => {
    expect(bars(parsed([note("F#4", 0), note("C#4", 1)], { keys: [{ measure: 0, fifths: 2, mode: "major" }] }), "accidentals-reading")).toBeUndefined();
  });
  it("finds a passage leaving the previous five-finger span", () => {
    expect(bars(parsed([note("C4", 0), note("D4", 1), note("E4", 2), note("F4", 3), note("G4", 4, 1, 1, 1), note("A4", 5, 1, 1, 1)]), "position-shifts")).toEqual([2]);
  });
  it("does not flag notes within one five-finger position as shifts", () => {
    expect(bars(parsed([note("C4", 0), note("D4", 1), note("E4", 2), note("F4", 3), note("G4", 4)]), "position-shifts")).toBeUndefined();
  });
  it("reports each key section when the key signature changes", () => {
    const result = detectTechniques(parsed([note("C4", 0), note("D4", 4, 1, 1, 1)], { keys: [{ measure: 0, fifths: 0, mode: "major" }, { measure: 1, fifths: 2, mode: "major" }] }));
    expect(result.keys).toEqual([
      { fromBar: 1, toBar: 1, fifths: 0, mode: "major", name: "C major" },
      { fromBar: 2, toBar: 3, fifths: 2, mode: "major", name: "D major" },
    ]);
  });
  it("uses the current section's key for accidentals after a key change", () => {
    const input = parsed([note("F#4", 0), note("F#4", 1), note("F#4", 4, 1, 1, 1)], { keys: [{ measure: 0, fifths: 0, mode: "major" }, { measure: 1, fifths: 1, mode: "major" }] });
    expect(bars(input, "accidentals-reading")).toEqual([1]);
  });
});

describe("detection evidence", () => {
  it("formats consecutive and separate bar ranges", () => {
    expect(formatBars([16, 5, 6, 7, 8, 13, 14, 15])).toBe("5–8, 13–16");
    expect(firstBarRange([5, 6, 7, 8, 13])).toEqual({ from: 5, to: 8 });
  });
  it("uses the named bar-count thresholds for strength", () => {
    expect([strengthFor(1), strengthFor(3), strengthFor(8)]).toEqual([1, 2, 3]);
  });
  it("returns no detections for an empty score", () => {
    expect(detectTechniques(parsed([], { measureStarts: [0] })).detections).toEqual([]);
  });
  it("keeps bar evidence with every detection", () => {
    const marking: Marking = { measure: 0, staff: 1, kind: "staccato" };
    const detection = detections(parsed([], { markings: [marking] }))[0]!;
    expect(detection.bars).toEqual([1]);
    expect(detection.evidence).toBe("staccato in bar 1");
  });
});
