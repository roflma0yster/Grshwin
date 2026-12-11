import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_PLAY_ALONG, PLAY_ALONG_STORAGE_KEY, parsePlayAlongSettings, settingsFromStorage, settingsToStore, type PlayAlongMode, type PlayAlongSettings } from "@/lib/play-along";

/**
 * Play-along and falling-notes settings, remembered on this device. Starts at the defaults so server rendering matches.
 * "Wait for me" is never remembered (see settingsToStore): it applies to this visit only.
 */
export function usePlayAlongSettings() {
  const [settings, setSettings] = useState<PlayAlongSettings>(DEFAULT_PLAY_ALONG);
  const storedMode = useRef<PlayAlongMode>(DEFAULT_PLAY_ALONG.mode);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PLAY_ALONG_STORAGE_KEY);
      if (raw) { const stored = settingsFromStorage(JSON.parse(raw)); storedMode.current = stored.mode; setSettings(stored); }
    } catch { /* storage blocked or corrupt: keep the defaults */ }
  }, []);
  const update = useCallback((patch: Partial<PlayAlongSettings>) => {
    setSettings((previous) => {
      const next = parsePlayAlongSettings({ ...previous, ...patch });
      const stored = settingsToStore(next, storedMode.current);
      storedMode.current = stored.mode;
      try { window.localStorage.setItem(PLAY_ALONG_STORAGE_KEY, JSON.stringify(stored)); } catch { /* not remembered, still works */ }
      return next;
    });
  }, []);
  return [settings, update] as const;
}
