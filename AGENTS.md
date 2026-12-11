<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# Rules
- Signed-in pages live under `src/routes/_authenticated/` and render inside `AppShell` (nav + onboarding redirect) — one place for the app chrome.
- AI calls live in `src/lib/ai/*.server.ts`, invoked from `*.functions.ts` server functions with `requireSupabaseAuth` — keeps keys and prompts server-side.
- Curriculum output is validated server-side so every `pieceId` exists in `pieces` — the AI must never invent repertoire.
- Sheet music (OpenSheetMusicDisplay) and audio (Tone.js) are dynamically imported in effects/handlers — both are browser-only.
- Score following happens inside the sheet pane, never by scrolling the page: audio-clock Draw callbacks and OSMD graphical measure bounds move the pane to the active line (`src/lib/score-stage.ts`); manual gestures on the pane suspend following without reacting to programmatic scrolls.
- Both players use `ScoreStage`: controls above vertically resizable score/roll panes, initially equal, so neither overlaps. `FallingNotes` fills its container. Use the shared resizable controls with v4 orientation attributes.
- Resolve automation-events to its native ES module — its legacy browser bundle breaks audio initialization when shared dependencies are bundled.
- Pieces without a MusicXML file fall back to a generated demo excerpt (`src/lib/music.ts`) so the player always works.
- MusicXML playback aligns all parts on shared bar boundaries, sustains ties, and clips notes to practice ranges — uploaded scores must preserve their musical timing.
- Uploaded scores use authenticated server validation, private owner-scoped storage, and `user_pieces`; never place uploads into the shared catalog.
- Learning exercises use curated browser-safe data and persist user-owned progress; audio is initiated by user gestures.
- Performance scoring methods are selectable (`src/lib/scoring-methods.ts`): Classic scores MIDI/on-screen input; Basic Pitch transcribes microphone audio. Every method scores the fixed exercise only, not arbitrary repertoire; this keeps feedback based on captured notes.
- Performance inputs are matched to beat slots, leaving skipped slots missed; save timing and note counts with the exercise so history retains the measured result.
- Learning writes use unique user/topic completion or stable attempt IDs for retries so repeated requests cannot double-count progress.
- Audio-file comparisons use normalized FFT pitch-class features and dynamic time warping in browser handlers; then Basic Pitch transcribes both excerpts (≤2 min) for note matching through the DTW alignment; note feedback is labelled transcription-based with a confidence score, and the chroma-only result remains the fallback.
- Comparison recordings and results are private owner-scoped data; save stable attempt IDs and owner-prefixed storage paths so retries cannot create duplicate history.
- Score playback has one engine, `src/hooks/use-playback.ts`, shared by the catalog piece player and the uploaded-score player; do not copy it into a screen. Tone is loaded inside the Play click and every node it creates is disposed on stop, unmount and score change.
- Playback instruments come from the registry in `src/lib/instruments.ts` (Tone.js built-in synths, nothing downloaded). Add a voice there, not in a screen; a changed choice applies on the next Play and is remembered on the device.
- Uploading a score starts from the Library page (`UploadScoreForm` in a dialog). `/upload` only redirects to `/library`; uploads stay private and owner-scoped.
- Level ratings are computed and stored only by server functions (`src/lib/rating.functions.ts`, `src/lib/level.server.ts`) using the service role; the browser sends evidence, never a rating. `player_ratings`, `rating_events`, `user_skills` and `user_skill_events` are read-only for signed-in users.
- Every piece of rating or skill evidence has a stable key (`rating_events` and `user_skill_events` are unique per user and key) so retries cannot double-count; insert the event first and undo it if the dependent write fails.
- Songs a player says they can play are unverified claims: they carry low weight, cannot lift the rating far above the onboarding or scored level, and never enter the shared `pieces` catalog. Uploads and their skill tags stay owner-scoped.
- Piece and technique recommendations are deterministic; AI may only reword, never add/remove/reorder. Detection and curated, key-aware exercises are pure/tested; upload derivations stay private.
- Skill tags come only from the `skills` taxonomy table; never create skills from model output or user text. Tags are written by migration or reviewed scripts, not at runtime.
- Visitors without an account get an automatic guest session in the `_authenticated` gate — keeps every owner-scoped table and server check working without forced sign-in.
- Saved audio comparison results are versioned jsonb: version 3 (current) adds a category and reason to every finding; version 2 has the pitch/tempo/dynamics cards and coaching without categories; version 1 has neither (`src/lib/comparison-feedback.ts`). Older rows must still open, show what they have, and never get invented categories or details.
- The falling-notes view is split three ways: geometry and rules in `src/lib/piano-roll.ts` and `src/lib/play-along.ts` (pure, tested), drawing in `src/lib/piano-roll-draw.ts` (a function of a canvas context and a frame, no React or timers), and `src/components/FallingNotes.tsx` (owns only the canvas and the animation loop). It draws imperatively with no React state per frame, runs its loop only while playing and the tab is visible, and keeps its window and effect keys stable (a new `Set` each render must not restart the loop).
- Play along is built into the shared playback engine, not a second one: `PlayOptions.audible` chooses which hand(s) the app plays and `countInBars` adds a count-in. With no count-in the schedule must stay identical to Watch mode, and tempo behaviour does not change. The player's hand is drawn bright, the backing hand small and dim; hand colour is never the only cue (rounded square vs hexagon).
- "Wait for me" is the third play-along mode and has no clock: the music advances only when the player holds exactly the notes of the current step. Matching and the step list are pure (`src/lib/follow-along.ts`, tested), `use-follow-along.ts` only wraps its reducer, `use-midi-input.ts` only turns Web MIDI into note events (requested from a click), and `WaitForMeStage` draws it. It never schedules Tone events and never uses `usePlayback`; it is chosen per visit (Library "Play along" or the mode switch) and never saved, so "Open player" always gives the Watch player (`settingsToStore`); keys held over from the previous step are ignored for the next (legato), and a repeated chord needs a release and a new press. Sound from a MIDI keyboard goes through `use-live-sound.ts` using a voice from the instrument registry (`triggerAttack`/`triggerRelease` hold a note until released); it is off by switch for keyboards with their own speakers, and on-screen keys always sound.
- Chord symbols and finger numbers are shown only when the MusicXML contains them (`parseNotes` reads `harmony` and `fingering`); never infer fingerings. Chord labels go through `src/lib/chord-label.ts`, not raw MusicXML kind names.
- Findings in an audio comparison carry a category: "mistake", "style" or "uncertain" (`src/lib/finding-categories.ts`, named thresholds, no React). A recording is not the truth, so stylistic differences are never presented as mistakes, and when in doubt the category is "uncertain", never "mistake". Dynamics findings are never mistakes. Coaching advice comes only from mistakes; with none, say so and offer at most one optional suggestion.
- Boundary comparisons on times and ratios allow for floating-point noise (a small epsilon), and test fixtures pick notes by integer beat number, never by comparing floating-point times as strings.

- Coaching comments on the waveforms are derived from the saved findings by `src/lib/comment-timeline.ts` and drawn by `CommentTimeline`; they add no data and are never stored separately. Marker times are offsets from the analysed start, so add the recording's `start` to place them.
- The Library page is three collapsible sections (All pieces first, then Recommended, then Your scores); open/closed is remembered per device (`src/lib/library-sections.ts`), and "More like this" always reopens Recommended. Each uploaded score has a "What you'll learn" panel built in the browser from `detectTechniques` (`src/lib/score-learning.ts`): it downloads and analyses the score only when opened, names only skills from the taxonomy table, and never writes skill tags.
