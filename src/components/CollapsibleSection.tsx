import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  title: string;
  /** Shown beside the title, so a closed section still says how much is in it. */
  count?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

/** A page section whose heading is the button that opens and closes it (aria-expanded comes from the trigger). */
export function CollapsibleSection({ id, title, count, open, onOpenChange, children }: Props) {
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} asChild>
      <section aria-labelledby={`${id}-heading`} className="mb-8">
        <h2 id={`${id}-heading`} className="font-display text-2xl">
          <CollapsibleTrigger className="group flex w-full items-center gap-3 rounded-lg py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
            <span>{title}</span>
            {count !== undefined && <Badge variant="secondary" className="font-sans text-xs">{count}</Badge>}
            <ChevronDown aria-hidden="true" className={cn("ml-auto h-5 w-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
          </CollapsibleTrigger>
        </h2>
        <CollapsibleContent className="pt-2">{children}</CollapsibleContent>
      </section>
    </Collapsible>
  );
}
