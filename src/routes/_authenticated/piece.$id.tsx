import { pageHead } from "@/lib/head";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Play, Square, LocateFixed } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SheetMusic } from "@/components/SheetMusic";
import { ScoreStage } from "@/components/ScoreStage";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { demoMusicXml, parseNotes } from "@/lib/music";
import { scoreUrlFor } from "@/lib/bundled-scores";
import { followSuspended } from "@/lib/score-following";
import { usePlayback } from "@/hooks/use-playback";
import { usePlayAlongSettings } from "@/hooks/use-play-along";
import { useLearnerRating } from "@/hooks/use-learner-rating";
import { FallingNotes } from "@/components/FallingNotes";
import { PlayAlongControls } from "@/components/PlayAlongControls";
import { PracticeForPiece } from "@/components/PracticeForPiece";
import { ModeToggle } from "@/components/ModeToggle";
import { WaitForMeStage } from "@/components/WaitForMeStage";
import { modeForView, playRole, viewOfMode, type PlayerView } from "@/lib/play-along";
import type { PracticeRecommendation } from "@/lib/technique-practice";
import { InstrumentSelect, useInstrumentChoice } from "@/components/InstrumentSelect";

export const Route = createFileRoute("/_authenticated/piece/$id")({
  head: () => pageHead("Piece player — Grshwin", "Practice a piece with tempo, looping and metronome."),
  validateSearch: (search: Record<string, unknown>): { mode?: "wait" } => (search["mode"] === "wait" ? { mode: "wait" } : {}),
  component: PiecePlayer,
});

type Hands = "both" | "right" | "left";

function PiecePlayer() {
  const { id } = Route.useParams();
  const { mode: requestedMode } = Route.useSearch();
  const { data: piece } = useQuery({
    queryKey: ["piece", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("pieces").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });
  const { data: xml } = useQuery({
    queryKey: ["piece-xml", id, piece ? scoreUrlFor(piece) : null],
    enabled: !!piece,
    queryFn: async () => {
      if (!piece) throw new Error("The piece is unavailable.");
      const url = scoreUrlFor(piece);
      if (!url) return demoMusicXml(piece.title);
      const response = await fetch(url);
      if (!response.ok) throw new Error("The score could not be loaded.");
      return response.text();
    },
  });

  const [tempo, setTempo] = useState(80);
  const [hands, setHands] = useState<Hands>("both");
  const [metronome, setMetronome] = useState(true);
  const [loop, setLoop] = useState(false);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(4);
  const [autoScroll, setAutoScroll] = useState(true);
  const [suspended, setSuspended] = useState(false);
  const [followRequest, setFollowRequest] = useState(0);
  const [activeExercise, setActiveExercise] = useState<PracticeRecommendation | null>(null);

  useEffect(() => { if (piece) setTempo(piece.default_tempo); }, [piece]);
  const parsed = useMemo(() => (xml ? parseNotes(xml) : null), [xml]);
  const measureCount = parsed ? parsed.measureStarts.length - 1 : 0;
  useEffect(() => { if (measureCount) setTo(Math.min(4, measureCount)); }, [measureCount]);
  useEffect(() => { setFrom(1); setActiveExercise(null); }, [xml]);

  const [instrumentId, setInstrumentId] = useInstrumentChoice();
  const [along, updateAlong] = usePlayAlongSettings();
  const rating = useLearnerRating();
  // "Play along" on a Library card opens this player already in Wait for me.
  useEffect(() => { if (requestedMode === "wait") updateAlong({ mode: "wait" }); }, [requestedMode, updateAlong]);
  const role = playRole(along, hands);
  const { playing, busy, current, activeInstrument, play: startPlayback, playScore, stop, position } = usePlayback(parsed, {
    onBar: () => setFollowRequest((value) => value + 1),
    onStart: () => setSuspended((value) => followSuspended(value, "start")),
  });
  const play = () => {
    setActiveExercise(null);
    void startPlayback({ tempo, hands, metronome, loop, from, to, instrumentId, audible: role.audible, countInBars: role.countInBars });
  };
  const playExercise = (recommendation: PracticeRecommendation) => {
    setActiveExercise(recommendation);
    const exercise = recommendation.exercise;
    void playScore(exercise.score, { tempo: exercise.tempo, hands: exercise.hands, metronome: false, loop: false, from: 1, to: exercise.score.measureStarts.length - 1, instrumentId, audible: exercise.hands, countInBars: 0 });
  };
  const stopAll = () => { setActiveExercise(null); stop(); };
  const loopExercise = (range: { from: number; to: number }) => {
    setActiveExercise(null); setFrom(range.from); setTo(range.to); setLoop(true);
  };
  // Switching view stops any playback first, so nothing keeps sounding after the Watch stage is replaced.
  const switchView = (view: PlayerView) => { stopAll(); updateAlong({ mode: modeForView(along.mode, view) }); };
  const locked = playing || busy;
  const exercise = playing ? activeExercise : null;

  if (!piece) return <p className="text-muted-foreground">Loading…</p>;

  return (
    <>
      <Link to="/library" className="text-sm text-muted-foreground hover:text-foreground">← Library</Link>
      <Link to="/library" search={{ like: id }} className="ml-4 text-sm text-muted-foreground hover:text-foreground">More like this</Link>
      <h1 className="mt-2 font-display text-3xl md:text-4xl">{piece.title}</h1>
      <p className="text-muted-foreground">{piece.composer} · {piece.key_signature} · {piece.difficulty}</p>
      {!scoreUrlFor(piece) && (
        <p className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm text-accent-foreground">
          Full score to be uploaded — showing a short demo excerpt so you can try the player.
        </p>
      )}

      {along.mode === "wait" && xml && parsed ? <WaitForMeStage xml={xml} parsed={parsed} settings={along} update={updateAlong} /> : <ScoreStage
        toolbar={<>
          <ModeToggle view={viewOfMode(along.mode)} onChange={switchView} />
          <Button size="lg" onClick={playing ? stopAll : play} disabled={!parsed || busy}>
            {playing ? <><Square className="h-4 w-4" /> Stop</> : <><Play className="h-4 w-4" /> Play</>}
          </Button>
          <div className="min-w-40 flex-1 space-y-1 md:max-w-xs">
            <div className="flex justify-between text-sm"><span>Tempo</span><span className="font-semibold">♩ = {exercise ? exercise.exercise.tempo : tempo}</span></div>
            <Slider aria-label="Tempo" min={30} max={180} step={2} value={[exercise ? exercise.exercise.tempo : tempo]} onValueChange={([v]) => setTempo(v ?? 80)} disabled={locked} />
          </div>
          <p role="status" className="text-sm text-muted-foreground">{exercise ? `Exercise: ${exercise.exercise.title}` : current ? `Bar ${current} / ${measureCount}` : `${measureCount} bars`}</p>
          {autoScroll && suspended && !exercise && <Button variant="outline" size="sm" onClick={() => { setSuspended((value) => followSuspended(value, "resume")); setFollowRequest((n) => n + 1); }}><LocateFixed className="h-4 w-4" />Resume auto-scroll</Button>}
        </>}
        options={<>
          <div className="flex flex-wrap items-center gap-2">
            {(["both", "right", "left"] as Hands[]).map((h) => (
              <Button variant={hands === h ? "secondary" : "outline"} size="sm" key={h} disabled={locked} onClick={() => setHands(h)} className="capitalize">
                {h === "both" ? "Hands together" : `${h} hand`}
              </Button>
            ))}
            <InstrumentSelect value={instrumentId} onChange={setInstrumentId} playingInstrument={activeInstrument} />
            <div className="flex items-center gap-2"><Switch id="met" checked={metronome} onCheckedChange={setMetronome} disabled={locked} /><Label htmlFor="met">Metronome</Label></div>
            <div className="flex flex-wrap items-center gap-2 md:ml-auto">
              <Switch id="loop" checked={loop} onCheckedChange={setLoop} disabled={locked} />
              <Label htmlFor="loop">Loop bars</Label>
              <select aria-label="First loop bar" className="rounded border bg-background px-1" value={from} disabled={locked} onChange={(e) => { const v = +e.target.value; setFrom(v); if (to < v) setTo(v); }}>
                {Array.from({ length: measureCount }, (_, i) => <option key={i}>{i + 1}</option>)}
              </select>
              –
              <select aria-label="Last loop bar" className="rounded border bg-background px-1" value={to} disabled={locked} onChange={(e) => setTo(Math.max(from, +e.target.value))}>
                {Array.from({ length: measureCount }, (_, i) => <option key={i}>{i + 1}</option>)}
              </select>
            </div>
          </div>
          <PlayAlongControls settings={along} update={updateAlong} locked={locked} />
          {parsed && <PracticeForPiece parsed={parsed} rating={rating} pieceTempo={tempo} locked={locked} activeId={exercise?.exercise.id ?? null} onPlay={playExercise} onLoop={loopExercise} />}
          <div className="flex items-center gap-3">
            <Switch id="auto-scroll" checked={autoScroll} onCheckedChange={(value) => { setAutoScroll(value); if (value) { setSuspended(false); setFollowRequest((n) => n + 1); } }} />
            <Label htmlFor="auto-scroll">Auto-scroll</Label>
          </div>
        </>}
        sheet={xml ? <SheetMusic xml={xml} zoom={1.2} activeBar={exercise ? null : current} follow={playing && !exercise && autoScroll && !suspended} followRequest={followRequest} onManualScroll={() => { if (playing && !exercise) setSuspended((value) => followSuspended(value, "manual")); }} /> : <p className="p-4 text-muted-foreground">Loading score…</p>}
        roll={along.showRoll ? <FallingNotes parsed={exercise ? exercise.exercise.score : parsed} loop={exercise ? false : loop} from={exercise ? 1 : from} to={exercise ? exercise.exercise.score.measureStarts.length - 1 : to} tempo={exercise ? exercise.exercise.tempo : tempo} playing={playing} getPosition={position} settings={along} role={exercise ? { ...role, yourStaffs: null } : role} bar={current} /> : null}
      />}
      <p className="mt-4 text-xs text-muted-foreground">{piece.license}{piece.source_url && <> · <a className="underline" href={piece.source_url} target="_blank" rel="noreferrer">Source</a></>}</p>
    </>
  );
}
