import { describe, expect, it } from "vitest";
import { buildRollModel, keyAtPoint, rollLayout } from "@/lib/piano-roll-draw";
import type { PlayNote } from "@/lib/music";

const note = (pitch: string, start: number): PlayNote => ({ pitch, start, duration: 1, staff: 1, measure: 0 });
const model = buildRollModel({ notes: [note("C4", 0), note("E4", 1), note("G4", 2), note("C5", 3)], measureStarts: [0, 4] }, false, 1, 1);
const frame = { width: 900, height: 400, whiteCapacity: model.totalWhite, windowStart: 0 };

describe("rollLayout", () => {
  it("gives the keyboard the requested share of the height, within limits", () => {
    expect(rollLayout(900, 400, 14).kbTop).toBe(320);
    expect(rollLayout(900, 400, 14, 0.3).kbTop).toBe(280);
    expect(rollLayout(900, 400, 14, 0.9).kbTop).toBe(200);
    expect(rollLayout(900, 400, 14, 0).kbTop).toBe(360);
  });
});

describe("keyAtPoint", () => {
  const L = rollLayout(frame.width, frame.height, model.totalWhite);
  const first = model.keys.find((k) => !k.black)!;
  const black = model.keys.find((k) => k.black)!;
  it("finds the white key under the point", () => {
    const x = L.gutter + (first.x + 0.5) * L.whiteW;
    expect(keyAtPoint(model, frame, x, L.kbTop + L.kbH - 4)).toBe(first.midi);
  });
  it("finds a black key at its top and the white key beneath its bottom", () => {
    const x = L.gutter + (black.x + black.width / 2) * L.whiteW;
    expect(keyAtPoint(model, frame, x, L.kbTop + 10)).toBe(black.midi);
    expect(keyAtPoint(model, frame, x, L.kbTop + L.kbH - 4)).not.toBe(black.midi);
    expect(keyAtPoint(model, frame, x, L.kbTop + L.kbH - 4)).not.toBeNull();
  });
  it("is null above the keyboard, in the gutter and outside the canvas", () => {
    const x = L.gutter + 2 * L.whiteW;
    expect(keyAtPoint(model, frame, x, L.kbTop - 5)).toBeNull();
    expect(keyAtPoint(model, frame, 3, L.kbTop + 20)).toBeNull();
    expect(keyAtPoint(model, frame, frame.width + 20, L.kbTop + 20)).toBeNull();
    expect(keyAtPoint(model, frame, x, frame.height + 5)).toBeNull();
  });
  it("respects the keyboard share and the scrolled window", () => {
    const shared = { ...frame, keyboardShare: 0.3 };
    const L2 = rollLayout(frame.width, frame.height, model.totalWhite, 0.3);
    const x = L2.gutter + 0.5 * L2.whiteW;
    expect(keyAtPoint(model, shared, x, L2.kbTop - 2)).toBeNull();
    expect(keyAtPoint(model, shared, x, L2.kbTop + 20)).toBe(first.midi);
    const scrolled = { ...frame, windowStart: 1 };
    const second = model.keys.filter((k) => !k.black)[1]!;
    expect(keyAtPoint(model, scrolled, L.gutter + 0.5 * L.whiteW, L.kbTop + L.kbH - 4)).toBe(second.midi);
  });
});
