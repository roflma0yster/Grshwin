import { useCallback, useEffect, useRef, useState } from "react";
import { parseMidiMessage, type MidiNoteEvent } from "@/lib/midi";

export type { MidiNoteEvent };

export type MidiStatus = "idle" | "connecting" | "connected" | "no-device" | "denied" | "unsupported";

/**
 * Web MIDI keyboard input. Nothing is requested until `connect()` is called from a click, so the browser's
 * permission prompt always follows a user gesture. Every handler is removed on unmount.
 */
export function useMidiInput(onNote: (event: MidiNoteEvent) => void) {
  const [status, setStatus] = useState<MidiStatus>("idle");
  const [deviceName, setDeviceName] = useState("");
  const accessRef = useRef<MIDIAccess | null>(null);
  const handler = useRef(onNote);
  handler.current = onNote;

  const bind = useCallback((access: MIDIAccess) => {
    const names: string[] = [];
    access.inputs.forEach((input) => {
      names.push(input.name || "MIDI keyboard");
      input.onmidimessage = (message) => { const event = parseMidiMessage(message.data); if (event) handler.current(event); };
    });
    setDeviceName(names.join(", "));
    setStatus(names.length ? "connected" : "no-device");
  }, []);

  const release = useCallback(() => {
    const access = accessRef.current;
    if (!access) return;
    access.onstatechange = null;
    access.inputs.forEach((input) => { input.onmidimessage = null; });
    accessRef.current = null;
  }, []);

  const connect = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.requestMIDIAccess) { setStatus("unsupported"); return; }
    setStatus("connecting");
    try {
      const access = await navigator.requestMIDIAccess();
      release();
      accessRef.current = access;
      bind(access);
      access.onstatechange = () => bind(access); // keyboard plugged in or out
    } catch { setStatus("denied"); }
  }, [bind, release]);

  useEffect(() => release, [release]);
  return { status, deviceName, connect };
}
