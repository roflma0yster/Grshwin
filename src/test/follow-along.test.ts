import { describe, expect, it } from "vitest";
import { buildSteps, easePosition, followReducer, initialFollowState, isFinished, keyStatuses, matchStep, stepIndexForBar, summarize, type FollowAction, type FollowContext, type FollowState } from "@/lib/follow-along";
import type { PlayNote } from "@/lib/music";

// notes picked by integer beat, never by comparing float times
const n = (pitch: string, start: number, staff = 1, measure = Math.floor(start / 4)): PlayNote => ({ pitch, start, duration: 1, staff, measure });
const exact = { ignoreOctave: false };

describe("buildSteps", () => {
  const score = { measureStarts: [0, 4, 8], notes: [n("C4", 0), n("E4", 0), n("G4", 0), n("C3", 0, 2), n("D4", 1), n("E4", 4), n("C3", 4, 2)] };
  it("groups notes that start together across both hands into one step", () => {
    const steps = buildSteps(score, null);
    expect(steps.map((s) => s.midis)).toEqual([[48, 60, 64, 67], [62], [48, 64]]);
    expect(steps.map((s) => s.index)).toEqual([0, 1, 2]);
  });
  it("keeps only the hands the player plays", () => {
    expect(buildSteps(score, new Set([1])).map((s) => s.midis)).toEqual([[60, 64, 67], [62], [64]]);
    expect(buildSteps(score, new Set([2])).map((s) => s.midis)).toEqual([[48], [48]]);
  });
  it("limits steps to a range of bars", () => {
    const steps = buildSteps(score, null, { from: 2, to: 2 });
    expect(steps).toHaveLength(1);
    expect(steps[0]?.measure).toBe(1);
  });
  it("is empty for a score with no notes", () => {
    expect(buildSteps({ notes: [], measureStarts: [0] }, null)).toEqual([]);
  });
  it("finds the first step of a bar", () => {
    const steps = buildSteps(score, null);
    expect(stepIndexForBar(steps, 1)).toBe(0);
    expect(stepIndexForBar(steps, 2)).toBe(2);
    expect(stepIndexForBar(steps, 9)).toBe(steps.length);
  });
});

describe("matchStep", () => {
  it("matches only when exactly the needed notes are held", () => {
    expect(matchStep(new Set([60, 64, 67]), [60, 64, 67], exact)).toBe("match");
    expect(matchStep(new Set([60, 64]), [60, 64, 67], exact)).toBe("partial");
    expect(matchStep(new Set(), [60], exact)).toBe("partial");
    expect(matchStep(new Set([60, 64, 67, 61]), [60, 64, 67], exact)).toBe("wrong");
    expect(matchStep(new Set([72]), [60], exact)).toBe("wrong");
  });
  it("can ignore the octave", () => {
    expect(matchStep(new Set([72]), [60], { ignoreOctave: true })).toBe("match");
    expect(matchStep(new Set([73]), [60], { ignoreOctave: true })).toBe("wrong");
  });
  it("labels keys as needed, held or wrong", () => {
    const s = keyStatuses(new Set([60, 61]), [60, 64], exact);
    expect(s.get(60)).toBe("held"); expect(s.get(64)).toBe("needed"); expect(s.get(61)).toBe("wrong");
    const loose = keyStatuses(new Set([72]), [60], { ignoreOctave: true });
    expect(loose.get(60)).toBe("held"); expect(loose.get(72)).toBe("held");
  });
});

describe("followReducer", () => {
  const steps = buildSteps({ measureStarts: [0, 4, 8], notes: [n("C4", 0), n("E4", 0), n("G4", 0), n("D4", 1), n("D4", 2), n("C4", 4)] }, null);
  // steps: [C4 E4 G4] [D4] [D4] [C4]
  const ctx: FollowContext = { steps, ...exact };
  const run = (actions: FollowAction[], start: FollowState = initialFollowState()) => actions.reduce((s, a) => followReducer(s, a, ctx), start);
  const on = (midi: number): FollowAction => ({ type: "on", midi });
  const off = (midi: number): FollowAction => ({ type: "off", midi });

  it("waits until every note of a chord is held, in any order and with any gaps", () => {
    let s = run([on(67), on(60)]);
    expect(s.index).toBe(0);
    s = run([on(64)], s);
    expect(s.index).toBe(1);
  });
  it("does not advance on a wrong note, counts it, and recovers once it is released", () => {
    let s = run([on(60), on(64), on(67), off(60), off(64), off(67), on(61)]);
    expect(s.index).toBe(1); expect(s.mistakes).toBe(1);
    s = run([off(61), on(62)], s);
    expect(s.index).toBe(2);
    expect(s.mistakesByBar[0]).toBe(1);
  });
  it("lets a wrong key be released while the right keys stay down", () => {
    const s = run([on(60), on(64), on(61), on(67)]);
    expect(s.index).toBe(0);
    expect(run([off(61)], s).index).toBe(1);
  });
  it("ignores keys still held from the last step (legato) instead of calling them wrong", () => {
    const s = run([on(60), on(64), on(67), off(64), off(67), on(62)]); // C still down while D is played
    expect(s.index).toBe(2); expect(s.mistakes).toBe(0);
  });
  it("needs a repeated note to be released and pressed again", () => {
    let s = run([on(60), on(64), on(67), off(60), off(64), off(67), on(62)]);
    expect(s.index).toBe(2);
    s = run([], s); // D held for step 2 too: must not pass by itself
    expect(s.index).toBe(2);
    s = run([off(62), on(62)], s);
    expect(s.index).toBe(3);
  });
  it("finishes and summarises, with accuracy and the hardest bar", () => {
    const s = run([
      on(60), on(64), on(67), off(60), off(64), off(67),
      on(61), off(61), on(62), off(62), on(62), off(62), // one slip on step 1
      on(72), off(72), on(60),                           // a slip in bar 2 on the last step
    ]);
    expect(isFinished(s, steps)).toBe(true);
    const sum = summarize(s, steps);
    expect(sum).toMatchObject({ steps: 4, cleanSteps: 2, mistakes: 2, accuracy: 50 });
    expect(sum.hardestBar).not.toBeNull();
  });
  it("ignores duplicate note-ons and note-offs for keys that are not down", () => {
    const s = run([on(60), on(60), off(99)]);
    expect(s.held.size).toBe(1); expect(s.mistakes).toBe(0);
  });
  it("restarts at a given step, and clamps out-of-range starts", () => {
    expect(run([{ type: "restart", index: 2 }]).index).toBe(2);
    expect(run([{ type: "restart", index: 99 }]).index).toBe(steps.length);
    expect(run([on(60), { type: "restart" }]).held.size).toBe(0);
  });
  it("does nothing once the piece is finished", () => {
    const done = run([{ type: "restart", index: steps.length }]);
    expect(run([on(60)], done).index).toBe(steps.length);
  });
});

describe("easePosition", () => {
  it("glides toward a later step without overshooting, and arrives", () => {
    let shown = 0;
    for (let i = 0; i < 6; i++) { const next = easePosition(shown, 2, 1 / 60); expect(next > shown).toBe(true); expect(next <= 2).toBe(true); shown = next; }
    expect(shown < 2).toBe(true);
    for (let i = 0; i < 120; i++) shown = easePosition(shown, 2, 1 / 60);
    expect(shown).toBe(2);
  });
  it("snaps when going back (Restart), on a long jump, and for reduced motion", () => {
    expect(easePosition(9, 0, 1 / 60)).toBe(0);
    expect(easePosition(0, 40, 1 / 60)).toBe(40);
    expect(easePosition(0, 2, 1 / 60, true)).toBe(2);
  });
  it("stays put when already there", () => {
    expect(easePosition(3, 3, 1 / 60)).toBe(3);
  });
});

describe("microphone actions", () => {
  const steps = buildSteps({ measureStarts: [0, 4], notes: [n("C4", 0), n("D4", 1), n("E4", 4)] }, null);
  const ctx: FollowContext = { steps, ...exact };
  it("advances on heard without counting a mistake", () => {
    const s = followReducer(initialFollowState(), { type: "heard", index: 0 }, ctx);
    expect(s.index).toBe(1);
    expect(s.mistakes).toBe(0);
    expect(s.cleanSteps).toBe(1);
  });
  it("ignores a heard for a step the position has already left", () => {
    const s = followReducer(initialFollowState(1), { type: "heard", index: 0 }, ctx);
    expect(s.index).toBe(1);
  });
  it("skips and goes back within bounds", () => {
    let s = followReducer(initialFollowState(), { type: "back" }, ctx);
    expect(s.index).toBe(0);
    s = followReducer(s, { type: "skip" }, ctx);
    expect(s.index).toBe(1);
    expect(s.cleanSteps).toBe(0);
    s = followReducer(initialFollowState(steps.length), { type: "skip" }, ctx);
    expect(s.index).toBe(steps.length);
    s = followReducer(s, { type: "back" }, ctx);
    expect(s.index).toBe(steps.length - 1);
  });
});
