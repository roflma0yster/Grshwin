import { useCallback, useEffect, useMemo, useReducer } from "react";
import { effectiveHeld, followReducer, initialFollowState, isFinished, keyStatuses, summarize, type FollowAction, type FollowState, type KeyStatus, type Step } from "@/lib/follow-along";

/**
 * Wait-for-me play along: owns the state machine from src/lib/follow-along.ts and nothing else.
 * It has no clock and no audio, so it never touches the shared playback engine; the page feeds it key
 * events (from MIDI or the on-screen keyboard) and draws what it returns.
 */
export function useFollowAlong(steps: readonly Step[], ignoreOctave: boolean) {
  const context = useMemo(() => ({ steps, ignoreOctave }), [steps, ignoreOctave]);
  const [state, dispatch] = useReducer((s: FollowState, a: FollowAction) => followReducer(s, a, context), undefined, () => initialFollowState());

  // A different piece, hand or bar range is a different run; never carry the position or held keys across.
  useEffect(() => { dispatch({ type: "restart" }); }, [steps]);

  const press = useCallback((midi: number) => dispatch({ type: "on", midi }), []);
  const release = useCallback((midi: number) => dispatch({ type: "off", midi }), []);
  const heard = useCallback((index: number) => dispatch({ type: "heard", index }), []);
  const skip = useCallback(() => dispatch({ type: "skip" }), []);
  const back = useCallback(() => dispatch({ type: "back" }), []);
  const restart = useCallback((index = 0) => dispatch({ type: "restart", index }), []);
  const finished = isFinished(state, steps);
  const step = finished ? null : steps[state.index] ?? null;
  const statuses = useMemo<Map<number, KeyStatus>>(() => (step ? keyStatuses(effectiveHeld(state), step.midis, { ignoreOctave }) : new Map()), [state, step, ignoreOctave]);
  const summary = useMemo(() => summarize(state, steps), [state, steps]);
  return { state, step, finished, statuses, summary, press, release, restart, heard, skip, back };
}
