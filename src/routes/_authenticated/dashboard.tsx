import { pageHead } from "@/lib/head";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flame, Clock, Library, BookOpen, Ear, Gauge, TrendingUp, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { computeStreak, latestPlanQuery, piecesQuery, profileQuery, sessionsQuery, todayIndex } from "@/lib/data";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageHead("Home — Grshwin", "Today's practice at a glance."),
  component: Dashboard,
});

function Dashboard() {
  const { data: profile } = useQuery(profileQuery);
  const { data: plan } = useQuery(latestPlanQuery);
  const { data: sessions = [] } = useQuery(sessionsQuery);
  const { data: pieces = [] } = useQuery(piecesQuery);

  const practiced = sessions.filter((s) => s.minutes > 0 || (s.completed_items as unknown[]).length > 0);
  const streak = computeStreak(practiced.map((s) => s.session_date));
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const weekly = sessions.filter((s) => s.session_date >= weekAgo).reduce((a, s) => a + s.minutes, 0);
  const today = plan ? plan.plan.days[todayIndex(plan.week_start)] : null;
  const piece = today && pieces.find((p) => p.id === today.pieceId);

  return (
    <>
      <PageHeader title={`Hello${profile?.display_name ? ", " + profile.display_name : ""}`} subtitle={`${profile?.proficiency ?? ""} · ${profile?.genre ?? ""} · ${profile?.daily_minutes ?? 0} min a day`} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat icon={Flame} label="Day streak" value={streak} />
        <Stat icon={Clock} label="Minutes this week" value={weekly} />
      </div>

      <section className="mt-8 rounded-2xl border bg-card p-6 shadow-soft">
        <h2 className="font-display text-2xl">Today's practice</h2>
        {today ? (
          <div className="mt-4 space-y-2 text-sm">
            <p className="text-muted-foreground">{today.focus}</p>
            <p><span className="font-semibold">Warm-up:</span> {today.warmup.title}</p>
            <p><span className="font-semibold">Drills:</span> {today.drills.map((d) => d.title).join(" · ")}</p>
            {piece && <p><span className="font-semibold">Piece:</span> {piece.title} — {piece.composer}</p>}
            <Button asChild className="mt-3"><Link to="/curriculum">Open session</Link></Button>
          </div>
        ) : (
          <div className="mt-4">
            <p className="text-muted-foreground">You don't have a plan yet.</p>
            <Button asChild className="mt-3"><Link to="/curriculum">Create my weekly plan</Link></Button>
          </div>
        )}
      </section>

      <NewSession pieces={pieces} defaultPieceId={piece?.id} />

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-5">
        {([
          ["/library", "Library", Library],
          ["/theory", "Theory", BookOpen],
          ["/ear-training", "Ear training", Ear],
          ["/scoring", "Scoring", Gauge],
          ["/level", "Your level", TrendingUp],
        ] as const).map(([to, label, Icon]) => (
          <Link key={to} to={to} className="flex flex-col gap-2 rounded-xl border bg-card p-4 transition-colors hover:border-primary">
            <Icon className="h-5 w-5 text-primary" />
            <span className="font-medium">{label}</span>
          </Link>
        ))}
      </div>
    </>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof Flame; label: string; value: number }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border bg-card p-5">
      <div className="rounded-full bg-accent p-3 text-accent-foreground"><Icon className="h-5 w-5" /></div>
      <div>
        <div className="font-display text-3xl">{value}</div>
        <div className="text-sm text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}

function NewSession({ pieces, defaultPieceId }: { pieces: { id: string; title: string; composer: string }[]; defaultPieceId?: string }) {
  const navigate = useNavigate();
  const { data: mine = [], isLoading: mineLoading, isError: mineError } = useQuery({
    queryKey: ["user-pieces"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_pieces").select("id,title,composer,created_at,file_path").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  // Values are prefixed so a catalog piece and an uploaded score can never be confused.
  const [chosen, setChosen] = useState<string>();
  const value = chosen ?? (defaultPieceId ? `catalog:${defaultPieceId}` : "");

  function start() {
    const [kind, id] = [value.slice(0, value.indexOf(":")), value.slice(value.indexOf(":") + 1)];
    if (kind === "catalog") navigate({ to: "/piece/$id", params: { id } });
    else if (kind === "mine") navigate({ to: "/my-piece/$id", params: { id } });
  }

  return (
    <section className="mt-8 rounded-2xl border bg-card p-6 shadow-soft">
      <h2 className="font-display text-2xl">Start a new session</h2>
      <p className="mt-2 text-sm text-muted-foreground">Pick a piece from the catalog or your own scores and jump straight into practice.</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Select value={value} onValueChange={setChosen}>
          <SelectTrigger className="sm:flex-1" aria-label="Piece to practise"><SelectValue placeholder="Choose a piece…" /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Your scores</SelectLabel>
              {mine.length === 0 && <SelectItem value="none" disabled>{mineLoading ? "Loading your scores…" : mineError ? "Couldn't load your scores" : "No uploaded scores yet"}</SelectItem>}
              {mine.map((p) => <SelectItem key={p.id} value={`mine:${p.id}`}>{p.title}{p.composer ? ` — ${p.composer}` : ""}</SelectItem>)}
            </SelectGroup>
            <SelectGroup>
              <SelectLabel>Library</SelectLabel>
              {pieces.map((p) => <SelectItem key={p.id} value={`catalog:${p.id}`}>{p.title} — {p.composer}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button disabled={!value} onClick={start}>
          <Play className="h-4 w-4" />Start session
        </Button>
      </div>
    </section>
  );
}
