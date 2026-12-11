import { useMemo } from "react";
import type { KeyStatus } from "@/lib/follow-along";
import { buildKeyboard, keyboardWhiteKeys, snapToWhite } from "@/lib/piano-roll";
import { cn } from "@/lib/utils";

type Props = {
  /** Lowest and highest MIDI note the run will ask for, used only to choose the visible key range. */
  lowest: number;
  highest: number;
  statuses: ReadonlyMap<number, KeyStatus>;
  onPress: (midi: number) => void;
  onRelease: (midi: number) => void;
};

const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
export const noteLabel = (midi: number) => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

const STATUS_CLASS: Record<KeyStatus, string> = {
  needed: "bg-orange-200 ring-2 ring-inset ring-orange-500",
  held: "bg-emerald-300",
  wrong: "bg-red-300",
};

/**
 * A playable on-screen keyboard that also shows what the current step needs: orange = still to press,
 * green = correct and down, red = a wrong key. Colour is never the only cue: needed keys carry a dot and
 * wrong keys a cross. Works with the mouse, touch and pen, so a MIDI keyboard is optional.
 */
export function StepKeyboard({ lowest, highest, statuses, onPress, onRelease }: Props) {
  const keys = useMemo(() => {
    // the notes the run asks for, padded by two keys either side, at least two octaves, edges on white keys
    let low = lowest - 2;
    let high = highest + 2;
    while (high - low < 23) { if (low > 21) low--; if (high - low < 23) high++; }
    return buildKeyboard(snapToWhite(Math.max(21, low), -1), snapToWhite(Math.min(108, high), 1));
  }, [lowest, highest]);
  const whites = keyboardWhiteKeys(keys);
  const unit = 100 / whites;
  const whiteKeys = keys.filter((k) => !k.black);
  const blackKeys = keys.filter((k) => k.black);
  const bind = (midi: number) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); onPress(midi); },
    onPointerUp: () => onRelease(midi),
    onPointerCancel: () => onRelease(midi),
    onLostPointerCapture: () => onRelease(midi),
  });
  const keyClass = (midi: number, black: boolean) => {
    const status = statuses.get(midi);
    return cn("absolute touch-none select-none rounded-b-md border text-[10px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
      black ? "z-10 h-3/5 border-neutral-800 bg-neutral-800" : "h-full border-neutral-300 bg-white", status && STATUS_CLASS[status]);
  };
  return (
    <div role="group" aria-label="On-screen piano" className="relative h-full min-h-24 w-full">
      {whiteKeys.map((k) => (
        <button key={k.midi} type="button" aria-label={noteLabel(k.midi)} aria-pressed={statuses.get(k.midi) === "held"} className={keyClass(k.midi, false)} style={{ left: `${k.x * unit}%`, width: `${unit}%` }} {...bind(k.midi)}>
          <span className="absolute inset-x-0 bottom-1 text-center text-neutral-500">{statuses.get(k.midi) === "needed" ? "●" : statuses.get(k.midi) === "wrong" ? "✕" : k.midi % 12 === 0 ? noteLabel(k.midi) : ""}</span>
        </button>
      ))}
      {blackKeys.map((k) => (
        <button key={k.midi} type="button" aria-label={noteLabel(k.midi)} aria-pressed={statuses.get(k.midi) === "held"} className={keyClass(k.midi, true)} style={{ left: `${k.x * unit}%`, width: `${k.width * unit}%` }} {...bind(k.midi)}>
          <span className="absolute inset-x-0 bottom-1 text-center text-white">{statuses.get(k.midi) === "needed" ? "●" : statuses.get(k.midi) === "wrong" ? "✕" : ""}</span>
        </button>
      ))}
    </div>
  );
}
