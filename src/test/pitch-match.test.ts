import { describe, expect, it } from "vitest";
import { PitchFollower, RingFramer, frameSizeFor, midiToHz, spectrumOf } from "@/lib/pitch-match";

const SR = 44100;
type Tone = { midi: number; start: number; end?: number; gain?: number; cents?: number };

// A decaying, piano-like tone: fundamental plus a few weaker harmonics, with a short attack.
function render(tones: Tone[], seconds: number, noise = 0.0005, seed = 1): Float32Array {
  const out = new Float32Array(Math.round(seconds * SR));
  let s = seed;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (let i = 0; i < out.length; i++) out[i] = noise * rand();
  for (const t of tones) {
    const f = midiToHz(t.midi) * 2 ** ((t.cents ?? 0) / 1200), g = t.gain ?? 0.2;
    const from = Math.round(t.start * SR), to = Math.min(out.length, Math.round((t.end ?? seconds) * SR));
    for (let i = from; i < to; i++) {
      const age = (i - from) / SR, env = Math.min(1, age / 0.008) * Math.exp(-age * 1.2) * (to - i < 0.03 * SR ? (to - i) / (0.03 * SR) : 1);
      let v = 0;
      for (let h = 1; h <= 5; h++) if (f * h < SR / 2) v += Math.sin(2 * Math.PI * f * h * (i / SR)) / h ** 1.3;
      out[i]! += g * env * v;
    }
  }
  return out;
}

/** Feeds the signal through the follower; `probe(t)` is called once per frame with the time of that frame's end. */
function run(signal: Float32Array, f: PitchFollower, probe: (t: number) => void) {
  const framer = new RingFramer(f.frameSize, f.hop);
  framer.push(signal, (frame) => { f.push(frame); probe(((f.frameCount - 1) * f.hop + f.frameSize) / SR); });
}
const follower = () => new PitchFollower({ sampleRate: SR });
/** Time of the first frame at or after `from` where evaluate says "heard". */
function firstHeard(signal: Float32Array, expected: number[], ignoreOctave = false, from = 0, f = follower()): number | null {
  let found: number | null = null;
  run(signal, f, (t) => { if (found === null && t >= from) { const h = f.evaluate(expected, ignoreOctave); if (h.status === "heard") found = t; } });
  return found;
}

describe("spectrumOf / RingFramer", () => {
  it("finds a sine at its frequency", () => {
    const n = frameSizeFor(SR), x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = Math.sin(2 * Math.PI * 440 * i / SR);
    const sp = spectrumOf(x);
    let best = 0; for (let k = 1; k < sp.length; k++) if (sp[k]! > sp[best]!) best = k;
    expect(Math.abs(best * SR / n - 440)).toBeLessThan(SR / n);
  });
  it("emits frames of the right size at the hop", () => {
    const fr = new RingFramer(1024, 256); const frames: number[] = [];
    fr.push(new Float32Array(2048), () => frames.push(1));
    expect(frames.length).toBe(5);
  });
});

describe("PitchFollower", () => {
  const quiet = (s: number) => render([], s);
  it("waits for calibration, then hears a single note struck after it", () => {
    const sig = render([{ midi: 60, start: 2 }], 3.5);
    const t = firstHeard(sig, [60], false);
    expect(t).not.toBeNull();
    expect(t! >= 2).toBe(true);
    expect(t! < 2.45).toBe(true);
  });
  it("hears a chord only when every note is sounding", () => {
    const f = follower(); const statuses: string[] = [];
    const sig = render([{ midi: 60, start: 2 }, { midi: 64, start: 2 }, { midi: 67, start: 2.6 }], 3.8);
    run(sig, f, (t) => { if (t > 2.2) statuses.push(f.evaluate([60, 64, 67], false).status + (t < 2.7 ? "@a" : "@b")); });
    expect(statuses.filter((s) => s === "heard@a")).toHaveLength(0);
    expect(statuses.includes("partial@a")).toBe(true);
    expect(statuses.includes("heard@b")).toBe(true);
  });
  it("does not hear a different note", () => {
    expect(firstHeard(render([{ midi: 62, start: 2 }], 3.5), [60])).toBeNull();
    expect(firstHeard(render([{ midi: 61, start: 2 }], 3.5), [60])).toBeNull(); // a semitone away
  });
  it("accepts a slightly out-of-tune note but not a quarter tone off", () => {
    expect(firstHeard(render([{ midi: 69, start: 2, cents: 20 }], 3.5), [69])).not.toBeNull();
    expect(firstHeard(render([{ midi: 69, start: 2, cents: 50 }], 3.5), [69])).toBeNull();
  });
  it("does not hear silence or room noise", () => {
    expect(firstHeard(quiet(4), [60])).toBeNull();
    expect(firstHeard(render([], 4, 0.01), [60])).toBeNull();
  });
  it("does not let a still-ringing note satisfy the next step, but hears a new attack", () => {
    const f = follower(); let afterAdvance = false, early = 0, late = 0;
    const sig = render([{ midi: 60, start: 2 }, { midi: 62, start: 3.2 }], 4.5);
    run(sig, f, (t) => {
      const h = f.evaluate([60], false);
      if (!afterAdvance && h.status === "heard") { f.advance(); afterAdvance = true; return; }
      if (afterAdvance && t > 2.6 && t < 3.15 && f.evaluate([60], false).status === "heard") early++;
    });
    expect(afterAdvance).toBe(true);
    expect(early).toBe(0);
    // next step expects D4, which is struck at 3.2
    const g = follower(); let first: number | null = null; let passed60 = false;
    run(sig, g, (t) => {
      if (!passed60) { const h = g.evaluate([60], false); if (h.status === "heard") { g.advance(); passed60 = true; } return; }
      if (first === null && g.evaluate([62], false).status === "heard") first = t;
    });
    expect(first).not.toBeNull();
    expect(first! >= 3.2).toBe(true);
    late = first!;
    expect(late < 3.7).toBe(true);
  });
  it("needs a new attack for a repeated note", () => {
    const sig = render([{ midi: 60, start: 2, end: 3.3 }, { midi: 60, start: 3.4 }], 4.6);
    const f = follower(); let passed = false, second: number | null = null, during = 0;
    run(sig, f, (t) => {
      const h = f.evaluate([60], false);
      if (!passed) { if (h.status === "heard") { f.advance(); passed = true; } return; }
      if (h.status === "heard") { if (t < 3.4) during++; else if (second === null) second = t; }
    });
    expect(passed).toBe(true);
    expect(during).toBe(0);
    expect(second).not.toBeNull();
  });
  it("hears a note in any octave only when ignoreOctave is on", () => {
    const sig = render([{ midi: 72, start: 2 }], 3.5);
    expect(firstHeard(sig, [60], false)).toBeNull();
    expect(firstHeard(sig, [60], true)).not.toBeNull();
  });
  it("does not mistake the octave above a low note for it, but hears a low note", () => {
    expect(firstHeard(render([{ midi: 72, start: 2 }], 3.5), [60], false)).toBeNull();
    expect(firstHeard(render([{ midi: 40, start: 2 }], 3.5), [40], false)).not.toBeNull();
  });
  it("reports which notes are missing", () => {
    const f = follower(); let last = f.evaluate([60, 67], false);
    run(render([{ midi: 60, start: 2 }], 3.2), f, () => { last = f.evaluate([60, 67], false); });
    expect(last.status).toBe("partial");
    expect(last.missing).toEqual([67]);
  });
  it("is silent while calibrating", () => {
    const f = follower();
    expect(f.evaluate([60], false).status).toBe("silent");
  });
  it("rejects every wrong note, including ones whose harmonics land on the expected note", () => {
    // Played notes carry harmonics: F's third harmonic is C, A's third is E, and so on.
    const sig = (midi: number) => render([{ midi, start: 2 }], 3.4);
    for (const expected of [60, 72]) {
      const exact: number[] = [], anyOctave: number[] = [];
      for (let m = expected - 12; m <= expected + 12; m++) {
        if (m === expected) continue;
        if (firstHeard(sig(m), [expected], false) !== null) exact.push(m - expected);
        if (firstHeard(sig(m), [expected], true) !== null) anyOctave.push(m - expected);
      }
      expect(exact).toEqual([]);
      expect(anyOctave).toEqual([-12, 12]); // only the same note in another octave
    }
  });
});
