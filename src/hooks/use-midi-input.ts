import { useCallback, useEffect, useRef, useState } from "react";

export type MidiNoteEvent = { type: "on" | "off"; midi: number };
export type MidiStatus = "idle" | "connecting" | "connected" | "no-device" | "denied" | "unsupported";

/** Turn one raw MIDI message into a note event, or null for anything else (note-on with velocity 0 is a note-off). */
export function parseMidiMessage(data: ArrayLike<number> | null | undefined): MidiNoteEvent | null {
  if (!data || data.length < 3) return null;
  const status = (data[0] ?? 0) & 0xf0;
  const midi = data[1] ?? 0;
  const velocity = data[2] ?? 0;
  if (status === 0x90 && velocity > 0) return { type: "on", midi };
  if (status === 0x80 || (status === 0x90 && velocity === 0)) return { type: "off", midi };
  return null;
}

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
