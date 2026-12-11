import { useCallback, useEffect, useMemo, useRef } from "react";
import { getInstrument, type InstrumentId, type Voice } from "@/lib/instruments";
import { midiToPitch } from "@/lib/midi";

/** How early Tone schedules a note, in seconds. Its default (0.1) is audible when playing live; this is restored on cleanup. */
const LIVE_LOOK_AHEAD = 0.01;

/**
 * Sounds the notes a player presses, for a MIDI controller that makes no sound of its own. Notes are held
 * until released. Tone is loaded on first use, so call `warmUp()` from a click (connecting MIDI, pressing an
 * on-screen key) so the browser lets audio start. The voice comes from the instrument registry, is rebuilt
 * when the sound changes, and is disposed on unmount; a key released before the voice is ready never sounds.
 */
export function useLiveSound(instrumentId: InstrumentId) {
  const voice = useRef<Voice | null>(null);
  const loading = useRef<Promise<Voice | null> | null>(null);
  const down = useRef(new Set<number>());
  const generation = useRef(0);
  const restoreLookAhead = useRef<(() => void) | null>(null);

  const release = useCallback(() => {
    const v = voice.current;
    if (v) for (const midi of down.current) v.triggerRelease(midiToPitch(midi));
    down.current.clear();
  }, []);

  const dispose = useCallback(() => {
    generation.current++;
    release();
    voice.current?.dispose(); voice.current = null; loading.current = null;
    restoreLookAhead.current?.(); restoreLookAhead.current = null;
  }, [release]);

  const warmUp = useCallback(async () => {
    if (voice.current) return voice.current;
    if (loading.current) return loading.current;
    const attempt = generation.current;
    const pending = (async () => {
      try {
        const Tone = await import("tone");
        await Tone.start();
        if (attempt !== generation.current) return null;
        const context = Tone.getContext();
        const previous = context.lookAhead;
        context.lookAhead = LIVE_LOOK_AHEAD;
        restoreLookAhead.current = () => { context.lookAhead = previous; };
        voice.current = getInstrument(instrumentId).create(Tone);
        return voice.current;
      } catch (error) {
        console.error("Live sound could not start", error);
        return null;
      } finally { if (attempt === generation.current) loading.current = null; }
    })();
    loading.current = pending;
    return pending;
  }, [instrumentId]);

  const noteOn = useCallback((midi: number, velocity = 0.8) => {
    if (down.current.has(midi)) return;
    down.current.add(midi);
    void warmUp().then((v) => { if (v && down.current.has(midi)) v.triggerAttack(midiToPitch(midi), velocity); });
  }, [warmUp]);

  const noteOff = useCallback((midi: number) => {
    if (!down.current.delete(midi)) return;
    voice.current?.triggerRelease(midiToPitch(midi));
  }, []);

  // A different sound: release what is held and build the new voice on the next note.
  useEffect(() => dispose, [instrumentId, dispose]);
  // Never leave a note hanging when the tab is hidden.
  useEffect(() => {
    const hide = () => { if (document.hidden) release(); };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [release]);

  return useMemo(() => ({ warmUp, noteOn, noteOff, allOff: release }), [warmUp, noteOn, noteOff, release]);
}
