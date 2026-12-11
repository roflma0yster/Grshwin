import { useEffect, useMemo, useState } from "react";
import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { InstrumentSelect, useInstrumentChoice } from "@/components/InstrumentSelect";
import { usePlayback } from "@/hooks/use-playback";
import { usePlayAlongSettings } from "@/hooks/use-play-along";
import { useLearnerRating } from "@/hooks/use-learner-rating";
import { ScoreStage } from "@/components/ScoreStage";
import { SheetMusic } from "@/components/SheetMusic";
import { FallingNotes } from "@/components/FallingNotes";
import { PlayAlongControls } from "@/components/PlayAlongControls";
import { PracticeForPiece } from "@/components/PracticeForPiece";
import { ModeToggle } from "@/components/ModeToggle";
import { WaitForMeStage } from "@/components/WaitForMeStage";
import { modeForView, playRole, viewOfMode, type PlayerView } from "@/lib/play-along";
import { parseNotes, type PlaybackHands } from "@/lib/music";
import { followSuspended } from "@/lib/score-following";
import type { PracticeRecommendation } from "@/lib/technique-practice";
import { LocateFixed } from "lucide-react";

export function ScorePlayback({ xml, initialMode }: { xml: string; initialMode?: "wait" }) {
  const parsed = useMemo(() => parseNotes(xml), [xml]);
  const [tempo, setTempo] = useState(80);
  const [hands, setHands] = useState<PlaybackHands>("both");
  const [metronome, setMetronome] = useState(false);
  const [loop, setLoop] = useState(false);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);
  const [activeExercise, setActiveExercise] = useState<PracticeRecommendation | null>(null);
  const [instrumentId, setInstrumentId] = useInstrumentChoice();
  const [along, updateAlong] = usePlayAlongSettings();
  const rating = useLearnerRating();
  useEffect(() => { if (initialMode === "wait") updateAlong({ mode: "wait" }); }, [initialMode, updateAlong]);
  const role = playRole(along, hands);
  const [suspended, setSuspended] = useState(false);
  const [followRequest, setFollowRequest] = useState(0);
  const { playing, busy, current, bars, activeInstrument, play: startPlayback, playScore, stop, position } = usePlayback(parsed, {
    onBar: () => setFollowRequest((value) => value + 1),
    onStart: () => setSuspended((value) => followSuspended(value, "start")),
  });
  useEffect(() => { setFrom(1); setTo(Math.min(4, bars) || 1); setActiveExercise(null); }, [xml, bars]);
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
  const switchView = (view: PlayerView) => { stopAll(); updateAlong({ mode: modeForView(along.mode, view) }); };
  const locked = playing || busy;
  const exercise = playing ? activeExercise : null;
  if (along.mode === "wait" && parsed.notes.length) return <WaitForMeStage xml={xml} parsed={parsed} settings={along} update={updateAlong} />;
  return <ScoreStage
    toolbar={<>
      <ModeToggle view={viewOfMode(along.mode)} onChange={switchView} />
      <Button disabled={busy || !parsed.notes.length} onClick={playing ? stopAll : play}>{playing ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}{playing ? "Stop" : "Play"}</Button>
      <div className="min-w-40 flex-1 space-y-1 md:max-w-xs"><p className="text-sm">Tempo · ♩ = {exercise ? exercise.exercise.tempo : tempo}</p><Slider aria-label="Tempo" value={[exercise ? exercise.exercise.tempo : tempo]} min={30} max={180} step={2} disabled={locked} onValueChange={([v]) => setTempo(v ?? 80)} /></div>
      <p role="status" className="text-sm text-muted-foreground">{exercise ? `Exercise: ${exercise.exercise.title}` : current ? `Bar ${current} / ${bars}` : `${bars} bars`}</p>
      {suspended && playing && !exercise && <Button variant="outline" size="sm" onClick={() => { setSuspended((value) => followSuspended(value, "resume")); setFollowRequest((n) => n + 1); }}><LocateFixed className="h-4 w-4" />Resume auto-scroll</Button>}
    </>}
    options={<>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ToggleGroup type="single" value={hands} onValueChange={(value) => { if (value === "both" || value === "left" || value === "right") setHands(value); }} disabled={locked} aria-label="Hands" variant="outline">
          <ToggleGroupItem value="both">Both hands</ToggleGroupItem><ToggleGroupItem value="right">Right hand</ToggleGroupItem><ToggleGroupItem value="left">Left hand</ToggleGroupItem>
        </ToggleGroup>
        <InstrumentSelect value={instrumentId} onChange={setInstrumentId} playingInstrument={activeInstrument} />
        <div className="flex items-center gap-2"><Switch id="score-metronome" checked={metronome} onCheckedChange={setMetronome} disabled={locked} /><Label htmlFor="score-metronome">Metronome</Label></div>
        <div className="flex flex-wrap items-center gap-2"><Switch id="score-loop" checked={loop} onCheckedChange={setLoop} disabled={locked || !bars} /><Label htmlFor="score-loop">Loop bars</Label>
          <Select value={String(from)} onValueChange={(value) => { const bar = Number(value); setFrom(bar); setTo(Math.max(bar, to)); }} disabled={locked || !loop}><SelectTrigger aria-label="First loop bar" className="w-16"><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: bars }, (_, i) => <SelectItem key={i} value={String(i + 1)}>{i + 1}</SelectItem>)}</SelectContent></Select>
          <span aria-hidden="true">–</span>
          <Select value={String(to)} onValueChange={(value) => setTo(Number(value))} disabled={locked || !loop}><SelectTrigger aria-label="Last loop bar" className="w-16"><SelectValue /></SelectTrigger><SelectContent>{Array.from({ length: bars }, (_, i) => i + 1).filter((bar) => bar >= from).map((bar) => <SelectItem key={bar} value={String(bar)}>{bar}</SelectItem>)}</SelectContent></Select>
        </div>
      </div>
      <PlayAlongControls settings={along} update={updateAlong} locked={locked} />
      <PracticeForPiece parsed={parsed} rating={rating} pieceTempo={tempo} locked={locked} activeId={exercise?.exercise.id ?? null} onPlay={playExercise} onLoop={loopExercise} />
    </>}
    sheet={<SheetMusic xml={xml} zoom={1.1} activeBar={exercise ? null : current} follow={playing && !exercise && !suspended} followRequest={followRequest} onManualScroll={() => { if (playing && !exercise) setSuspended((value) => followSuspended(value, "manual")); }} />}
    roll={along.showRoll ? <FallingNotes parsed={exercise ? exercise.exercise.score : parsed} loop={exercise ? false : loop} from={exercise ? 1 : from} to={exercise ? exercise.exercise.score.measureStarts.length - 1 : to} tempo={exercise ? exercise.exercise.tempo : tempo} playing={playing} getPosition={position} settings={along} role={exercise ? { ...role, yourStaffs: null } : role} bar={current} /> : null}
  />;
}
