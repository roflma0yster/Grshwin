import { describe, expect, it } from "vitest";
import { midiToPitch, parseMidiMessage, velocityToGain } from "@/lib/midi";

describe("parseMidiMessage", () => {
  it("reads note-on with its velocity as a 0-1 loudness", () => {
    expect(parseMidiMessage([0x90, 60, 127])).toEqual({ type: "on", midi: 60, velocity: 1 });
    expect(parseMidiMessage([0x93, 64, 64])).toMatchObject({ type: "on", midi: 64 }); // any channel
  });
  it("treats note-off and note-on with velocity 0 as a release", () => {
    expect(parseMidiMessage([0x80, 60, 40])).toEqual({ type: "off", midi: 60 });
    expect(parseMidiMessage([0x90, 60, 0])).toEqual({ type: "off", midi: 60 });
  });
  it("ignores everything else", () => {
    expect(parseMidiMessage([0xb0, 64, 127])).toBeNull(); // sustain pedal
    expect(parseMidiMessage([0xf8])).toBeNull(); // clock
    expect(parseMidiMessage(null)).toBeNull();
    expect(parseMidiMessage(undefined)).toBeNull();
  });
});

describe("velocityToGain", () => {
  it("scales 1-127 to 0-1 and never goes silent for a real key press", () => {
    expect(velocityToGain(127)).toBe(1);
    expect(velocityToGain(1)).toBe(0.05);
    expect(velocityToGain(500)).toBe(1);
    expect(velocityToGain(NaN)).toBe(0.8);
  });
});

describe("midiToPitch", () => {
  it("names notes the way the instrument voices expect", () => {
    expect(midiToPitch(60)).toBe("C4");
    expect(midiToPitch(61)).toBe("C#4");
    expect(midiToPitch(21)).toBe("A0");
    expect(midiToPitch(108)).toBe("C8");
    expect(midiToPitch(59)).toBe("B3");
  });
});
