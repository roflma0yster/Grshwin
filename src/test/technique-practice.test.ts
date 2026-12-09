import { describe, expect, it } from "vitest";
import { recommendPractice } from "@/lib/technique-practice";
import { exerciseKey } from "@/lib/technique-exercises";
import type { Detection, DetectionResult } from "@/lib/technique-detect";

const detection = (skillId: string, bars: number[], strength: 1 | 2 | 3 = 2): Detection => ({ skillId, bars, strength, evidence: `${skillId} in bars ${bars.join(", ")}` });
const result = (detections: Detection[]): DetectionResult => ({ keys: [exerciseKey(4, "major")], detections });

describe("deterministic technique practice recommendations", () => {
  it("orders stronger detected techniques before weaker ones", () => {
    const output = recommendPractice(result([detection("scale-passages", [1], 1), detection("staccato-touch", [1, 2, 3, 4, 5, 6, 7, 8], 3)]), { rating: 600, pieceTempo: 100 });
    expect(output[0]!.exercise.skillId).toBe("staccato-touch");
  });

  it("orders equal-strength exercises by closeness to the learner's rating", () => {
    const output = recommendPractice(result([detection("scale-passages", [1, 2, 3])]), { rating: 1000, pieceTempo: 100 });
    expect(output.map((item) => item.exercise.id)).toEqual(["scale-one-octave", "scale-five-finger"]);
  });

  it("uses the curated list order as a stable final tie-breaker", () => {
    const output = recommendPractice(result([detection("cadences-key-harmony", [1, 2, 3])]), { rating: 1300, pieceTempo: 100 });
    expect(output.map((item) => item.exercise.id)).toEqual(["cadence-iv-v-i", "cadence-i-iv-v-i"]);
  });

  it("filters out exercises far beyond the learner's level", () => {
    expect(recommendPractice(result([detection("chord-inversions", [1, 2, 3])]), { rating: 400, pieceTempo: 100 })).toEqual([]);
    expect(recommendPractice(result([detection("scale-passages", [1, 2, 3])]), { rating: 400, pieceTempo: 100 })).not.toEqual([]);
  });

  it("returns no generic exercises when the score has no detections", () => {
    expect(recommendPractice(result([]), { rating: 1000, pieceTempo: 100 })).toEqual([]);
  });

  it("never returns more than five and respects a smaller requested limit", () => {
    const many = ["scale-passages", "arpeggios-broken-chords", "chord-inversions", "cadences-key-harmony", "position-shifts", "hand-independence", "staccato-touch", "legato-touch"].map((skillId) => detection(skillId, [1, 2, 3]));
    expect(recommendPractice(result(many), { rating: 1200, pieceTempo: 100 }).length).toBeLessThanOrEqual(5);
    expect(recommendPractice(result(many), { rating: 1200, pieceTempo: 100, limit: 3 })).toHaveLength(3);
  });

  it("includes the key, bar evidence and first consecutive loop range", () => {
    const output = recommendPractice(result([detection("scale-passages", [5, 6, 7, 8, 13, 14, 15, 16], 3)]), { rating: 600, pieceTempo: 100 });
    expect(output[0]!.reason).toBe("Because bars 5–8, 13–16 use scale runs in E major.");
    expect(output[0]!.loop).toEqual({ from: 5, to: 8 });
    expect(output[0]!.exercise.title).toContain("E major");
  });

  it("uses the key of the section containing the detected passage", () => {
    const input: DetectionResult = { keys: [exerciseKey(0, "major"), { ...exerciseKey(2, "major"), fromBar: 2, toBar: 4 }], detections: [detection("scale-passages", [2, 3])] };
    expect(recommendPractice(input, { rating: 600, pieceTempo: 100 })[0]!.exercise.title).toContain("D major");
  });
});
