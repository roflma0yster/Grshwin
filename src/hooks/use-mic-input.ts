import { useCallback, useEffect, useRef, useState } from "react";
import type { PitchFollower } from "@/lib/pitch-match";
import { MicError } from "@/lib/mic-recorder";

export type MicStatus = "off" | "starting" | "calibrating" | "listening" | "error";
export type MicHearing = { present: readonly number[]; missing: readonly number[] };
type Target = { index: number; midis: readonly number[] } | null;

/**
 * Microphone input for Wait for me. Nothing is requested until `start()` is called from a click. Audio is analysed
 * frame by frame in memory; it is never recorded, stored or uploaded. `target` is the step being waited for;
 * `onHeard(index)` fires once when its notes have been freshly played. The mic never reports a wrong note.
 */
export function useMicInput(target: Target, ignoreOctave: boolean, onHeard: (index: number) => void) {
  const [status, setStatus] = useState<MicStatus>("off");
  const [error, setError] = useState("");
  const [level, setLevel] = useState(0);
  const [progress, setProgress] = useState(0);
  const [hearing, setHearing] = useState<MicHearing>({ present: [], missing: [] });
  const live = useRef({ target, ignoreOctave, onHeard });
  live.current = { target, ignoreOctave, onHeard };
  const stopper = useRef<(() => void) | null>(null);
  const follower = useRef<PitchFollower | null>(null);
  const attempt = useRef(0);
  const shown = useRef({ at: 0, hearing: "" });

  const stop = useCallback(() => {
    attempt.current++;
    stopper.current?.(); stopper.current = null; follower.current = null;
    setStatus((s) => (s === "error" ? s : "off")); setLevel(0); setProgress(0); setHearing({ present: [], missing: [] });
  }, []);

  const start = useCallback(async () => {
    if (stopper.current) return;
    const mine = ++attempt.current;
    setError(""); setStatus("starting");
    try {
      const [{ startMicStream }, { PitchFollower, RingFramer }] = await Promise.all([import("@/lib/mic-stream"), import("@/lib/pitch-match")]);
      let framer: InstanceType<typeof RingFramer> | null = null, pitch: InstanceType<typeof PitchFollower> | null = null;
      const onFrame = (frame: Float32Array) => {
        if (!pitch) return;
        const { level: rms, calibrating, progress: p } = pitch.push(frame);
        const now = performance.now();
        if (now - shown.current.at > 80) { shown.current.at = now; setLevel(rms); setProgress(p); setStatus(calibrating ? "calibrating" : "listening"); }
        const { target: t, ignoreOctave: oct, onHeard: heard } = live.current;
        if (calibrating || !t) return;
        const result = pitch.evaluate(t.midis, oct);
        const key = `${t.index}:${result.present.join(",")}`;
        if (key !== shown.current.hearing) { shown.current.hearing = key; setHearing({ present: result.present, missing: result.missing }); }
        if (result.status === "heard") { pitch.advance(); heard(t.index); }
      };
      const mic = await startMicStream((block) => framer?.push(block, onFrame));
      if (mine !== attempt.current) { mic.stop(); return; }
      pitch = new PitchFollower({ sampleRate: mic.sampleRate });
      framer = new RingFramer(pitch.frameSize, pitch.hop);
      follower.current = pitch; stopper.current = mic.stop;
      setStatus("calibrating");
    } catch (e) {
      if (mine !== attempt.current) return;
      stopper.current = null;
      setError(e instanceof MicError ? e.message : "The microphone could not be started. Please try again.");
      setStatus("error");
    }
  }, []);

  /** The position changed some way other than hearing it (skip, back, restart): ignore what is already sounding. */
  const reset = useCallback(() => { follower.current?.reset(); shown.current.hearing = ""; setHearing({ present: [], missing: [] }); }, []);
  const stepIndex = target?.index ?? -1;
  useEffect(() => { shown.current.hearing = ""; }, [stepIndex]);
  useEffect(() => () => { attempt.current++; stopper.current?.(); stopper.current = null; }, []);
  return { status, error, level, progress, hearing, start, stop, reset, active: status === "calibrating" || status === "listening" };
}
