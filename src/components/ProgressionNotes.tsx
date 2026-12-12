import { useMemo } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { keyboardWhiteKeys } from "@/lib/piano-roll";
import { chordAriaLabel, progressionVisual, visualKeys } from "@/lib/progression-visual";
import type { Progression } from "@/lib/progressions";
import { cn } from "@/lib/utils";

type Props = {
  progression: Progression;
  tonic: number;
  /** Index of the chord currently sounding, or null. */
  activeIndex: number | null;
  disabled: boolean;
  onPlayChord: (index: number) => void;
  onPlayAll: () => void;
};

/** Read-only mini keyboards, one per chord, showing exactly the notes that were played. */
export function ProgressionNotes({ progression, tonic, activeIndex, disabled, onPlayChord, onPlayAll }: Props) {
  const chords = useMemo(() => progressionVisual(progression, tonic), [progression, tonic]);
  const keys = useMemo(() => visualKeys(chords), [chords]);
  const unit = 100 / keyboardWhiteKeys(keys);
  const whiteKeys = keys.filter((k) => !k.black);
  const blackKeys = keys.filter((k) => k.black);
  return (
    <div className="mt-6 text-left">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-display text-xl">What you heard</h3>
        <Button variant="outline" size="sm" disabled={disabled} onClick={onPlayAll}><Play className="h-4 w-4" />Play all</Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {chords.map((chord, i) => {
          const played = new Set(chord.midis);
          const active = activeIndex === i;
          return (
            <div key={i} className={cn("rounded-md border p-3", active && "border-primary ring-2 ring-primary")}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="font-semibold">{chord.numeral} · {chord.name}</p>
                <Button variant="ghost" size="sm" disabled={disabled} aria-label={`Play ${chord.name}`} onClick={() => onPlayChord(i)}><Play className="h-4 w-4" /></Button>
              </div>
              <div role="img" aria-label={chordAriaLabel(chord)} className="relative h-24 w-full">
                {whiteKeys.map((k) => (
                  <div key={k.midi} className={cn("absolute h-full rounded-b-sm border border-neutral-300", played.has(k.midi) ? "bg-orange-200 ring-2 ring-inset ring-orange-500" : "bg-white")} style={{ left: `${k.x * unit}%`, width: `${unit}%` }}>
                    {played.has(k.midi) && <span aria-hidden className="absolute inset-x-0 bottom-1 text-center text-[10px] text-neutral-700">●</span>}
                  </div>
                ))}
                {blackKeys.map((k) => (
                  <div key={k.midi} className={cn("absolute z-10 h-3/5 rounded-b-sm border border-neutral-800", played.has(k.midi) ? "bg-orange-500" : "bg-neutral-800")} style={{ left: `${k.x * unit}%`, width: `${k.width * unit}%` }}>
                    {played.has(k.midi) && <span aria-hidden className="absolute inset-x-0 bottom-1 text-center text-[10px] text-white">●</span>}
                  </div>
                ))}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{chord.labels.join(" · ")}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
