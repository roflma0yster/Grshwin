import { describe, expect, it } from "vitest";
import { scoreLearning, type TaxonomySkill } from "@/lib/score-learning";
import { parseSections, DEFAULT_SECTIONS } from "@/lib/library-sections";
import type { Detection } from "@/lib/technique-detect";

const taxonomy: TaxonomySkill[] = [
  { id: "scale-passages", name: "Scale passages", category: "technique" },
  { id: "dotted-rhythms", name: "Dotted rhythms", category: "rhythm" },
  { id: "pedalling", name: "Pedalling", category: "expression" },
];
const det = (skillId: string, bars: number[], strength: 1 | 2 | 3 = 1, evidence = ""): Detection => ({ skillId, bars, strength, evidence });

describe("scoreLearning", () => {
  it("splits techniques into what is new and what the player already has", () => {
    const r = scoreLearning([det("scale-passages", [1, 2, 3]), det("dotted-rhythms", [4]), det("pedalling", [5, 6])], taxonomy, { "scale-passages": 2, "dotted-rhythms": 1 });
    expect(r.have.map((i) => i.id)).toEqual(["scale-passages"]);
    expect(r.learn.map((i) => i.id).sort()).toEqual(["dotted-rhythms", "pedalling"]);
  });
  it("treats a skill the player has no record of as new", () => {
    expect(scoreLearning([det("pedalling", [2])], taxonomy, {}).learn).toHaveLength(1);
  });
  it("puts the most used techniques first", () => {
    const r = scoreLearning([det("dotted-rhythms", [1], 1), det("pedalling", [1, 2, 3, 4], 3), det("scale-passages", [1, 2], 2)], taxonomy, {});
    expect(r.learn.map((i) => i.id)).toEqual(["pedalling", "scale-passages", "dotted-rhythms"]);
  });
  it("uses taxonomy names and categories, the detector's evidence, and a plain fallback note", () => {
    const [a, b] = scoreLearning([det("scale-passages", [1, 2], 2, "Runs in bars 1-2."), det("dotted-rhythms", [3, 4], 1)], taxonomy, {}).learn;
    expect(a).toMatchObject({ name: "Scale passages", category: "technique", note: "Runs in bars 1-2." });
    expect(b?.note).toBe("Found in bars 3–4.");
  });
  it("falls back to the detector's label if the taxonomy is missing, and skips detections with no bars", () => {
    const r = scoreLearning([det("scale-passages", [1]), det("pedalling", [])], [], {});
    expect(r.learn).toHaveLength(1);
    expect(r.learn[0]).toMatchObject({ id: "scale-passages", name: "Scale runs", category: "" });
  });
  it("is empty for a score with no detections", () => {
    expect(scoreLearning([], taxonomy, {})).toEqual({ learn: [], have: [] });
  });
});

describe("parseSections", () => {
  it("opens every section for missing, wrong or corrupt values", () => {
    for (const bad of [undefined, null, "x", 42, [], {}]) expect(parseSections(bad)).toEqual(DEFAULT_SECTIONS);
  });
  it("keeps saved choices and ignores non-boolean ones", () => {
    expect(parseSections({ pieces: false, recommended: "no", scores: false, extra: 1 })).toEqual({ pieces: false, recommended: true, scores: false });
  });
});
