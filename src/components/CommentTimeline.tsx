import { useMemo, useState, type ReactNode } from "react";
import type { FindingCategory } from "@/lib/finding-categories";
import { CATEGORY_LABEL, activeMarker, clock, placeMarkers, type Marker, type PlacedMarker } from "@/lib/comment-timeline";

type Props = {
  /** The waveform drawing; this component lays the comments and playhead over and under it. */
  children: ReactNode;
  duration: number;
  markers: Marker[];
  /** Playback position in seconds from the start of the whole recording. */
  time: number;
  shown: Record<FindingCategory, boolean>;
  /** Play this recording from the marker's time. */
  onSeek: (time: number) => void;
  /** What the recording is called, for screen readers ("Baseline recording"). */
  label: string;
};

const LANE = 22;
const STYLE: Record<FindingCategory | "none", { glyph: string; ring: string }> = {
  mistake: { glyph: "!", ring: "bg-amber-500 text-black" },
  style: { glyph: "~", ring: "bg-sky-400 text-black" },
  uncertain: { glyph: "?", ring: "bg-muted text-muted-foreground border border-muted-foreground" },
  none: { glyph: "•", ring: "bg-primary text-primary-foreground" },
};
const KIND_LABEL = { pitch: "Pitch", tempo: "Tempo", dynamics: "Dynamics" } as const;
const describe = (m: Marker) => `${clock(m.time)} · ${KIND_LABEL[m.kind]}${m.category ? ` · ${CATEGORY_LABEL[m.category]}` : ""}: ${m.text}`;

/**
 * SoundCloud-style comments on a waveform: a small marker for each coaching finding at its moment in the
 * recording, a playhead, and a line showing the comment you are hovering, focusing or currently hearing.
 * Markers are real buttons, so they work with the keyboard; activating one plays from that moment.
 */
export function CommentTimeline({ children, duration, markers, time, shown, onSeek, label }: Props) {
  const [pointed, setPointed] = useState<string | null>(null);
  const visible = useMemo(() => markers.filter((m) => m.category === undefined || shown[m.category]), [markers, shown]);
  const placed = useMemo(() => placeMarkers(visible, duration), [visible, duration]);
  const lanes = Math.max(1, ...placed.map((m) => m.lane + 1));
  const pointedMarker = placed.find((m) => m.id === pointed) ?? null;
  const current = pointedMarker ?? activeMarker(placed, time);
  const percent = (fraction: number) => `${(fraction * 100).toFixed(3)}%`;
  const playhead = duration > 0 ? Math.min(1, Math.max(0, time / duration)) : 0;

  return <div className="mt-3">
    <div className="relative">
      {children}
      {current?.endFraction !== undefined && current.endFraction > current.fraction && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 rounded bg-primary/15" style={{ left: percent(current.fraction), width: percent(current.endFraction - current.fraction) }} />
      )}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-0.5 bg-foreground/80" style={{ left: percent(playhead) }} />
    </div>
    {placed.length > 0 && (
      <ol aria-label={`${label} comments`} className="relative mt-1 list-none" style={{ height: lanes * LANE }}>
        {placed.map((m: PlacedMarker) => {
          const s = STYLE[m.category ?? "none"];
          const isCurrent = current?.id === m.id;
          return <li key={m.id} className="absolute" style={{ left: percent(m.fraction), top: m.lane * LANE, transform: "translateX(-50%)" }}>
            <button
              type="button"
              aria-label={`Play from ${describe(m)}`}
              onClick={() => onSeek(m.time)}
              onMouseEnter={() => setPointed(m.id)} onMouseLeave={() => setPointed(null)}
              onFocus={() => setPointed(m.id)} onBlur={() => setPointed(null)}
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold leading-none shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring ${s.ring} ${isCurrent ? "scale-125 ring-2 ring-foreground" : ""}`}
            ><span aria-hidden="true">{s.glyph}</span></button>
          </li>;
        })}
      </ol>
    )}
    <p className="mt-2 min-h-10 rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground" data-testid="timeline-comment">
      {current
        ? <><span className="font-semibold text-foreground">{clock(current.time)}</span> · {KIND_LABEL[current.kind]}{current.category ? ` · ${CATEGORY_LABEL[current.category]}` : ""} — {current.text}</>
        : placed.length ? "Select a marker to hear that moment. Comments appear here as the recording plays." : "No comments for this recording."}
    </p>
  </div>;
}
