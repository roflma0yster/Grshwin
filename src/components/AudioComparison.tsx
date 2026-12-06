import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AudioLines, Save, FolderOpen, RotateCcw, Trash2, Square, Upload, Check } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { StoredComparison, Finding } from "@/lib/comparison-feedback";
import type { DetectedNote } from "@/lib/performance-scoring";
import { ComparisonFeedback } from "@/components/ComparisonFeedback";
import { CommentTimeline } from "@/components/CommentTimeline";
import { timelineMarkers } from "@/lib/comment-timeline";
import type { FindingCategory } from "@/lib/finding-categories";

type Recording = { file: File; url: string; samples: Float32Array; sampleRate: number; duration: number; start: number; end: number };
type Saved = Tables<"audio_comparisons">;

function Waveform({ samples }: { samples: Float32Array }) {
  const points = Array.from({ length: 180 }, (_, i) => {
    const from = Math.floor(i * samples.length / 180), to = Math.floor((i + 1) * samples.length / 180);
    let peak = 0; for (let j = from; j < to; j += 8) peak = Math.max(peak, Math.abs(samples[j] ?? 0));
    return { x: i * 4 + 2, height: Math.max(1, peak * 36) };
  });
  return <svg viewBox="0 0 720 80" role="img" aria-label="Recording waveform" className="h-20 w-full text-primary"><path d="M0 40H720" className="stroke-border" />{points.map((p) => <line key={p.x} x1={p.x} x2={p.x} y1={40 - p.height} y2={40 + p.height} stroke="currentColor" strokeWidth="2" />)}</svg>;
}

export function AudioComparison() {
  const qc = useQueryClient();
  const [baseline, setBaseline] = useState<Recording | null>(null), [performance, setPerformance] = useState<Recording | null>(null);
  const [result, setResult] = useState<StoredComparison | null>(null);
  const [busy, setBusy] = useState(""), [error, setError] = useState(""), [saved, setSaved] = useState(false);
  const attempt = useRef<string | null>(null), urls = useRef<string[]>([]), generation = useRef(0);
  const baselineAudio = useRef<HTMLAudioElement | null>(null), performanceAudio = useRef<HTMLAudioElement | null>(null);
  const cancellation = useRef<AbortController | null>(null);
  const seeking = useRef(false), preview = useRef(0);
  const [times, setTimes] = useState({ baseline: 0, performance: 0 });
  const [shown, setShown] = useState<Record<FindingCategory, boolean>>({ mistake: true, style: true, uncertain: true });
  useEffect(() => () => { generation.current++; cancellation.current?.abort(); urls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);
  const history = useQuery({ queryKey: ["audio-comparisons"], queryFn: async () => {
    const { data, error } = await supabase.from("audio_comparisons").select("*").order("created_at", { ascending: false }).limit(20);
    if (error) throw error; return data;
  } });
  const picks = useRef({ baseline: 0, performance: 0 }), unmounted = useRef(false);
  useEffect(() => { unmounted.current = false; return () => { unmounted.current = true; }; }, []);
  const cancelledSince = (_token: number) => unmounted.current;
  function resetResult() { setResult(null); setSaved(false); attempt.current = null; setError(""); }
  async function choose(file: File | undefined, kind: "baseline" | "performance") {
    if (!file) return;
    // Each side has its own counter so opening one recording never discards the other mid-decode.
    const token = ++generation.current, slot = ++picks.current[kind]; setBusy("Opening recording…"); resetResult();
    const current = () => slot === picks.current[kind] && !cancelledSince(token);
    try {
      const analysis = await import("@/lib/audio-comparison"); analysis.validateAudioFile(file);
      const audio = await analysis.decodeRecording(file);
      if (!current()) return;
      const url = URL.createObjectURL(file); urls.current.push(url);
      const recording = { ...audio, file, url, start: 0, end: audio.duration };
      (kind === "baseline" ? setBaseline : setPerformance)(recording);
    } catch (e) { if (current()) setError(e instanceof Error ? e.message : "Recording could not be opened."); }
    finally { if (token === generation.current) setBusy(""); }
  }
  async function compare() {
    if (!baseline || !performance) return;
    const token = ++generation.current;
    const controller = new AbortController(); cancellation.current = controller;
    setBusy("Comparing recordings…"); resetResult();
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 40));
      const analysis = await import("@/lib/audio-comparison");
      const a = analysis.extractFeatures(baseline.samples, baseline.sampleRate, baseline.start, baseline.end);
      const b = analysis.extractFeatures(performance.samples, performance.sampleRate, performance.start, performance.end);
      const compared = analysis.compareFeatures(a, b);
      let noteLists: { reference: DetectedNote[]; performance: DetectedNote[] } | undefined;
      try {
        const { transcribe } = await import("@/lib/transcription");
        const reference = await transcribe(baseline.samples, baseline.sampleRate, (p) => { if (token === generation.current) setBusy(`Analysing baseline notes · ${Math.round(p * 100)}%`); }, { start: baseline.start, end: baseline.end, signal: controller.signal });
        const played = await transcribe(performance.samples, performance.sampleRate, (p) => { if (token === generation.current) setBusy(`Analysing performance notes · ${Math.round(p * 100)}%`); }, { start: performance.start, end: performance.end, signal: controller.signal });
        const { compareNotes } = await import("@/lib/note-comparison");
        if (!reference.length || !played.length) throw new Error("No reliable notes were detected in one of the recordings.");
        compared.noteFeedback = compareNotes(reference, played, compared.segments);
        noteLists = { reference, performance: played }; // the rules that sort differences need the notes themselves
        compared.confidence = Math.round(Math.min(a.tonalFraction, b.tonalFraction) * 90);
        if (Math.abs(compared.similarity - compared.noteFeedback.accuracy) > 30) { compared.confidence = Math.min(40, compared.confidence); compared.warnings.push("Pitch patterns and transcribed notes disagree. Octave or voicing differences, or transcription errors, may explain the result."); }
      } catch (e) {
        if (controller.signal.aborted) return;
        console.error("Note feedback unavailable", e);
        compared.noteUnavailable = e instanceof Error ? e.message : "Note detection failed.";
      }
      if (token === generation.current && !controller.signal.aborted) { const { detailedFeedback } = await import("@/lib/comparison-feedback"); setResult(detailedFeedback(compared, a, b, noteLists)); attempt.current = crypto.randomUUID(); }
    } catch (e) { if (token === generation.current) setError(e instanceof Error ? e.message : "Comparison failed. Try another excerpt."); }
    finally { if (token === generation.current) { setBusy(""); cancellation.current = null; } }
  }
  async function save() {
    if (!result || !baseline || !performance || !attempt.current || saved) return;
    setBusy("Saving privately…"); setError("");
    const uploaded: string[] = [];
    try {
      const { data, error: authError } = await supabase.auth.getUser(); if (authError || !data.user) throw new Error("Please sign in again.");
      const paths = [baseline, performance].map((r, i) => `${data.user.id}/${attempt.current}/${i}.${r.file.name.split(".").at(-1)?.toLowerCase()}`);
      for (const [i, r] of [baseline, performance].entries()) {
        const path = paths[i]; if (!path) throw new Error("Recording path is unavailable.");
        const { error } = await supabase.storage.from("audio-comparisons").upload(path, r.file);
        if (error && !/already exists|duplicate/i.test(error.message)) throw new Error("Recordings could not be saved. Please retry.");
        if (!error) uploaded.push(path);
      }
      const [baselinePath, performancePath] = paths; if (!baselinePath || !performancePath) return;
      const { error } = await supabase.from("audio_comparisons").insert({ id: attempt.current, user_id: data.user.id, baseline_name: baseline.file.name, performance_name: performance.file.name, baseline_path: baselinePath, performance_path: performancePath, baseline_start: baseline.start, baseline_end: baseline.end, performance_start: performance.start, performance_end: performance.end, result: JSON.parse(JSON.stringify(result)) });
      if (error && error.code !== "23505") throw new Error("Comparison could not be saved. Please retry.");
      setSaved(true); await qc.invalidateQueries({ queryKey: ["audio-comparisons"] });
    } catch (e) {
      if (uploaded.length) await supabase.storage.from("audio-comparisons").remove(uploaded);
      setError(e instanceof Error ? e.message : "Save failed. Please retry.");
    } finally { setBusy(""); }
  }
  async function reopen(row: Saved) {
    setBusy("Opening saved comparison…"); setError("");
    try {
      const recordings = await Promise.all([[row.baseline_path, row.baseline_name, row.baseline_start, row.baseline_end], [row.performance_path, row.performance_name, row.performance_start, row.performance_end]].map(async ([path, name, start, end]) => {
        const { data, error } = await supabase.storage.from("audio-comparisons").download(String(path)); if (error || !data) throw new Error("Saved recording could not be opened.");
        const analysis = await import("@/lib/audio-comparison"); const decoded = await analysis.decodeRecording(data);
        const url = URL.createObjectURL(data); urls.current.push(url);
        return { ...decoded, url, file: new File([data], String(name)), start: Number(start), end: Number(end) };
      }));
      setBaseline(recordings[0] ?? null); setPerformance(recordings[1] ?? null); const { readStoredComparison } = await import("@/lib/comparison-feedback"); setResult(readStoredComparison(row.result)); setSaved(true); attempt.current = row.id;
    } catch (e) { setError(e instanceof Error ? e.message : "Saved comparison could not be opened."); }
    finally { setBusy(""); }
  }
  /** Plays four seconds of the reference from the finding, then the same aligned moment of the performance. */
  function playFrom(f: Finding) {
    const token = ++preview.current;
    const clip = (audio: HTMLAudioElement | null, at: number) => new Promise<void>((resolve) => {
      if (!audio || token !== preview.current) return resolve();
      seeking.current = true; audio.currentTime = at; void audio.play().catch(() => resolve());
      window.setTimeout(() => { audio.pause(); resolve(); }, 4000);
    });
    baselineAudio.current?.pause(); performanceAudio.current?.pause();
    void clip(baselineAudio.current, (baseline?.start ?? 0) + f.baselineTime).then(() => clip(performanceAudio.current, (performance?.start ?? 0) + f.performanceTime));
  }
  /** Plays one recording from a marker's moment, stopping any finding preview and the other recording. */
  function seekTo(kind: "baseline" | "performance", time: number) {
    const audio = (kind === "baseline" ? baselineAudio : performanceAudio).current;
    if (!audio) return;
    preview.current++;
    baselineAudio.current?.pause(); performanceAudio.current?.pause();
    seeking.current = true; audio.currentTime = time;
    setTimes((old) => ({ ...old, [kind]: time }));
    void audio.play().catch(() => { seeking.current = false; });
  }
  async function remove(row: Saved) {
    if (!window.confirm("Delete this comparison and both recordings?")) return;
    setBusy("Deleting comparison…"); setError("");
    try {
      const { error: storageError } = await supabase.storage.from("audio-comparisons").remove([row.baseline_path, row.performance_path]); if (storageError) throw storageError;
      const { error } = await supabase.from("audio_comparisons").delete().eq("id", row.id); if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["audio-comparisons"] });
    } catch { setError("Deletion failed. Please retry."); } finally { setBusy(""); }
  }
  return <section className="mt-6 space-y-6">
    <div><h2 className="font-display text-2xl">Audio comparison</h2><p className="mt-2 text-sm text-muted-foreground">WAV, MP3 or M4A · up to 20 MB and 5 minutes each · same musical passage</p></div>
    {result && (result.version === 2 || result.version === 3) && <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"><legend className="sr-only">Comments shown on the waveforms</legend><span className="text-muted-foreground">Comments on the waveforms:</span>{(result.version === 3 ? [["mistake", "Likely mistakes"], ["style", "Style"], ["uncertain", "Not sure"]] as const : [] as const).map(([key, text]) => <label key={key} className="flex items-center gap-1.5"><input type="checkbox" checked={shown[key]} onChange={(e) => setShown((old) => ({ ...old, [key]: e.target.checked }))} />{text}</label>)}{result.version === 2 && <span className="text-muted-foreground">all findings</span>}</fieldset>}
    <div className="grid gap-6">{(["baseline", "performance"] as const).map((kind) => {
      const recording = kind === "baseline" ? baseline : performance;
      const update = kind === "baseline" ? setBaseline : setPerformance;
      const audioRef = kind === "baseline" ? baselineAudio : performanceAudio;
      const label = kind === "baseline" ? "Baseline recording" : "My performance";
      const hint = kind === "baseline"
        ? "The reference you want to match — a recording of the piece played as you want it to sound."
        : "Your own playing — this is the recording that gets checked against the baseline.";
      return <div key={kind} className="min-w-0 rounded-md border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold", recording ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>{kind === "baseline" ? 1 : 2}</span>
          <label htmlFor={`audio-${kind}`} className="font-semibold">{label}</label>
          {recording && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Check className="h-3.5 w-3.5" />Ready</span>}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
        <Input id={`audio-${kind}`} type="file" accept=".wav,.mp3,.m4a" className="peer sr-only" disabled={!!busy} onChange={(e) => { void choose(e.target.files?.[0], kind); e.target.value = ""; }} />
        <label htmlFor={`audio-${kind}`} className={cn(buttonVariants({ variant: recording ? "outline" : "default" }), "mt-3 w-full peer-focus-visible:ring-2 peer-focus-visible:ring-ring", !!busy && "pointer-events-none opacity-50")}>
          <Upload className="h-4 w-4" />{recording ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
        </label>
        {recording ? <><p className="mt-3 break-words text-sm">{recording.file.name} · {recording.duration.toFixed(1)} s</p>{result ? <CommentTimeline label={label} duration={recording.duration} markers={timelineMarkers(result, kind, recording.start, recording.end)} time={times[kind]} shown={shown} onSeek={(time) => seekTo(kind, time)}><Waveform samples={recording.samples} /></CommentTimeline> : <Waveform samples={recording.samples} />}<audio ref={audioRef} aria-label={`${label} playback`} className="w-full" src={recording.url} controls preload="metadata" onPlay={() => { const other = kind === "baseline" ? performanceAudio : baselineAudio; other.current?.pause(); if (seeking.current) { seeking.current = false; return; } if (audioRef.current) audioRef.current.currentTime = recording.start; }} onTimeUpdate={() => { const audio = audioRef.current; if (!audio) return; setTimes((old) => ({ ...old, [kind]: audio.currentTime })); if (audio.currentTime >= recording.end) audio.pause(); }} onSeeked={() => { const audio = audioRef.current; if (audio) setTimes((old) => ({ ...old, [kind]: audio.currentTime })); }} />
          <div className="mt-4 grid grid-cols-2 gap-3">{(["start", "end"] as const).map((boundary) => <label key={boundary} className="text-xs text-muted-foreground">{boundary === "start" ? "Start" : "End"} (seconds)<Input aria-label={`${label} ${boundary}`} type="number" min={0} max={recording.duration} step={0.1} value={Number(recording[boundary].toFixed(2))} disabled={!!busy} onChange={(e) => { update({ ...recording, [boundary]: Number(e.target.value) }); resetResult(); }} /></label>)}</div>
        </> : <div className="flex h-40 items-center justify-center text-muted-foreground"><AudioLines className="h-10 w-10" aria-hidden /></div>}
      </div>;
    })}</div>
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3"><Button onClick={compare} disabled={!baseline || !performance || !!busy} className="w-full sm:w-auto"><AudioLines className="h-4 w-4" />Compare baseline vs my performance</Button>{result && <Button variant="outline" disabled={!!busy || saved} onClick={save}><Save className="h-4 w-4" />{saved ? "Saved privately" : "Save comparison"}</Button>}{busy && <p role="status" className="text-sm text-muted-foreground">{busy}</p>}</div>
      {!baseline && !performance ? <p className="text-sm text-muted-foreground">Upload the baseline and your performance to compare them.</p> : !baseline ? <p className="text-sm text-muted-foreground">Upload the baseline recording to compare.</p> : !performance ? <p className="text-sm text-muted-foreground">Upload your performance to compare.</p> : null}
    </div>
    {busy && cancellation.current && <Button variant="outline" onClick={() => { cancellation.current?.abort(); cancellation.current = null; generation.current++; setBusy(""); }}><Square className="h-4 w-4" />Cancel analysis</Button>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {result && <ComparisonFeedback result={result} onPlay={playFrom} />}
    <section><h2 className="font-display text-2xl">Saved comparisons</h2>{history.isLoading ? <p role="status" className="mt-3 text-muted-foreground">Loading comparisons…</p> : history.error ? <Button variant="outline" onClick={() => history.refetch()}><RotateCcw className="h-4 w-4" />Retry saved comparisons</Button> : history.data?.length ? <ul className="mt-3 divide-y">{history.data.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0 flex-1"><p className="break-words text-sm">{row.performance_name}</p><p className="break-words text-xs text-muted-foreground">Against {row.baseline_name} · {new Date(row.created_at).toLocaleDateString()}</p></div><div className="flex gap-2"><Button variant="outline" disabled={!!busy} onClick={() => reopen(row)}><FolderOpen className="h-4 w-4" />Open</Button><Button variant="ghost" size="icon" aria-label={`Delete ${row.performance_name}`} title="Delete comparison" disabled={!!busy} onClick={() => remove(row)}><Trash2 className="h-4 w-4" /></Button></div></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No saved audio comparisons yet.</p>}</section>
  </section>;
}