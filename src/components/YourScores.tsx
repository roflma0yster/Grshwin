import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Music, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScoreLearning } from "@/components/ScoreLearning";
import { supabase } from "@/integrations/supabase/client";

/** The player's own uploaded scores (private; never part of the shared catalog). */
export function YourScores() {
  const { data: pieces = [], isLoading, error: listError, refetch } = useQuery({ queryKey: ["user-pieces"], queryFn: async () => {
    const { data, error } = await supabase.from("user_pieces").select("id,title,composer,created_at,file_path").order("created_at", { ascending: false });
    if (error) throw error; return data;
  } });
  return (
    <div>
      {isLoading ? <p className="text-muted-foreground">Loading scores…</p> : listError ? <div className="space-y-3 py-6"><p role="alert" className="text-destructive">Your scores could not be loaded.</p><Button variant="outline" onClick={() => refetch()}><RotateCcw className="h-4 w-4" />Retry</Button></div> : !pieces.length ? <p className="py-8 text-muted-foreground">No scores uploaded yet. Use “Upload score” at the top right.</p> : <div className="divide-y">{pieces.map((p) => <div key={p.id} className="py-5"><div className="flex items-center justify-between gap-4"><Link to="/my-piece/$id" params={{ id: p.id }} className="min-w-0 flex-1 hover:text-primary"><h3 className="font-display text-xl">{p.title}</h3><p className="text-sm text-muted-foreground">{p.composer || "Composer not specified"}</p></Link><div className="flex shrink-0 gap-2"><Button asChild size="sm" variant="outline"><Link to="/my-piece/$id" params={{ id: p.id }}>Open player<ArrowUpRight className="h-4 w-4" /></Link></Button><Button asChild size="sm"><Link to="/my-piece/$id" params={{ id: p.id }} search={{ mode: "wait" }}><Music className="h-4 w-4" />Play along</Link></Button></div></div><ScoreLearning pieceId={p.id} filePath={p.file_path} /></div>)}</div>}
    </div>
  );
}
