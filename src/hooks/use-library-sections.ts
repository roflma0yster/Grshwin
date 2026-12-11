import { useCallback, useEffect, useState } from "react";
import { DEFAULT_SECTIONS, SECTIONS_STORAGE_KEY, parseSections, type SectionId, type SectionState } from "@/lib/library-sections";

/** Open/closed state of the Library sections, remembered on this device. Starts all open so server rendering matches. */
export function useLibrarySections() {
  const [sections, setSections] = useState<SectionState>(DEFAULT_SECTIONS);
  useEffect(() => {
    try { const raw = window.localStorage.getItem(SECTIONS_STORAGE_KEY); if (raw) setSections(parseSections(JSON.parse(raw))); } catch { /* storage blocked or corrupt: all open */ }
  }, []);
  const setOpen = useCallback((id: SectionId, open: boolean) => {
    setSections((previous) => {
      const next = { ...previous, [id]: open };
      try { window.localStorage.setItem(SECTIONS_STORAGE_KEY, JSON.stringify(next)); } catch { /* not remembered, still works */ }
      return next;
    });
  }, []);
  return [sections, setOpen] as const;
}
