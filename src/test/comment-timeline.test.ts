import { describe, expect, it } from "vitest";
import { activeMarker, clock, placeMarkers, timelineMarkers, type Marker } from "@/lib/comment-timeline";
import type { StoredComparison } from "@/lib/comparison-feedback";

const card = (findings: object[]) => ({ score: 80, sentence: "", findings, counts: { mistake: 0, style: 0, uncertain: 0 } });
const v3 = {
  version: 3,
  pitch: card([{ baselineTime: 2, performanceTime: 2.5, text: "wrong note", category: "mistake", reason: "r" }]),
  tempo: card([{ baselineTime: 6, performanceTime: 7, end: 10, text: "slower", category: "style", reason: "r" }]),
  dynamics: card([{ baselineTime: 50, performanceTime: 50, text: "late", category: "uncertain", reason: "r" }]),
} as unknown as StoredComparison;

describe("timeline markers", () => {
  it("pins each finding at its time in that recording, offset by the analysed start", () => {
    const base = timelineMarkers(v3, "baseline", 10, 40);
    expect(base.map((m) => [m.kind, m.time])).toEqual([["pitch", 12], ["tempo", 16]]);
    const perf = timelineMarkers(v3, "performance", 10, 40);
    expect(perf.map((m) => m.time)).toEqual([12.5, 17]);
  });
  it("drops findings outside the analysed range and keeps categories", () => {
    const m = timelineMarkers(v3, "baseline", 0, 30);
    expect(m.map((x) => x.category)).toEqual(["mistake", "style"]);
  });
  it("keeps the stretch length on the performance side", () => {
    const [, tempo] = timelineMarkers(v3, "performance", 0, 60);
    expect(tempo?.time).toBe(7);
    expect(tempo?.end).toBeCloseTo(11, 6); // 7 + (10 - 6)
  });
  it("gives no markers for version 1 results, and no category for version 2", () => {
    expect(timelineMarkers({ version: 1 } as unknown as StoredComparison, "baseline", 0, 10)).toEqual([]);
    const v2 = { version: 2, pitch: card([{ baselineTime: 1, performanceTime: 1, text: "x" }]), tempo: card([]), dynamics: card([]) } as unknown as StoredComparison;
    expect(timelineMarkers(v2, "baseline", 0, 10)[0]?.category).toBeUndefined();
  });
});

const mk = (time: number, end?: number): Marker => ({ id: `m${time}`, kind: "pitch", category: "mistake", time, end, text: "t" });

describe("placing markers", () => {
  it("converts times to fractions of the recording", () => {
    const [m] = placeMarkers([mk(30, 45)], 60);
    expect(m?.fraction).toBe(0.5);
    expect(m?.endFraction).toBe(0.75);
    expect(m?.lane).toBe(0);
  });
  it("moves overlapping neighbours to other lanes and reuses lanes when there is room", () => {
    const placed = placeMarkers([mk(10), mk(10.5), mk(11), mk(40)], 100);
    expect(placed.map((p) => p.lane)).toEqual([0, 1, 2, 0]);
  });
  it("never uses more lanes than the maximum", () => {
    const placed = placeMarkers([mk(10), mk(10.1), mk(10.2), mk(10.3), mk(10.4)], 100);
    expect(Math.max(...placed.map((p) => p.lane))).toBe(2);
  });
  it("places nothing without a duration, and clamps to the ends", () => {
    expect(placeMarkers([mk(1)], 0)).toEqual([]);
    expect(placeMarkers([mk(120)], 100)[0]?.fraction).toBe(1);
  });
});

describe("the comment under the playhead", () => {
  const list = [mk(5), mk(6, 12), mk(30)];
  it("is the latest comment that has started and not run out", () => {
    expect(activeMarker(list, 4)).toBeNull();
    expect(activeMarker(list, 5.5)?.time).toBe(5);
    expect(activeMarker(list, 7)?.time).toBe(6);
    expect(activeMarker(list, 11.9)?.time).toBe(6);
  });
  it("lets a comment run out", () => {
    expect(activeMarker(list, 12)).toBeNull();
    expect(activeMarker(list, 33)).toBeNull();
    expect(activeMarker(list, 32.9)?.time).toBe(30);
  });
  it("formats clock times", () => { expect(clock(75.9)).toBe("1:15"); expect(clock(-3)).toBe("0:00"); });
});
