import { Button } from "@/components/ui/button";
import type { PlayerView } from "@/lib/play-along";

const VIEWS: { value: PlayerView; label: string }[] = [{ value: "play-along", label: "Play along" }, { value: "watch", label: "Watch player" }];

/** The one visible switch between Play along (Wait for me) and the Watch player, at the start of both stages' toolbars. */
export function ModeToggle({ view, onChange }: { view: PlayerView; onChange: (view: PlayerView) => void }) {
  return (
    <div role="group" aria-label="Player mode" className="inline-flex gap-0.5 rounded-lg border bg-background p-0.5">
      {VIEWS.map((v) => <Button key={v.value} type="button" size="sm" variant={view === v.value ? "secondary" : "ghost"} aria-pressed={view === v.value} onClick={() => { if (view !== v.value) onChange(v.value); }}>{v.label}</Button>)}
    </div>
  );
}
