// Which Library sections are open. Pure: parsing only; the hook does the storing.
export const SECTION_IDS = ["pieces", "recommended", "scores"] as const;
export type SectionId = (typeof SECTION_IDS)[number];
export type SectionState = Record<SectionId, boolean>;

export const SECTIONS_STORAGE_KEY = "grshwin.librarySections";
export const DEFAULT_SECTIONS: SectionState = { pieces: true, recommended: true, scores: true };

/** Accepts anything (an old, edited or corrupt stored value); every section is open unless saved as closed. */
export function parseSections(raw: unknown): SectionState {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const pick = (id: SectionId) => (typeof o[id] === "boolean" ? (o[id] as boolean) : DEFAULT_SECTIONS[id]);
  return { pieces: pick("pieces"), recommended: pick("recommended"), scores: pick("scores") };
}
