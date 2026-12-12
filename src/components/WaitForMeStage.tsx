import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Cable, ChevronLeft, ChevronRight, LocateFixed, Mic, MicOff, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { InstrumentSelect, useInstrumentChoice } from "@/components/InstrumentSelect";
import { FallingNotes } from "@/components/FallingNotes";
import { ModeToggle } from "@/components/ModeToggle";
import { MicLevelMeter } from "@/components/MicLevelMeter";
import { PlayAlongControls } from "@/components/PlayAlongControls";
import { ScoreStage } from "@/components/ScoreStage";
import { SheetMusic } from "@/components/SheetMusic";
import { StepKeyboard, noteLabel } from "@/components/StepKeyboard";
import { useFollowAlong } from "@/hooks/use-follow-along";
import { useLiveSound } from "@/hooks/use-live-sound";
import { useMicInput } from "@/hooks/use-mic-input";
import { useMidiInput, type MidiStatus } from "@/hooks/use-midi-input";
import type { ParsedScore } from "@/hooks/use-playback";
import { buildSteps, easePosition, type KeyStatus } from "@/lib/follow-along";
import { modeForView, playRole, type PlayAlongSettings } from "@/lib/play-along";
import { followSuspended } from "@/lib/score-following";

type Props = {
  xml: string;
  parsed: ParsedScore;
  settings: PlayAlongSettings;
  update: (patch: Partial<PlayAlongSettings>) => void;
};

const MIDI_TEXT: Record<MidiStatus, string> = {
  idle: "No MIDI keyboard connected. Use the on-screen piano or connect one.",
  connecting: "Waiting for permission to use MIDI…",
  connected: "",
  "no-device": "MIDI is allowed but no keyboard was found. Plug one in, or use the on-screen piano.",
  denied: "MIDI permission was not granted. You can still use the on-screen piano.",
  unsupported: "This browser has no MIDI support (try Chrome or Edge). You can still use the on-screen piano.",
};

/** The falling notes' position in beats: eases to `target` and stays there. Read every frame by FallingNotes. */
function useEasedPosition(target: number) {
  const state = useRef({ shown: target, target, at: 0, reduced: null as boolean | null });
  state.current.target = target;
  return useCallback(() => {
    const s = state.current;
    s.reduced ??= window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = performance.now();
    s.shown = easePosition(s.shown, s.target, s.at ? (now - s.at) / 1000 : 1, s.reduced);
    s.at = now;
    return s.shown;
  }, []);
}

/**
 * "Wait for me": the music does not move until you hold the notes on the page. There is no clock and no
 * audio schedule here, so it does not use the playback engine; the sheet only highlights the bar you are in.
 */
export function WaitForMeStage({ xml, parsed, settings, update }: Props) {
  const bars = Math.max(0, parsed.measureStarts.length - 1);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(Math.max(1, bars));
  const [loop, setLoop] = useState(false);
  const [suspended, setSuspended] = useState(false);
  const [followRequest, setFollowRequest] = useState(0);
  useEffect(() => { setFrom(1); setTo(Math.max(1, bars)); }, [xml, bars]);

  const role = useMemo(() => playRole(settings, "both"), [settings]);
  const staffs = role.yourStaffs;
  const staffKey = staffs ? [...staffs].sort().join(",") : "all";
  // eslint-disable-next-line react-hooks/exhaustive-deps -- staffKey is the stable form of the staffs Set
  const steps = useMemo(() => buildSteps(parsed, staffs, { from, to }), [parsed, staffKey, from, to]);
  const { state, step, finished, statuses, summary, press, release, restart, heard, skip, back } = useFollowAlong(steps, settings.ignoreOctave);
  const [instrumentId, setInstrumentId] = useInstrumentChoice();
  const live = useLiveSound(instrumentId);
  const micMode = settings.input === "mic";
  const mic = useMicInput(step && micMode ? { index: state.index, midis: step.midis } : null, settings.ignoreOctave, heard);
  // Skip, back, restart: whatever is already sounding must not pass the step it lands on.
  const stopMic = mic.stop;
  useEffect(() => { if (finished) stopMic(); }, [finished, stopMic]);
  const resetMic = mic.reset;
  useEffect(() => { resetMic(); }, [state.index, resetMic]);
  // The app must not play sound while the microphone listens: it would hear itself.
  const soundOn = settings.liveSound && !mic.active;
  const midi = useMidiInput((event) => {
    if (event.type === "on") { press(event.midi); if (soundOn) live.noteOn(event.midi, event.velocity); }
    else { release(event.midi); live.noteOff(event.midi); }
  });
  // Turning the sound off while keys are down must not leave a note ringing.
  useEffect(() => { if (!soundOn) live.allOff(); }, [soundOn, live]);

  const [lowest, highest] = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    for (const s of steps) for (const m of s.midis) { if (m < lo) lo = m; if (m > hi) hi = m; }
    return lo <= hi ? [lo, hi] : [48, 71];
  }, [steps]);

  // Falling notes: the roll shows the bar range, and its clock is the step you are on, not a timer.
  const rangeStart = parsed.measureStarts[from - 1] ?? 0;
  const rangeSpan = Math.max(0, (parsed.measureStarts[to] ?? rangeStart) - rangeStart);
  const rollBeat = finished ? Math.max(0, rangeSpan - 0.01) : step ? Math.max(0, step.beat - rangeStart) : 0;
  const getRollPosition = useEasedPosition(rollBeat);
  const showRoll = settings.showRoll && steps.length > 0;
  const rollSettings = useMemo(() => ({ ...settings, syncMs: 0 }), [settings]);

  useEffect(() => { if (finished && loop && steps.length) restart(0); }, [finished, loop, steps.length, restart]);

  // With the microphone only the notes it has heard are marked (green); it never marks a wrong key.
  const shownStatuses = useMemo<Map<number, KeyStatus>>(() => {
    if (!micMode || !step) return statuses;
    const heardNow = new Set(mic.hearing.present);
    return new Map(step.midis.map((m) => [m, heardNow.has(m) ? "held" : "needed"] as const));
  }, [micMode, step, statuses, mic.hearing]);
  const bar = step ? step.measure + 1 : null;
  // On-screen keys always sound (they have no other sound); the switch is only for a MIDI keyboard.
  const pressOnScreen = (m: number) => { press(m); if (!mic.active) live.noteOn(m); };
  const releaseOnScreen = (m: number) => { release(m); live.noteOff(m); };
  const midiConnected = midi.status === "connected";
  const percent = steps.length ? Math.round((Math.min(state.index, steps.length) / steps.length) * 100) : 0;

  const toolbar = <>
    <ModeToggle view="play-along" onChange={(view) => update({ mode: modeForView("wait", view) })} />
    <Button onClick={() => { restart(0); setSuspended((v) => followSuspended(v, "resume")); setFollowRequest((n) => n + 1); }} disabled={!steps.length}><RotateCcw className="h-4 w-4" />Restart</Button>
    <div className="min-w-48 flex-1 space-y-1 md:max-w-sm">
      <p className="flex justify-between text-sm"><span>Progress</span><span role="status"><b>{finished ? "Done" : bar ? `Bar ${bar} / ${bars}` : "—"}</b> · step {Math.min(state.index + (finished ? 0 : 1), steps.length)} / {steps.length}</span></p>
      <div className="h-1.5 overflow-hidden rounded bg-muted" role="progressbar" aria-label="Progress through the piece" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><div className="h-full bg-primary" style={{ width: `${percent}%` }} /></div>
    </div>
    {!micMode && <p className="text-sm text-muted-foreground">Wrong notes: <b className={state.mistakes ? "text-destructive" : undefined}>{state.mistakes}</b></p>}
    {micMode && <>
      {mic.active
        ? <Button variant="outline" size="sm" onClick={mic.stop}><MicOff className="h-4 w-4" />Stop listening</Button>
        : <Button size="sm" disabled={mic.status === "starting" || !steps.length} onClick={() => { void mic.start(); }}><Mic className="h-4 w-4" />{mic.status === "starting" ? "Starting…" : "Start listening"}</Button>}
      {mic.active && <p role="status" className="flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-sm text-emerald-800"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600" aria-hidden="true" />{mic.status === "calibrating" ? "Getting ready — stay quiet for a moment…" : "Listening"}</p>}
      <Button variant="outline" size="sm" onClick={back} disabled={state.index <= 0} aria-label="Go back one step"><ChevronLeft className="h-4 w-4" />Back</Button>
      <Button variant="outline" size="sm" onClick={skip} disabled={finished || !steps.length} aria-label="Skip this step">Skip<ChevronRight className="h-4 w-4" /></Button>
    </>}
    {!micMode && (midiConnected
      ? <p className="flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-sm text-emerald-800"><span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />{midi.deviceName} connected</p>
      : <Button variant="outline" size="sm" disabled={midi.status === "connecting"} onClick={() => { void live.warmUp(); void midi.connect(); }}><Cable className="h-4 w-4" />Connect MIDI</Button>)}
    <InstrumentSelect value={instrumentId} onChange={setInstrumentId} playingInstrument={null} />
    {suspended && !finished && <Button variant="outline" size="sm" onClick={() => { setSuspended((v) => followSuspended(v, "resume")); setFollowRequest((n) => n + 1); }}><LocateFixed className="h-4 w-4" />Resume auto-scroll</Button>}
  </>;

  const options = <>
    <PlayAlongControls settings={settings} update={update} locked={false} />
    <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Input">
      <span className="text-muted-foreground">Input</span>
      {(["midi", "mic"] as const).map((kind) => (
        <Button key={kind} size="sm" variant={settings.input === kind ? "default" : "outline"} aria-pressed={settings.input === kind}
          onClick={() => { if (kind === settings.input) return; if (kind === "midi") mic.stop(); update(kind === "mic" ? { input: kind, ignoreOctave: true } : { input: kind }); if (kind === "mic") void mic.start(); }}>
          {kind === "midi" ? "MIDI keyboard" : "Microphone"}
        </Button>
      ))}
    </div>
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      <div className="flex items-center gap-2">
        <Label htmlFor="wait-from" className="text-muted-foreground">Bars</Label>
        <select id="wait-from" aria-label="First bar" className="rounded border bg-background px-1.5 py-1" value={from} onChange={(e) => { const v = Number(e.target.value); setFrom(v); if (to < v) setTo(v); }}>{Array.from({ length: bars }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
        <span aria-hidden="true">–</span>
        <select aria-label="Last bar" className="rounded border bg-background px-1.5 py-1" value={to} onChange={(e) => setTo(Math.max(from, Number(e.target.value)))}>{Array.from({ length: bars }, (_, i) => i + 1).filter((b) => b >= from).map((b) => <option key={b} value={b}>{b}</option>)}</select>
      </div>
      <div className="flex items-center gap-2"><Switch id="wait-loop" checked={loop} onCheckedChange={setLoop} /><Label htmlFor="wait-loop">Loop these bars</Label></div>
      {!micMode && <div className="flex items-center gap-2"><Switch id="wait-live-sound" checked={settings.liveSound} onCheckedChange={(v) => update({ liveSound: v })} /><Label htmlFor="wait-live-sound">Hear my MIDI keyboard</Label></div>}
      <div className="flex items-center gap-2"><Switch id="wait-octave" checked={settings.ignoreOctave} onCheckedChange={(v) => update({ ignoreOctave: v })} /><Label htmlFor="wait-octave">Any octave is fine</Label></div>
    </div>
    {micMode && <>
      {mic.active && <MicLevelMeter level={mic.level} />}
      {mic.status === "error" && <p role="alert" className="text-sm text-destructive">{mic.error}</p>}
      <p className="text-xs text-muted-foreground">Works best with an acoustic piano or keyboard, one clear note or chord at a time, in a fairly quiet room. Place the device near the instrument. The app is silent while listening so it does not hear itself. Audio is analysed on this device as you play and is never recorded or uploaded. Use Skip if a note is not picked up.</p>
    </>}
    {!micMode && midiConnected && settings.liveSound && <p className="text-xs text-muted-foreground">Notes you play on {midi.deviceName} sound through this page. If your keyboard has its own speakers, turn “Hear my MIDI keyboard” off to avoid hearing it twice.</p>}
    {!micMode && !midiConnected && <p className="text-xs text-muted-foreground">{MIDI_TEXT[midi.status]}</p>}
  </>;

  const sheet = <SheetMusic xml={xml} zoom={1.1} activeBar={bar} follow={!suspended} followRequest={followRequest} onManualScroll={() => setSuspended((v) => followSuspended(v, "manual"))} />;

  const roll = (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-xl border bg-card p-3">
      {!steps.length ? <p className="text-sm text-muted-foreground">There are no notes for this hand in bars {from}–{to}. Pick another hand or bar range.</p>
        : finished ? (
          <div className="space-y-2 text-center" role="status">
            <h3 className="font-display text-2xl">Piece complete 🎉</h3>
            <p className="text-sm text-muted-foreground">{micMode ? `${summary.steps} steps` : `${summary.steps} steps · ${summary.accuracy}% first-try accuracy · ${summary.mistakes} wrong ${summary.mistakes === 1 ? "note" : "notes"}${summary.hardestBar ? ` · hardest bar: ${summary.hardestBar}` : ""}`}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={() => restart(0)}>Play again</Button>
              {!micMode && summary.hardestBar && <Button size="sm" variant="outline" onClick={() => { const b = summary.hardestBar ?? 1; setFrom(b); setTo(Math.min(bars, b + 3)); setLoop(true); }}>Loop from bar {summary.hardestBar}</Button>}
            </div>
          </div>
        ) : step && (
          <p role="status" className="text-sm"><span className="text-muted-foreground">Play </span><b>{step.midis.map(noteLabel).join(" + ")}</b>
            <span className="text-muted-foreground"> — {micMode && !mic.active ? (mic.status === "starting" ? "allow microphone access in your browser" : "press Start listening, then play") : "the music waits for you"}{step.midis.length > 1 ? `. Held ${[...shownStatuses.values()].filter((s) => s === "held").length} of ${step.midis.length}` : ""}</span></p>
        )}
      {/* One keyboard only: the roll's own when the falling notes are on, otherwise the button piano. */}
      <div className="min-h-0 flex-1">
        {showRoll
          ? <FallingNotes parsed={parsed} loop from={from} to={to} tempo={80} playing={steps.length > 0} getPosition={getRollPosition} settings={rollSettings} role={role} bar={bar} keyStatuses={shownStatuses} keyboardShare={0.3} onKeyDown={pressOnScreen} onKeyUp={releaseOnScreen} />
          : <StepKeyboard lowest={lowest} highest={highest} statuses={shownStatuses} onPress={pressOnScreen} onRelease={releaseOnScreen} />}
      </div>
      <p className="text-xs text-muted-foreground">Keys you still need show a dot, correct keys turn green with a tick, and a wrong key shows a cross. The music will not move until only the right notes are down. Turn “Falling notes” off in Options for a bigger piano.</p>
    </div>
  );

  return <ScoreStage toolbar={toolbar} options={options} sheet={sheet} roll={roll} />;
}
