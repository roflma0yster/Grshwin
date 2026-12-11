// "What you'll learn" for an uploaded score, from the techniques found in the score itself.
// Pure: no React, no storage. Display only: nothing here writes skill tags (see AGENTS.md), and only
// skills from the taxonomy are named, so a score can never introduce a skill of its own.
import { formatBars, techniqueLabel, type Detection } from "@/lib/technique-detect";
import { hasSkill } from "@/lib/skills";

export type TaxonomySkill = { id: string; name: string; category: string };
export type LearnItem = { id: string; name: string; category: string; bars: number[]; strength: 1 | 2 | 3; note: string };
export type ScoreLearning = { learn: LearnItem[]; have: LearnItem[] };

/**
 * Split the techniques found in a score into what the player has yet to learn and what they already have.
 * `levels` maps skill id to level (0-3); a missing skill counts as level 0. Most-used techniques come first.
 */
export function scoreLearning(detections: readonly Detection[], taxonomy: readonly TaxonomySkill[], levels: Readonly<Record<string, number>>): ScoreLearning {
  const info = new Map(taxonomy.map((s) => [s.id, s]));
  const items: LearnItem[] = [];
  for (const d of detections) {
    if (!d.bars.length) continue;
    const skill = info.get(d.skillId);
    // Without the taxonomy (it failed to load) fall back to the detector's own plain label, never to made-up skills.
    const label = techniqueLabel(d.skillId);
    items.push({
      id: d.skillId, name: skill?.name ?? label.charAt(0).toUpperCase() + label.slice(1), category: skill?.category ?? "",
      bars: [...d.bars], strength: d.strength, note: d.evidence || `Found in bars ${formatBars(d.bars)}.`,
    });
  }
  items.sort((a, b) => b.strength - a.strength || b.bars.length - a.bars.length || a.name.localeCompare(b.name));
  return { learn: items.filter((i) => !hasSkill(levels[i.id])), have: items.filter((i) => hasSkill(levels[i.id])) };
}
