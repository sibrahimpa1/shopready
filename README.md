# ShopReady

**A phone tutor that gets skilled-trades beginners ready for their first shop session.** It answers only from instructor-approved materials and shows the page it used. It checks two beginner practice tasks, one in electrical and one in plumbing. Live electrical work, gas and torches stay supervised-only through a rule in code. Anything it can't back up with an approved page goes to an instructor instead of being guessed.

![ShopReady demo](docs/demo.gif)

> Pilot prototype. The lesson pages are sample material written for this demo and marked as reviewed by a fictional instructor. A pilot loads the academy's own approved handouts, slides and quizzes.

---

## What it does

| | |
|---|---|
| ![Tutor answer](docs/screenshots/tutor-answer.png) | **Cited answers from approved pages only.** The tutor searches only pages an instructor approved and cites the page it used (`E2 · p.3`). Tapping the chip opens that page. |
| ![Escalated](docs/screenshots/tutor-escalated.png) | **No approved source means no answer.** "How do I wire a three-way switch?" is covered only by a draft page. The tutor won't guess: the question goes to the instructor queue, and the learner gets the closest approved pages meanwhile. |
| ![Supervised-only](docs/screenshots/tutor-supervised.png) | **Supervised-only, by a rule in code.** Live circuits, the panel, gas and hot work are stopped *before* retrieval or any model call. The guidance is written by instructors, and the instructor sees that the learner asked. |
| ![Switch loop](docs/screenshots/practice-switch-loop.png) | **Electrical practice: label a switch loop.** The learner labels every conductor on the practice board: line, neutral, switch leg, re-identified line or bond. The check runs in code against an answer key taken from lesson E2, and each mistake is explained with its page. At the shop the learner can upload a photo of their own board. |
| ![Sink drain](docs/screenshots/practice-sink-drain.png) | **Plumbing practice: build a sink drain.** The learner picks the fittings from strainer to wall. The check flags a missing trap, S-traps, flex drain, an unvented elbow, wrong order and double traps, each with its page. |
| ![Instructor queue](docs/screenshots/instructor-queue.png) | **Instructor console.** The console shows the questions the tutor couldn't back up, the supervised-only asks and photos for review, with the closest page for each so the answer is quick. |
| ![Materials](docs/screenshots/instructor-materials.png) | **Approve before the tutor can use it.** New material arrives as *pending* and is invisible to the tutor. Once the instructor approves it, the three-way question above gets a cited answer. Withdrawing a page removes it immediately. |
| ![Pilot](docs/screenshots/pilot-readout.png) | **Pilot readout.** The same 8-question quiz runs before and after, and the pilot cohort is compared with the last intake (no tutor): normalised gain and effect size, plus live tutor usage. *Quiz scores are sample data.* |
| ![Offline](docs/screenshots/offline-lesson.png) | **Works with weak shop signal.** A service worker caches the lessons and both practice tasks, JS included, so they stay interactive offline. Questions typed without signal are queued and sent on reconnect. |

<p align="center"><img src="docs/screenshots/mobile-learner-home.png" width="300" alt="Learner home on a phone"></p>

## How it maps to the brief

| The brief asked for | Where it is |
|---|---|
| **Your idea:** who uses it and why AI helps | Beginners use it on their phone before a shop session. Instructors stop answering the same basic questions on the floor, because the tutor answers them from their own material. |
| **One beginner electrical activity** | *Label a switch loop* (`/learn/practice/switch-loop`), lesson E2 |
| **One beginner plumbing activity** | *Build a sink drain* (`/learn/practice/sink-drain`), lesson P1 |
| **Accuracy:** how instructors review content | Page-level approval (`/instructor/materials`). Retrieval only ever sees approved pages, and every cited page id is checked in code against what was retrieved. |
| **Questions it can't answer reliably** | Grounding gate (BM25 score + IDF-weighted coverage of the question). Below the bar the question goes to the instructor queue and is never answered by the model. |
| **Tasks that need supervision** | `src/lib/safety.ts`: supervised-only rules that run before anything else, listed for instructors at `/instructor/safety` |
| **A small pilot and how to measure it** | `/pilot`: one module pair, one cohort, pre/post quiz against the last intake, about 2 instructor hours a week |
| **Limited internet access** | PWA with offline lessons and practice tasks, plus a queue for questions sent without signal |

## How a question is handled

```
learner question
  │
  ├─ 1. safety rules (code)          live / panel / gas / hot work  → supervised-only reply + instructor sees it
  │
  ├─ 2. retrieve over APPROVED pages  BM25 + trade synonyms (ground↔bond, wire↔conductor…)
  │     grounding gate                score ≥ 1.5 and IDF-weighted coverage ≥ 0.6, else → instructor queue
  │
  ├─ 3. answer                        with API key: Claude writes 2-4 sentences from the retrieved passages only
  │                                   without key: the best-matching sentences, quoted with their page
  │
  └─ 4. citation check (code)         cited page ids must be ones we retrieved, else fall back to the quoted answer
```

The model never decides whether something is safe, whether a source exists, or whether practice work is right. Code decides those, and the model only phrases the answer.

## Real vs. sample

| Real, working | Sample / mocked for the demo |
|---|---|
| Retrieval, grounding gate, citation check | Lesson pages (written for the demo, "reviewed" by a fictional instructor) |
| Supervised-only rules | Pre/post quiz scores on `/pilot` (seeded, labelled as sample) |
| Both practice checks and their feedback | Sign-in: role switch in the top bar instead of accounts |
| Instructor queue, answers, page approval and upload | Storage: one JSON file, the same shape a Postgres table would have |
| Offline caching and the queued-question retry | |
| Claude answers and photo reading (with a key) | |

## Quick start

```bash
npm install
npm run dev          # http://localhost:3240
```

It runs without any API key: the tutor then quotes the approved pages directly, and the top bar says **Offline mode · no API key**. To let Claude write the answers and read board photos:

```bash
cp .env.example .env.local   # then set ANTHROPIC_API_KEY
```

| Variable | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | (none) | Enables model-written answers and photo reading |
| `SHOPREADY_MODEL` | `claude-opus-5-5` | Model for both |
| `DATA_DIR` | `./.data` (`/tmp/shopready` on Vercel) | Where the demo store lives; delete the file to reset |
| `ACADEMY_NAME` | `the academy` | Name shown on the pilot page |

```bash
npm test             # 45 tests: grounding gate, safety gate, citation check, both practice checks
npm run typecheck
npm run build && npm start
npm run screenshots  # regenerates docs/screenshots and docs/demo.gif (needs Chrome + ffmpeg)
```

Offline caching is tested against the production build (`npm run build && npm start`). The dev server loads code on demand, so offline is not representative there.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Anthropic SDK (structured outputs via Zod) · Vitest · Playwright (screenshots). No database server is needed for the demo.

## Project layout

```
src/content/lessons.ts     sample lessons and pages (approved / pending)
src/lib/retrieval.ts       BM25, synonyms, grounding gate, extractive answer
src/lib/safety.ts          supervised-only rules
src/lib/tutor.ts           the pipeline: safety → retrieval → answer → citation check
src/lib/ai.ts              optional Claude calls (answers, board photo reading)
src/lib/activities.ts      switch-loop and sink-drain answer keys and checks
src/lib/pilot.ts           pilot readout (sample quiz data + live usage)
src/app/learn/*            learner app (phone layout)
src/app/instructor/*       instructor console
src/app/pilot              pilot readout
public/sw.js               offline caching
```

## What a pilot would add

- Ingest the academy's PDFs and slide decks into pending pages (the review flow already exists), and video timestamps if the shop videos have transcripts.
- Real sign-in for learners and instructors, and Postgres instead of the JSON store.
- An instructor-editable list of supervised-only topics, with changes reviewed the same way pages are.
- The academy's own quiz, with last intake's scores imported for the comparison.

## Author

**Senka Ibrahimpašić**, AI agent and automation engineer
GitHub [@sibrahimpa1](https://github.com/sibrahimpa1) · [senkaibrahimpasic.com](https://www.senkaibrahimpasic.com/)

Licensed under the [MIT License](LICENSE).
