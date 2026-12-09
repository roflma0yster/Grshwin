import { useMemo } from "react";
import { Dumbbell, Play, Repeat2 } from "lucide-react";
import type { ParsedScore } from "@/hooks/use-playback";
import { detectTechniques } from "@/lib/technique-detect";
import { recommendPractice, type PracticeRecommendation } from "@/lib/technique-practice";
import { Button } from "@/components/ui/button";

type Props = {
  parsed: ParsedScore;
  rating: number;
  pieceTempo: number;
  locked: boolean;
  activeId: string | null;
  onPlay: (recommendation: PracticeRecommendation) => void;
  onLoop: (range: { from: number; to: number }) => void;
};

const handsLabel = { right: "Right hand", left: "Left hand", both: "Both hands" } as const;

/** Score-grounded exercises in the existing Options area; nothing is written back to the catalog. */
export function PracticeForPiece({ parsed, rating, pieceTempo, locked, activeId, onPlay, onLoop }: Props) {
  const detected = useMemo(() => detectTechniques(parsed), [parsed]);
  const recommendations = useMemo(() => recommendPractice(detected, { rating, pieceTempo }), [detected, rating, pieceTempo]);
  return (
    <section aria-labelledby="practice-for-piece-heading" className="rounded-lg border bg-background p-3">
      <div className="flex items-start gap-2">
        <Dumbbell className="mt-0.5 h-4 w-4 text-primary" aria-hidden="true" />
        <div>
          <h3 id="practice-for-piece-heading" className="font-medium">Practice for this piece</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Key{detected.keys.length === 1 ? "" : " sections"}: {detected.keys.map((key) => detected.keys.length === 1 ? key.name : `${key.name}, bars ${key.fromBar}–${key.toBar}`).join(" · ")}
          </p>
        </div>
      </div>
      {recommendations.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No supported techniques were detected at your level, so there are no exercises to suggest for this score.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {recommendations.map((recommendation) => {
            const { exercise, loop } = recommendation;
            return (
              <li key={exercise.id} className="rounded-md border p-3">
                <h4 className="text-sm font-medium">{exercise.title}</h4>
                <p className="mt-1 text-xs text-muted-foreground">{recommendation.reason}</p>
                <p className="mt-2 text-sm">{exercise.instructions}</p>
                <p className="mt-1 text-xs text-muted-foreground">{handsLabel[exercise.hands]} · Start at ♩ = {exercise.tempo}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button type="button" size="sm" onClick={() => onPlay(recommendation)} disabled={locked} aria-label={`Play exercise: ${exercise.title}`}>
                    <Play aria-hidden="true" />{activeId === exercise.id ? "Playing" : "Play exercise"}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => onLoop(loop)} disabled={locked} aria-label={`Loop bars ${loop.from} to ${loop.to} for ${exercise.title}`}>
                    <Repeat2 aria-hidden="true" />Loop these bars
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
