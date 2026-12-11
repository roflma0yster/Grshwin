import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { parseNotes } from "@/lib/music";
import { scoreLearning } from "@/lib/score-learning";
import { detectTechniques, formatBars } from "@/lib/technique-detect";

/**
 * "What you'll learn" for one of the player's own scores. The score is only downloaded and analysed when the panel is
 * opened (a library of uploads is not fetched up front), and the result is kept for the session. Display only:
 * nothing is saved, and only skills from the taxonomy are named (see src/lib/score-learning.ts).
 */
export function ScoreLearning({ pieceId, filePath }: { pieceId: string; filePath: string | null }) {
  const [open, setOpen] = useState(false);
  const analysis = useQuery({
    queryKey: ["score-techniques", pieceId, filePath], enabled: open && !!filePath, staleTime: Infinity, retry: false,
    queryFn: async () => {
      const { data: blob, error } = await supabase.storage.from("scores").download(filePath as string);
      if (error || !blob) throw new Error("The score file could not be loaded.");
      const parsed = parseNotes(await blob.text());
      if (!parsed.notes.length) return { detections: [] };
      return { detections: detectTechniques(parsed).detections };
    },
  });
  const taxonomy = useQuery({
    queryKey: ["skills-taxonomy"], enabled: open, staleTime: 30 * 60 * 1000,
    queryFn: async () => { const { data, error } = await supabase.from("skills").select("id, name, category"); if (error) throw error; return data ?? []; },
  });
  const levels = useQuery({
    queryKey: ["user-skill-levels"], enabled: open,
    queryFn: async () => { const { data, error } = await supabase.from("user_skills").select("skill_id, level"); if (error) throw error; return Object.fromEntries((data ?? []).map((s) => [s.skill_id, s.level])); },
  });
  const learning = useMemo(() => (analysis.data ? scoreLearning(analysis.data.detections, taxonomy.data ?? [], levels.data ?? {}) : null), [analysis.data, taxonomy.data, levels.data]);

  return (
    <details className="mt-3 rounded-lg border p-3 text-sm" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">What you'll learn{learning ? ` (${learning.learn.length})` : ""}</summary>
      {!filePath ? <p className="mt-2 text-muted-foreground">This score has no file to analyse.</p>
        : analysis.isError ? (
          <div className="mt-2 flex flex-wrap items-center gap-3"><p role="alert" className="text-destructive">This score could not be analysed.</p><Button size="sm" variant="outline" onClick={() => void analysis.refetch()}><RotateCcw className="h-4 w-4" />Retry</Button></div>
        ) : !learning ? <p role="status" className="mt-2 text-muted-foreground">Analysing techniques in this score…</p>
        : <>
          {learning.learn.length ? (
            <ul className="mt-2 space-y-2">{learning.learn.map((s) => (
              <li key={s.id}>
                <span className="font-medium">{s.name}</span>{s.category && <span className="text-xs text-muted-foreground"> · {s.category}</span>}
                <br /><span className="text-muted-foreground">{s.note}</span>
                <br /><span className="text-xs text-muted-foreground">Bars {formatBars(s.bars)}</span>
              </li>))}
            </ul>
          ) : <p className="mt-2 text-muted-foreground">{learning.have.length ? "You already have the main skills this score uses." : "No supported techniques were found in this score."}</p>}
          {learning.have.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Skills you already have: {learning.have.map((s) => s.name).join(", ")}</p>}
          <p className="mt-3 text-xs text-muted-foreground">Worked out from the notes and markings in your score. It may miss techniques it cannot read from the file.</p>
        </>}
    </details>
  );
}
