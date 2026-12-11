// "Wait for me" play along: the music advances only when the player holds the right notes.
// Pure: no React, no browser APIs, no audio. The hook and components only feed it key events and draw its result.
import type { PlayNote } from "@/lib/music";
import { pitchToMidi } from "@/lib/piano-roll";

/** One thing to play: every note that starts at the same moment in the hands the player is playing. */
export type Step = { index: number; beat: number; /** 0-based bar the step starts in. */ measure: number; midis: number[] };

export type MatchOptions = {
  /** Count a note right in any octave (pitch class only). Off by default. */
  ignoreOctave: boolean;
};

const pc = (midi: number) => ((midi % 12) + 12) % 12;
const norm = (midi: number, o: MatchOptions) => (o.ignoreOctave ? pc(midi) : midi);

/**
 * Turn the score into the ordered steps the player must play. Notes that start together (a chord, or both
 * hands at once) are one step; notes that continue from a tie are not new steps. `yourStaffs` null = every staff.
 * `range` limits the steps to 1-based bars from..to.
 */
export function buildSteps(
  parsed: { notes: PlayNote[]; measureStarts: number[] },
  yourStaffs: ReadonlySet<number> | null,
  range?: { from: number; to: number },
): Step[] {
  const lo = range ? (parsed.measureStarts[range.from - 1] ?? 0) : -Infinity;
  const hi = range ? (parsed.measureStarts[range.to] ?? Infinity) : Infinity;
  const groups = new Map<number, Step>();
  for (const note of parsed.notes) {
    if (yourStaffs && !yourStaffs.has(note.staff)) continue;
    if (note.start < lo - 1e-6 || note.start >= hi - 1e-6) continue;
    const midi = pitchToMidi(note.pitch);
    if (midi === null) continue;
    const key = Math.round(note.start * 1000);
    const step = groups.get(key);
    if (step) { if (!step.midis.includes(midi)) step.midis.push(midi); }
    else groups.set(key, { index: 0, beat: note.start, measure: note.measure, midis: [midi] });
  }
  return [...groups.values()].sort((a, b) => a.beat - b.beat).map((step, index) => ({ ...step, index, midis: step.midis.sort((a, b) => a - b) }));
}

export type Match = "match" | "partial" | "wrong";

/**
 * Compare the keys currently held with what the step needs.
 * match: every needed note is held and nothing else. partial: only needed notes so far, some still missing.
 * wrong: at least one held key is not part of the step (the music does not advance until it is released).
 */
export function matchStep(held: ReadonlySet<number>, expected: readonly number[], options: MatchOptions): Match {
  const want = new Set(expected.map((m) => norm(m, options)));
  const have = new Set([...held].map((m) => norm(m, options)));
  for (const m of have) if (!want.has(m)) return "wrong";
  for (const m of want) if (!have.has(m)) return "partial";
  return "match";
}

export type KeyStatus = "needed" | "held" | "wrong";

/** What each key should look like: needed (still to press), held (correct and down), wrong (down but not part of the step). */
export function keyStatuses(held: ReadonlySet<number>, expected: readonly number[], options: MatchOptions): Map<number, KeyStatus> {
  const result = new Map<number, KeyStatus>();
  const want = new Set(expected.map((m) => norm(m, options)));
  const have = new Set([...held].map((m) => norm(m, options)));
  for (const m of expected) result.set(m, have.has(norm(m, options)) ? "held" : "needed");
  for (const m of held) if (!want.has(norm(m, options))) result.set(m, "wrong");
  // with octave ignored, a held key in another octave still counts as the right note
  if (options.ignoreOctave) for (const m of held) if (want.has(pc(m)) && !result.has(m)) result.set(m, "held");
  return result;
}

export type FollowState = {
  /** The step the player must play now. Equal to steps.length once the piece is finished. */
  index: number;
  /** Every key currently down. */
  held: ReadonlySet<number>;
  /**
   * Keys that were already down when the previous step was passed and have not been released since.
   * They are ignored for the next step (so legato playing does not count as a mistake) and cannot satisfy it:
   * a repeated chord needs the keys to be released and pressed again.
   */
  carried: ReadonlySet<number>;
  mistakes: number;
  /** Steps passed without a wrong key. */
  cleanSteps: number;
  /** Whether the current step has already had a wrong key. */
  dirty: boolean;
  mistakesByBar: Readonly<Record<number, number>>;
};

export type FollowAction =
  | { type: "on"; midi: number }
  | { type: "off"; midi: number }
  | { type: "restart"; index?: number }
  /** The microphone heard step `index` played. Ignored if the position has moved on. Never counts a mistake. */
  | { type: "heard"; index: number }
  /** Move one step on or back (microphone mode, where nothing says a note was wrong). */
  | { type: "skip" }
  | { type: "back" };

export type FollowContext = { steps: readonly Step[] } & MatchOptions;

export const initialFollowState = (index = 0): FollowState =>
  ({ index, held: new Set(), carried: new Set(), mistakes: 0, cleanSteps: 0, dirty: false, mistakesByBar: {} });

export const isFinished = (state: FollowState, steps: readonly Step[]) => state.index >= steps.length;

/** The keys that count for the current step: everything down except keys carried over from the last step. */
export function effectiveHeld(state: FollowState): Set<number> {
  const keys = new Set<number>();
  for (const m of state.held) if (!state.carried.has(m)) keys.add(m);
  return keys;
}

export function followReducer(state: FollowState, action: FollowAction, context: FollowContext): FollowState {
  const { steps } = context;
  if (action.type === "restart") return initialFollowState(Math.max(0, Math.min(action.index ?? 0, steps.length)));
  if (action.type === "heard") {
    if (action.index !== state.index || state.index >= steps.length) return state;
    return { ...state, index: state.index + 1, carried: new Set(state.held), dirty: false, cleanSteps: state.cleanSteps + (state.dirty ? 0 : 1) };
  }
  if (action.type === "skip") return state.index >= steps.length ? state : { ...state, index: state.index + 1, carried: new Set(state.held), dirty: false };
  if (action.type === "back") return state.index <= 0 ? state : { ...state, index: Math.min(state.index, steps.length) - 1, carried: new Set(state.held), dirty: false };
  const step = steps[state.index];
  const held = new Set(state.held);
  let carried = state.carried;
  let { mistakes, dirty, mistakesByBar } = state;
  if (action.type === "on") {
    if (held.has(action.midi)) return state; // key repeat / duplicate note-on
    held.add(action.midi);
    if (step && !state.carried.has(action.midi) && !step.midis.some((m) => norm(m, context) === norm(action.midi, context))) {
      mistakes++; dirty = true;
      mistakesByBar = { ...mistakesByBar, [step.measure]: (mistakesByBar[step.measure] ?? 0) + 1 };
    }
  } else {
    if (!held.delete(action.midi)) return state;
    if (carried.has(action.midi)) carried = new Set([...carried].filter((m) => m !== action.midi));
  }
  const next: FollowState = { ...state, held, carried, mistakes, dirty, mistakesByBar };
  if (!step) return next;
  if (matchStep(effectiveHeld(next), step.midis, context) !== "match") return next;
  // Passed: everything down right now is carried into the next step.
  return { ...next, index: state.index + 1, carried: new Set(held), dirty: false, cleanSteps: state.cleanSteps + (dirty ? 0 : 1) };
}

/** Index of the first step at or after a 1-based bar (steps.length if there is none). */
export function stepIndexForBar(steps: readonly Step[], bar: number): number {
  const i = steps.findIndex((s) => s.measure >= bar - 1);
  return i < 0 ? steps.length : i;
}

export type FollowSummary = { steps: number; cleanSteps: number; mistakes: number; accuracy: number; /** 1-based bar with most wrong keys, or null. */ hardestBar: number | null };

export function summarize(state: FollowState, steps: readonly Step[]): FollowSummary {
  let hardest: number | null = null;
  let worst = 0;
  for (const [bar, count] of Object.entries(state.mistakesByBar)) if (count > worst) { worst = count; hardest = Number(bar) + 1; }
  const passed = Math.min(state.index, steps.length);
  return { steps: steps.length, cleanSteps: state.cleanSteps, mistakes: state.mistakes, accuracy: passed ? Math.round((state.cleanSteps / passed) * 100) : 0, hardestBar: hardest };
}

/**
 * Where the falling notes are drawn while waiting: they glide to the beat of the step you must play and stop
 * there. Going backwards (Restart) or a long jump (a new bar range) snaps, and so does reduced motion.
 * Frame-rate independent; returns `target` exactly once it is close enough.
 */
export function easePosition(current: number, target: number, dtSeconds: number, snap = false): number {
  const gap = target - current;
  if (snap || gap <= 0 || gap > 8 || gap < 0.002) return target;
  if (!(dtSeconds > 0)) return current;
  return current + gap * (1 - Math.exp(-dtSeconds * 14));
}
