# Grshwin Developer Guide (Plain-Language Edition)

This guide is for anyone who wants to keep building Grshwin, including people
who are new to programming. You do not need to understand every word. Start at
the top and stop when you have what you need.

> Words in **bold** are explained in the [Glossary](#12-glossary) at the end.

---

## 1. What is Grshwin?

Grshwin is a **web app that helps people learn piano**. It was built for an AI
Essentials course. People can:

- Browse a **library** of pieces and play them back with sheet music on screen.
- Watch **falling notes** (like a video game) and **play along**.
- **Upload their own sheet music** (as a MusicXML file or a PDF). The upload
  stays private to that person.
- **Practice and get scored.** The app listens through the microphone or a MIDI
  keyboard and checks the notes.
- **Compare a recording** of their playing with another recording and get
  coaching comments.
- Do **music theory** and **ear-training** quizzes.
- Get a **weekly practice plan** written by AI.
- See a **level** (Beginner up to Advanced) that changes as they practice.

The goal the project is built around (from `.lovable/north-star/north-star.md`):

> Piano learners practise steadily and get better at playing their pieces.
> The number to watch is **practice days completed each week**.

---

## 2. The big picture: how the pieces fit together

Think of Grshwin as a restaurant:

| Restaurant | Grshwin | Where it lives |
| --- | --- | --- |
| The dining room (what guests see) | The **website** the learner uses | `src/routes` and `src/components` |
| The kitchen (rules and recipes) | **Logic**: scoring, levels, recommendations | `src/lib` |
| The pantry (stored ingredients) | The **database** and file storage, run by **Supabase** | `drizzle/` and `supabase/` |
| A specialist supplier | The **PDF-to-music reader** (a small separate program) | `omr-service/` |
| A consultant you phone | The **AI service** that writes practice plans | `src/lib/ai/` |

Here is a typical trip through the app:

1. A visitor opens the site. They are quietly given a **guest account** so
   everything works without signing up.
2. They pick a piece from the library. The page loads sheet music and plays it.
3. They practice. The app compares what they played with the expected notes.
4. The result is saved in the database. The app updates their level.
5. Next time they visit, the app suggests pieces and exercises that fit.

---

## 3. A map of the folders

```
grshwin/
├── README.md                  Short project description
├── DEVELOPER_GUIDE.md         This file
├── AGENTS.md                  The project's "house rules" (read this!)
├── roadmap.md                 Checklist of finished and unfinished features
├── package.json               List of tools the project uses + handy commands
├── src/                       ALL the app's code
│   ├── routes/                One file per page of the website
│   ├── components/            Reusable building blocks (buttons, players, ...)
│   │   └── ui/                Generic pieces (dialogs, tabs, ...) - rarely touched
│   ├── lib/                   The "brains": scoring, levels, music logic
│   │   └── ai/                The code that talks to the AI service
│   ├── hooks/                 Shared behaviors (e.g. the playback engine)
│   ├── integrations/          Connections to Supabase and Lovable (mostly auto-made)
│   └── test/                  Automatic checks that the code still works
├── drizzle/                   The database's blueprint and its change history
│   └── migrations/            Numbered files, each one a change to the database
├── supabase/                  Supabase project settings
├── omr-service/               Small Python program that reads PDF sheet music
├── public/                    Files served as-is (icons, the Basic Pitch model)
└── scripts/                   Small helper scripts
```

If you only remember one thing: **pages are in `src/routes`, logic is in
`src/lib`, and the rules are in `AGENTS.md`.**

---

## 4. The tools (and what each one is for)

You do not have to learn all of these. Here is what each does so you know what
you are looking at.

### Building the website
| Tool | Plain-English job |
| --- | --- |
| **TypeScript** | The programming language. It is JavaScript with extra safety checks. |
| **React** | Lets us build the screen out of small reusable pieces. |
| **TanStack Start / Router** | Decides which page shows for which web address, and runs server-side code. |
| **Vite** | Runs the app on your computer while you work and packages it for release. |
| **Tailwind CSS** | The system used for colors, spacing and layout. |
| **shadcn/ui + Radix** | A ready-made kit of buttons, dialogs and menus (`src/components/ui`). |

### Music and sound
| Tool | Plain-English job |
| --- | --- |
| **OpenSheetMusicDisplay** | Draws sheet music on the screen from a MusicXML file. |
| **Tone.js** | Makes the piano sounds in the browser (no sound files to download). |
| **Basic Pitch** (by Spotify) | Listens to audio and works out which notes were played. Its model lives in `public/basic-pitch`. |
| **Dynamic time warping + FFT** | Math used to line up two recordings, even if one is slower. |
| **Audiveris** | Reads a PDF of sheet music and turns it into MusicXML. Runs inside `omr-service`. |

### Data and accounts
| Tool | Plain-English job |
| --- | --- |
| **Supabase** | Our database, file storage and login system, all in one hosted service. |
| **Drizzle** | Keeps track of the database's structure and changes (the "migrations"). |
| **Zod** | Checks that information coming in has the right shape before we trust it. |

### Quality and process
| Tool | Plain-English job |
| --- | --- |
| **Vitest** | Runs the automatic tests (29 test files in `src/test`). |
| **ESLint / Prettier** | Spot mistakes and keep the code neatly formatted. |
| **Bun** (or npm) | Installs the other tools. The project includes a `bun.lock` file. |
| **Lovable** | The online editor/host this project is connected to (see section 9). |

---

## 5. Running the project on your computer

You need **Node.js** (version 22 or newer is a safe choice) and **Bun**
(<https://bun.sh>). Then, in a terminal inside the project folder:

| What you want | Command |
| --- | --- |
| Install everything (first time only) | `bun install` |
| Start the app for development | `bun run dev` |
| Run all automatic tests | `bun run test` |
| Check for code mistakes | `bun run lint` |
| Tidy up code formatting | `bun run format` |
| Build the release version | `bun run build` |
| Re-copy the Basic Pitch model files | `bun run setup:basic-pitch` |

`bun run dev` prints a web address (usually `http://localhost:` followed by a
number). Open it in your browser. Edits you save show up automatically.

> Note: this guide was written by reading the project, not by running it on a
> fresh machine. If a step does not work, check `package.json` (the `scripts`
> section lists the real commands).

### Settings the app needs (the `.env` file and "secrets")

The app needs a few private settings to talk to outside services:

| Setting | What it is for | Where it comes from |
| --- | --- | --- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_ID` (and the same three starting with `VITE_`) | Connects the app to the database | Already in the `.env` file |
| `LOVABLE_API_KEY` | Lets the server call the AI service | Set in Lovable's secrets |
| `OMR_SERVICE_URL`, `OMR_SERVICE_TOKEN` | Address and password of the PDF reader | Set where you host the app |
| `LOVABLE_CRON_SECRET` | Password for scheduled background jobs | Set by Lovable |

**Never write a real password or secret key into a file that gets saved to
GitHub.** The keys in `.env` are the "publishable" kind, which are designed to
be public. Anything called a "secret", "token" or "service role" key must be
kept in the hosting service's secret settings instead.

Without the optional settings, the app mostly still works. PDF upload will say
"PDF conversion is not configured yet" and AI weekly plans will not generate.

---

## 6. What each page does

Pages live in `src/routes/`. The file name decides the web address.

| Address | File | What the learner sees |
| --- | --- | --- |
| `/` | `index.tsx` | Welcome / landing page |
| `/auth` | `auth.tsx` | Sign in or sign up |
| `/onboarding` | `_authenticated/onboarding.tsx` | First-time questions (level, taste, songs they can play) |
| `/dashboard` | `_authenticated/dashboard.tsx` | Home base with progress and suggestions |
| `/library` | `_authenticated/library.tsx` | The piece library, plus the upload button |
| `/piece/:id` | `_authenticated/piece.$id.tsx` | Player for a library piece |
| `/my-piece/:id` | `_authenticated/my-piece.$id.tsx` | Player for the person's own uploaded piece |
| `/scoring` | `_authenticated/scoring.tsx` | Play an exercise and get scored; compare recordings |
| `/level` | `_authenticated/level.tsx` | Level ladder and rating |
| `/curriculum` | `_authenticated/curriculum.tsx` | AI-written weekly practice plan |
| `/theory` | `_authenticated/theory.tsx` | Music theory quiz |
| `/ear-training` | `_authenticated/ear-training.tsx` | Ear-training quiz |
| `/upload` | `_authenticated/upload.tsx` | Just sends people on to `/library` |

"Authenticated" pages are the ones inside the signed-in area. Visitors without
an account are automatically given a guest account when they enter it
(`_authenticated/route.tsx`).

**Do not hand-edit `src/routeTree.gen.ts`.** The tools rewrite it
automatically whenever you add or rename a page.

---

## 7. The "brains": what lives in `src/lib`

Most of the interesting work happens here. Many files are intentionally "pure":
they only do math or logic with no screen involved, which makes them easy to
test.

| Topic | Files | What they do |
| --- | --- | --- |
| **Music basics** | `music.ts`, `chord-label.ts`, `instruments.ts` | Reads notes from MusicXML, makes a demo excerpt if a piece has no file, names chords, lists the available piano/instrument voices |
| **Playback** | `hooks/use-playback.ts`, `play-along.ts` | The single engine that plays any score. Play-along mode is built into it |
| **Falling notes** | `piano-roll.ts`, `piano-roll-draw.ts`, `components/FallingNotes.tsx` | Geometry, drawing, and the animation loop, kept in three separate layers |
| **Following the score** | `score-stage.ts`, `score-following.ts` | Keeps the sheet music scrolled to the right line while playing |
| **Scoring a performance** | `performance-scoring.ts`, `scoring-methods.ts`, `transcription.ts`, `mic-recorder.ts` | Matches played notes to expected notes. Two methods: "Classic" (MIDI / on-screen) and "Basic Pitch" (microphone) |
| **Comparing recordings** | `audio-comparison.ts`, `note-comparison.ts`, `comparison-feedback.ts`, `finding-categories.ts`, `comment-timeline.ts` | Lines up two recordings, finds differences, labels each "mistake", "style" or "uncertain", and builds coaching comments |
| **Level rating** | `rating.ts`, `rating.functions.ts`, `level.server.ts`, `level-exercises.ts` | A chess-style rating (0 to 2400) mapped to Beginner...Advanced. Only the server can change it |
| **Skills** | `skills.ts` | Tracks skills (technique, rhythm, theory, reading, style, expression) at levels 0 to 3 |
| **Technique** | `technique-detect.ts`, `technique-exercises.ts`, `technique-practice.ts` | Spots techniques in a piece (e.g. key changes) and picks practice exercises |
| **Recommendations** | `recommend.ts`, `piece-features.ts` | Picks pieces that suit the player. Fully rule-based, not AI |
| **AI practice plan** | `ai/curriculum.server.ts`, `curriculum.functions.ts` | Asks the AI for a weekly plan, then checks the answer |
| **Uploads** | `upload.functions.ts`, `score-validation.ts`, `omr.functions.ts`, `omr.server.ts` | Checks uploaded scores, stores them privately, and sends PDFs to the PDF reader |
| **Data loading** | `data.ts` | Fetches pieces and profiles from the database |

### Two naming habits that help you find things
- Files ending in **`.server.ts`** only ever run on our server, never in the
  visitor's browser. Anything secret belongs here.
- Files ending in **`.functions.ts`** are the "doors" the website uses to ask
  the server to do something (save a score, upload a file, update a rating).

---

## 8. The database

The database holds everything that must be remembered. Its blueprint is in
`drizzle/migrations/` as numbered files, `0000` through `0009`. Each file is one
change, applied in order. The main tables:

| Table | What it remembers |
| --- | --- |
| `profiles` | Each person's settings and onboarding answers |
| `pieces` | The shared library of pieces |
| `user_pieces` | A person's private uploaded scores |
| `practice_plans`, `practice_sessions` | AI weekly plans and logged practice |
| `scores` | Results of scored exercises |
| `theory_progress`, `ear_training_progress` | Quiz progress |
| `audio_comparisons` | Saved recording comparisons and their feedback |
| `skills`, `piece_skills`, `user_piece_skills` | The list of skills and which pieces use them |
| `player_ratings`, `rating_events` | A person's level and the history behind it |
| `user_skills`, `user_skill_events` | A person's skill levels and the history behind them |

**How to change the database safely**

1. Never edit an old migration file. Add a **new** numbered file instead
   (for example `0010_my_change.sql`).
2. Keep each person's data private. Every table that holds personal data
   should only be readable and writable by its owner. Look at an existing
   migration to copy the pattern.
3. After a change, check that the tests still pass.

The file `src/integrations/supabase/types.ts` lists the database's tables so the
code can check itself. It is generated, so update it by regenerating, not by hand.

---

## 9. Working with Lovable and GitHub

This project is connected to **Lovable**, an online editor. Anything pushed to
the connected GitHub branch shows up in Lovable, and vice versa. Two important
rules (also at the top of `AGENTS.md`):

1. **Never rewrite saved history.** Do not force-push, and do not squash,
   amend or rebase commits that are already pushed. Lovable would lose the
   project's history.
2. **Keep the branch working.** Pushed changes go live in the editor, so only
   push when the tests pass.

Some files say "auto-generated, do not edit" (for example everything in
`src/integrations/lovable/`, `drizzle/schema.ts`, `routeTree.gen.ts`). Leave
those alone.

---

## 10. The house rules (the short version)

`AGENTS.md` is the project's rulebook. Please read it before making changes. It
exists because earlier mistakes taught the team what to avoid. The ideas
behind it:

- **Privacy first.** Uploaded scores, recordings and results belong to one
  person and are never added to the shared library.
- **The server decides important things.** The browser can send evidence, such
  as "here is my score", but only the server changes a level rating.
- **Retries must be safe.** If a save is sent twice (bad Wi-Fi), the person must
  not be credited twice. Records use stable unique IDs for this.
- **AI is a helper, not the boss.**
  - AI-written practice plans may only use pieces that really exist.
  - Recommendations come from fixed rules. AI may rephrase them but never
    add, remove or reorder them.
  - Skills come only from the official `skills` table, never from AI or user text.
- **Honest feedback.** When comparing recordings, differences in *style* are
  never called *mistakes*. If unsure, the label is "uncertain".
- **Never invent music.** Fingerings and chord symbols are shown only if they
  are in the score file.
- **One playback engine.** Do not copy `use-playback.ts` into a page. Add voices
  in `instruments.ts`, and scoring methods in `scoring-methods.ts`.
- **Sound starts with a click.** Browsers block audio until the user acts, so
  audio always starts from a button press.

---

## 11. The PDF reader (`omr-service`)

Reading notation from a PDF is heavy work, so it runs as its own small program.

- It is written in **Python** and wraps a tool called **Audiveris**.
- The website sends it a PDF, and it replies with MusicXML.
- It is protected by a password (`OMR_SERVICE_TOKEN`) and accepts PDFs up to 15 MB.
- It is packaged with a **Dockerfile**, which is a recipe for building the same
  environment anywhere (a cloud host, for example).

> The Dockerfile has a comment saying it is **untested**. Before relying on PDF
> upload, build it, confirm Audiveris starts, then set `OMR_SERVICE_URL` and
> `OMR_SERVICE_TOKEN` on the main app.

People can still upload **MusicXML** files without this service.

---

## 12. Where the project stands: what to work on next

From `roadmap.md`, almost everything is done. Still open:

- [ ] **Test score following, loops, manual scrolling and mobile layout.**
      Does the sheet music follow along correctly? Does it work on a phone?
- [ ] **Verify physical MIDI input.** This needs a real MIDI keyboard connected.

Other known limits worth knowing:

- Microphone scoring was tested with **simulated audio**. It has not been
  verified with a **real piano** yet.
- The PDF reader (Audiveris container) is **untested**.
- Scoring checks a fixed set of exercises, not any piece.
- Self-reported songs carry low weight in the level rating, by design.

**Good first tasks for a beginner:** add a new instrument voice (copy an entry
in `src/lib/instruments.ts`), add a new theory question, or add a test for
behavior you notice is not covered. **Ask an AI assistant such as Claude or
Lovable's built-in helper to explain any file.** That works well here.

---

## 13. A safe working routine

1. Get the latest version of the project.
2. Create a new branch (a separate working copy) for your change.
3. Read the matching rules in `AGENTS.md`.
4. Make a small change.
5. Run `bun run test` and `bun run lint`.
6. Open the app with `bun run dev` and try your change by hand.
7. Save (commit) with a clear message such as "Add harp instrument voice".
8. Push the branch and ask someone to review it before merging.

If something breaks, do not panic. Everything is saved in Git, so earlier
versions can always be looked at again.

---

## 14. Glossary

- **Authenticated**: signed in (guests count).
- **Basic Pitch**: Spotify's tool that identifies notes in audio.
- **Branch**: a separate copy of the project to try changes without affecting the main one.
- **Browser**: Chrome, Safari, Firefox, etc.
- **Commit**: a saved snapshot of your changes with a short description.
- **Component**: a reusable piece of a web page, like a button or a music player.
- **Dependency**: another person's tool that this project uses.
- **Docker / Dockerfile**: a recipe that packages a program so it runs the same anywhere.
- **Hook**: a reusable bit of behavior shared by several components.
- **Library (npm package)**: ready-made code written by someone else.
- **Lint**: an automatic spell-checker for code.
- **Migration**: one numbered step that changes the database's structure.
- **MIDI**: a standard for sending notes from a keyboard to a computer.
- **MusicXML**: a file format for sheet music that computers can read.
- **OMR**: Optical Music Recognition, meaning reading sheet music from an image or PDF.
- **Route**: a web address and the page it shows.
- **Server / server function**: code that runs on our computers, not the visitor's, so it can keep secrets.
- **Supabase**: the hosted service that provides our database, logins and file storage.
- **Test**: a small program that checks other code still does what we expect.
- **Token / secret key**: a password for programs to use. Never share these publicly.
