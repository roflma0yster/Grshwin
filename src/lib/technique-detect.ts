// Technique detection from a parsed score. Pure: no React, no DOM, no timers.
// Every detection is backed by the bars where it was found, and every rule reads only what the score contains.
import type { KeyMark, Marking, PlayNote } from "@/lib/music";
import { pitchToMidi } from "@/lib/piano-roll";

export type ParsedForDetection = { notes: readonly PlayNote[]; measureStarts: readonly number[]; chords: readonly { beat: number; label: string }[]; keys: readonly KeyMark[]; markings: readonly Marking[] };
export type Mode = "major" | "minor";
export type KeySection = { fromBar: number; toBar: number; fifths: number; mode: Mode; name: string };
export type Strength = 1 | 2 | 3;
export type Detection = { skillId: string; bars: number[]; strength: Strength; evidence: string };
export type DetectionResult = { keys: KeySection[]; detections: Detection[] };

export const EPSILON = 1e-6;
export const SCALE_MIN_NOTES = 4;
export const STEP_MAX_SEMITONES = 2;
export const ARPEGGIO_MIN_NOTES = 3;
export const ARPEGGIO_MIN_INTERVAL = 3;
export const LEAP_MIN_SEMITONES = 12;
export const INVERSION_MIN_NOTES = 3;
export const INDEPENDENCE_MIN_DIFFERENT_ONSETS = 2;
export const INDEPENDENCE_MAX_SHARED_RATIO = 0.5;
export const CROSS_MIN_TRIPLETS = 3;
export const CROSS_MIN_DUPLETS = 2;
export const POSITION_SPAN_SEMITONES = 7; // five white keys, thumb to little finger
export const ACCIDENTAL_MIN_NOTES = 2;
/** Strength from the number of bars that use a technique. */
export const STRENGTH_BARS = { two: 3, three: 8 } as const;

const MAJOR_NAMES = ["Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"];
const MINOR_NAMES = ["Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#"];
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const mod12 = (n: number) => ((n % 12) + 12) % 12;
export function keyName(fifths: number, mode: Mode): string {
  const i = Math.max(-7, Math.min(7, Math.round(fifths))) + 7;
  return `${(mode === "major" ? MAJOR_NAMES : MINOR_NAMES)[i]} ${mode}`;
}
/** Pitch class of the tonic. */
export function tonicPc(fifths: number, mode: Mode): number { return mod12(fifths * 7 + (mode === "minor" ? 9 : 0)); }
/** Pitch classes that belong to the key: the key-signature notes, plus the raised 7th in minor. */
export function scalePcs(fifths: number, mode: Mode): Set<number> {
  const major = tonicPc(fifths, "major");
  const set = new Set(MAJOR_STEPS.map((s) => mod12(major + s)));
  if (mode === "minor") set.add(mod12(tonicPc(fifths, "minor") + 11));
  return set;
}
function keySigPcs(fifths: number): Set<number> { return scalePcs(fifths, "major"); }

/** "5–8, 13–16" from sorted bar numbers. */
export function formatBars(bars: readonly number[]): string {
  const sorted = [...new Set(bars)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i]!; let end = start;
    while (sorted[i + 1] === end + 1) { end++; i++; }
    out.push(start === end ? `${start}` : `${start}–${end}`);
  }
  return out.join(", ");
}
/** The first run of consecutive bars, for the loop button. */
export function firstBarRange(bars: readonly number[]): { from: number; to: number } | null {
  const sorted = [...new Set(bars)].sort((a, b) => a - b);
  if (!sorted.length) return null;
  let to = sorted[0]!;
  while (sorted.includes(to + 1)) to++;
  return { from: sorted[0]!, to };
}
export function strengthFor(barCount: number): Strength {
  return barCount >= STRENGTH_BARS.three ? 3 : barCount >= STRENGTH_BARS.two ? 2 : 1;
}

type N = { midi: number; pc: number; start: number; duration: number; staff: number; bar: number; tuplet: boolean; tupletActual?: number; tupletNormal?: number };
const bar = (n: { measure: number }) => n.measure + 1;

/** Key sections: one per key signature; the mode comes from the file, otherwise from the notes. */
export function detectKeys(parsed: ParsedForDetection, notes: readonly N[] = toN(parsed.notes)): KeySection[] {
  const total = Math.max(1, parsed.measureStarts.length - 1);
  const marks = parsed.keys.length ? [...parsed.keys] : [{ measure: 0, fifths: 0 } as KeyMark];
  if (marks[0]!.measure > 0) marks.unshift({ ...marks[0]!, measure: 0 });
  return marks.map((m, i) => {
    const fromBar = m.measure + 1;
    const toBar = (marks[i + 1]?.measure ?? total);
    let mode: Mode = m.mode ?? "major";
    if (!m.mode) {
      const section = notes.filter((n) => n.bar >= fromBar && n.bar <= toBar);
      const weight = (pc: number) => section.filter((n) => n.pc === pc).reduce((s, n) => s + n.duration, 0);
      const majorT = tonicPc(m.fifths, "major"); const minorT = tonicPc(m.fifths, "minor");
      const leading = mod12(minorT + 11);
      const minorScore = weight(minorT) + weight(leading);
      const lastBass = [...section].sort((a, b) => b.start - a.start || a.midi - b.midi)[0];
      const majorScore = weight(majorT) + weight(mod12(majorT + 7)) * 0.5;
      if (minorScore > majorScore || (lastBass && lastBass.pc === minorT && weight(leading) > 0)) mode = "minor";
    }
    return { fromBar, toBar: Math.max(fromBar, toBar), fifths: m.fifths, mode, name: keyName(m.fifths, mode) };
  });
}
export function keyAt(keys: readonly KeySection[], barNumber: number): KeySection | undefined {
  return keys.find((k) => barNumber >= k.fromBar && barNumber <= k.toBar) ?? keys[0];
}

function toN(notes: readonly PlayNote[]): N[] {
  return notes.flatMap((n) => {
    const midi = pitchToMidi(n.pitch);
    return midi === null ? [] : [{ midi, pc: mod12(midi), start: n.start, duration: n.duration, staff: n.staff === 2 ? 2 : 1, bar: bar(n), tuplet: !!n.tuplet, ...(n.tupletActual ? { tupletActual: n.tupletActual } : {}), ...(n.tupletNormal ? { tupletNormal: n.tupletNormal } : {}) }];
  }).sort((a, b) => a.start - b.start || a.midi - b.midi);
}
/** Onsets per hand: notes that start together. */
function onsets(notes: readonly N[], staff: number): N[][] {
  const out: N[][] = [];
  for (const n of notes) {
    if (n.staff !== staff) continue;
    const last = out.at(-1);
    if (last && Math.abs(last[0]!.start - n.start) < EPSILON) last.push(n); else out.push([n]);
  }
  return out;
}
/** Runs of consecutive single notes in one hand that satisfy a pairwise test, at least `min` long. */
function runs(line: N[][], min: number, ok: (run: N[], next: N) => boolean): N[][] {
  const found: N[][] = []; let run: N[] = [];
  const flush = () => { if (run.length >= min) found.push(run); run = []; };
  for (const group of line) {
    if (group.length !== 1) { flush(); continue; }
    const n = group[0]!;
    if (run.length && !ok(run, n)) { flush(); }
    run.push(n);
  }
  flush();
  return found;
}
const TRIADS = [[0, 4, 7], [0, 3, 7], [0, 3, 6], [0, 4, 8]];
/** The root of the triad these pitch classes belong to, or null. */
export function triadRoot(pcs: readonly number[]): number | null {
  const set = [...new Set(pcs)];
  if (set.length < 3) return null;
  for (let root = 0; root < 12; root++) for (const t of TRIADS) {
    const tones = t.map((x) => mod12(root + x));
    if (set.every((pc) => tones.includes(pc)) && set.includes(root)) return root;
  }
  return null;
}

const LABELS: Record<string, string> = {
  "scale-passages": "scale runs", "arpeggios-broken-chords": "broken chords", "hand-independence": "different rhythms in each hand",
  "hand-leaps": "leaps of an octave or more", "chord-inversions": "inverted chords", "cadences-key-harmony": "cadences",
  "dotted-rhythms": "dotted rhythms", syncopation: "syncopation", "cross-rhythms": "triplets against duplets",
  ornaments: "ornaments", "staccato-touch": "staccato", "legato-touch": "slurred legato", "dynamics-shaping": "dynamic markings",
  pedalling: "pedal markings", "accidentals-reading": "accidentals outside the key", "position-shifts": "hand position shifts",
};
export function techniqueLabel(skillId: string): string { return LABELS[skillId] ?? skillId; }

const isPow2 = (x: number) => { const l = Math.log2(x); return Math.abs(l - Math.round(l)) < EPSILON; };

export function detectTechniques(parsed: ParsedForDetection): DetectionResult {
  const notes = toN(parsed.notes);
  const keys = detectKeys(parsed, notes);
  const found = new Map<string, Set<number>>();
  const add = (skill: string, bars: Iterable<number>) => { const s = found.get(skill) ?? new Set(); for (const b of bars) s.add(b); found.set(skill, s); };
  const inKey = (n: N) => { const k = keyAt(keys, n.bar); return k ? scalePcs(k.fifths, k.mode).has(n.pc) : true; };

  for (const staff of [1, 2]) {
    const line = onsets(notes, staff);
    // scale runs: stepwise, one direction, inside the key
    for (const r of runs(line, SCALE_MIN_NOTES, (run, next) => {
      const prev = run.at(-1)!; const d = next.midi - prev.midi;
      if (d === 0 || Math.abs(d) > STEP_MAX_SEMITONES || !inKey(next) || !inKey(run[0]!)) return false;
      if (run.length >= 2) { const d0 = run[1]!.midi - run[0]!.midi; if (Math.sign(d0) !== Math.sign(d)) return false; }
      return true;
    })) add("scale-passages", r.map((n) => n.bar));
    // broken chords: skips between notes of one triad
    for (const r of runs(line, ARPEGGIO_MIN_NOTES, (run, next) => {
      const d = Math.abs(next.midi - run.at(-1)!.midi);
      if (d < ARPEGGIO_MIN_INTERVAL) return false;
      const pcs = [...run, next].map((n) => n.pc); const distinct = new Set(pcs);
      if (distinct.size < 3) return distinct.size <= 2 && TRIADS.some((t) => [...distinct].every((pc) => [...Array(12).keys()].some((root) => t.map((x) => mod12(root + x)).includes(pc) && [...distinct].every((q) => t.map((x) => mod12(root + x)).includes(q)))));
      return triadRoot(pcs) !== null;
    })) if (triadRoot(r.map((n) => n.pc)) !== null) add("arpeggios-broken-chords", r.map((n) => n.bar));
    // leaps and position shifts, on the outer voice of each hand
    const outer = line.map((g) => (staff === 1 ? g.at(-1)! : g[0]!));
    let window: number[] = [];
    for (let i = 0; i < outer.length; i++) {
      const n = outer[i]!;
      const prev = outer[i - 1];
      if (prev && Math.abs(n.midi - prev.midi) >= LEAP_MIN_SEMITONES) add("hand-leaps", [n.bar]);
      const next = [...window, n.midi];
      if (window.length && Math.max(...next) - Math.min(...next) > POSITION_SPAN_SEMITONES) { add("position-shifts", [n.bar]); window = [n.midi]; }
      else window = next;
    }
  }
  // inverted chords: three or more notes sounding together, lowest note not the root
  const all: N[][] = [];
  for (const n of notes) { const last = all.at(-1); if (last && Math.abs(last[0]!.start - n.start) < EPSILON) last.push(n); else all.push([n]); }
  for (const g of all) {
    if (g.length < INVERSION_MIN_NOTES) continue;
    const root = triadRoot(g.map((n) => n.pc));
    const lowest = g.reduce((a, b) => (b.midi < a.midi ? b : a));
    if (root !== null && lowest.pc !== root) add("chord-inversions", [lowest.bar]);
  }
  // hand independence: bars where the hands' onset patterns clearly differ
  const barCount = Math.max(0, parsed.measureStarts.length - 1);
  for (let b = 1; b <= barCount; b++) {
    const pattern = (staff: number) => new Set(notes.filter((n) => n.bar === b && n.staff === staff).map((n) => Math.round(n.start * 1000)));
    const r = pattern(1); const l = pattern(2);
    if (!r.size || !l.size) continue;
    const shared = [...r].filter((x) => l.has(x)).length;
    const union = new Set([...r, ...l]).size;
    if (union - shared >= INDEPENDENCE_MIN_DIFFERENT_ONSETS && shared / union < INDEPENDENCE_MAX_SHARED_RATIO) add("hand-independence", [b]);
  }
  // rhythms
  for (const n of notes) {
    const barStart = parsed.measureStarts[n.bar - 1] ?? 0;
    const offset = n.start - barStart;
    if (!n.tuplet && n.duration > EPSILON && isPow2(n.duration / 1.5)) add("dotted-rhythms", [n.bar]);
    const frac = offset - Math.floor(offset + EPSILON);
    if (!n.tuplet && frac > EPSILON && n.start + n.duration > Math.ceil(n.start - EPSILON) + EPSILON) {
      // a note that starts between beats and is still sounding on the next beat
      const nextBeat = Math.floor(offset + EPSILON) + 1 + barStart;
      if (n.start + n.duration > nextBeat + EPSILON) add("syncopation", [n.bar]);
    }
  }
  const evenlySpaced = (line: N[]) => {
    const starts = line.map((n) => n.start);
    const spacing = starts.length > 1 ? starts[1]! - starts[0]! : 0;
    return spacing > EPSILON && starts.every((start, i) => i === 0 || Math.abs(start - starts[i - 1]! - spacing) < EPSILON);
  };
  const soundingSpan = (line: N[]) => line.at(-1)!.start + line.at(-1)!.duration - line[0]!.start;
  for (let b = 1; b <= barCount; b++) {
    for (const staff of [1, 2]) {
      const triplets = notes.filter((n) => n.bar === b && n.staff === staff && n.tuplet &&
        (n.tupletActual === undefined || (n.tupletActual === 3 && n.tupletNormal === 2)));
      const duplets = notes.filter((n) => n.bar === b && n.staff !== staff && !n.tuplet);
      if (triplets.length >= CROSS_MIN_TRIPLETS && duplets.length >= CROSS_MIN_DUPLETS &&
        evenlySpaced(triplets) && evenlySpaced(duplets) &&
        Math.abs(soundingSpan(triplets) - soundingSpan(duplets)) < EPSILON) add("cross-rhythms", [b]);
    }
  }
  // accidentals not in the key signature
  const accidentalBars: number[] = [];
  for (const n of notes) { const k = keyAt(keys, n.bar); if (k && !keySigPcs(k.fifths).has(n.pc)) accidentalBars.push(n.bar); }
  if (accidentalBars.length >= ACCIDENTAL_MIN_NOTES) add("accidentals-reading", accidentalBars);
  // cadences: only from chord symbols written in the file
  const roots = parsed.chords.map((c) => {
    const m = /^([A-G])([#♯b♭]*)/.exec(c.label);
    if (!m) return null;
    const alter = [...(m[2] ?? "")].reduce((s, ch) => s + (ch === "#" || ch === "♯" ? 1 : -1), 0);
    const barIndex = parsed.measureStarts.findIndex((s, i) => c.beat + EPSILON >= s && c.beat + EPSILON < (parsed.measureStarts[i + 1] ?? Infinity));
    return { pc: mod12(LETTER_PC[m[1]!]! + alter), bar: Math.max(1, barIndex + 1) };
  });
  for (let i = 1; i < roots.length; i++) {
    const a = roots[i - 1]; const b = roots[i];
    if (!a || !b) continue;
    const k = keyAt(keys, b.bar); if (!k) continue;
    const tonic = tonicPc(k.fifths, k.mode);
    if (b.pc === tonic && (a.pc === mod12(tonic + 7) || a.pc === mod12(tonic + 5))) add("cadences-key-harmony", [a.bar, b.bar]);
  }
  // markings: only what the file contains
  const markSkill: Record<Marking["kind"], string> = { ornament: "ornaments", staccato: "staccato-touch", slur: "legato-touch", dynamics: "dynamics-shaping", pedal: "pedalling" };
  for (const m of parsed.markings) add(markSkill[m.kind], [m.measure + 1]);

  const detections: Detection[] = [];
  for (const [skillId, set] of found) {
    const bars = [...set].sort((a, b) => a - b);
    if (!bars.length) continue;
    detections.push({ skillId, bars, strength: strengthFor(bars.length), evidence: `${techniqueLabel(skillId)} in bar${bars.length > 1 ? "s" : ""} ${formatBars(bars)}` });
  }
  const order = Object.keys(LABELS);
  detections.sort((a, b) => order.indexOf(a.skillId) - order.indexOf(b.skillId));
  return { keys, detections };
}
