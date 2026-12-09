// Deterministic practice recommendations. No AI may add, remove or reorder this list.
import { firstBarRange, formatBars, keyAt, techniqueLabel, type DetectionResult } from "@/lib/technique-detect";
import { prepareExercise, TECHNIQUE_EXERCISES, type PreparedExercise } from "@/lib/technique-exercises";

export const MAX_PRACTICE_EXERCISES = 5;
/** Exercises slightly outside the player's level remain available as a gentle stretch or review. */
export const LEVEL_RANGE_PADDING = 200;

export type PracticeRecommendation = {
  exercise: PreparedExercise;
  reason: string;
  bars: number[];
  loop: { from: number; to: number };
  strength: 1 | 2 | 3;
};

export function levelDistance(exercise: { level: { min: number; max: number } }, rating: number): number {
  return Math.abs((exercise.level.min + exercise.level.max) / 2 - rating);
}
export function levelFits(exercise: { level: { min: number; max: number } }, rating: number): boolean {
  return rating >= exercise.level.min - LEVEL_RANGE_PADDING && rating <= exercise.level.max + LEVEL_RANGE_PADDING;
}

export function recommendPractice(
  result: DetectionResult,
  options: { rating: number; pieceTempo: number; limit?: number },
): PracticeRecommendation[] {
  const rating = Number.isFinite(options.rating) ? options.rating : 900;
  const candidates: (PracticeRecommendation & { order: number; distance: number })[] = [];
  for (const detection of result.detections) {
    if (!detection.bars.length) continue;
    const key = keyAt(result.keys, detection.bars[0]!);
    const loop = firstBarRange(detection.bars);
    if (!key || !loop) continue;
    TECHNIQUE_EXERCISES.forEach((exercise, order) => {
      if (exercise.skillId !== detection.skillId || !levelFits(exercise, rating)) return;
      candidates.push({
        exercise: prepareExercise(exercise, key, options.pieceTempo),
        reason: `Because bars ${formatBars(detection.bars)} use ${techniqueLabel(detection.skillId)} in ${key.name}.`,
        bars: [...detection.bars], loop, strength: detection.strength, order, distance: levelDistance(exercise, rating),
      });
    });
  }
  candidates.sort((a, b) => b.strength - a.strength || a.distance - b.distance || a.order - b.order);
  const requested = Math.max(0, Math.floor(options.limit ?? MAX_PRACTICE_EXERCISES));
  const limit = Math.min(MAX_PRACTICE_EXERCISES, requested);
  return candidates.slice(0, limit).map(({ order: _order, distance: _distance, ...recommendation }) => recommendation);
}
