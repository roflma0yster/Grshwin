import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, ArrowRight, Ear } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { CHORDS, INTERVALS, RHYTHMS, performanceAccuracy } from "@/lib/learning";
import { soundSequence } from "@/lib/audio";
import { PROGRESSIONS, chordNames, progressionNotes, voiceProgression } from "@/lib/progressions";
import { ProgressionNotes } from "@/components/ProgressionNotes";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/_authenticated/ear-training")({
  head: () => pageHead("Ear training — Grshwin", "Practice recognising musical intervals, chords and rhythms by ear."),
  component: EarTraining,
});

type Mode = "Intervals" | "Chords" | "Progressions" | "Rhythm";
function EarTraining() {
  const qc = useQueryClient();
  const [mode, setMode] = useState<Mode>("Intervals");
  const [target, setTarget] = useState<number | null>(null);
  const [root, setRoot] = useState(60);
  const [answer, setAnswer] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [activeChord, setActiveChord] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  const attemptId = useRef<string | null>(null);
  const { data: history = [], isLoading, error, refetch } = useQuery({ queryKey: ["ear-progress"], queryFn: async () => {
    const { data, error } = await supabase.from("ear_training_progress").select("*");
    if (error) throw error; return data;
  } });
  const options = mode === "Intervals" ? INTERVALS : mode === "Chords" ? CHORDS : mode === "Progressions" ? PROGRESSIONS : RHYTHMS;
  const rows = history.filter((h) => h.exercise === mode);
  const attempts = rows.reduce((sum, h) => sum + h.attempts, 0);
  const correct = rows.reduce((sum, h) => sum + h.correct, 0);
  async function listen(fresh = false) {
    const index = fresh || target === null ? Math.floor(Math.random() * options.length) : target;
    const base = fresh || target === null ? (mode === "Progressions" ? 48 + Math.floor(Math.random() * 8) : 57 + Math.floor(Math.random() * 8)) : root;
    if (fresh || target === null) { attemptId.current = crypto.randomUUID(); clearTimers(); setTarget(index); setRoot(base); setAnswer(null); setSaveFailed(false); }
    setPlaying(true);
    try {
      const interval = INTERVALS[index]; const chord = CHORDS[index]; const rhythm = RHYTHMS[index]; const progression = PROGRESSIONS[index];
      if (mode === "Intervals" && interval) await soundSequence([{ midi: base, at: 0 }, { midi: base + interval.semitones, at: 0.6 }]);
      if (mode === "Chords" && chord) await soundSequence(chord.offsets.map((n) => ({ midi: base + n, at: 0, duration: 1 })));
      if (mode === "Progressions" && progression) await soundSequence(progressionNotes(progression, base));
      if (mode === "Rhythm" && rhythm) await soundSequence(rhythm.beats.map((b) => ({ midi: 76, at: b * 0.6, duration: 0.08 })));
    } catch { toast.error("Audio could not start. Press Listen to try again."); }
    finally { setPlaying(false); }
  }
  function clearTimers() { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; setActiveChord(null); }
  useEffect(() => clearTimers, []);
  async function playChords(from: number | null) {
    const progression = target === null ? undefined : PROGRESSIONS[target];
    if (!progression || playing) return;
    clearTimers(); setPlaying(true);
    const spacing = 1.2;
    try {
      const voiced = voiceProgression(progression, root);
      const chords = from === null ? voiced : [voiced[from] ?? []];
      const notes = chords.flatMap((c, i) => c.map((midi) => ({ midi, at: i * spacing, duration: spacing * 0.95 })));
      chords.forEach((_, i) => { timers.current.push(window.setTimeout(() => setActiveChord((from ?? 0) + i), i * spacing * 1000 + 50)); });
      await soundSequence(notes);
    } catch { toast.error("Audio could not start. Press Play to try again."); }
    finally { clearTimers(); setPlaying(false); }
  }
  async function choose(index: number) {
    if (answer !== null || target === null) return;
    setAnswer(index); await saveAnswer(index);
  }
  async function saveAnswer(index: number) {
    if (target === null || !attemptId.current || saving) return;
    setSaving(true); setSaveFailed(false);
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("Sign in again");
      const { error } = await supabase.from("ear_training_progress").upsert({ id: attemptId.current, user_id: data.user.id, exercise: mode, attempts: 1, correct: index === target ? 1 : 0 }, { onConflict: "id", ignoreDuplicates: true });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["ear-progress"] });
    } catch { setSaveFailed(true); toast.error("Your answer wasn't saved. You can retry saving it."); }
    finally { setSaving(false); }
  }
  return <>
    <PageHeader title="Ear training" subtitle="Listen closely. Trust your ear." />
    <div className="mb-8 flex flex-wrap gap-2">{(["Intervals", "Chords", "Progressions", "Rhythm"] as Mode[]).map((m) => <Button key={m} variant={mode === m ? "secondary" : "ghost"} disabled={playing || saving || saveFailed} onClick={() => { clearTimers(); setMode(m); setTarget(null); setAnswer(null); }}>{m}</Button>)}</div>
    <div className="flex items-center gap-3 border-b pb-6"><Ear className="h-6 w-6 text-primary" /><p className="text-sm text-muted-foreground">{isLoading ? "Loading results…" : error ? "Saved results unavailable" : attempts ? `${correct} correct / ${attempts} attempts · ${performanceAccuracy(correct, attempts)}%` : "No attempts yet"}</p>{error && <Button variant="ghost" onClick={() => refetch()}><RotateCcw className="h-4 w-4" />Retry</Button>}</div>
    <section className="mx-auto max-w-xl py-10 text-center">
      <h2 className="font-display text-3xl">{mode === "Intervals" ? "What interval do you hear?" : mode === "Chords" ? "What chord do you hear?" : mode === "Progressions" ? "What chord progression do you hear?" : "Which rhythm do you hear?"}</h2>
      <Button size="lg" className="my-8" onClick={() => listen()} disabled={playing || saving}>{target === null ? <Play className="h-5 w-5" /> : <RotateCcw className="h-5 w-5" />}{playing ? "Playing…" : target === null ? "Listen" : "Listen again"}</Button>
      <div className="grid gap-3 sm:grid-cols-2">{options.map((o, i) => <Button key={o.label} variant={answer === i ? "secondary" : "outline"} className="h-12 text-base" onClick={() => choose(i)} disabled={target === null || playing || answer !== null}>{o.label}</Button>)}</div>
      {answer !== null && <div className="mt-6"><p role="status" className="font-semibold">{answer === target ? "Correct — well heard!" : `The answer was ${options[target ?? 0]?.label}.`}</p>{mode === "Progressions" && target !== null && PROGRESSIONS[target] && <p className="mt-1 text-sm text-muted-foreground">In this key: {chordNames(PROGRESSIONS[target], root).join(" – ")}</p>}{mode === "Progressions" && target !== null && PROGRESSIONS[target] && <ProgressionNotes progression={PROGRESSIONS[target]} tonic={root} activeIndex={activeChord} disabled={playing} onPlayChord={(i) => playChords(i)} onPlayAll={() => playChords(null)} />}{saveFailed && <div className="mt-3"><p role="alert" className="text-sm text-destructive">This result has not been saved.</p><Button variant="outline" className="mt-2" disabled={saving} onClick={() => saveAnswer(answer)}><RotateCcw className="h-4 w-4" />Retry saving</Button></div>}<Button variant="ghost" className="mt-4" disabled={playing || saving || saveFailed} onClick={() => listen(true)}>Next exercise<ArrowRight className="h-4 w-4" /></Button></div>}
    </section>
  </>;
}
