// Turns saved coaching findings into comments pinned to a recording's waveform (SoundCloud-style).
// Pure functions: no React, no audio. Positions are fractions (0-1) of the whole recording.
import type { FindingCategory } from "@/lib/finding-categories";
import type { StoredComparison } from "@/lib/comparison-feedback";

export type TimelineSide = "baseline" | "performance";
export type TimelineKind = "pitch" | "tempo" | "dynamics";
export type Marker = {
  id: string;
  kind: TimelineKind;
  /** Undefined for results saved before findings had categories. */
  category: FindingCategory | undefined;
  /** Seconds from the start of the whole recording (not of the analysed range). */
  time: number;
  /** Seconds from the start of the whole recording, when the finding covers a stretch. */
  end?: number | undefined;
  text: string;
  reason?: string | undefined;
};
export type PlacedMarker = Marker & { fraction: number; endFraction?: number | undefined; lane: number };

/** A marker's comment counts as "current" for this long when it has no end of its own. */
export const COMMENT_HOLD = 3;
export const MAX_LANES = 3;
/** Markers closer than this fraction of the width share a row, so they would overlap; they move to the next lane. */
export const MIN_GAP = 0.025;

const KINDS: TimelineKind[] = ["pitch", "tempo", "dynamics"];

/** All findings of a stored result as markers for one recording. Results without findings (version 1) give none. */
export function timelineMarkers(result: StoredComparison, side: TimelineSide, start: number, end: number): Marker[] {
  if (result.version !== 2 && result.version !== 3) return [];
  const out: Marker[] = [];
  for (const kind of KINDS) {
    const findings = result[kind].findings;
    findings.forEach((f, index) => {
      const at = side === "baseline" ? f.baselineTime : f.performanceTime;
      if (!Number.isFinite(at)) return;
      // finding times are relative to the start of the analysed range
      const time = start + at;
      if (time < start - 1e-6 || time > end + 1e-6) return;
      // version 2 findings have neither a category nor a reason
      const { category, reason } = f as { category?: FindingCategory; reason?: string };
      const marker: Marker = { id: `${side}-${kind}-${index}`, kind, category, time, text: f.text, reason };
      if (f.end !== undefined) {
        // the end is on the reference timeline; on the performance side use the same stretch length
        marker.end = side === "baseline" ? start + f.end : time + Math.max(0, f.end - f.baselineTime);
      }
      out.push(marker);
    });
  }
  return out.sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
}

/**
 * Places markers on a timeline of `duration` seconds. Neighbours that would overlap go to a lower lane
 * (up to MAX_LANES); beyond that they share the last lane, still reachable by keyboard in time order.
 */
export function placeMarkers(markers: Marker[], duration: number): PlacedMarker[] {
  if (!(duration > 0)) return [];
  const laneEnd: number[] = [];
  return [...markers].sort((a, b) => a.time - b.time).map((marker) => {
    const fraction = Math.min(1, Math.max(0, marker.time / duration));
    let lane = laneEnd.findIndex((last) => fraction - last >= MIN_GAP);
    if (lane === -1) lane = laneEnd.length < MAX_LANES ? laneEnd.length : MAX_LANES - 1;
    laneEnd[lane] = fraction;
    const endFraction = marker.end === undefined ? undefined : Math.min(1, Math.max(fraction, marker.end / duration));
    return { ...marker, fraction, endFraction, lane };
  });
}

/** The comment the playhead is on: the latest marker that has started and not yet run out. */
export function activeMarker<T extends Marker>(markers: T[], time: number): T | null {
  let found: T | null = null;
  for (const m of markers) {
    if (m.time > time) continue;
    const until = m.end !== undefined && m.end > m.time ? m.end : m.time + COMMENT_HOLD;
    if (time < until && (!found || m.time >= found.time)) found = m;
  }
  return found;
}

export const CATEGORY_LABEL: Record<FindingCategory, string> = { mistake: "Likely mistake", style: "Style", uncertain: "Not sure" };

/** Seconds as m:ss for labels. */
export function clock(time: number) {
  const s = Math.max(0, Math.floor(time));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
