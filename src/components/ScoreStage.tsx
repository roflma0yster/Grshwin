import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";

type Props = {
  /** The always-visible row: Play/Stop, tempo, bar counter. Keep it to one or two lines. */
  toolbar: ReactNode;
  /** Everything else (hands, instrument, loop, play-along, auto-scroll); collapsed by default. */
  options: ReactNode;
  /** The sheet music pane. It fills its cell and scrolls itself. */
  sheet: ReactNode;
  /** The falling-notes roll, or null when it is switched off (the sheet then takes the whole stage). */
  roll: ReactNode | null;
};

/**
 * The play-along stage: one pinned box with a compact control bar, the sheet music above and the falling
 * notes below. The panes have a draggable divider and start equally sized, so neither covers the other.
 * The page itself does not scroll to follow.
 */
export function ScoreStage({ toolbar, options, sheet, roll }: Props) {
  return (
    <section aria-label="Practice stage" className="sticky top-2 z-10 mt-4 flex h-[calc(100dvh-10rem)] min-h-[26rem] flex-col gap-2 rounded-2xl border bg-card p-3 shadow-soft md:h-[calc(100dvh-6rem)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{toolbar}</div>
      <details className="group text-sm">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          Options <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-2 max-h-[40vh] space-y-3 overflow-y-auto pr-1">{options}</div>
      </details>
      <div className="min-h-0 flex-1">
        {roll ? (
          <ResizablePanelGroup orientation="vertical" id="practice-panes">
            <ResizablePanel id="sheet" defaultSize="50%" minSize="20%" className="min-h-0">
              {sheet}
            </ResizablePanel>
            <ResizableHandle
              withHandle
              aria-label="Resize score and falling notes"
              title="Resize score and falling notes"
              className="my-1 aria-[orientation=horizontal]:h-5 rounded-sm bg-muted hover:bg-accent focus-visible:bg-accent"
            />
            <ResizablePanel id="falling-notes" defaultSize="50%" minSize="20%" className="min-h-0">
              {roll}
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : <div className="h-full min-h-0">{sheet}</div>}
      </div>
    </section>
  );
}
